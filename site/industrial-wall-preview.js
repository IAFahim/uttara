import {buildingMeasures,polygonArea,swatch} from './render-geometry.js'

const sheet=swatch('bluegray'), joint=swatch('metal'), base=swatch('concrete')
export function industrialWallPlan(o,shops,priorParts){
 const f=o.f,r=o.rr[0]
 if(f.type!=='industrial'||f.name||f.military||f.amenity||f.shop||f.man_made||f.part||f['building:part']||
    o.art?.photoPlaced||o.art?.reference||o.art?.retailBuilding||shops?.length||priorParts||
    o.rr.length!==1||r.length!==4||o.area<140||o.gameFootprintEstimate)return null
 const {min,h}=buildingMeasures(o)
 if(min>.2||h-min<3||h-min>14||f.levels>2)return null
 const sign=Math.sign(polygonArea(r))
 if(!sign)return null
 for(let i=0;i<4;i++){
  const a=r[(i+3)%4],b=r[i],c=r[(i+1)%4],x=b[0]-a[0],z=b[1]-a[1],u=c[0]-b[0],v=c[1]-b[1]
  const length=Math.hypot(u,v),pair=Math.hypot(x,z)*length
  if(length<8||length>150||sign*(x*v-z*u)<pair*.85)return null
 }
 return {id:o.id,min,h,edges:new Map(r.map((a,i)=>[a,r[(i+1)%4]]))}
}

export function industrialWallMesh(mesh,plan,onApplied){
 const target=Object.create(mesh)
 let triangles=0, bays=0, walls=0
 target.wall=(a,b,lo,hi,mat,kind,floor,out)=>{
  if(plan.edges.get(a)!==b||lo!==plan.min||hi!==plan.h)return mesh.wall(a,b,lo,hi,mat,kind,floor,out)
  const start=mesh.i.length,dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz),ux=dx/w,uz=dz/w,nx=out*uz,nz=-out*ux
  const bottom=lo+.9,top=hi-.45,depth=.075,half=.085,n=Math.round(w/3.4)
  function panel(u,v,du,dv){
   const x=a[0]+u*ux-du*nx,z=a[1]+u*uz-du*nz
   const x2=a[0]+v*ux-dv*nx,z2=a[1]+v*uz-dv*nz
   mesh.wall([x,z],[x2,z2],bottom,top,du===dv?(du?joint:sheet):joint,0,0,out)
  }
  function cap(l,r,y,down){
   const p=(u,d)=>mesh.vert(a[0]+u*ux-d*nx,y,a[1]+u*uz-d*nz,0,down?-1:1,0,joint,u,d,0,0)
   const i=p(l,0),j=p(r,0),k=p(r-.037,depth),m=p(l+.037,depth)
   if((out===1)!==down)mesh.quad(i,j,k,m)
   else mesh.quad(m,k,j,i)
  }
  mesh.wall(a,b,lo,bottom,base,0,0,out)
  mesh.wall(a,b,top,hi,sheet,0,0,out)
  let left=0
  for(let i=1;i<n;i++){
   const c=i*w/n,l=c-half,r=c+half
   panel(left,l,0,0)
   panel(l,l+.037,0,depth)
   panel(l+.037,r-.037,depth,depth)
   panel(r-.037,r,depth,0)
   cap(l,r,bottom,false)
   cap(l,r,top,true)
   left=r
  }
  panel(left,w,0,0)
  triangles+=(mesh.i.length-start)/3
  bays+=n
  if(++walls===plan.edges.size)onApplied?.({id:plan.id,mode:'industrial-cladding-estimate',walls,bays,triangles})
 }
 return target
}
