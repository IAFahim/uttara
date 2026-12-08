import {priority2N1Irregular} from './data/dense-block-2-n1-irregular.js'
import {buildingMeasures,geometry,polygonArea} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'
import earcut from './vendor/earcut.js'

export const eastNotchesBasis='mapped-concave-side-estimate'
const pins=new Map([
 ['w1432500726',[0,1.48,'-910.2,2345.9,-897.6,2348,-893.5,2323.6,-899.4,2322.7,-900.7,2330.4,-907.4,2329.3']],
 ['w502257856',[0,3.15,'-791.9,2479.8,-781.3,2442.6,-804.3,2436.1,-811.7,2462,-806.6,2463.5,-808.4,2478.6']],
 ['w991188574',[4,1.48,'-952.6,2430.3,-950,2426.9,-957.3,2421.4,-950.6,2409.1,-955.4,2408.3,-962.8,2421.9']],
 ...priority2N1Irregular
])
export const hasEastNotchedEstimate=id=>pins.has(id)
const fields=new Set(['id','osmId','type','height','heightSource','levels','pts'])
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const same=(r,p)=>Array.isArray(r)&&r.length*2===p.split(',').length&&r.every(point)&&r.flat().join(',')===p
const rect=(l,d,r,f)=>[[l,d],[r,d],[r,f],[l,f]]
const touch=(b,c,p)=>b[0]<=c[2]+p&&b[2]>=c[0]-p&&b[1]<=c[3]+p&&b[3]>=c[1]-p
function clip(p,l,d,r,f){
 for(const [i,v,k] of [[0,l,1],[1,d,1],[0,r,-1],[1,f,-1]]){
  const q=[]
  for(let j=0;j<p.length;j++){
   const a=p[j],b=p[(j+1)%p.length],x=(a[i]-v)*k,y=(b[i]-v)*k
   if((x<0)!==(y<0)){const t=x/(x-y);q.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
   if(y>=0)q.push(b)
  }
  p=q
 }
 return Math.abs(polygonArea(p))
}
function gap(a,b){
 let best=-Infinity
 for(const s of [a,b])for(let i=0;i<s.length;i++){
  const p=s[i],q=s[(i+1)%s.length],dx=q[0]-p[0],dz=q[1]-p[1],w=Math.hypot(dx,dz)
  if(w<1e-9)continue
  const f=([x,z])=>((z-p[1])*dx-(x-p[0])*dz)/w,L=a.map(f),R=b.map(f)
  best=Math.max(best,Math.min(...L)-Math.max(...R),Math.min(...R)-Math.max(...L))
 }
 return best
}
function projectedBox(q){
 const cs=Math.cos(q.yaw??0),sn=Math.sin(q.yaw??0)
 return rect(-q.w/2,-q.d/2,q.w/2,q.d/2).map(([u,d])=>[q.x+u*cs+d*sn,q.z-u*sn+d*cs])
}
export function eastNotchedPlan(model,o,{context=false,shops,priorParts,projected}={}){
 const f=o?.f,p=o?.rr?.[0],spec=pins.get(o?.id)
 if(!spec)return
 const [edge,half,pin]=spec
 if(!context||priorParts!==0||shops?.length||typeof projected!=='function'||!Array.isArray(model?.groups)||
   f?.id!==o.id||f.osmId!==o.id||f.type!=='yes'||f.heightSource!=='type-estimate'||
   f.height!==9.3||f.levels!=null||!Object.keys(f).every(k=>fields.has(k))||o.art?.photoPlaced||o.art?.reference||
   o.art?.retailBuilding||!Array.isArray(o.rr)||o.rr.length!==1||!same(p,pin)||!same(f.pts,pin))return
 const a=p[edge],b=p[(edge+1)%p.length],width=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/width,uz=(b[1]-a[1])/width
 const s=Math.sign(polygonArea(p)),nx=s*uz,nz=-s*ux,{min,h,levels}=buildingMeasures(o)
 if(min!==0||h!==9.3||levels!==3||width<half*2+1.50)return
 const loc=([x,z])=>[(x-a[0])*ux+(z-a[1])*uz,(x-a[0])*nx+(z-a[1])*nz]
 const pos=(u,d)=>[a[0]+u*ux+d*nx,a[1]+u*uz+d*nz]
 const l=width/2-half,r=width/2+half,lo=l-.28,hi=r+.28,back=.205,air=2.18
 const owner=p.map(loc),ix=earcut(owner.flat()),probe=rect(lo,-back,hi,air)
 let inner=0,outer=0
 for(let i=0;i<ix.length;i+=3){
  const tri=ix.slice(i,i+3).map(j=>owner[j])
  inner+=clip(tri,lo,-back,hi,0);outer+=clip(tri,lo,0,hi,air)
 }
 if(Math.abs(inner-(hi-lo)*back)>1e-8||outer>1e-8)return
 const projectedBounds=probe.map(([u,d])=>pos(u,d)),X=projectedBounds.map(v=>v[0]),Z=projectedBounds.map(v=>v[1])
 const bounds=[Math.min(...X),Math.min(...Z),Math.max(...X),Math.max(...Z)]
 const margins={building:Infinity,road:Infinity,water:Infinity},nearest={}
 let invalid=false
 const test=(p,k,id)=>{
  if(!Array.isArray(p)||p.length<3||!p.every(point)){invalid=true;return}
  const g=gap(probe,p.map(loc))
  if(g<margins[k]){margins[k]=g;nearest[k]=id}
 }
 for(const g of model.groups){
  const layer=g.layer,k=layer==='buildings'?'building':layer==='roads'?'road':['water','channels'].includes(layer)?'water':null
  if(!k||!touch(g.b,bounds,80))continue
  for(const f of g.features){
   if(f===o||!touch(f.b,bounds,k==='building'?24:80))continue
   if(k==='building'){
    const range=buildingMeasures(f)
    if(range.min<h+.18&&range.h>-.18)test(f.rr[0],k,f.id)
    projected(f,q=>{
     if(!q||!['x','y','z','w','d','h'].every(d=>Number.isFinite(q[d]))||Math.min(q.w,q.d,q.h)<=0||!Number.isFinite(q.yaw??0)){invalid=true;return}
     if(q.y-q.h/2<h+.18&&q.y+q.h/2>-.18)test(projectedBox(q),k,f.id)
    })
    continue
   }
   const mesh=geometry({features:[f]},null,new Map()).main
   for(let i=0;i<mesh.i.length;i+=3)test(mesh.i.slice(i,i+3).map(j=>[mesh.v[j*11],-mesh.v[j*11+2]]),k,f.id)
   if(k==='road'&&!(f.f.tunnel&&f.f.tunnel!=='no')&&!(Number(f.f.layer)<0)){
    for(const path of new Set([f.rr[0],f.profile?.points||f.streetPath||f.rr[0]])){
     let prev
     walkRoadSections(path,f.width+.36,(_,a,b)=>{if(prev)test([prev[0],prev[1],b,a],k,f.id);prev=[a,b]})
    }
   }
  }
 }
 if(invalid||!(Math.min(...Object.values(margins))>.18))return
 return {id:o.id,a,b,width,ux,uz,nx,nz,min,h,l,r,depth:.16,air,margins,nearest,mode:'style-estimate',basis:eastNotchesBasis}
}
