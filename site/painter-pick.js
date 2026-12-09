function rayBounds(eye,ray,lo,hi,stop){
 let near=0,far=stop
 for(let d=0;d<3;d++){
  if(Math.abs(ray[d])<1e-9){if(eye[d]<lo[d]||eye[d]>hi[d])return false;continue}
  const a=(lo[d]-eye[d])/ray[d],b=(hi[d]-eye[d])/ray[d]
  near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  if(near>far)return false
 }
 return true
}
function hit(p,i,j,k,eye,ray){
 i*=3;j*=3;k*=3
 const ax=p[i],ay=p[i+1],az=p[i+2],ex=p[j]-ax,ey=p[j+1]-ay,ez=p[j+2]-az,fx=p[k]-ax,fy=p[k+1]-ay,fz=p[k+2]-az
 const px=ray[1]*fz-ray[2]*fy,py=ray[2]*fx-ray[0]*fz,pz=ray[0]*fy-ray[1]*fx
 const det=ex*px+ey*py+ez*pz;if(Math.abs(det)<1e-9)return Infinity
 const x=eye[0]-ax,y=eye[1]-ay,z=eye[2]-az,u=(x*px+y*py+z*pz)/det
 if(u< -1e-7||u>1+1e-7)return Infinity
 const qx=y*ez-z*ey,qy=z*ex-x*ez,qz=x*ey-y*ex,v=(ray[0]*qx+ray[1]*qy+ray[2]*qz)/det
 if(v< -1e-7||u+v>1+1e-7)return Infinity
 const t=(fx*qx+fy*qy+fz*qz)/det
 return t>1e-6?t:Infinity
}
export function painterHit(mesh,parts){
 const positions=new Float32Array(mesh.v.length/11*3),indices=Uint32Array.from(mesh.i)
 for(let i=0,j=0;i<mesh.v.length;i+=11,j+=3){positions[j]=mesh.v[i];positions[j+1]=mesh.v[i+1];positions[j+2]=mesh.v[i+2]}
 const entries=parts.filter(p=>p.end>p.start).map(({cell,start,end})=>{
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(let i=start;i<end;i++)for(let d=0;d<3;d++){
   const a=positions[3*indices[i]+d];lo[d]=Math.min(lo[d],a);hi[d]=Math.max(hi[d],a)
  }
  return {cell,start,end,lo,hi}
 })
 return (eye,ray,stop)=>{
  let cell=null
  for(const p of entries){
   if(!rayBounds(eye,ray,p.lo,p.hi,stop))continue
   for(let i=p.start;i<p.end;i+=3){
    const t=hit(positions,indices[i],indices[i+1],indices[i+2],eye,ray)
    if(t<stop){stop=t;cell=p.cell}
   }
  }
  return cell
 }
}
