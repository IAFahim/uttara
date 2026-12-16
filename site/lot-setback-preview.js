export {lotInsetWalls} from './lot-cut-envelope.js'
import {polygonArea} from './render-geometry.js'
import {prepareStreetGeometry,walkRoadSections} from './road-junctions.js'

const insideBounds=([x,z],[l,n,r,s])=>x>=l-.001&&x<=r+.001&&z>=n-.001&&z<=s+.001
const intersects=([l,n,r,s],b)=>l<=b[2]&&r>=b[0]&&n<=b[3]&&s>=b[1]
const same=(a,b)=>a.length===b.length&&a.every((p,i)=>Array.isArray(b[i])&&b[i].length===2&&p.every((v,j)=>v===b[i][j]))

function prepareExteriorBends(model,painterBounds){
 for(const group of model.groups)if(group.layer==='roads')for(const o of group.features){
  const f=o.f,p=o.streetPath||o.rr[0],r=o.width/2
  if(p.length<3||f.layer||f.bridge||f.tunnel||o.profile||o.inventoryPavement||o.pavementPreview||
     !['residential','living_street','unclassified'].includes(f.highway)||
     painterBounds&&intersects(o.b.map((v,i)=>v+(i<2?-o.width:o.width)),painterBounds))continue
  const sections=[]
  walkRoadSections(p,o.width,(i,a,b)=>sections.push([a,b]))
  const heading=p.slice(1).map(([x,z],i)=>Math.atan2(z-p[i][1],x-p[i][0]))
  const capped=i=>i>0&&i<heading.length&&Math.abs(Math.cos((heading[i]-heading[i-1])/2))<=.52
  for(let i=1;i<p.length-1;i++){
   const [x,z]=p[i],u=heading[i-1],v=heading[i]
   const turn=Math.atan2(Math.sin(v-u),Math.cos(v-u)),c=Math.cos(turn/2)
   // Keep ordinary joins and the existing limit for hairpins. The two
   // adjoining offset strips must have room to reach both tangent points.
   if(r/c-r<.2||capped(i-1)||capped(i)||capped(i+1))continue
   const side=turn>0?0:1,inner=sections[i][1-side]
   const along=([a,b],t)=>(a-x)*Math.cos(t)+(b-z)*Math.sin(t)
   if(sections[i-1].some(a=>along(a,u)>=along(inner,u)-.01)||
      sections[i+1].some(b=>along(b,v)<=along(inner,v)+.01))continue
   // Intersect adjacent tangents instead of cutting chords inside the radius.
   const count=Math.ceil(Math.abs(turn)/.11),step=turn/count,radius=r/Math.cos(step/2)
   const arc=Array.from({length:count},(_,j)=>{
    const t=u+(side?Math.PI/2:-Math.PI/2)+step*(j+.5)
    return [x+radius*Math.cos(t),z+radius*Math.sin(t)]
   })
   o.exteriorBends??=[]
   o.exteriorBends[i]={side,arc}
  }
 }
}

// Whole shells stay in their original index cells. The offset applies only
// to the game mesh and picker, not to the shared source-facing feature.
function wholeLot(model,o,spec,painterBounds){
 const f=o.f
 if(!Array.isArray(spec)||spec.length!==6||f.type!=='yes'||f.heightSource!=='type-estimate'||f.levels||f.heightReview||
    f.name||f.shop||f.amenity||f.office||f.leisure||f.tourism||f.landmark||f.part||o.art?.retailBuilding||
    !o.art?.cityContext||o.area<26||o.area>500)return
 const [roadId,a,b,width,gap,sideId]=spec
 const road=model.registry.get('roads:'+roadId),neighbor=model.registry.get('buildings:'+sideId)
 if(!road||!neighbor||neighbor===o||road.profile||road.f.bridge||road.f.tunnel||road.f.layer||
    road.width!==width||road.f.widthSource!=='class-estimate'||!['living_street','residential','unclassified'].includes(road.f.highway)||
    ![1.52,1.85,2.08,2.34,2.56,2.76].includes(gap))return
 const axis=road.rr[0]
 if(!axis.some((p,i)=>i>0&&same([axis[i-1],p],[a,b])))return
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
 if(len<7)return
 const at=([x,z])=>((z-a[1])*dx-(x-a[0])*dz)/len
 const r=o.rr[0],sign=Math.sign(at(r[0])),side=r.map(p=>sign*at(p))
 const near=Math.min(...side),dist=width/2+gap-near
 const flank=Math.min(...neighbor.rr[0].map(p=>sign*at(p)))-width/2
 if(flank<0||flank>5.5||near<.25||near>=width/2||dist>4.25||dist>(Math.max(...side)-near)*.32)return
 const offset=[-dz,dx].map(v=>Math.round(v/len*sign*dist*1e5)/1e5)
 const bounds=o.b.map((v,i)=>v+offset[i%2])
 if(bounds.some((v,i)=>Math.floor(v/512)!==Math.floor(o.b[i]/512))||painterBounds&&intersects(bounds,painterBounds))return
 const ring=r.map(([x,z])=>[x+offset[0],z+offset[1]])
 return {mode:'game-placement-estimate',rings:[ring],offset,bounds}
}

export function applyLotSetbacks(model,world,preview,painterBounds){
 if(preview?.schema!=='uttara-road-edge-lots-v1'||!preview.source||preview.source!==world.metadata?.regionalInputSha256||!Array.isArray(preview.rows))return 0
 let changed=0
 for(const row of preview.rows){
  if(!Array.isArray(row)||!(row.length===3||row.length===4&&(row[3]==='fit-front'||row[3]==='whole')))continue
  const [id,source,result,front]=row
  const o=model.registry.get('buildings:'+id)
  if(!o||o.source||o.lotSetback||o.art?.photoPlaced||o.art?.reference||o.rr.length!==1||painterBounds&&intersects(o.b,painterBounds))continue
  if(!Array.isArray(source)||!same(o.rr[0],source))continue
  if(front==='whole'){
   const registration=wholeLot(model,o,result,painterBounds)
   if(registration){o.lotSetback=registration;changed++}
   continue
  }
  if(!Array.isArray(result)||result.length<3||result.length>12)continue
  if(!result.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&insideBounds(p,o.b)))continue
  const area=Math.abs(polygonArea(result))
  if(area<Math.max(18,o.area*.75)||area>=o.area)continue
  if(front&&(o.f.type!=='yes'||o.f.name||o.f.heightSource!=='type-estimate'||o.f.shop||o.f.amenity||o.f.office))continue
  o.lotSetback={mode:'road-edge-lot-estimate',rings:[result]}
  if(front)o.lotSetback.fitFront=true
  changed++
 }
 if(changed)prepareExteriorBends(model,painterBounds)
 return changed
}

const inventoryScopes={
 Z3012:['w1054316796',5.5,.071,3.397,27],
 Z3003:['w367608775',7,0,4.999,10,4923590733,3108627561]
}

export function applyInventoryRoadWidths(model,world,plan,painterBounds){
 if(plan?.schema!=='uttara-rhd-carriageways-v2'||!plan.source||plan.source!==world.metadata?.regionalInputSha256||
    !Array.isArray(plan.routes)||plan.routes.length!==2)return 0
 const roads=new Map(),routes=new Set()
 for(const scope of plan.routes){
  const range=inventoryScopes[scope?.road]
  if(!Array.isArray(range)||routes.has(scope.road))return 0
  const [way,width,first,last,count,start,finish]=range
  let join=start
  if(scope.way!==way||scope.width!==width||scope.rangeKm?.[0]!==first||scope.rangeKm?.[1]!==last||
     !Array.isArray(scope.rows)||scope.rows.length!==count)return 0
  routes.add(scope.road)
  for(const row of scope.rows){
   if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!row[0].startsWith(way+':'))return 0
   const [id,points]=row,o=model.registry.get('roads:'+id)
   if(!o||roads.has(o)||o.inventoryPavement||o.pavementPreview||o.profile||o.f.bridge||o.f.layer||o.f.tunnel||
     o.f.widthSource!=='class-estimate'||o.width!==9||!Array.isArray(points)||!same(o.rr[0],points)||
     painterBounds&&intersects(o.b.map((v,i)=>v+(i<2?-o.width:o.width)),painterBounds))return 0
   if(start&&o.f.endNode!==join)return 0
   join=o.f.startNode
   roads.set(o,{mode:'inventory-pavement-estimate',road:scope.road,width})
  }
  if(finish&&join!==finish)return 0
 }
 const originals=new Map()
 for(const [o,preview] of roads){originals.set(o,o.width);o.width=preview.width}
 try{prepareStreetGeometry(model.groups,model.sourceBounds)}
 finally{for(const [o,width] of originals)o.width=width}
 for(const [o,preview] of roads)o.inventoryPavement=preview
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
