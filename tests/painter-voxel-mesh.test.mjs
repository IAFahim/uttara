import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,swatch} from '../site/render-geometry.js'
import {emitPainterVoxels,VOXEL_HEIGHT} from '../site/painter-voxel-mesh.js'

const BASE=.2, W=VOXEL_HEIGHT
const lattice=[
 [[16,9],[30,7],[44,10]],
 [[15,22],[31,24],[45,22]],
 [[17,37],[32,35],[46,38]]
]
const cells=[[0,0],[0,1],[1,0],[1,1]].map(([row,col],i)=>{
 const corners=[[row,col],[row,col+1],[row+1,col+1],[row+1,col]]
 return {id:'abcd'[i],row,col,blockId:'one',corners:corners.map(([r,c])=>lattice[r][c]),cornerIds:corners.map(k=>k.join(','))}
})
const v=(cellId,level,swatch='residence')=>({cellId,level,swatch})
const cross=(a,b,p)=>(b[0]-a[0])*(p[2]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const key=p=>p.map(a=>Math.round(a*1e6)).join(',')
const coord=(mesh,i)=>{const j=mesh.i[i]*11;return [mesh.v[j],mesh.v[j+1],-mesh.v[j+2]]}
const build=(entries,opt={},layout=cells)=>{
 const mesh=new Mesh(), result=emitPainterVoxels(mesh,layout,entries,opt)
 return {mesh,...result}
}
const morton=Array.from({length:8},(_,i)=>v('abcd'[i%4],i>>2))
function structural(o,{closed=true}={}){
 const seen=new Set(), edges=new Map(), span=new Set()
 const {mesh,parts,occluders}=o
 for(const {start,end} of [...parts,...occluders]){
  assert.ok(start>=0&&end>start&&end<=mesh.i.length&&start%3===0&&end%3===0)
  for(let i=start;i<end;i+=3){assert.ok(!span.has(i));span.add(i)}
 }
 assert.equal(span.size*3,mesh.i.length)
 for(let i=0;i<mesh.i.length;i+=3){
  const p=[coord(mesh,i),coord(mesh,i+1),coord(mesh,i+2)],k=p.map(key)
  assert.equal(new Set(k).size,3)
  assert.ok(p.flat().every(Number.isFinite))
  const u=p[1].map((a,j)=>a-p[0][j]),d=p[2].map((a,j)=>a-p[0][j])
  assert.ok(Math.hypot(u[1]*d[2]-u[2]*d[1],u[2]*d[0]-u[0]*d[2],u[0]*d[1]-u[1]*d[0])>1e-8)
  const sig=[...k].sort().join('|');assert.ok(!seen.has(sig),sig);seen.add(sig)
  for(let j=0;j<3;j++){
   const [a,b]=[k[j],k[(j+1)%3]],e=[a,b].sort().join('|')
   const prior=edges.get(e)??[0,0];edges.set(e,[prior[0]+1,prior[1]+(a<b?1:-1)])
  }
 }
 if(closed)for(const [edge,[copies,winding]] of edges){
  assert.equal(copies,2,edge)
  assert.equal(winding,0,edge)
 }
 for(const p of [...parts,...occluders]){
  const ring=cells.find(c=>c.id===p.cellId).corners
  for(let i=p.start;i<p.end;i++){
   assert.ok(ring.every((a,j)=>cross(a,ring[(j+1)%4],coord(mesh,i))>=-1e-6),p.cellId)
  }
 }
 return edges
}

test('indexed rounded shell, sloping roof, exact pick ranges and deterministic paint order',()=>{
 const one=build([v('a',0)])
 structural(one)
 assert.ok(one.mesh.v.length/11<one.mesh.i.length)
 assert.equal(one.parts.filter(p=>p.face==='top').length,1)
 assert.equal(one.parts.filter(p=>p.face==='side').length,4)
 assert.equal(one.maxHeight,BASE+W)
 const tops=one.parts.find(p=>p.face==='top')
 assert.ok(Array.from({length:tops.end-tops.start},(_,i)=>coord(one.mesh,tops.start+i)[1]).some(y=>y<BASE+W-.1))
 const orders=[v('a',0,'shop'),v('b',0,'apartment'),v('a',1),v('b',1,'mall'),v('d',3,'shop')]
 assert.deepEqual(build(orders),build([...orders].reverse(),{},[...cells].reverse()))
})

test('all eight dual-corner occupancy bits keep the core shell watertight and within addressed lots',()=>{
 for(let bits=1;bits<256;bits++){
  const entries=morton.filter((_,i)=>bits&(1<<i)), o=build(entries,{motifs:false,detail:false})
  try{structural(o);structural(build(entries,{detail:false}),{closed:false})}catch(e){throw new Error('occupancy '+bits+': '+e.message,{cause:e})}
 }
})

test('shared walls and middle roofs are culled; each later edit gives its face back',()=>{
 const both=build([v('a',0),v('b',0),v('a',1)],{motifs:false})
 assert.equal(both.parts.some(p=>p.cellId==='a'&&p.level===0&&p.face==='top'),false)
 for(const p of both.parts.filter(p=>p.level===0&&((p.cellId==='a'&&p.edge===1)||(p.cellId==='b'&&p.edge===3)))){
  const shared=lattice[0][1], end=lattice[1][1]
  for(let i=p.start;i<p.end;i+=3)
   assert.ok([0,1,2].some(j=>Math.abs(cross(shared,end,coord(both.mesh,i+j)))>1e-6),'coplanar internal wall')
 }
 const erased=build([v('a',0)],{motifs:false})
 assert.ok(erased.parts.some(p=>p.edge===1))
 assert.ok(erased.parts.some(p=>p.face==='top'))
 structural(both)
})

test('context changes the rendered material and profile, not the input footprint',()=>{
 const entries=[v('a',0),v('b',0),v('a',1),v('b',1),v('d',3,'shop')]
 const out=build(entries,{frontEdges:new Map([['a',[0]],['b',[0]],['d',[1]]])})
 structural(out,{closed:false})
 const pick=pred=>out.parts.filter(pred).flatMap(({start,end})=>out.mesh.i.slice(start,end).map(j=>out.mesh.v[j*11+6]))
 assert.ok(pick(p=>p.cellId==='a'&&p.level===0&&p.edge===0).includes(swatch('shutter')))
 assert.ok(pick(p=>p.cellId==='a'&&p.level===1&&p.edge===0).includes(swatch('concrete')))
 assert.ok(pick(p=>p.cellId==='a'&&p.level===1&&p.face==='top').includes(swatch('stone')))
 const over=out.parts.filter(p=>p.cellId==='d'&&p.level===3&&p.face==='side')
 assert.ok(over.some(p=>Array.from({length:p.end-p.start},(_,i)=>coord(out.mesh,p.start+i)[1]).some(y=>y<BASE+3*W-.5)))
 assert.deepEqual([...new Set(out.parts.map(p=>p.cellId))],['a','b','d'])
})

test('missing cells, invalid levels, and unknown swatches never create geometry',()=>{
 const rejected=build([v('other',0),v('a',-1),v('a',Infinity),v('a',3.5),v('b',0,'toString'),v('c',3,'clear')])
 assert.equal(rejected.mesh.v.length,0)
 assert.equal(rejected.mesh.i.length,0)
 assert.deepEqual(rejected.parts,[])
})
