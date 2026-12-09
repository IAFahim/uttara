import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cityProfile} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {Mesh,geometry,makeFeatures,swatch} from '../site/render-geometry.js'
import {buildPainterGrid,PAINTER_CENTER,PAINTER_ROAD_ANCHOR,PAINTER_SETBACK,painterGap} from '../site/painter-grid.js'

import {createVoxelPainter} from '../site/painter-voxels.js'
import {emitPainterVoxels} from '../site/painter-voxel-mesh.js'

const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const cells=buildPainterGrid(world,model)
assert.ok(cells.length>=60,'The mapped block did not produce a usable grid')
assert.deepEqual(cells,buildPainterGrid(world,model))
assert.equal(new Set(cells.map(c=>c.blockId)).size,2)
assert.ok(cells.filter(c=>c.centroid[0]>1880).length>=30,'No evidence-backed eastern block')
const cornerMap=new Map()
for(const c of cells){
 assert.equal(c.corners.length,4)
 for(let i=0;i<4;i++){
  const a=c.corners[i],b=c.corners[(i+1)%4],n=Math.hypot(a[0]-b[0],a[1]-b[1])
  assert.ok(n>=8&&n<=12,'A cell is not roughly 8–12 m')
  if(cornerMap.has(c.cornerIds[i]))assert.deepEqual(a,cornerMap.get(c.cornerIds[i]))
  cornerMap.set(c.cornerIds[i],a)
 }
}
assert.equal(buildPainterGrid({...world,roads:world.roads.filter(r=>r.id!=='w24545831:266683337:266683486')},model).length,0)
const asphalt=swatch('asphalt'),roadTriangles=[]
for(const g of model.groups){
 if(g.layer!=='roads'||g.b[0]>1980||g.b[1]>185||g.b[2]<1775||g.b[3]<60)continue
 for(const o of g.features){
  if(o.b[0]>1980||o.b[1]>185||o.b[2]<1775||o.b[3]<60)continue
  const m=geometry({features:[o]},null,new Map()).main
  for(let i=0;i<m.i.length;i+=3){
   const ids=m.i.slice(i,i+3)
   if(!ids.every(j=>m.v[j*11+6]===asphalt))continue
   const p=ids.map(j=>[Math.fround(m.v[j*11]),-Math.fround(m.v[j*11+2])]),[a,b,c]=p
   if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-8)roadTriangles.push({p,id:o.id})
  }
 }
}
const ext=p=>[Math.min(...p.map(x=>x[0])),Math.min(...p.map(x=>x[1])),Math.max(...p.map(x=>x[0])),Math.max(...p.map(x=>x[1]))]
for(const road of roadTriangles)road.bounds=ext(road.p)
function nearest(r){
 const [x,z,a,b]=ext(r)
 let gap=Infinity,t=null
 for(const q of roadTriangles){
  const [i,j,k,l]=q.bounds,dx=Math.max(i-a,x-k,0),dz=Math.max(j-b,z-l,0)
  if(dx*dx+dz*dz>=gap*gap)continue
  const exact=painterGap(r,q.p)
  if(exact<gap){gap=exact;t=q;if(!gap)break}
 }
 return {gap,t}
}
assert.ok(roadTriangles.length>=8)
let minimum=Infinity
for(const c of cells){
 const {gap,t}=nearest(c.corners)
 assert.ok(t&&gap>=PAINTER_SETBACK,`Cell ${c.id} reaches asphalt ${t?.id}: ${gap}`)
 minimum=Math.min(minimum,gap)
}
const t=roadTriangles.find(q=>q.id==='w24545831:266683337:266683486')
assert.ok(t,'No true Road 6 witness')
assert.equal(nearest([PAINTER_ROAD_ANCHOR]).gap,0,'Street camera anchor is not on mapped asphalt')
const centre=k=>t.p.reduce((sum,p)=>sum+p[k]/3,0)
const planted=cells[0].corners.map((p)=>p.map((v,k)=>v+centre(k)-cells[0].centroid[k]))
assert.equal(nearest(planted).gap,0,'Moving the cell onto real asphalt did not trigger the same checker')
console.log(`Sector 3 [${PAINTER_CENTER}]: ${cells.length} stable cells, ${roadTriangles.length} real asphalt triangles, minimum ${minimum.toFixed(3)} m, planted contact rejected`)

const mesh=new Mesh(),voxels=createVoxelPainter(cells).entries()
const {parts}=emitPainterVoxels(mesh,cells,voxels)
const accessories=parts.filter(p=>p.accessory)
assert.ok(accessories.some(p=>p.face==='top')&&accessories.some(p=>p.face==='side'),'Guard must see the new rooftop and frontage triangles')
const unique=new Map()
for(let i=0;i<mesh.i.length;i+=3){
 const p=mesh.i.slice(i,i+3).map(k=>[Math.fround(mesh.v[k*11]),-Math.fround(mesh.v[k*11+2])])
 const key=p.map(q=>q.join(',')).sort().join('|')
 if(!unique.has(key))unique.set(key,p)
}
assert.ok(mesh.i.length>0&&unique.size>100,'No actual rendered voxel mesh')
let voxelClearance=Infinity
const checkGeometry=triangles=>{
 let gap=Infinity
 for(const p of triangles)gap=Math.min(gap,nearest(p).gap)
 return gap
}
voxelClearance=checkGeometry(unique.values())
assert.ok(voxelClearance>=PAINTER_SETBACK-.001,'Painted voxel geometry touches mapped asphalt: '+voxelClearance)
const sample=accessories.filter(p=>p.face==='side').flatMap(({start,end})=>{
 const result=[]
 for(let i=start;i<end;i+=3)result.push(mesh.i.slice(i,i+3).map(k=>[Math.fround(mesh.v[k*11]),-Math.fround(mesh.v[k*11+2])]))
 return result
}).find(([a,b,c])=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-6)
assert.ok(sample,'Expected an actual frontage triangle with ground area')
const middle=[0,1].map(k=>sample.reduce((sum,p)=>sum+p[k]/3,0))
assert.equal(checkGeometry([sample.map(p=>p.map((v,k)=>v+centre(k)-middle[k]))]),0,'The rendered-geometry guard accepted a planted asphalt overlap')
console.log(`Painter M3: ${voxels.length} voxels, ${mesh.i.length/3} triangles (${unique.size} distinct ground projections; ${accessories.reduce((n,p)=>n+(p.end-p.start)/3,0)} accessory triangles), ${voxelClearance.toFixed(3)} m minimum clearance`)
