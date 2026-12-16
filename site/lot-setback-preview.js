import {polygonArea} from './render-geometry.js'
import {prepareStreetGeometry,walkRoadSections} from './road-junctions.js'

const insideBounds=([x,z],[l,n,r,s])=>x>=l-.001&&x<=r+.001&&z>=n-.001&&z<=s+.001
const intersects=([l,n,r,s],b)=>l<=b[2]&&r>=b[0]&&n<=b[3]&&s>=b[1]
const same=(a,b)=>a.length===b.length&&a.every((p,i)=>Array.isArray(b[i])&&b[i].length===2&&p.every((v,j)=>v===b[i][j]))

export function applyLotSetbacks(model,world,preview,painterBounds){
 if(preview?.schema!=='uttara-road-edge-lots-v1'||!preview.source||preview.source!==world.metadata?.regionalInputSha256||!Array.isArray(preview.rows))return 0
 let changed=0
 for(const row of preview.rows){
  if(!Array.isArray(row)||row.length!==3)continue
  const [id,source,result]=row
  const o=model.registry.get('buildings:'+id)
  if(!o||o.source||o.lotSetback||o.art?.photoPlaced||o.art?.reference||o.rr.length!==1||painterBounds&&intersects(o.b,painterBounds))continue
  if(!Array.isArray(source)||!same(o.rr[0],source)||!Array.isArray(result)||result.length<3||result.length>12)continue
  if(!result.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&insideBounds(p,o.b)))continue
  const area=Math.abs(polygonArea(result))
  if(area<Math.max(18,o.area*.75)||area>=o.area)continue
  o.lotSetback={mode:'road-edge-lot-estimate',rings:[result]}
  changed++
 }
 return changed
}

export function applyInventoryRoadWidths(model,world,plan,painterBounds){
 if(plan?.schema!=='uttara-rhd-carriageway-v1'||!plan.source||plan.source!==world.metadata?.regionalInputSha256||
    plan.road!=='Z3012'||plan.way!=='w1054316796'||plan.width!==5.5||plan.rangeKm?.[0]!==.071||plan.rangeKm?.[1]!==3.397||!Array.isArray(plan.rows)||plan.rows.length!==27)return 0
 const roads=new Set()
 for(const row of plan.rows){
  if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!row[0].startsWith(plan.way+':'))return 0
  const [id,points]=row,o=model.registry.get('roads:'+id)
  if(!o||roads.has(o)||o.inventoryPavement||o.pavementPreview||o.profile||o.f.bridge||o.f.layer||o.f.tunnel||
    o.f.widthSource!=='class-estimate'||o.width!==9||!Array.isArray(points)||!same(o.rr[0],points)||
    painterBounds&&intersects(o.b.map((v,i)=>v+(i<2?-o.width:o.width)),painterBounds))return 0
  roads.add(o)
 }
 const originals=new Map()
 for(const o of roads){originals.set(o,o.width);o.width=plan.width}
 try{prepareStreetGeometry(model.groups,model.sourceBounds)}
 finally{for(const [o,width] of originals)o.width=width}
 for(const o of roads)o.inventoryPavement={mode:'inventory-pavement-estimate',road:plan.road,width:plan.width}
 return roads.size
}

export function applyImageryPavement(model,world,preview,painterBounds){
 if(preview?.schema!=='uttara-imagery-pavement-v1'||!preview.source||preview.source!==world.metadata?.regionalInputSha256||!Array.isArray(preview.rows))return 0
 const applied=new Map()
 let count=0
 for(const row of preview.rows){
  if(!row)continue
  const {id,source,roadWidth,image,stations,segment}=row,o=model.registry.get('roads:'+id)
  if(!o||o.pavementPreview||o.profile||o.streetPath||o.f.bridge||o.f.tunnel||o.f.layer||o.f.widthSource==='width'||o.width!==roadWidth)continue
  if(!Array.isArray(source)||source.length<2||!same(o.rr[0],source)||!Array.isArray(stations)||stations.length<2||stations.length>24)continue
  if(source.length===2?segment!==undefined:segment!==source.length-2)continue
  if(typeof image!=='string'||!/^[0-9a-f]{24}$/.test(image)||painterBounds&&intersects(o.b.map((v,i)=>v+(i<2?-o.width:o.width)),painterBounds))continue
  const i=segment??0,[a,b]=source.slice(i),dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),h=o.width*.5
  if(L<20)continue
  let last=0
  const valid=stations.every(q=>{
   if(!Array.isArray(q)||q.length!==3||!q.every(Number.isFinite))return false
   const [t,l,r]=q
   if(t-last<3||t>L-3||r-l<3||r-l>o.width||l < -h||r>h)return false
   last=t
   return true
  })
  if(!valid)continue
  const nx=-dz/L,nz=dx/L
  const sections=[]
  walkRoadSections(source,o.width,(j,a,b,t)=>sections.push({t,a,b,p:source[j],w:o.width}))
  const offset=sections[i].t
  sections.splice(i+1,0,...stations.map(([t,l,r])=>{
   const p=[a[0]+dx*t/L,a[1]+dz*t/L]
   const side=k=>[p[0]+nx*k,p[1]+nz*k]
   return {t:offset+t,a:side(l),b:side(r),p:l===-r?p:side((l+r)*.5),w:r-l}
  }))
  o.pavementPreview={mode:'imagery-pavement-estimate',image,sections,path:sections.map(q=>q.p)}
  applied.set(id,o)
  count++
 }
 const used=new Set()
 for(const item of Array.isArray(preview.joins)?preview.joins:[]){
  if(!Array.isArray(item)||item.length!==4)continue
  const [before,after,l,r]=item
  if(typeof before!=='string'||typeof after!=='string'||!Number.isFinite(l)||!Number.isFinite(r))continue
  const [way,aNode,joinNode]=before.split(':'),[nextWay,nextNode,bNode]=after.split(':')
  const a=applied.get(before),b=applied.get(after)
  if(!a||!b||a===b||a.rr[0].length!==2||b.rr[0].length!==2||used.has(before+'+end')||used.has(after+'+start')||
     way!==nextWay||!joinNode||joinNode!==nextNode||!aNode||!bNode||aNode===bNode||
     a.width!==b.width||a.pavementPreview.image!==b.pavementPreview.image)continue
  const [from,meet]=a.rr[0],[other,to]=b.rr[0]
  if(!same([meet],[other]))continue
  const h=a.width*.5
  if(l < -h||r>h||l>=0||r<=0||r-l<3)continue
  const tangent=(q,p)=>{const x=p[0]-q[0],z=p[1]-q[1],d=Math.hypot(x,z);return [x/d,z/d]}
  const u=tangent(from,meet),v=tangent(meet,to)
  if(u[0]*v[0]+u[1]*v[1]<.94)continue
  const dx=u[0]+v[0],dz=u[1]+v[1],d=Math.hypot(dx,dz)
  const edge=k=>[meet[0]-dz*k/d,meet[1]+dx*k/d]
  for(const [road,atEnd] of [[a,true],[b,false]]){
   const p=road.pavementPreview,i=atEnd?p.sections.length-1:0
   p.sections[i]={t:p.sections[i].t,a:edge(l),b:edge(r),p:edge((l+r)*.5),w:r-l}
   p.path[i]=p.sections[i].p
  }
  used.add(before+'+end');used.add(after+'+start')
 }
 return count
}

const readPreview=async name=>{
 const response=await fetch(new URL('./data/'+name,import.meta.url))
 if(!response.ok)throw new Error(name+' is unavailable')
 return response.json()
}
export async function previewLotSetbacks(model,world,painterBounds){
 try{applyInventoryRoadWidths(model,world,await readPreview('road-width-inventory.json'),painterBounds)}
 catch(e){console.warn('Road inventory preview not loaded:',e.message)}
 const changed=applyLotSetbacks(model,world,await readPreview('lot-setback-preview.json'),painterBounds)
 try{applyImageryPavement(model,world,await readPreview('pavement-preview.json'),painterBounds)}
 catch(e){console.warn('Imagery pavement preview not loaded:',e.message)}
 return changed
}
