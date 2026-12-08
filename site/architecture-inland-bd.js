import {buildingMeasures,polygonArea,swatch} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'
import earcut from './vendor/earcut.js'

const pins=new Map([
 ['w593598873',[3,[[-3816.8,-3114],[-3800.8,-3109.5],[-3795.7,-3127.6],[-3811.7,-3132.1]]]],
 ['w507890230',[0,[[-1254.4,2579.1],[-1245.7,2584.5],[-1229.3,2558.5],[-1238,2553.1]]]],
 ['w502253561',[0,[[-799,-1274.6],[-797.5,-1266.8],[-764.8,-1272.8],[-766.2,-1280.5]]]]
])
export const hasInlandEstimate=id=>pins.has(id)
export const inlandBasis='mapped-opaque-side-estimate'
const depth=.18,half=3.15,air=14,pad=.23,minimum=.18
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1]
const matches=(a,b)=>Array.isArray(a)&&a.length===4&&b.some((_,i)=>[1,-1].some(d=>a.every((p,j)=>same(p,b[(i+d*j+4)%4]))))
const rect=(l,d,r,f)=>[[l,d],[r,d],[r,f],[l,f]]
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])

function separation(a,b){
 let gap=-Infinity
 for(const r of [a,b])for(let i=0;i<r.length;i++){
  const p=r[i],q=r[(i+1)%r.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz)
  if(len<1e-8)continue
  const project=([x,z])=>((z-p[1])*dx-(x-p[0])*dz)/len
  const l=a.map(project),r0=b.map(project)
  gap=Math.max(gap,Math.min(...l)-Math.max(...r0),Math.min(...r0)-Math.max(...l))
 }
 return gap
}
function prism(q){
 const c=Math.cos(q.yaw??0),s=Math.sin(q.yaw??0)
 return rect(-q.w/2,-q.d/2,q.w/2,q.d/2).map(([u,d])=>[q.x+u*c+d*s,q.z-u*s+d*c])
}
const channelSize=(f)=>({river:11,canal:4,stream:2.2,drain:1,ditch:1}[f.kind]||2)
const overlap=(b,p)=>b&&b[0]<p[2]&&b[2]>p[0]&&b[1]<p[3]&&b[3]>p[1]
function roadGuard(n,check){
 if((n.f.tunnel&&n.f.tunnel!=='no')||Number(n.f.layer)<0)return
 for(const path of new Set([n.rr[0],n.profile?.points||n.streetPath||n.rr[0]])){
  let prev
  walkRoadSections(path,n.width+.28,(_,a,b)=>{if(prev)check([prev[0],prev[1],b,a]);prev=[a,b]})
 }
 for(const t of n.streetCorners??[])check(t)
}

export function inlandWallPlan(model,o,{context=false,shops,priorParts,projected}={}){
 const f=o?.f,r=o?.rr?.[0],pin=pins.get(o?.id)
 if(!pin||!context||priorParts!==0||!model?.grid||!Array.isArray(model.groups)||typeof projected!=='function'||shops?.length||
   f?.id!==o.id||f.osmId!==o.id||f.type!=='yes'||f.name||f.heightSource!=='type-estimate'||f.heightReview||
   f.amenity||f.shop||f.office||f.man_made||f.leisure||f.part||o.art?.photoPlaced||o.art?.reference||o.art?.retailBuilding||
   o.rr?.length!==1||!matches(r,pin[1])||!matches(f.pts,pin[1]))return
 const s=pin[1][pin[0]],t=pin[1][(pin[0]+1)%4],j=r.findIndex((a,i)=>{
  const b=r[(i+1)%4]
  return same(a,s)&&same(b,t)||same(a,t)&&same(b,s)
 })
 if(j<0)return
 const a=r[j],b=r[(j+1)%4],width=Math.hypot(b[0]-a[0],b[1]-a[1])
 const sign=Math.sign(polygonArea(r)),ux=(b[0]-a[0])/width,uz=(b[1]-a[1])/width,nx=sign*uz,nz=-sign*ux
 const {min,h,levels}=buildingMeasures(o)
 if(min!==0||h!==9.3||levels!==3||width<2*half+1.50||
   r.some((q,i)=>sign*cross(q,r[(i+1)%r.length],r[(i+2)%r.length])<=.045))return
 const pos=(u,d)=>[a[0]+ux*u+nx*d,a[1]+uz*u+nz*d]
 const loc=([x,z])=>[(x-a[0])*ux+(z-a[1])*uz,(x-a[0])*nx+(z-a[1])*nz]
 const l=width/2-half,r0=width/2+half,probe=rect(l-pad,-depth-.06,r0+pad,air)
 if(![pos(l,-depth-.06),pos(r0,-depth-.06)].every(q=>r.every((p,i)=>sign*cross(p,r[(i+1)%4],q)>.025)))return
 const band=probe.map(([u,d])=>pos(u,d)),xs=band.map(q=>q[0]),zs=band.map(q=>q[1])
 const bbox=[Math.min(...xs)-65,Math.min(...zs)-65,Math.max(...xs)+65,Math.max(...zs)+65],nearby=new Set()
 for(let x=Math.floor(bbox[0]/512);x<=Math.floor(bbox[2]/512);x++)
  for(let z=Math.floor(bbox[1]/512);z<=Math.floor(bbox[3]/512);z++)
   for(const n of model.grid.get(x+','+z)??[])if(n!==o&&overlap(n.b,bbox))nearby.add(n)
 let visibility=Infinity,clearance=Infinity,waterClearance=Infinity,malformed=false
 const check=(r,layer)=>{
  if(r.length<3||!r.every(point)){malformed=true;return}
  const measured=separation(probe,r.map(loc))
  visibility=Math.min(visibility,measured)
  if(layer==='road')clearance=Math.min(clearance,measured)
  if(layer==='water')waterClearance=Math.min(waterClearance,measured)
 }
 for(const n of nearby){
  if(n.layer==='roads')roadGuard(n,p=>check(p,'road'))
  else if(n.layer==='buildings'){
   const y=buildingMeasures(n)
   if(y.min<h+.15&&y.h>-.15)check(n.rr[0])
   projected(n,q=>{
    if(!q||!['x','y','z','w','d','h'].every(k=>Number.isFinite(q[k]))||q.w<=0||q.d<=0||q.h<=0||
      !Number.isFinite(q.yaw??0)){malformed=true;return}
    if(q.y-q.h/2<h+.15&&q.y+q.h/2>-.15)check(prism(q))
   })
  }
 }
 for(const g of model.groups)if((g.layer==='channels'||g.layer==='water')&&overlap(g.b,bbox))for(const n of g.features)if(overlap(n.b,bbox)){
  if(n.layer==='channels'){
   let prev
   walkRoadSections(n.rr[0],channelSize(n.f)+.28,(_,a,b)=>{if(prev)check([prev[0],prev[1],b,a],'water');prev=[a,b]})
  }else{
   const p=n.rr.flat(1),holes=[]
   for(const r of n.rr.slice(0,-1))holes.push((holes.at(-1)??0)+r.length)
   const ix=earcut(p.flat(),holes)
   for(let i=0;i<ix.length;i+=3)check([p[ix[i]],p[ix[i+1]],p[ix[i+2]]],'water')
  }
 }
 if(malformed||visibility<=minimum)return
 return {id:o.id,a,b,width,ux,uz,nx,nz,min,h,l,r:r0,depth,air,visibility,clearance,waterClearance,
  mode:'style-estimate',basis:inlandBasis}
}
export function writeInlandWall(mesh,p,mat,kind=13,floor=3.1){
 const L=p.min,H=p.h,W=p.width,{l,r}=p
 const y=Array.from({length:3},(_,i)=>[L+1.78+floor*i,L+2.12+floor*i]).flat()
 const pos=([u,h,d])=>[p.a[0]+u*p.ux+d*p.nx,h,p.a[1]+u*p.uz+d*p.nz]
 const f=(u,h,d=0)=>[u,h,d],n=[p.nx,0,p.nz],u=[p.ux,0,p.uz]
 function face(row,aim,material,base=false){
  const v=row.map(pos),a=v[1].map((x,i)=>x-v[0][i]),b=v[2].map((x,i)=>x-v[0][i])
  let c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const dir=c.reduce((s,x,i)=>s+x*aim[i],0)<0?-1:1,mag=Math.hypot(...c)
  if(dir===-1){row.reverse();v.reverse()}
  c=base?n:c.map(x=>x*dir/mag)
  const ids=v.map((q,i)=>mesh.vert(...q,...c,material,row[i][0],row[i][1],base?kind:0,base?floor:0))
  if(ids.length===4)mesh.quad(...ids);else mesh.i.push(...ids)
 }
 const wall=(...q)=>face(q,n,mat,true)
 wall(f(0,L),f(W,L),f(r,y[0]),f(l,y[0]))
 wall(f(l,y.at(-1)),f(r,y.at(-1)),f(W,H),f(0,H))
 for(const [inner,outer] of [[l,0],[r,W]]){
  for(let i=1;i<y.length;i++)wall(f(outer,L),f(inner,y[i-1]),f(inner,y[i]))
  wall(f(outer,L),f(inner,y.at(-1)),f(outer,H))
 }
 for(let i=0;i<3;i++){
  const [lo,hi]=y.slice(i*2,i*2+2),A=f(l,lo),B=f(r,lo),C=f(r,hi),D=f(l,hi),d=-p.depth,s=.052
  const a=f(l+s,lo+s,d),b=f(r-s,lo+s,d),c=f(r-s,hi-s,d),e=f(l+s,hi-s,d)
  face([A,B,b,a],[0,1,0],swatch('stone'))
  face([D,e,c,C],[0,-1,0],swatch('plaster'))
  face([A,a,e,D],u,swatch('brick'))
  face([B,C,c,b],u.map(k=>-k),swatch('brick'))
  face([a,b,c,e],n,swatch(i===1?'terracotta':'brick'))
  if(i)wall(f(l,y[i*2-1]),f(r,y[i*2-1]),B,A)
 }
}
export function inlandWallMesh(mesh,p,onApplied){
 if(!p)return mesh
 const target=Object.create(mesh)
 target.wall=(a,b,lo,hi,mat,...args)=>{
  if(a===p.a&&b===p.b&&lo===p.min&&hi===p.h){
   const before=mesh.i.length
   writeInlandWall(mesh,p,mat,...args)
   onApplied?.({id:p.id,mode:p.mode,basis:p.basis,openings:0,recessedPanels:3,triangles:(mesh.i.length-before)/3})
  }else mesh.wall(a,b,lo,hi,mat,...args)
 }
 return target
}
