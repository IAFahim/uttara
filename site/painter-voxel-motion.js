export function painterMotionBounds(mesh,ranges,base){
 const lo=[Infinity,base,Infinity],hi=[-Infinity,base,-Infinity]
 for(const {start,end} of ranges)for(let i=start;i<end;i++){
  const at=mesh.i[i]*11
  for(let d=0;d<3;d++){const v=Math.fround(mesh.v[at+d]);lo[d]=Math.min(lo[d],v);hi[d]=Math.max(hi[d],v)}
 }
 return {lo,hi}
}
export function rayBlockedByMotion(eye,ray,{lo,hi},stop){
 let near=0,far=stop
 for(let d=0;d<3&&near<=far;d++){
  if(Math.abs(ray[d])<1e-9){if(eye[d]<lo[d]||eye[d]>hi[d])near=Infinity;continue}
  const a=(lo[d]-eye[d])/ray[d],b=(hi[d]-eye[d])/ray[d]
  near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
 }
 return near<=far
}
