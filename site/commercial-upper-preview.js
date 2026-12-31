import {buildingMeasures,findRoad,polygonArea} from './render-geometry.js'
import {writeInsetWall} from './architecture-inset-bd.js'

const arterial=(o,y)=>Math.abs(y)<=.25&&/^(?:primary|secondary|tertiary)$/.test(o.f.highway)&&!!o.f.name&&(!o.f.access||/^(?:yes|permissive|designated)$/.test(o.f.access))&&!o.f.bridge&&!o.f.tunnel

function inside(p,r){
 let hit=false
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const a=r[j],b=r[i]
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))hit=!hit
 }
 return hit
}

export function commercialUpperPlan(model,o,shops,priorParts,separate){
 const f=o.f,r=o.rr[0]
 if(f.type!=='commercial'||!/^w\d+$/.test(o.id)||o.rr.length!==1||r.length<3||r.length>12||o.area<100||o.area>900||
    f.name||f.amenity||f.office||f.leisure||f.tourism||f.shop||f.man_made||f.part||f['building:part']||f.landmark||f.heightReview||
    o.gameFootprintEstimate||o.art?.photoPlaced||o.art?.reference||o.art?.retailBuilding||shops?.length||priorParts)return null
 const {min,h,levels}=buildingMeasures(o),height=h-min,sign=Math.sign(polygonArea(r))
 if(!sign||min>.1||levels<2||levels>5||height/levels<2.2||height/levels>4.7)return null
 let best=null
 for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz)
  if(width<9||width>28)continue
  const ux=dx/width,uz=dz/width,nx=sign*uz,nz=-sign*ux,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
  const bay=2.85,half=.855,depth=.22
  const offset=(Math.round(width/(2*bay)-.48)+.48)*bay-width/2
  const cx=x+offset*ux,cz=z+offset*uz
  const at=(u,d)=>[cx+u*ux-d*nx,cz+u*uz-d*nz]
  const strip=[at(-half-.025,.025),at(half+.025,.025),at(half+.025,depth+.06),at(-half-.025,depth+.06)]
  if(!strip.every(p=>inside(p,r))||!r.every((p,j)=>j===i||separate(strip,[p,r[(j+1)%r.length]])))continue
  const q=findRoad(model,cx,cz,{radius:25,paved:true,elevation:0,accept:arterial})
  if(!q)continue
  const rx=q.x-cx,rz=q.z-cz,front=rx*nx+rz*nz
  if(front<q.width*.5+2.5||front<.83*q.dist)continue
  const ratio=1-q.width*.5/q.dist,left=at(-half-.09,-.02),right=at(half+.09,-.02)
  const approach=[left,right,[right[0]+rx*ratio,right[1]+rz*ratio],[left[0]+rx*ratio,left[1]+rz*ratio]]
  if(!separate(approach,r))continue
  const xs=approach.map(p=>p[0]),zs=approach.map(p=>p[1])
  const l=Math.min(...xs)-.005,bottom=Math.min(...zs)-.005,e=Math.max(...xs)+.005,top=Math.max(...zs)+.005
  const seen=new Set()
  let blocked=false
  for(let k=Math.floor(l/512);k<=Math.floor(e/512)&&!blocked;k++)for(let j=Math.floor(bottom/512);j<=Math.floor(top/512)&&!blocked;j++)
   for(const v of model.grid.get(k+','+j)||[]){
    if(v===o||v.layer!=='buildings'||seen.has(v)||v.b[0]>e||v.b[2]<l||v.b[1]>top||v.b[3]<bottom)continue
    seen.add(v)
    if(!separate(approach,v.rr[0])){blocked=true;break}
   }
  if(blocked)continue
  const score=q.dist*.16+Math.abs(width-6)*.09+(1-front/q.dist)*2
  if(!best||score<best.score-1e-9||Math.abs(score-best.score)<=1e-9&&(cx<best.x||cx===best.x&&cz<best.z))
   best={id:o.id,a,b,min,h,levels,x:cx,z:cz,ux,uz,nx,nz,width,half,depth,offset,score,firstFloor:1,road:q.road.id}
 }
 return best
}

export function commercialUpperMesh(mesh,plan,frameOpenings,onApplied){
 const target=Object.create(mesh)
 target.wall=(a,b,lo,hi,mat,kind,misc,out)=>{
  if(a!==plan.a||b!==plan.b||lo!==plan.min||hi!==plan.h||kind!==11)return mesh.wall(a,b,lo,hi,mat,kind,misc,out)
  const start=mesh.i.length,ground=lo+(hi-lo)/plan.levels
  mesh.wall(a,b,lo,ground,mat,kind,misc,out)
  const uv=Object.create(mesh)
  uv.vert=(x,y,z,nx,ny,nz,m,u,v,k,f)=>{
   if(m===mat&&Math.abs(ny)<1e-7&&nx*plan.nx+nz*plan.nz>.999999&&Math.abs((x-a[0])*plan.nx+(z-a[1])*plan.nz)<1e-8)
    return mesh.vert(x,y,z,nx,ny,nz,m,(x-a[0])*plan.ux+(z-a[1])*plan.uz,y,kind,misc)
   return mesh.vert(x,y,z,nx,ny,nz,m,u,v,k,f)
  }
  const openings=writeInsetWall(uv,{...plan,min:ground,levels:plan.levels-1},mat)
  frameOpenings(mesh,plan)
  onApplied?.({id:plan.id,mode:'commercial-upper-estimate',openings,triangles:(mesh.i.length-start)/3})
 }
 return target
}
