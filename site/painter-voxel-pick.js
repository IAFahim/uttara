const groundY=.2,stride=11
const valid3=v=>Number.isFinite(v?.[0])&&Number.isFinite(v?.[1])&&Number.isFinite(v?.[2])
const order=(a,b)=>a<b?-1:a>b?1:0

function rayBounds(eye,ray,lo,hi,stop){
 let near=0,far=stop
 for(let d=0;d<3;d++){
  if(!ray[d]){if(eye[d]<lo[d]||eye[d]>hi[d])return false;continue}
  const a=(lo[d]-eye[d])/ray[d],b=(hi[d]-eye[d])/ray[d]
  near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  if(near>far)return false
 }
 return true
}

function triangle(p,i,j,k,eye,ray){
 i*=3;j*=3;k*=3
 const ax=p[i],ay=p[i+1],az=p[i+2],ex=p[j]-ax,ey=p[j+1]-ay,ez=p[j+2]-az,fx=p[k]-ax,fy=p[k+1]-ay,fz=p[k+2]-az
 const px=ray[1]*fz-ray[2]*fy,py=ray[2]*fx-ray[0]*fz,pz=ray[0]*fy-ray[1]*fx
 const det=ex*px+ey*py+ez*pz
 if(!det||!Number.isFinite(det))return Infinity
 const x=eye[0]-ax,y=eye[1]-ay,z=eye[2]-az,u=(x*px+y*py+z*pz)/det
 if(!(u>= -1e-9&&u<=1+1e-9))return Infinity
 const qx=y*ez-z*ey,qy=z*ex-x*ez,qz=x*ey-y*ex,v=(ray[0]*qx+ray[1]*qy+ray[2]*qz)/det
 if(!(v>= -1e-9&&u+v<=1+1e-9))return Infinity
 const t=(fx*qx+fy*qy+fz*qz)/det
 return t>0&&Number.isFinite(t)?t:Infinity
}

function groundInside(c,x,z){
 const [minX,minZ,maxX,maxZ]=c.box
 if(x<minX||x>maxX||z<minZ||z>maxZ)return false
 let inside=false
 for(let i=0,j=c.ring.length-1;i<c.ring.length;j=i++){
  const [a,b]=c.ring[j],[d,e]=c.ring[i]
  if((d-a)*(z-b)===(e-b)*(x-a)&&x>=Math.min(a,d)&&x<=Math.max(a,d)&&z>=Math.min(b,e)&&z<=Math.max(b,e))return true
  if((b>z)!==(e>z)&&x<a+(d-a)*(z-b)/(e-b))inside=!inside
 }
 return inside
}

export function makeVoxelPicker(mesh,parts,cells,{blockers=false,solidsOnly=false}={}){
 const lots=new Map()
 for(const {id,corners} of cells){
  if(typeof id!=='string'||!id||lots.has(id)||!Array.isArray(corners)||corners.length<3||!corners.every(p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1])))continue
  const ring=corners.map(p=>[p[0],p[1]]),xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  const box=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
  const [x,z]=ring[0]
  if(!ring.reduce((a,p,i)=>{const q=ring[(i+1)%ring.length];return a+(p[0]-x)*(q[1]-z)-(p[1]-z)*(q[0]-x)},0))continue
  lots.set(id,{id,ring,box})
 }
 const grounds=[...lots.values()].sort((a,b)=>order(a.id,b.id))
 const positions=new Float32Array(Math.floor(mesh.v.length/stride)*3),indices=Uint32Array.from(mesh.i)
 for(let i=0,j=0;j<positions.length;i+=stride,j+=3){
  positions[j]=mesh.v[i];positions[j+1]=mesh.v[i+1];positions[j+2]=mesh.v[i+2]
 }
 const entries=[],baseOccupied=new Set()
 for(const {cellId,level,face,edge,start,end} of parts){
  const blocking=face===undefined||face==='occluder'
  if(!lots.has(cellId)||!Number.isSafeInteger(level)||level<0||(!blocking&&face!=='side'&&face!=='top')
   ||edge!==undefined&&(face!=='side'||!Number.isInteger(edge)||edge<0||edge>3)
   ||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end>indices.length||start%3||end%3)continue
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  let valid=true
  for(let i=start;i<end;i++){
   const index=mesh.i[i]
   if(!Number.isInteger(index)||index<0||index*3>=positions.length){valid=false;break}
   for(let d=0;d<3;d++){
    const x=positions[index*3+d]
    if(!Number.isFinite(x)){valid=false;break}
    lo[d]=Math.min(lo[d],x);hi[d]=Math.max(hi[d],x)
   }
   if(!valid)break
  }
  if(!valid)continue
  if(level===0&&(!blocking||end>start))baseOccupied.add(cellId)
  if(end>start)entries.push({cellId,level,face,edge,start,end,lo,hi,blocking})
 }
 entries.sort((a,b)=>Number(b.blocking)-Number(a.blocking)||order(b.face,a.face)||order(a.cellId,b.cellId)||a.level-b.level||(a.edge??4)-(b.edge??4)||a.start-b.start)
 return (eye,ray,stop=Infinity,occupied)=>{
  if(!valid3(eye)||!valid3(ray)||!(stop>0)||typeof stop!=='number')return null
  const raySize=Math.max(Math.abs(ray[0]),Math.abs(ray[1]),Math.abs(ray[2]))
  if(!raySize)return null
  const planeT=(groundY-eye[1])/ray[1],groundT=planeT>0&&Number.isFinite(planeT)?planeT:Infinity
  const limit=Math.min(groundT,stop),point=t=>[eye[0]+ray[0]*t,eye[1]+ray[1]*t,eye[2]+ray[2]*t]
  let best=null,bestT=limit
  for(const p of entries){
   if(!rayBounds(eye,ray,p.lo,p.hi,bestT))continue
   for(let i=p.start;i<p.end;i+=3){
    const t=triangle(positions,indices[i],indices[i+1],indices[i+2],eye,ray)
    const tie=1e-9/raySize+Number.EPSILON*8*t
    if(t<stop&&t<=groundT&&(!best||t<bestT-tie)){best=p;bestT=t}
   }
  }
  if(best?.blocking)return blockers?{blocked:true,t:bestT}:null
  if(best){const {cellId,level,face,edge}=best;return {cellId,level,face,edge,t:bestT,point:point(bestT)}}
  if(solidsOnly||ray[1]>=0||!(groundT<stop))return null
  const p=point(groundT)
  const cell=grounds.find(c=>!baseOccupied.has(c.id)&&!occupied?.has(c.id)&&groundInside(c,p[0],-p[2]))
  return cell?{cellId:cell.id,level:0,face:'ground',edge:undefined,t:groundT,point:[p[0],groundY,p[2]]}:null
 }
}

export function pickPainterLayers(buildings,ground,eye,ray){
 let best=buildings?.(eye,ray,Infinity,ground)??null
 const size=Math.max(Math.abs(ray[0]),Math.abs(ray[1]),Math.abs(ray[2]))
 for(const {pick} of ground.values()){
  const hit=pick(eye,ray)
  if(!hit)continue
  const d=best?hit.t-best.t:-Infinity,tie=1e-9/size+Number.EPSILON*8*hit.t
  if(d< -tie||Math.abs(d)<=tie&&!best.blocked&&(best.face!=='top'||order(hit.cellId,best.cellId)<0))best=hit
 }
 return best?.blocked?null:best
}

export function makeVoxelOccluder(mesh,bounds){
 const positions=new Float32Array(Math.floor(mesh.v.length/stride)*3)
 for(let i=0,j=0;j<positions.length;i+=stride,j+=3){
  positions[j]=mesh.v[i];positions[j+1]=mesh.v[i+1];positions[j+2]=mesh.v[i+2]
 }
 const indices=[],chunks=[]
 for(let start=0;start<mesh.i.length;start+=72){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],begin=indices.length
  for(let i=start;i+2<Math.min(start+72,mesh.i.length);i+=3){
   const a=mesh.i[i]*3,b=mesh.i[i+1]*3,c=mesh.i[i+2]*3
   if(Math.max(positions[a],positions[b],positions[c])<bounds[0]||Math.min(positions[a],positions[b],positions[c])>bounds[2]||
    Math.max(positions[a+2],positions[b+2],positions[c+2])<bounds[1]||Math.min(positions[a+2],positions[b+2],positions[c+2])>bounds[3])continue
   indices.push(mesh.i[i],mesh.i[i+1],mesh.i[i+2])
   for(let d=0;d<3;d++){
    lo[d]=Math.min(lo[d],positions[a+d],positions[b+d],positions[c+d])
    hi[d]=Math.max(hi[d],positions[a+d],positions[b+d],positions[c+d])
   }
  }
  if(indices.length>begin)chunks.push({lo,hi,begin,end:indices.length})
 }
 return (eye,ray,stop)=>{
  for(const {lo,hi,begin,end} of chunks)if(rayBounds(eye,ray,lo,hi,stop)){
   for(let i=begin;i<end;i+=3)if(triangle(positions,indices[i],indices[i+1],indices[i+2],eye,ray)<stop)return true
  }
  return false
 }
}
