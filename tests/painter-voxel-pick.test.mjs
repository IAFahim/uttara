import assert from 'node:assert/strict'
import test from 'node:test'
import {makeVoxelPicker} from '../site/painter-voxel-pick.js'
import {Mesh} from '../site/render-geometry.js'
import {emitPainterVoxels} from '../site/painter-voxel-mesh.js'
import {createVoxelPainter} from '../site/painter-voxels.js'

const quad=(id,x=0,z=0)=>({id,corners:[[x,z],[x+2,z],[x+2,z+2],[x,z+2]]})
const roof=(x,y,z)=>[[x,y,-z],[x+2,y,-z],[x+2,y,-z-2],[x,y,-z-2]]
const wall=(x,y,z)=>[[x,y,-z],[x,y+2,-z],[x,y+2,-z-2],[x,y,-z-2]]
const grid={v:[],i:[]}
function shape(){
 const mesh={v:[],i:[]},parts=[]
 return {mesh,parts,add(part,points,tri=[0,1,2,0,2,3]){
  const offset=mesh.v.length/11,start=mesh.i.length
  for(const p of points)mesh.v.push(...p,0,0,0,0,0,0,0,0)
  mesh.i.push(...tri.map(x=>x+offset))
  if(part)parts.push({...part,start,end:mesh.i.length})
 }}
}
const hit=(cellId,level,face,edge,t,point)=>({cellId,level,face,edge,t,point})

test('protected irregular lots, road/water gaps, exact ground height and ray units',()=>{
 const cells=[quad('east',3,4),{id:'cut',corners:[[0,0],[2,0],[2,1],[1,1],[1,2],[0,2]]}]
 const pick=makeVoxelPicker(grid,[],cells)
 assert.deepEqual(pick([4,4.2,-5],[0,-2,0]),hit('east',0,'ground',undefined,2,[4,.2,-5]))
 assert.equal(pick([4,4.2,-5],[0,-2,0],2),null)
 assert.equal(pick([1.5,1,-1.5],[0,-1,0]),null)
 assert.equal(pick([2.5,1,-1],[0,-1,0]),null)
 assert.equal(pick([4,1,5],[0,-1,0]),null)
 assert.equal(pick([4,-1,-5],[0,1,0]),null)
 assert.equal(pick([5.01,1,-5],[0,-1,0]),null)
 const a=quad('a'),b=quad('b',2)
 for(const list of [[a,b],[b,a]])assert.equal(makeVoxelPicker(grid,[],list)([2,2,-1],[0,-1,0]).cellId,'a')
})

test('closest top and side use the real surface, not the floor projection',()=>{
 const {mesh,parts,add}=shape()
 add({cellId:'a',level:0,face:'side',edge:3},wall(0,.2,0))
 add({cellId:'a',level:0,face:'top'},roof(0,2.2,0))
 add({cellId:'a',level:1,face:'top'},roof(0,4.2,0))
 add({cellId:'b',level:0,face:'side',edge:3},wall(3,.2,0))
 const pick=makeVoxelPicker(mesh,parts,[quad('a'),quad('b',3)])
 assert.deepEqual(pick([-5,1,-1],[2,0,0]),hit('a',0,'side',3,2.5,[0,1,-1]))
 assert.equal(pick([-5,1,-1],[2,0,0],2.5),null)
 assert.deepEqual(pick([1,10,-1],[0,-1,0]),hit('a',1,'top',undefined,10-Math.fround(4.2),[1,Math.fround(4.2),-1]))
 const roofOverRoad=pick([0,6,-1],[1,-1,0])
 assert.equal(roofOverRoad.cellId,'a')
 assert.equal(roofOverRoad.level,1)
 assert.equal(roofOverRoad.face,'top')
 assert.equal(pick([1,-2,-1],[0,1,0]),null)
})

test('bevel tags survive; exact shared rim is deterministically a roof and winding is two-sided',()=>{
 const {mesh,parts,add}=shape()
 add({cellId:'b',level:1,face:'side',edge:1},[[0,3,0],[0,3,-2],[1,4,-2],[1,4,0]],[2,1,0,3,2,0])
 add({cellId:'b',level:1,face:'top'},[[1,4,0],[2,4,0],[2,4,-2],[1,4,-2]])
 const cells=[quad('b')]
 for(const ordered of [parts,[...parts].reverse()]){
  const pick=makeVoxelPicker(mesh,ordered,cells)
  assert.deepEqual(pick([.5,7,-1],[0,-1,0]),hit('b',1,'side',1,3.5,[.5,3.5,-1]))
  assert.deepEqual(pick([1,7,-1],[0,-1,0]),hit('b',1,'top',undefined,3,[1,4,-1]))
 }
})

test('AABB-only triangles, guide indices and malformed references do not add targets',()=>{
 const {mesh,parts,add}=shape()
 add({cellId:'a',level:1,face:'top'},[[0,3,0],[2,3,0],[0,3,-2]],[0,1,2])
 add(null,roof(0,9,0))
 add({cellId:'unknown',level:0,face:'top'},roof(0,8,0))
 add({cellId:'a',level:NaN,face:'top'},roof(0,7,0))
 add({cellId:'a',level:0,face:'side',edge:4},wall(1,.2,0))
 add({cellId:'a',level:0,face:'top'},roof(0,5,0),[999999,1,2])
 parts.push({...parts[0],start:1})
 const pick=makeVoxelPicker(mesh,parts,[quad('a')])
 assert.equal(pick([1.8,10,-1.8],[0,-1,0]).face,'ground')
 assert.deepEqual(pick([.3,10,-.3],[0,-1,0]),hit('a',1,'top',undefined,7,[.3,3,-.3]))
 for(const ray of [[0,0,0],[0,NaN,0],[Infinity,1,0],null])assert.equal(pick([0,10,0],ray),null)
 for(const stop of [-1,0,NaN,'100',null])assert.equal(pick([0,10,0],[0,-1,0],stop),null)
 assert.equal(pick([NaN,10,0],[0,-1,0]),null)
 mesh.v[1]=9;mesh.i[0]=99999
 assert.equal(pick([.3,10,-.3],[0,-1,0]).t,7)
})

test('do not offer the underlying ground for an occupied base, even without exposed faces',()=>{
 const {mesh,parts,add}=shape()
 add({cellId:'a',level:0,face:'side'},[],[])
 const pick=makeVoxelPicker(mesh,parts,[quad('a'),quad('empty',3)])
 assert.equal(pick([1,4,-1],[0,-1,0]),null)
 assert.equal(pick([4,4,-1],[0,-1,0]).cellId,'empty')
})

test('deterministic rays match an independent six-plane box oracle and strict stop',()=>{
 const {mesh,parts,add}=shape()
 const span=[[0,2],[1,3],[-2,0]]
 const planes=[['side',3,0,0],['side',1,0,2],['side',2,2,-2],['side',0,2,0],['top',undefined,1,3]]
 for(const [face,edge,axis,value] of planes){
  const [a,b]=[0,1,2].filter(i=>i!==axis),corners=[]
  for(const [x,y] of [[0,0],[0,1],[1,1],[1,0]]){
   const p=[0,0,0];p[axis]=value;p[a]=span[a][x];p[b]=span[b][y];corners.push(p)
  }
  add({cellId:'a',level:0,face,edge},corners)
 }
 const pick=makeVoxelPicker(mesh,[...parts].reverse(),[quad('a')])
 let seed=31019871
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 for(let i=0;i<4096;i++){
  const eye=[random()*10-4,random()*4+4,random()*10-6],target=[random()*6-2,random()*2+.1,random()*6-4]
  const ray=target.map((n,d)=>(n-eye[d])*.6),groundT=(.2-eye[1])/ray[1]
  const receipt=planes.map(([face,edge,axis,value])=>({face,edge,axis,t:(value-eye[axis])/ray[axis]}))
   .filter(({t,axis})=>t>0&&t<=groundT&&span.every(([low,high],d)=>d===axis||eye[d]+ray[d]*t>low&&eye[d]+ray[d]*t<high))
   .sort((a,b)=>a.t-b.t)[0]
  const actual=pick(eye,ray)
  if(!receipt){assert.equal(actual,null);continue}
  assert.ok(actual,i)
  assert.equal(actual.face,receipt.face,i);assert.equal(actual.edge,receipt.edge,i)
  assert.ok(Math.abs(actual.t-receipt.t)<1e-11,i)
  assert.equal(pick(eye,ray,receipt.t-1e-9),null,i)
 }
})

test('production-shaped untagged soffit stops a ray before a target, including exact depth ties',()=>{
 for(const encoding of [{},{face:'occluder'}]){
  for(const [visibleY,expected] of [[2,'top'],[3,null],[4,null]]){
   const {mesh,parts,add}=shape()
   add({cellId:'a',level:1,face:'top'},roof(0,visibleY,0))
   add({cellId:'a',level:1,...encoding},roof(0,3,0),[2,1,0,3,2,0])
   for(const ordered of [parts,[...parts].reverse()]){
    const pick=makeVoxelPicker(mesh,ordered,[quad('a')])
    const hit=pick([1,1,-1],[0,1,0])
    assert.equal(hit?.face??null,expected)
    assert.equal(pick([1,1,-1],[0,1,0],1),null)
   }
  }
 }
})

test('an untagged surface blocks both background ground and side without inventing occupancy from invalid ranges',()=>{
 const {mesh,parts,add}=shape()
 add({cellId:'a',level:1},roof(0,3,0))
 add({cellId:'empty',level:0},[],[])
 add({cellId:'empty',level:1},roof(3,3,0),[-400,1,2])
 add({cellId:'a',level:1},wall(0,1,0))
 add({cellId:'a',level:1,face:'side',edge:3},wall(1,1,0))
 const pick=makeVoxelPicker(mesh,parts,[quad('a'),quad('empty',3)])
 assert.equal(pick([1,8,-1],[0,-1,0]),null)
 assert.equal(pick([-5,2,-1],[1,0,0]),null)
 assert.equal(pick([4,8,-1],[0,-1,0]).face,'ground')
 assert.equal(pick([.5,2,-1],[1,0,0]).face,'side')
})


test('two real lower façades erase independently; an exposed support is never an upper-floor target',()=>{
 const cell={id:'a',blockId:'sector',row:0,col:0,corners:[[0,0],[12,0],[12,12],[0,12]],cornerIds:['a','b','c','d'],centroid:[6,6]}
 const model=createVoxelPainter([cell],{seed:[0,1,2,3].map(level=>({cellId:'a',level,swatch:'residence'}))})
 const draw=()=>{
  const mesh=new Mesh(),{parts,occluders}=emitPainterVoxels(mesh,[cell],model.entries())
  return makeVoxelPicker(mesh,[...parts,...occluders],[cell],{blockers:true})
 }
 const erase=(pick,y,level)=>{
  const hit=pick([6,y,15],[0,0,-1])
  assert.equal(hit?.face,'side')
  const target=model.target(hit,true)
  assert.deepEqual(target,{cellId:'a',level})
  assert.ok(model.apply(target,null))
 }
 erase(draw(),4.3,1)
 let pick=draw()
 const support=pick([10,4.1,-20],[0,0,1])
 assert.equal(support?.blocked,true,'the visible arcade must not target the floor above it')
 assert.equal(model.target(support,true),null)
 erase(pick,1.3,0)
 pick=draw()
 assert.equal(pick([6,8.1,15],[0,0,-1])?.level,2)
 assert.deepEqual(model.entries().map(v=>v.level),[2,3])
 assert.ok(model.undo())
 assert.ok(model.undo())
 assert.deepEqual(model.entries().map(v=>v.level),[0,1,2,3])
})
