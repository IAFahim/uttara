import {inspectDenseWall} from './architecture-dense-block.js'
import {matchingNotchOutline} from './architecture-central-11-notch.js'
import {geometry,polygonArea} from './render-geometry.js'
import earcut from './vendor/earcut.js'

export const riversEdgeId='w1443463367', riversEdgeBasis='mapped-envelope-upper-wall-estimate'
const fingerprint='-3964.6,-1228.1,-3944.9,-1238.7,-3948.4,-1249,-3969.5,-1238.4'
const annotation='n13245692212',name='The Rivers Edge (Cafe Riverfront), Restaurant'
const contact=(a,b,d=0)=>a[0]<b[2]+d&&a[2]>b[0]-d&&a[1]<b[3]+d&&a[3]>b[1]-d
const X=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const area=p=>Math.abs(polygonArea(p))
function overlaps(p,r){
 const s=Math.sign(polygonArea(r))
 for(let i=0;i<r.length&&p.length;i++){
  const a=r[i],b=r[(i+1)%r.length],next=[]
  for(let j=0;j<p.length;j++){
   const q=p[j],n=p[(j+1)%p.length],f=s*X(a,b,q),g=s*X(a,b,n)
   if(f>=0)next.push(q)
   if((f<0)!==(g<0)){const t=f/(f-g);next.push(q.map((x,k)=>x+(n[k]-x)*t))}
  }
  p=next
 }
 return area(p)>1e-7
}
function wholeClear(model,o){
 const r=o.rr[0]
 for(const g of model.groups){
  if(!['buildings','roads','water','channels'].includes(g.layer)||!contact(g.b,o.b,75))continue
  for(const p of g.features){
   if(p===o||!contact(p.b,o.b,p.layer==='buildings'?0:75))continue
   if(p.layer==='buildings'){
    const rings=p.rr,v=rings.flat(),holes=[];let i=0,sum=0
    for(const ring of rings.slice(0,-1)){i+=ring.length;holes.push(i)}
    const t=earcut(v.flat(),holes)
    for(let k=0;k<t.length;k+=3){
     const tri=t.slice(k,k+3).map(j=>v[j]);sum+=area(tri)
     if(overlaps(tri,r))return false
    }
    if(Math.abs(sum-area(rings[0])+rings.slice(1).reduce((n,ring)=>n+area(ring),0))>1e-6)return false
    continue
   }
   const m=geometry({features:[p]},null,new Map()).main
   for(let i=0;i<m.i.length;i+=3){
    const t=m.i.slice(i,i+3).map(k=>[m.v[k*11],-m.v[k*11+2]])
    if(area(t)>1e-8&&overlaps(t,r))return false
   }
  }
 }
 return true
}
export function riversEdgePlan(model,o,opt={}){
 const f=o?.f,e=opt.shops?.[0]
 if(opt.context!==true||opt.priorParts!==0||typeof opt.neighborParts!=='function'||!model?.grid||!Array.isArray(model.groups)||
   o?.id!==riversEdgeId||f?.id!==riversEdgeId||f.osmId!==riversEdgeId||o.source||o.gameFootprintEstimate||
   f.type!=='yes'||f.height!==9.3||f.heightSource!=='type-estimate'||f.levels!=null||
   !matchingNotchOutline(o.rr,4,fingerprint)||!matchingNotchOutline([f.pts],4,fingerprint)||
   !Array.isArray(opt.shops)||opt.shops.length!==1||e?.id!==annotation||e.kind!=='restaurant'||e.buildingId!==riversEdgeId||
   e.attachment!=='unique-cover'||e.name!==name||e.center?.[0]!==-3952.8||e.center?.[1]!==-1239.5||
   !Array.isArray(opt.streetEvidence?.poles)||!Array.isArray(opt.streetEvidence?.lines))return null
 const p=inspectDenseWall(model,o,{...opt,shops:null},3,.5,null)
 if(!p||p.min!==0||p.h!==9.3||p.half!==1.48||p.depth!==.16||!wholeClear(model,o))return null
 const eye=[p.x+8.5*p.nx,p.z+8.5*p.nz]
 return {...p,panel:[3.65,5.2],basis:riversEdgeBasis,eye}
}
