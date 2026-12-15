import {polygonArea} from './render-geometry.js'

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

export function applyImageryPavement(model,world,preview,painterBounds){
 if(preview?.schema!=='uttara-imagery-pavement-v1'||!preview.source||preview.source!==world.metadata?.regionalInputSha256||!Array.isArray(preview.rows))return 0
 let count=0
 for(const row of preview.rows){
  if(!row)continue
  const {id,source,roadWidth,image,stations}=row,o=model.registry.get('roads:'+id)
  if(!o||o.pavementPreview||o.profile||o.streetPath||o.f.bridge||o.f.tunnel||o.f.layer||o.f.widthSource==='width'||o.width!==roadWidth)continue
  if(!Array.isArray(source)||source.length!==2||!same(o.rr[0],source)||!Array.isArray(stations)||stations.length<2||stations.length>24)continue
  if(typeof image!=='string'||!/^[0-9a-f]{24}$/.test(image)||painterBounds&&intersects(o.b.map((v,i)=>v+(i<2?-o.width:o.width)),painterBounds))continue
  const [a,b]=o.rr[0],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),h=o.width*.5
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
  const sections=[[0,-h,h],...stations,[L,-h,h]].map(([t,l,r],i)=>{
   const p=i===0?a:t===L?b:[a[0]+dx*t/L,a[1]+dz*t/L]
   const side=k=>[p[0]+nx*k,p[1]+nz*k]
   return {t,a:side(l),b:side(r),p:l===-r?p:side((l+r)*.5),w:r-l}
  })
  o.pavementPreview={mode:'imagery-pavement-estimate',image,sections,path:sections.map(q=>q.p)}
  count++
 }
 return count
}

const readPreview=async name=>{
 const response=await fetch(new URL('./data/'+name,import.meta.url))
 if(!response.ok)throw new Error(name+' is unavailable')
 return response.json()
}
export async function previewLotSetbacks(model,world,painterBounds){
 const changed=applyLotSetbacks(model,world,await readPreview('lot-setback-preview.json'),painterBounds)
 try{applyImageryPavement(model,world,await readPreview('pavement-preview.json'),painterBounds)}
 catch(e){console.warn('Imagery pavement preview not loaded:',e.message)}
 return changed
}
