import {buildingMeasures,polygonArea,roadY,swatch} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'
import {matchesSector18Community} from './landmarks/sector18-community.js'

const id='w988076683',roadId='w1387959664:12848432164:12848432163'
const endA=[-2325.3,-923.3],endB=[-2289.2,-927.6],depth=.24
const close=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.065
export const sector18FlatBasis='mapped-envelope-estimate'
function clip(p,l,d,r,u){
 for(const [i,b,k] of [[0,l,1],[1,d,1],[0,r,-1],[1,u,-1]]){
  const out=[]
  for(let j=0;j<p.length;j++){
   const a=p[j],c=p[(j+1)%p.length],av=(a[i]-b)*k,cv=(c[i]-b)*k
   if((av<0)!==(cv<0)){const t=av/(av-cv);out.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t])}
   if(cv>=0)out.push(c)
  }
  p=out
 }
 return p
}
const area=p=>Math.abs(polygonArea(p))
export function sector18FlatPlan(model,o,{context=false,priorParts,shops}={}){
 const f=o?.f,p=o?.rr?.[0],road=model?.registry?.get('roads:'+roadId)
 if(!context||priorParts!==0||shops?.length||!model?.grid||o?.id!==id||!matchesSector18Community(f)||
    !p||o.rr.length!==1||!matchesSector18Community({...f,pts:p})||f.heightSource!=='type-estimate'||o.art?.photoPlaced||o.art?.reference||o.art?.retailBuilding||
    !road||road.f.highway!=='residential'||road.f.surface!=='asphalt'||road.f.access==='private'||road.f.bridge||road.f.tunnel||
    Math.abs(roadY(road.f))>.6||road.width!==6.4)return
 const i=p.findIndex((a,j)=>{const b=p[(j+1)%p.length];return close(a,endA)&&close(b,endB)||close(a,endB)&&close(b,endA)})
 if(i<0)return
 const a=p[i],b=p[(i+1)%p.length],width=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/width,uz=(b[1]-a[1])/width
 const sign=Math.sign(polygonArea(p)),nx=sign*uz,nz=-sign*ux,{min,h,levels}=buildingMeasures(o)
 if(h!==9.3||min!==0||levels!==3||width<36.2||width>36.5||nz<.98)return
 const local=([x,z])=>[(x-a[0])*ux+(z-a[1])*uz,(x-a[0])*nx+(z-a[1])*nz]
 const point=(u,d)=>[a[0]+u*ux+d*nx,a[1]+u*uz+d*nz]
 if(Math.abs(area(clip(p.map(local),1.25,-depth, width-1.25,0))-(width-2.5)*depth)>1e-6)return
 const band=[point(-1,-1),point(width+1,-1),point(width+1,20),point(-1,20)]
 const xs=band.map(v=>v[0]),zs=band.map(v=>v[1]),nearby=new Set()
 for(let x=Math.floor(Math.min(...xs)/512);x<=Math.floor(Math.max(...xs)/512);x++)
  for(let z=Math.floor(Math.min(...zs)/512);z<=Math.floor(Math.max(...zs)/512);z++)
   for(const n of model.grid.get(x+','+z)??[])if(n!==o)nearby.add(n)
 let streetClearance=Infinity,far=-Infinity
 const covered=[]
 for(const n of nearby)if(n.layer==='roads'&&!(n.f.tunnel&&n.f.tunnel!=='no')&&!(Number(n.f.layer)<0)){
  const consider=(q,street=false)=>{
   const poly=clip(q.map(local),0,-.40,width,19)
   if(area(poly)<1e-8)return
   streetClearance=Math.min(streetClearance,...poly.map(v=>v[1]))
   if(street){
    covered.push([Math.min(...poly.map(v=>v[0])),Math.max(...poly.map(v=>v[0]))])
    far=Math.max(far,...poly.map(v=>v[1]))
   }
  }
  for(const path of new Set([n.rr[0],n.profile?.points||n.streetPath||n.rr[0]])){
   let old
   walkRoadSections(path,n.width+.28,(_,c,d)=>{if(old)consider([old[0],old[1],d,c],n===road&&path===(n.streetPath||n.rr[0]));old=[c,d]})
  }
  for(const q of n.streetCorners??[])consider(q)
 }
 if(streetClearance<.65||!Number.isFinite(far)||far>=18)return
 let at=0
 for(const [l,r] of covered.sort((a,b)=>a[0]-b[0])){if(l>at+1e-7)return;at=Math.max(at,r)}
 if(at<width-1e-7)return
 for(const n of nearby)if(n.layer==='buildings'&&n.rr[0]&&area(clip(n.rr[0].map(local),-.22,-.30,width+.22,far+.10))>1e-7)return
 return {id,a,b,min,h,width,ux,uz,nx,nz,road:roadId,streetClearance,frontageBand:far,depth,mode:'style-estimate',basis:sector18FlatBasis}
}
export function writeSector18Flat(mesh,p){
 const rows=[],bays=7,margin=1.5,pitch=(p.width-2*margin)/bays,row=(p.h-p.min-.94)/3
 for(let y=0;y<3;y++)for(let x=0;x<bays;x++){
  const low=p.min+.52+y*row,left=margin+x*pitch+.21,right=margin+(x+1)*pitch-.21
  rows.push([left,low+.11,right,low+row-.15,y===0?'glass':(x+2*y)%4===0?'terracotta':'brick'])
 }
 const xs=[1.25,...rows.slice(0,bays).flatMap(([l,,r])=>[l,r]),p.width-1.25]
 const ys=[p.min+.38,...rows.filter((_,i)=>i%bays===0).flatMap(([,b,,t])=>[b,t]),p.h-.25]
 const face=[p.nx,0,p.nz],across=[p.ux,0,p.uz],back=across.map(n=>-n)
 const pos=([u,y,d])=>[p.a[0]+p.ux*u+p.nx*d,y,p.a[1]+p.uz*u+p.nz*d]
 const vert=(pt,n,mat)=>mesh.vert(...pos(pt),...n,swatch(mat),pt[0],pt[1],0,0)
 const forward=(a,b,c,n)=>{
  const A=pos(a),B=pos(b).map((v,i)=>v-A[i]),C=pos(c).map((v,i)=>v-A[i])
  return (B[1]*C[2]-B[2]*C[1])*n[0]+(B[2]*C[0]-B[0]*C[2])*n[1]+(B[0]*C[1]-B[1]*C[0])*n[2]>0
 }
 function quad(q,n,mat){
  if(!forward(q[0],q[1],q[2],n))q.reverse()
  mesh.quad(...q.map(t=>vert(t,n,mat)))
 }
 const front=new Map(),F=(u,y)=>[u,y,0]
 const index=p=>{
  const key=p.join(',')
  if(!front.has(key))front.set(key,vert(p,face,'concrete'))
  return front.get(key)
 }
 function tri(a,b,c){
  if(!forward(a,b,c,face))[b,c]=[c,b]
  mesh.i.push(index(a),index(b),index(c))
 }
 for(let x=0;x<xs.length-1;x++)for(let y=0;y<ys.length-1;y++){
  if(x%2&&y%2)continue
  const a=F(xs[x],ys[y]),b=F(xs[x+1],ys[y]),c=F(xs[x+1],ys[y+1]),d=F(xs[x],ys[y+1])
  tri(a,b,c);tri(a,c,d)
 }
 const A=F(0,p.min),B=F(p.width,p.min),C=F(p.width,p.h),D=F(0,p.h)
 function strip(a,b,inner){
  const q=[b,...inner.reverse()]
  for(let i=0;i<q.length-1;i++)tri(a,q[i],q[i+1])
 }
 strip(A,B,xs.map(x=>F(x,ys[0])))
 strip(B,C,ys.map(y=>F(xs.at(-1),y)))
 strip(C,D,xs.toReversed().map(x=>F(x,ys.at(-1))))
 strip(D,A,ys.toReversed().map(y=>F(xs[0],y)))
 for(const [l,b,r,t,mat] of rows){
  const A=[l,b,0],B=[r,b,0],C=[r,t,0],D=[l,t,0],q=.044
  const a=[l+q,b+q,-p.depth],b1=[r-q,b+q,-p.depth],c=[r-q,t-q,-p.depth],d=[l+q,t-q,-p.depth]
  const normal=(pts)=>{
   const [a,b,c]=pts.map(pos),u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i])
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n)
   return n.map(v=>v/len)
  }
  const bevel=(points,n,mat)=>{
   const N=normal(points)
   quad(points,N.reduce((d,x,i)=>d+x*n[i],0)<0?N.map(v=>-v):N,mat)
  }
  bevel([A,B,b1,a],[0,1,0],'stone')
  bevel([D,d,c,C],[0,-1,0],'white')
  bevel([A,a,d,D],across,'white')
  bevel([B,C,c,b1],back,'white')
  quad([a,b1,c,d],face,mat)
 }
 return {openings:rows.filter(r=>r[4]==='glass').length,recessedPanels:rows.filter(r=>r[4]!=='glass').length}
}
export function sector18FlatWall(mesh,plan,onApplied){
 if(!plan)return mesh
 const wrapper=Object.create(mesh)
 wrapper.wall=(a,b,lo,hi,mat,...args)=>{
  if(a===plan.a&&b===plan.b&&lo===plan.min&&hi===plan.h){
   const start=mesh.i.length,counts=writeSector18Flat(mesh,plan)
   onApplied?.({id:plan.id,mode:plan.mode,basis:plan.basis,...counts,triangles:(mesh.i.length-start)/3})
  }else mesh.wall(a,b,lo,hi,mat,...args)
 }
 return wrapper
}
