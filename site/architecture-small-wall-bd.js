import {buildingMeasures,findRoad,polygonArea,swatch} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'

const sites={
 w1420796802:{ring:[[-1100.5,-3053.4],[-1096.4,-3053],[-1096.1,-3055.7],[-1100.3,-3056.1]],road:'w456169099:4524438723:4524438722',front:.38,half:.61},
 w587809874:{ring:[[-4067.8,452.1],[-4061.4,452],[-4061.5,442.9],[-4067.9,442.9]],front:2.0,half:.67},
 w593266715:{ring:[[-3588.5,1759.4],[-3583.8,1759.3],[-3583.9,1755.1],[-3588.6,1755.2]],front:2.0,half:.67},
 w593266708:{ring:[[-3556.2,1860.3],[-3552.8,1860.2],[-3552.9,1854.9],[-3556.3,1855]],front:2.0,half:.67},
 w988163008:{ring:[[-1188.3,-518.6],[-1188.1,-512],[-1182.7,-512.2],[-1183,-518.8]],front:2.0,half:.67},
 w1127331071:{ring:[[-1099.9,494.7],[-1103,476.5],[-1091.7,474.6],[-1088.6,492.8]],front:2.0,half:.67}
}
export const hasSmallWallEstimate=id=>Object.hasOwn(sites,id)
function cut(p,fn){
 const r=[]
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[j],b=p[i],x=fn(a),y=fn(b)
  if((x<0)!==(y<0)){const t=x/(x-y);r.push(a.map((v,k)=>v+t*(b[k]-v)))}
  if(y>=0)r.push(b)
 }return r
}
const overlap=(p,half,front,depth)=>Math.abs(polygonArea(cut(cut(cut(cut(p,q=>q[0]+half),q=>half-q[0]),q=>q[1]+depth),q=>front-q[1])))

export function smallWallEstimate(model,o,{context=false,shops,priorParts}={}){
 const site=hasSmallWallEstimate(o?.id)?sites[o.id]:null,f=o?.f,p=o?.rr?.[0]
 if(!context||priorParts!==0||!site||!p||!model?.grid||!Array.isArray(model.groups)||f?.type!=='yes'||f.name||f.amenity||f.shop||f.office||f.part||f['building:part']||f.tourism||f.leisure||f.landmark||f.man_made||f.heightReview||
    o.art?.reference||o.art?.photoPlaced||o.art?.retailBuilding||shops?.length||o.rr.length!==1||p.length!==4||!p.every((q,j)=>q[0]===site.ring[j][0]&&q[1]===site.ring[j][1]))return null
 const {min,h}=buildingMeasures(o)
 if(min!==0||h!==9.3||f.heightSource!=='type-estimate'||f.levels!=null)return null
 const [a,b]=p,dx=b[0]-a[0],dz=b[1]-a[1],sign=Math.sign(polygonArea(p)),width=Math.hypot(dx,dz)
 const ux=dx/width,uz=dz/width,nx=uz*sign,nz=-ux*sign,x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5,depth=.12,half=site.half
 const near=([px,pz])=>[(px-x)*ux+(pz-z)*uz,(px-x)*nx+(pz-z)*nz]
 const vertex=(u,v)=>[x+u*ux-v*nx,z+u*uz-v*nz]
 if(![-half,half].map(u=>vertex(u,depth+.03)).every(v=>p.every((q,i)=>{
  const k=p[(i+1)%p.length];return sign*((k[0]-q[0])*(v[1]-q[1])-(k[1]-q[1])*(v[0]-q[0]))>.01
 })))return null
 if(site.road)for(const u of [-half,0,half]){
  const q=vertex(u,0),r=findRoad(model,...q,{radius:9,paved:true,elevation:0})
  if(!r||r.road.id!==site.road||Math.abs(r.y)>.50||r.road.f.access==='private'||r.road.f.surface!=='paved'||r.width!==6.4||
    (r.x-q[0])*nx+(r.z-q[1])*nz<r.width*.5+.48)return null
 }
 const inside=(r)=>overlap(r.map(near),half+.10,site.front,depth+.03),nearby=new Set()
 for(let i=Math.floor((x-70)/512);i<=Math.floor((x+70)/512);i++)for(let j=Math.floor((z-70)/512);j<=Math.floor((z+70)/512);j++)for(const q of model.grid.get(i+','+j)||[])nearby.add(q)
 for(const g of model.groups)if(g.layer==='water'&&g.b[0]<x+5&&g.b[2]>x-5&&g.b[1]<z+5&&g.b[3]>z-5)for(const q of g.features)nearby.add(q)
 for(const q of nearby){
  if(q===o)continue
  if(q.layer==='buildings'||q.layer==='water'){
   if(q.b[0]>x+5||q.b[2]<x-5||q.b[1]>z+5||q.b[3]<z-5)continue
   if(inside(q.rr[0])-q.rr.slice(1).reduce((s,r)=>s+inside(r),0)>1e-8)return null
  }
  if(q.layer==='roads'&&!(q.f.tunnel&&q.f.tunnel!=='no')&&!(Number(q.f.layer)<0)){
   const pad=(q.width+.36)*.5/.52+4
   if(q.b[0]>x+pad||q.b[2]<x-pad||q.b[1]>z+pad||q.b[3]<z-pad)continue
   let hit=q.streetCorners?.some(r=>inside(r)>1e-8)
   for(const path of new Set([q.rr[0],q.profile?.points||q.streetPath||q.rr[0]])){
    let prev
    walkRoadSections(path,q.width+.36,(_,a,b)=>{if(prev&&(inside([prev[0],prev[1],b])>1e-8||inside([prev[0],b,a])>1e-8))hit=true;prev=[a,b]})
   }
   if(hit)return null
  }
 }
 return {id:o.id,a,b,width,x,z,ux,uz,nx,nz,half,depth,min,h,front:site.front,road:site.road??null,mode:'style-estimate'}
}

function patch(mesh,s,mat,kind,misc){
 const {x,z,width,ux,uz,nx,nz,half,depth,min,h}=s,outer=[[-width/2,min,0],[width/2,min,0],[width/2,h,0],[-width/2,h,0]]
 const front=[[-half,min+1.11,0],[half,min+1.11,0],[half,min+2.04,0],[-half,min+2.04,0]]
 const back=front.map(([u,v],i)=>[u+(i===0||i===3?.045:-.045),v+(i<2?.030:-.030),depth])
 function face(p,aim,material,tag=0,k=0){
  const v=p.map(([u,y,d])=>[x+u*ux-d*nx,y,z+u*uz-d*nz]),[a,b,c]=v
  const A=b.map((q,i)=>q-a[i]),B=c.map((q,i)=>q-a[i]),n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]]
  if(n.reduce((sum,q,i)=>sum+q*aim[i],0)<0){v.reverse();p.reverse();for(let i=0;i<3;i++)n[i]=-n[i]}
  const len=Math.hypot(...n)
  const ix=v.map((q,i)=>mesh.vert(...q,...n.map(v=>v/len),material,p[i][0]+width/2,q[1],tag,k))
  mesh.quad(...ix)
 }
 const outward=[nx,0,nz],toward=[[0,1,0],[-ux,0,-uz],[0,-1,0],[ux,0,uz]]
 for(let i=0;i<4;i++){
  const j=(i+1)%4
  face([outer[i],outer[j],front[j],front[i]],outward,mat,kind,misc)
  face([front[i],front[j],back[j],back[i]],toward[i],swatch(i%2?'brick':'concrete'))
 }
 face(back,outward,swatch('brick'))
}

export function smallWallMesh(mesh,plan,onApplied){
 if(!plan)return mesh
 const proxy=Object.create(mesh);let done=false
 proxy.wall=(a,b,lo,hi,mat,...rest)=>{
  if(done||a!==plan.a||b!==plan.b||lo!==plan.min||hi!==plan.h)return mesh.wall(a,b,lo,hi,mat,...rest)
  const start=mesh.i.length
  patch(mesh,plan,mat,rest[0]??0,rest[1]??0);done=true
  onApplied?.({id:plan.id,mode:plan.mode,openings:0,panels:1,triangles:(mesh.i.length-start)/3})
 }
 return proxy
}
