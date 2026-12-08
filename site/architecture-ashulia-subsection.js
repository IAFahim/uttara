import {buildingMeasures,findRoad,polygonArea,swatch} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'

export const ashuliaSubsectionId='w593240034'
const lane='w593240032:5659977670:5659977626'
const ring=[[-4073.6,3281.3],[-4066.9,3277.8],[-4068.4,3274.9],[-4075.1,3278.3]]
const close=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.065
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const radius=1.17,pad=.19,depth=.22
function separated(a,b){
 for(const r of [a,b])for(let i=0;i<r.length;i++){
  const p=r[i],q=r[(i+1)%r.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz)
  if(len<1e-9)continue
  const project=([x,z])=>((z-p[1])*dx-(x-p[0])*dz)/len
  const l=a.map(project),r0=b.map(project)
  if(Math.min(...l)>Math.max(...r0)+.18||Math.min(...r0)>Math.max(...l)+.18)return true
 }
 return false
}
function hull(points){
 const v=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 function chain(a){
  const h=[]
  for(const p of a){while(h.length>=2&&cross(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p)}
  return h.slice(0,-1)
 }
 return chain(v).concat(chain(v.reverse()))
}
const matches=p=>Array.isArray(p)&&p.length===ring.length&&ring.some((_,i)=>[1,-1].some(d=>p.every((v,k)=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&close(v,ring[(i+d*k+ring.length)%ring.length]))))
export function ashuliaSubsectionPlan(model,o,{context=false,priorParts,shops,projected}={}){
 const f=o?.f,p=o?.rr?.[0]
 if(!context||priorParts!==0||shops?.length||typeof projected!=='function'||!model?.grid||o?.id!==ashuliaSubsectionId||
   f?.id!==o.id||f.osmId!==o.id||f.name||f.type!=='yes'||f.heightSource!=='type-estimate'||f.amenity||f.leisure||f.shop||f.office||f.man_made||f.part||
   o.art?.photoPlaced||o.art?.reference||o.art?.retailBuilding||o.rr?.length!==1||!matches(p)||!matches(f.pts))return
 const j=p.findIndex((a,i)=>{const b=p[(i+1)%p.length];return close(a,ring[2])&&close(b,ring[3])||close(a,ring[3])&&close(b,ring[2])})
 if(j<0)return
 const a=p[j],b=p[(j+1)%p.length],width=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/width,uz=(b[1]-a[1])/width
 const sign=Math.sign(polygonArea(p)),nx=sign*uz,nz=-sign*ux,{min,h,levels}=buildingMeasures(o)
 if(h!==9.3||min!==0||levels!==3||width<7.35||width>7.68||nx>-.42||nz>-.85)return
 const toWorld=(u,d)=>[a[0]+ux*u+nx*d,a[1]+uz*u+nz*d]
 const local=([x,z])=>[(x-a[0])*ux+(z-a[1])*uz,(x-a[0])*nx+(z-a[1])*nz]
 const near=new Set()
 for(let x=Math.floor((a[0]-54)/512);x<=Math.floor((a[0]+54)/512);x++)for(let z=Math.floor((a[1]-54)/512);z<=Math.floor((a[1]+54)/512);z++)
  for(const n of model.grid.get(x+','+z)??[])if(n!==o&&n.b[0]<a[0]+54&&n.b[2]>a[0]-54&&n.b[1]<a[1]+54&&n.b[3]>a[1]-54)near.add(n)
 const obstacles=[],wallGround=[[0,-depth-.1],[width,-depth-.1],[width,.55],[0,.55]]
 let malformed=false
 for(const n of near){
  if(n.layer==='buildings'){
   const y=buildingMeasures(n)
   if(y.min<h+.10&&y.h>min-.1)obstacles.push(n.rr[0].map(local))
   projected(n,q=>{
    if(!q||!['x','y','z','w','h','d'].every(k=>Number.isFinite(q[k]))||q.w<=0||q.h<=0||q.d<=0||!Number.isFinite(q.yaw??0)){malformed=true;return}
    if(q.y+q.h/2<min||q.y-q.h/2>h)return
    const c=Math.cos(q.yaw||0),s=Math.sin(q.yaw||0)
    obstacles.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
     const u=i*q.w/2,d=j*q.d/2
     return local([q.x+u*c+d*s,q.z-u*s+d*c])
    }))
   })
  }else if(n.layer==='roads'&&!(n.f.tunnel&&n.f.tunnel!=='no')&&!(Number(n.f.layer)<0)){
   let clear=true
   const check=r=>{if(!separated(wallGround,r.map(local)))clear=false}
   for(const path of new Set([n.rr[0],n.profile?.points||n.streetPath||n.rr[0]])){
    let prev
    walkRoadSections(path,n.width+.28,(_,p,q)=>{if(prev)check([prev[0],prev[1],q,p]);prev=[p,q]})
   }
   for(const t of n.streetCorners??[])check(t)
   if(!clear)return
  }
 }
 if(malformed||obstacles.some(r=>!separated(wallGround,r)))return
 const count=Math.floor((width/2-radius-.4)/.2)
 for(let step=0;step<=count;step++)for(const skip of step?[step,-step]:[0]){
  const u=width/2+skip*.2,l=u-radius,r=u+radius
  const samples=[l-pad,u,r+pad].map(u=>findRoad(model,...toWorld(u,0),{radius:38,paved:true,elevation:0}))
  if(samples.some(s=>!s||s.road.id!==lane||s.road.f.highway!=='service'||/^(?:private|no|customers|destination|permit)$/.test(s.road.f.access)||
    s.road.f.bridge||s.road.f.tunnel||Math.abs(s.y)>.55||s.width!==3.5))continue
  const q=samples[1],lanes=samples.map(v=>local([v.x,v.z]))
  if(samples.some((v,i)=>Math.abs(v.dx*q.dz-v.dz*q.dx)>1e-6||lanes[i][1]<.75*v.dist||v.dist<v.width*.5+1))continue
  const pocket=[toWorld(l,-depth-.035),toWorld(r,-depth-.035)]
  if(!pocket.every(v=>p.every((a,i)=>sign*cross(a,p[(i+1)%p.length],v)>.012)))continue
  const sight=hull([[l-pad,-.027],[r+pad,-.027],...lanes.map(([u,d])=>[u,d+.08])])
  if(obstacles.some(v=>!separated(sight,v)))continue
  return {id:o.id,a,b,ux,uz,nx,nz,width,min,h,center:u,l,r,depth,road:lane,mode:'style-estimate',basis:'mapped-offset-side-estimate',sight}
 }
}
export function writeAshuliaSubsection(mesh,p,wall=swatch('concrete')){
 const rows=Array.from({length:3},(_,i)=>[p.min+(p.h-p.min)*(i+.28)/3,p.min+(p.h-p.min)*(i+.73)/3])
 const [l,r]=[p.l,p.r],yz=rows.flat(),L=p.min,H=p.h,W=p.width
 const point=(u,y,d=0)=>[u,y,d],pos=([u,y,d])=>[p.a[0]+p.ux*u+p.nx*d,y,p.a[1]+p.uz*u+p.nz*d]
 const front=[p.nx,0,p.nz],across=[p.ux,0,p.uz]
 function face(q,n,mat){
  const b=q.map(pos),u=b[1].map((v,i)=>v-b[0][i]),v=b[2].map((v,i)=>v-b[0][i])
  let N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  if(N.reduce((s,v,i)=>s+v*n[i],0)<0){N=N.map(v=>-v);q.reverse();b.reverse()}
  const D=Math.hypot(...N),ix=b.map((v,i)=>mesh.vert(...v,...N.map(k=>k/D),typeof mat==='number'?mat:swatch(mat),q[i][0],q[i][1],0,0))
  if(ix.length===4)mesh.quad(...ix);else mesh.i.push(...ix)
 }
 face([point(0,L),point(W,L),point(r,yz[0]),point(l,yz[0])],front,wall)
 face([point(l,yz.at(-1)),point(r,yz.at(-1)),point(W,H),point(0,H)],front,wall)
 for(const [u,v] of [[l,0],[r,W]]){
  const a=point(v,L)
  for(let y=1;y<yz.length;y++)face([a,point(u,yz[y-1]),point(u,yz[y])],front,wall)
  face([a,point(u,yz.at(-1)),point(v,H)],front,wall)
 }
 for(let i=0;i<rows.length;i++){
  const [B,T]=rows[i],A=point(l,B),R=point(r,B),S=point(r,T),D=point(l,T),s=.043,d=-p.depth
  const a=point(l+s,B+s,d),b=point(r-s,B+s,d),c=point(r-s,T-s,d),z=point(l+s,T-s,d)
  face([A,R,b,a],[0,1,0],'concrete')
  face([D,z,c,S],[0,-1,0],'plaster')
  face([A,a,z,D],across,'brick')
  face([R,S,c,b],across.map(v=>-v),'brick')
  face([a,b,c,z],front,'glass')
  if(i)face([point(l,rows[i-1][1]),point(r,rows[i-1][1]),R,A],front,wall)
 }
 return rows.length
}
export function ashuliaSubsectionWall(mesh,p,onApplied){
 if(!p)return mesh
 const t=Object.create(mesh)
 t.wall=(a,b,lo,hi,mat,...args)=>{
  if(a===p.a&&b===p.b&&lo===p.min&&hi===p.h){
   const start=mesh.i.length,openings=writeAshuliaSubsection(mesh,p,mat)
   onApplied?.({id:p.id,mode:p.mode,basis:p.basis,openings,triangles:(mesh.i.length-start)/3})
  }else mesh.wall(a,b,lo,hi,mat,...args)
 }
 return t
}
