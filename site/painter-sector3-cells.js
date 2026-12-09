import {geometry,hash} from './render-geometry.js'
import {painterGap,PAINTER_SETBACK} from './painter-grid.js'

const margin=PAINTER_SETBACK+.001,bin=24,maxBins=220000,maxCandidates=12000
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const near=(a,b,d=0)=>a[0]<=b[2]+d&&b[0]<=a[2]+d&&a[1]<=b[3]+d&&b[1]<=a[3]+d
function box(points){
 let x=Infinity,n=Infinity,X=-Infinity,N=-Infinity
 for(const p of points){x=Math.min(x,p[0]);n=Math.min(n,p[1]);X=Math.max(X,p[0]);N=Math.max(N,p[1])}
 return [x,n,X,N]
}
function inside(ring,p){
 let hit=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j]
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1]))hit=!hit
 }
 return hit
}
function intersectsSegment(a,b,c,d){
 if(!near(box([a,b]),box([c,d]),1e-5))return false
 return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0
}
function insideQuad(ring,quad){
 if(!quad.every(p=>inside(ring,p)))return false
 const b=box(quad)
 for(let i=0;i<ring.length;i++){
  const a=ring[i],c=ring[(i+1)%ring.length]
  if(!near(b,box([a,c])))continue
  if(inside(quad,a))return false
  if(quad.some((q,j)=>intersectsSegment(q,quad[(j+1)%4],a,c)))return false
 }
 return true
}
function bins(b,fn){
 for(let x=Math.floor(b[0]/bin),X=Math.floor(b[2]/bin);x<=X;x++)
  for(let n=Math.floor(b[1]/bin),N=Math.floor(b[3]/bin);n<=N;n++)if(fn(x+','+n)===false)return false
 return true
}
export function sector3PaintGuard(model,zone){
 if(!Array.isArray(model?.groups)||!Array.isArray(zone)||zone.length!==4||!zone.every(Number.isFinite)||!(zone[2]>zone[0]&&zone[3]>zone[1])||Math.max(zone[2]-zone[0],zone[3]-zone[1])>2500)return null
 const index=new Map(),protectedIds=new Set(),area=[zone[0]-margin,zone[1]-margin,zone[2]+margin,zone[3]+margin]
 const overrides=new Map()
 let writes=0,triangles=0
 for(const group of model.groups){
  if(!['roads','water','channels'].includes(group.layer)||!near(group.b,area,96))continue
  for(const f of group.features){
   if(!near(f.b,area,96))continue
   const mesh=geometry({features:[f]},null,overrides).main
   for(let i=0;i<mesh.i.length;i+=3){
    const p=mesh.i.slice(i,i+3).map(j=>[Math.fround(mesh.v[11*j]),-Math.fround(mesh.v[11*j+2])]),b=box(p)
    if(!near(b,area)||Math.abs(cross(...p))<=1e-8)continue
    triangles++
    if(group.layer==='roads')protectedIds.add(f.id)
    const item={p,b}
    if(!bins([Math.max(b[0],area[0]),Math.max(b[1],area[1]),Math.min(b[2],area[2]),Math.min(b[3],area[3])],k=>{
     if(++writes>maxBins)return false
     const row=index.get(k)
     if(row)row.push(item);else index.set(k,[item])
    }))return null
   }
  }
 }
 function admits(q){
  const b=box(q)
  if(b[0]<zone[0]||b[1]<zone[1]||b[2]>zone[2]||b[3]>zone[3])return false
  const probe=[b[0]-margin,b[1]-margin,b[2]+margin,b[3]+margin]
  return bins(probe,k=>!(index.get(k)||[]).some(t=>near(t.b,probe)&&painterGap(q,t.p)<=margin))
 }
 return {admits,protectedIds,triangles}
}

function shape(face){
 const ring=face.boundary
 let axis=0,longest=0
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],x=b[0]-a[0],n=b[1]-a[1],dist=x*x+n*n
  const raw=Math.atan2(n,x),angle=raw-Math.round(raw/(Math.PI*.5))*(Math.PI*.5)
  if(dist>longest+1e-7||Math.abs(dist-longest)<=1e-7&&angle<axis){longest=dist;axis=angle}
 }
 const c=Math.cos(axis),s=Math.sin(axis),[u,v,U,V]=box(ring.map(([x,n])=>[c*x+s*n,-s*x+c*n]))
 const w=U-u-10.2,h=V-v-10.2
 if(w<3.3||h<3.3)return null
 const cols=Math.ceil(w/9.6),rows=Math.ceil(h/9.6)
 const vert=(col,row)=>{
  const j=(k)=>(hash(face.id+'/'+col+'/'+row+'/'+k)%1001/500-1)*.42
  const interior=col>0&&row>0&&col<cols&&row<rows,x=u+5.1+col*w/cols+(interior?j(0):0),n=v+5.1+row*h/rows+(interior?j(1):0)
  return Object.freeze([Math.fround(c*x-s*n),Math.fround(s*x+c*n)])
 }
 return {cols,rows,vert}
}
function fronts(quad,ring){
 return quad.flatMap((a,i)=>{
  const b=quad[(i+1)%4],x=(a[0]+b[0])*.5,n=(a[1]+b[1])*.5,dx=b[0]-a[0],dn=b[1]-a[1],len=Math.hypot(dx,dn)
  for(let k=0;k<ring.length;k++){
   const p=ring[k],q=ring[(k+1)%ring.length],vx=q[0]-p[0],vn=q[1]-p[1],l=vx*vx+vn*vn
   if(!l)continue
   const t=((x-p[0])*vx+(n-p[1])*vn)/l
   if(t<0||t>1)continue
   const X=p[0]+t*vx-x,N=p[1]+t*vn-n,dist=Math.hypot(X,N)
   if(dist<10.5&&X*dn-N*dx>.78*len*dist)return [i]
  }
  return []
 })
}
export function buildSector3Cells(model,topology,starterCells=[]){
 const cells=[],blocks=[],rejected={pilot:0,invalid:0,limit:0,shape:0,roadOrWater:0}
 const expand={cells,blocks,rejected,protectedTriangles:0,candidates:0}
 if(!Array.isArray(topology?.faces)||topology.faces.length>128)return expand
 const guard=sector3PaintGuard(model,topology.bounds)
 if(!guard){rejected.limit++;return expand}
 expand.protectedTriangles=guard.triangles
 const oldIds=new Set(starterCells.map(c=>c.blockId)),found=new Set()
 for(const face of topology.faces){
  const {id,boundary:ring,roadIds}=face
  if(typeof id!=='string'||!id||id.length>150||found.has(id)||!Array.isArray(ring)||ring.length<3||ring.length>512||!ring.every(p=>p?.length===2&&p.every(Number.isFinite))){rejected.invalid++;continue}
  found.add(id)
  if(oldIds.has(id)||starterCells.some(c=>inside(ring,c.centroid))){rejected.pilot++;continue}
  if(!Array.isArray(roadIds)||!roadIds.length||!roadIds.every(i=>guard.protectedIds.has(i))){rejected.invalid++;continue}
  const plan=shape(face)
  if(!plan){rejected.shape++;continue}
  const {cols,rows,vert}=plan
  if(expand.candidates+cols*rows>maxCandidates){rejected.limit++;continue}
  expand.candidates+=cols*rows
  const verts=Array.from({length:rows+1},(_,r)=>Array.from({length:cols+1},(_,c)=>vert(c,r)))
  const first=cells.length
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const keys=[[col,row],[col+1,row],[col+1,row+1],[col,row+1]],q=keys.map(([c,r])=>verts[r][c])
   if(!q.every((p,i)=>cross(p,q[(i+1)%4],q[(i+2)%4])>.5)||!insideQuad(ring,q)){rejected.shape++;continue}
   if(!guard.admits(q)){rejected.roadOrWater++;continue}
   const centroid=q.reduce(([x,n],p)=>[x+p[0]*.25,n+p[1]*.25],[0,0])
   cells.push(Object.freeze({id:id+':'+row+':'+col,blockId:id,row,col,frontEdges:Object.freeze(fronts(q,ring)),corners:Object.freeze(q),cornerIds:Object.freeze(keys.map(([c,r])=>id+':corner:'+r+':'+c)),centroid:Object.freeze(centroid)}))
  }
  blocks.push({id,roadIds:[...roadIds],first,count:cells.length-first})
 }
 return expand
}

export function alignSector3Footprints(model,topology,ordinary,protectedBuildings=new Set()){
 const guard=sector3PaintGuard(model,topology.bounds)
 if(!guard)return ordinary
 const aligned=[],seen=new Set(),[l,d,h,u]=topology.bounds
 const faces=topology.faces.map(f=>({f,b:box(f.boundary)}))
 for(const group of model.groups){
  if(group.layer!=='buildings'||!near(group.b,[l,d,h,u]))continue
  for(const o of group.features){
   const source=o.source??o.f,pts=source.pts
   if(protectedBuildings.has(o.id)||!/^[wr][1-9][0-9]*$/.test(source.osmId)||o.gameFootprintEstimate||o.art?.photoPlaced||source.name||source['name:en']||source['name:bn']||source.landmark||
    source.historic||source.amenity||source.minHeight||source.holes?.length||!['house','residential','apartments','retail','shop','mall'].includes(source.type))continue
   if(!Array.isArray(pts)||pts.length!==4||!pts.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))continue
   const q=pts.map(p=>Object.freeze(p.map(Math.fround)))
   if(cross(q[0],q[1],q[2])<0)q.reverse()
   if(!q.every((p,i)=>cross(p,q[(i+1)%4],q[(i+2)%4])>2))continue
   const b=box(q),face=faces.find(({f,b:fb})=>near(b,fb)&&insideQuad(f.boundary,q))
   if(!face||!guard.admits(q)||seen.has(o.id))continue
   const {id:blockId,boundary}=face.f,id=blockId+':mapped:'+o.id
   const centroid=q.reduce(([x,n],p)=>[x+p[0]*.25,n+p[1]*.25],[0,0])
   seen.add(o.id)
   aligned.push({b,cell:Object.freeze({id,blockId,row:0,col:0,mappedId:o.id,frontEdges:Object.freeze(fronts(q,boundary)),
    corners:Object.freeze(q),cornerIds:Object.freeze(q.map((_,i)=>id+':corner:'+i)),centroid:Object.freeze(centroid)})})
  }
 }
 aligned.sort((a,b)=>a.cell.id<b.cell.id?-1:a.cell.id>b.cell.id?1:0)
 const safeOrdinary=ordinary.filter(c=>{
  const b=box(c.corners)
  return !aligned.some(({b:bb,cell})=>near(b,bb,.20)&&painterGap(c.corners,cell.corners)<=.20)
 })
 return [...safeOrdinary,...aligned.map(a=>a.cell)]
}
