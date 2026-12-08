import {buildingMeasures,polygonArea} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'
import earcut from './vendor/earcut.js'

export const concaveNorthId='w502253562'
export const concaveNorthBasis='mapped-concave-side-estimate'
const source=[[-849.5,-1323.6],[-826.4,-1316.4],[-777.5,-1324],[-780.4,-1344.3],[-822.2,-1336.7],[-844.4,-1342.1]]
const depth=.18,half=4.8,air=14,pad=.23,tolerance=.18
const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const exact=(a,b)=>pair(a)&&a[0]===b[0]&&a[1]===b[1]
const matches=r=>Array.isArray(r)&&r.length===source.length&&source.some((_,i)=>[1,-1].some(d=>r.every((p,j)=>exact(p,source[(i+d*j+6)%6]))))
const overlap=(b,c)=>b&&b[0]<=c[2]&&b[2]>=c[0]&&b[1]<=c[3]&&b[3]>=c[1]
const rect=(l,d,r,f)=>[[l,d],[r,d],[r,f],[l,f]]

function triangles(rings,visit){
 const flat=rings.flat(1),starts=[]
 for(const r of rings.slice(0,-1))starts.push((starts.at(-1)??0)+r.length)
 const i=earcut(flat.flat(),starts)
 for(let j=0;j<i.length;j+=3)visit([flat[i[j]],flat[i[j+1]],flat[i[j+2]]])
 return i.length>0
}
function clipped(r,l,d,u,f){
 for(const [i,b,k] of [[0,l,1],[1,d,1],[0,u,-1],[1,f,-1]]){
  const next=[]
  for(let j=0;j<r.length;j++){
   const a=r[j],q=r[(j+1)%r.length],x=(a[i]-b)*k,y=(q[i]-b)*k
   if((x<0)!==(y<0)){const t=x/(x-y);next.push([a[0]+(q[0]-a[0])*t,a[1]+(q[1]-a[1])*t])}
   if(y>=0)next.push(q)
  }
  r=next
 }
 return Math.abs(polygonArea(r))
}
function sep(a,b){
 let gap=-Infinity
 for(const r of [a,b])for(let i=0;i<r.length;i++){
  const p=r[i],q=r[(i+1)%r.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz)
  if(len<1e-8)continue
  const dot=([x,z])=>((z-p[1])*dx-(x-p[0])*dz)/len
  const l=a.map(dot),h=b.map(dot)
  gap=Math.max(gap,Math.min(...l)-Math.max(...h),Math.min(...h)-Math.max(...l))
 }
 return gap
}
function ribbon(path,w,visit){
 let prev
 walkRoadSections(path,w,(_,a,b)=>{if(prev)visit([prev[0],prev[1],b,a]);prev=[a,b]})
}
function box(q){
 const c=Math.cos(q.yaw??0),s=Math.sin(q.yaw??0)
 return rect(-q.w/2,-q.d/2,q.w/2,q.d/2).map(([u,d])=>[q.x+u*c+d*s,q.z-u*s+d*c])
}

export function concaveNorthPlan(model,o,{context=false,shops,priorParts,projected}={}){
 const f=o?.f,r=o?.rr?.[0]
 if(!context||priorParts!==0||shops?.length||typeof projected!=='function'||!model?.grid||!Array.isArray(model.groups)||
   o?.id!==concaveNorthId||f?.id!==o.id||f.osmId!==o.id||f.type!=='yes'||f.name||f.heightSource!=='type-estimate'||
   f.heightReview||f.amenity||f.shop||f.office||f.leisure||f.man_made||f.part||o.art?.photoPlaced||o.art?.reference||
   o.art?.retailBuilding||o.rr?.length!==1||!matches(r)||!matches(f.pts))return
 const k=r.findIndex((a,k)=>{
  const b=r[(k+1)%6],s=source[1],t=source[2]
  return exact(a,s)&&exact(b,t)||exact(a,t)&&exact(b,s)
 })
 if(k<0)return
 const a=r[k],b=r[(k+1)%6],width=Math.hypot(b[0]-a[0],b[1]-a[1]),sign=Math.sign(polygonArea(r))
 const ux=(b[0]-a[0])/width,uz=(b[1]-a[1])/width,nx=sign*uz,nz=-sign*ux,{min,h,levels}=buildingMeasures(o)
 if(width<49.48||width>49.50||nz<.98||h!==9.3||min!==0||levels!==3)return
 const loc=([x,z])=>[(x-a[0])*ux+(z-a[1])*uz,(x-a[0])*nx+(z-a[1])*nz]
 const pos=(u,d)=>[a[0]+ux*u+nx*d,a[1]+uz*u+nz*d]
 const l=width/2-half,u=width/2+half,back=depth+.10,probe=rect(l-pad,-back,u+pad,air)
 const local=r.map(loc),pocketArea=(u-l+2*pad)*back
 let inside=0,outside=0
 if(!triangles([local],t=>{
  inside+=clipped(t,l-pad,-back,u+pad,0)
  outside+=clipped(t,l-pad,0,u+pad,air)
 })||Math.abs(inside-pocketArea)>1e-8||outside>1e-8)return
 const corners=probe.map(([u,d])=>pos(u,d)),x=corners.map(v=>v[0]),z=corners.map(v=>v[1])
 const bounds=[Math.min(...x)-65,Math.min(...z)-65,Math.max(...x)+65,Math.max(...z)+65],near=new Set()
 for(let i=Math.floor(bounds[0]/512);i<=Math.floor(bounds[2]/512);i++)
  for(let j=Math.floor(bounds[1]/512);j<=Math.floor(bounds[3]/512);j++)
   for(const n of model.grid.get(i+','+j)??[])if(n!==o&&overlap(n.b,bounds))near.add(n)
 const margins={road:Infinity,building:Infinity,water:Infinity},limited={}
 let invalid=false
 const test=(r,kind,id)=>{
  if(!Array.isArray(r)||r.length<3||!r.every(pair)){invalid=true;return}
  const margin=sep(probe,r.map(loc))
  if(margin<margins[kind]){margins[kind]=margin;limited[kind]=id}
 }
 for(const n of near)if(n.layer==='roads'){
  if(n.f.tunnel&&n.f.tunnel!=='no'||Number(n.f.layer)<0)continue
  const visit=r=>test(r,'road',n.id)
  for(const path of new Set([n.rr[0],n.profile?.points||n.streetPath||n.rr[0]]))ribbon(path,n.width+.28,visit)
  for(const t of n.streetCorners??[])visit(t)
 }else if(n.layer==='buildings'){
  const y=buildingMeasures(n)
  if(y.min<h+.15&&y.h>-.15)test(n.rr[0],'building',n.id)
  projected(n,q=>{
   if(!q||!['x','y','z','w','d','h'].every(k=>Number.isFinite(q[k]))||q.w<=0||q.d<=0||q.h<=0||
      !Number.isFinite(q.yaw??0)){invalid=true;return}
   if(q.y-q.h/2<h+.15&&q.y+q.h/2>-.15)test(box(q),'building',n.id)
  })
 }
 for(const g of model.groups)if((g.layer==='channels'||g.layer==='water')&&overlap(g.b,bounds))for(const n of g.features)if(overlap(n.b,bounds)){
  const visit=r=>test(r,'water',n.id)
  if(n.layer==='water'){
   if(!triangles(n.rr,visit))invalid=true
  }else ribbon(n.rr[0],({river:11,canal:4,stream:2.2,drain:1,ditch:1}[n.f.kind]||2)+.28,visit)
 }
 if(invalid||!(Math.min(...Object.values(margins))>tolerance))return
 return {id:o.id,a,b,width,ux,uz,nx,nz,min,h,l,r:u,depth,air,margins,limited,mode:'style-estimate',basis:concaveNorthBasis}
}
