import {buildingMeasures,geometry,polygonArea} from './render-geometry.js'
import {matchingNotchOutline,localNotchStripAreas} from './architecture-central-11-notch.js'
import earcut from './vendor/earcut.js'

export const oppositeId='w502283581'
const roadId='w496413368:4881225562:4881226373'
const key='811.7,-266.7,810.5,-253.8,827.2,-252.2,828.5,-265.1'
const find=(a,b,d=0)=>a[0]<=b[2]+d&&a[2]>=b[0]-d&&a[1]<=b[3]+d&&a[3]>=b[1]-d
const box=p=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))]
const finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const area=p=>Math.abs(polygonArea(p))
function intersects(a,b){
 const sign=Math.sign(polygonArea(b))
 for(let i=0;i<b.length&&a.length;i++){
  const m=b[i],n=b[(i+1)%b.length],v=p=>sign*((n[0]-m[0])*(p[1]-m[1])-(n[1]-m[1])*(p[0]-m[0])),next=[]
  for(let j=0;j<a.length;j++){
   const p=a[j],q=a[(j+1)%a.length],x=v(p),y=v(q)
   if((x<0)!==(y<0)){const t=x/(x-y);next.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])])}
   if(y>=0)next.push(q)
  }
  a=next
 }
 return area(a)>1e-8
}
function covered(a,p){
 if(!Array.isArray(a)||a.length<3||!a.every(finite))return true
 const ix=earcut(a.flat()),tri=[]
 for(let i=0;i<ix.length;i+=3)tri.push(ix.slice(i,i+3).map(j=>a[j]))
 if(Math.abs(tri.reduce((s,t)=>s+area(t),0)-area(a))>1e-6)return true
 return tri.some(t=>intersects(t,p))
}

export function oppositeGameWallPlan(model,o,{gameOnly=false,context=false,shops,priorParts,projected,streetEvidence}={}){
 const f=o?.f
 if(!gameOnly||!context||priorParts!==0||o?.id!==oppositeId||f?.id!==oppositeId||f.osmId!==oppositeId||o.gameFootprintEstimate||
   !model?.grid||!Array.isArray(model.groups)||typeof projected!=='function'||!Array.isArray(streetEvidence?.poles)||!Array.isArray(streetEvidence?.lines)||
   shops?.length||f.type!=='yes'||f.heightSource!=='type-estimate'||f.height!==9.3||f.levels!=null||
   !Object.keys(f).every(k=>['id','osmId','type','height','heightSource','levels','pts'].includes(k))||
   o.art?.reference||o.art?.photoPlaced||o.art?.retailBuilding||!matchingNotchOutline(o.rr,4,key)||!matchingNotchOutline([f.pts],4,key))return null
 const r=o.rr[0],edge=3,t=.5,depth=.16,half=1.48,a=r[edge],b=r[0],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz)
 const ux=dx/width,uz=dz/width,sgn=Math.sign(polygonArea(r)),nx=uz*sgn,nz=-ux*sgn,u=t*width,x=a[0]+u*ux,z=a[1]+u*uz,{min,h}=buildingMeasures(o)
 if(min!==0||h!==9.3||!localNotchStripAreas(r,edge,t,half+.10,depth+.045)?.safe)return null
 const at=(d,v)=>[x+d*nx+v*ux,z+d*nz+v*uz],D=7.2,L=-1
 const eye=[at(D-.18,L-.18),at(D+.18,L-.18),at(D+.18,L+.18),at(D-.18,L+.18)],fan=[at(0,-half-.15),at(0,half+.15),at(D+.10,L+.15),at(D+.10,L-.15)]
 const eb=box(eye),fb=box(fan),scope=box([...eye,...fan,...r])
 if(streetEvidence.poles.some(p=>!finite(p?.pt)||find(box([p.pt]),fb,.2))||
    streetEvidence.lines.some(q=>!Array.isArray(q?.pts)||q.pts.length<2||!q.pts.every(finite)||find(box(q.pts),fb,.2)))return null
 let lowRoad=false
 for(const g of model.groups){
  if(!['buildings','roads','channels','water'].includes(g.layer)||!find(g.b,scope,75))continue
  for(const p of g.features){
   if(p===o||!find(p.b,scope,75))continue
   if(p.layer==='buildings'){
    if(find(p.b,scope,.2)&&(covered(p.rr[0],fan)||covered(p.rr[0],eye)))return null
    let blocked=false
    projected(p,q=>{
     if(!q||![q.x,q.z,q.w,q.d,q.h,q.y,q.yaw??0].every(Number.isFinite)||q.w<=0||q.d<=0||q.h<=0){blocked=true;return}
     const c=Math.cos(q.yaw??0),s=Math.sin(q.yaw??0),p0=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[q.x+i*q.w*c/2+j*q.d*s/2,q.z-i*q.w*s/2+j*q.d*c/2])
     if(intersects(p0,eye)||intersects(p0,fan))blocked=true
    })
    if(blocked)return null
    continue
   }
   const m=geometry({features:[p]},null,new Map()).main
   for(let i=0;i<m.i.length;i+=3){
    const ix=m.i.slice(i,i+3),a=ix.map(k=>[m.v[k*11],-m.v[k*11+2]])
    if(area(a)<1e-8)continue
    const q=box(a)
    if(find(q,o.b)&&intersects(a,r)||find(q,eb)&&intersects(a,eye))return null
    if(!find(q,fb)||!intersects(a,fan))continue
    if(p.layer!=='roads'||p.id!==roadId||p.f.bridge&&p.f.bridge!=='no'||p.f.tunnel&&p.f.tunnel!=='no'||Number(p.f.layer)!==0||
       !ix.every(k=>Number.isFinite(m.v[k*11+1])&&m.v[k*11+1]<.8))return null
    lowRoad=true
   }
  }
 }
 return lowRoad?{id:o.id,a,b,min,h,x,z,ux,uz,nx,nz,width,u,half,depth,edge,t,window:null,mode:'style-estimate',basis:'game-only-opposite-side-opaque-relief',eye:at(D,L)}:null
}
