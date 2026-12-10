import {readFileSync} from 'node:fs'
import {buildPainterGrid} from '../site/painter-grid.js'
import {createVoxelPainter} from '../site/painter-voxels.js'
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
 const mesh=new Mesh(), result=emitPainterVoxels(mesh,layout,entries,{bangladesh:false,...opt})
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
  try{
   structural(o);structural(build(entries,{detail:false}),{closed:false})
   structural(build(entries,{motifs:false,detail:false,facadeStreet:true}))
   structural(build(entries,{detail:false,facadeStreet:true}),{closed:false})
  }catch(e){throw new Error('occupancy '+bits+': '+e.message,{cause:e})}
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
 const over=out.occluders.filter(p=>p.cellId==='d'&&p.level===3&&p.face==='occluder')
 assert.ok(over.some(p=>Array.from({length:p.end-p.start},(_,i)=>coord(out.mesh,p.start+i)[1]).some(y=>y<BASE+3*W-.5)))
 assert.deepEqual([...new Set(out.parts.map(p=>p.cellId))],['a','b','d'])
})

test('missing cells, invalid levels, and unknown swatches never create geometry',()=>{
 const rejected=build([v('other',0),v('a',-1),v('a',Infinity),v('a',3.5),v('b',0,'toString'),v('c',3,'clear')])
 assert.equal(rejected.mesh.v.length,0)
 assert.equal(rejected.mesh.i.length,0)
 assert.deepEqual(rejected.parts,[])
})

test('road-facing shop bays have real paired recesses and masonry separating them',()=>{
 const entries=[v('a',0,'shop')], front=build(entries,{frontEdges:new Map([['a',[0]]])})
 const rear=build(entries,{frontEdges:new Map([['a',[]]])})
 const sample=({mesh,parts})=>{
  const r=parts.find(p=>p.edge===0&&p.face==='side'), out=[]
  for(let i=r.start;i<r.end;i++){
   const p=coord(mesh,i)
   if(p[1]>BASE+.52&&p[1]<BASE+2.3)out.push([p,mesh.v[mesh.i[i]*11+6]])
  }
  return out
 }
 const [a,b]=cells[0].corners, width=Math.hypot(b[0]-a[0],b[1]-a[1])
 const dep=p=>cross(a,b,p)/width
 const along=p=>((p[0]-a[0])*(b[0]-a[0])+(p[2]-a[1])*(b[1]-a[1]))/width**2
 const f=sample(front), r=sample(rear)
 const left=f.filter(([p,m])=>m===swatch('shutter')&&along(p)<.48)
 const right=f.filter(([p,m])=>m===swatch('glass')&&along(p)>.52)
 const middle=f.filter(([p,m])=>m===swatch('concrete')&&Math.abs(along(p)-.5)<.07)
 assert.ok(left.length&&right.length&&middle.length)
 const flange=Math.max(...middle.map(([p])=>dep(p)))
 assert.ok(Math.max(...left.map(([p])=>dep(p)))>flange+.40,'left bay needs dimensional recess')
 assert.ok(Math.max(...right.map(([p])=>dep(p)))>flange+.40,'right bay needs dimensional recess')
 assert.ok(f.some(([,m])=>m===swatch('dark'))&&!r.some(([,m])=>m===swatch('dark')))
 structural(front)
})

test('equal-height roofs notch a continuous shared passage without opening the shell',()=>{
 const adjacent=build([v('a',0,'apartment'),v('b',0,'mall')])
 structural(adjacent)
 const [se,ne]=[lattice[1][1],lattice[0][1]]
 const vertices=id=>{
  const {start,end}=adjacent.parts.find(p=>p.cellId===id&&p.face==='top')
  const near=new Map()
  for(let i=start;i<end;i++){
   const p=coord(adjacent.mesh,i)
   if(Math.abs(cross(ne,se,p))<1e-6)near.set(key(p),p)
  }
  return [...near.values()].sort((a,b)=>a[2]-b[2])
 }
 const a=vertices('a'),b=vertices('b')
 assert.deepEqual(a.map(key),b.map(key),'opposite roof boundaries must meet at equal heights')
 assert.ok(a.length>=7)
 assert.ok(a.some(p=>Math.abs(p[1]-(BASE+W-.31))<1e-7))
 assert.ok(a.some(p=>Math.abs(p[1]-(BASE+W))<1e-7))
 const isolated=build([v('a',0)])
 const roof=isolated.parts.find(p=>p.face==='top')
 const y=new Set(Array.from({length:roof.end-roof.start},(_,i)=>coord(isolated.mesh,roof.start+i)[1]))
 assert.equal(y.size,3,'tower needs a roof rim, inset shoulder, and crown')
 assert.ok(Math.max(...y)-Math.min(...y)>.5)
})

test('stacked apartment coats continue through buried seams and retain a real roof',()=>{
 const entries=[v('a',0,'apartment'),v('a',1,'apartment'),v('b',0,'apartment')]
 for(const detail of [false,true]){
  const closed=build(entries,{detail,facadeStreet:true})
  structural(closed,{closed:false})
  assert.equal(closed.parts.some(p=>p.cellId==='a'&&p.level===0&&p.face==='top'),false)
  const wraps=closed.parts.filter(p=>p.cellId==='a'&&p.level===0&&p.face==='side')
  const material=[]
  for(const p of wraps)for(let i=p.start;i<p.end;i++){
   const j=closed.mesh.i[i]*11
   if(closed.mesh.v[j+1]>=BASE+W-1e-7)material.push(closed.mesh.v[j+6])
  }
  assert.ok(material.length>0)
  assert.ok(material.every(s=>s!==swatch('roof')&&s!==swatch('bluegray')&&s!==swatch('terracotta')),'a buried roof stripe returned')
  const top=closed.parts.find(p=>p.cellId==='a'&&p.level===1&&p.face==='top')
  assert.ok(top.end>top.start)
 }
})

test('upper street balconies recess one bay without bending the entire floor',()=>{
 const set=[v('a',0,'apartment'),v('a',1,'apartment'),v('a',2,'apartment')]
 const options={facadeStreet:true,frontEdges:new Map([['a',[0]]])}
 const view=build(set,options)
 structural(view)
 const [a,b]=cells[0].corners
 const height=BASE+W+2.22, width=Math.hypot(b[0]-a[0],b[1]-a[1])
 const span=view.parts.find(p=>p.edge===0&&p.level===1&&p.face==='side')
 const depth=[]
 for(let i=span.start;i<span.end;i++){
  const p=coord(view.mesh,i)
  if(Math.abs(p[1]-height)<1e-8&&p[0]>a[0]+width*.11&&p[0]<b[0]-width*.10)
   depth.push(cross(a,b,p)/width)
 }
 assert.ok(depth.length>5)
 assert.ok(Math.max(...depth)-Math.min(...depth)>.25,'balcony has lost the local recess')
})

test('an exposed apartment return beside a vacant neighboring cell has framed glazing and a narrow vent',()=>{
 const set=[v('a',0,'apartment'),v('a',1,'apartment'),v('a',2,'apartment')]
 const frontEdges=new Map([['a',[0]]])
 const view=build(set,{facadeStreet:true,bangladesh:true,frontEdges})
 structural(view,{closed:false})
 const mat={glass:swatch('glass'),metal:swatch('metal'),stone:swatch('stone')}
 const materialIn=p=>new Set(Array.from({length:p.end-p.start},(_,i)=>view.mesh.v[view.mesh.i[p.start+i]*11+6]))
 for(let level=1;level<=2;level++){
  const side=view.parts.find(p=>p.accessory&&p.face==='side'&&p.edge===1&&p.level===level)
  assert.ok(side,'side elevation lost its framed openings')
  const c=cells[0],a=c.corners[1],b=c.corners[2],dx=b[0]-a[0],dz=b[1]-a[1]
  const along=([x,y,z])=>(dx*(x-a[0])+dz*(z-a[1]))/(dx*dx+dz*dz)
  const facets=view.parts.filter(p=>p.cellId==='a'&&p.face==='side'&&p.edge===1&&p.level===level)
  const tint=(u,h)=>{
   const mats=[]
   for(const {start,end} of facets)for(let i=start;i<end;i+=3){
    const p=[i,i+1,i+2].map(j=>{const q=coord(view.mesh,j);return [along(q),q[1]-BASE-level*W]})
    const side=(a,b)=>(b[0]-a[0])*(h-a[1])-(b[1]-a[1])*(u-a[0])
    const ends=p.map((a,j)=>side(a,p[(j+1)%3]))
    if(ends.every(t=>t>1e-9)||ends.every(t=>t< -1e-9))mats.push(view.mesh.v[view.mesh.i[i]*11+6])
   }
   return mats
  }
  for(const h of [.955,1.05,1.18,1.34,1.62,1.744,1.892,2.05,2.18])for(let i=0;i<79;i++){
   const u=(i+.341)/79
   if(u<.13||u>.87)continue
   assert.equal(tint(u,h).length,1,'return wall has competing surfaces at '+u+','+h)
  }
  for(const id of Object.values(mat))assert.ok(materialIn(side).has(id))
  const normal=([x,,z])=>(dz*(x-a[0])-dx*(z-a[1]))/Math.hypot(dx,dz)
  const jambs=Array.from({length:(side.end-side.start)/3},(_,i)=>side.start+i*3).filter(i=>{
   if(view.mesh.v[view.mesh.i[i]*11+6]!==mat.stone)return false
   const p=[i,i+1,i+2].map(j=>normal(coord(view.mesh,j)))
   return Math.max(...p)-Math.min(...p)>.035
  })
  assert.ok(jambs.length>0,'the return is painted on rather than inset with real jambs')
  const distinct=(u0,u1,h,id)=>{let n=0;for(let i=0;i<50;i++)if(tint(u0+(i+.341)*(u1-u0)/50,h).includes(id))n++;return n}
  // The vent is higher and far narrower than the two glazing lights.
  assert.ok(distinct(.2,.8,1.3,mat.glass)>7)
  assert.ok(distinct(.2,.8,1.3,swatch('dark'))>0)
  assert.ok(distinct(.2,.8,1.9,swatch('dark'))>3)
 }
 const filled=build([...set,v('b',1)],{facadeStreet:true,bangladesh:true,frontEdges})
 assert.equal(filled.parts.some(p=>p.cellId==='a'&&p.accessory&&p.face==='side'&&p.edge===1&&p.level===1),false)
 const legacy=build(set,{facadeStreet:false,bangladesh:true,frontEdges})
 assert.equal(legacy.parts.some(p=>p.accessory&&p.face==='side'&&p.edge===1),false)
})


test('both shipped Road 6 starter blocks contain actual framed upper returns',()=>{
 const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
 const layout=buildPainterGrid(world)
 assert.equal(new Set(layout.map(cell=>cell.blockId)).size,2)
 const seed=createVoxelPainter(layout).entries()
 const view=build(seed,{facadeStreet:true,bangladesh:true},layout)
 const cellsById=new Map(layout.map(cell=>[cell.id,cell]))
 const blocks=new Set(view.parts.filter(p=>
  p.face==='side'&&p.accessory&&p.level>0&&!cellsById.get(p.cellId).frontEdges.includes(p.edge)
 ).map(p=>cellsById.get(p.cellId).blockId))
 assert.equal(blocks.size,2,'shipped Road 6 geometry never renders upper returns in both blocks')
})

test('carving several floors runs visible supports to real ground or the occupied roof below',()=>{
 const top=v('a',3), stack=[v('a',0),v('a',1),v('a',2),top]
 const span=(entries,opts={})=>{
  const {mesh,occluders}=build(entries,opts)
  const capY=(opts.baseY??BASE)+3*W
  const ranges=occluders.filter(p=>p.cellId==='a'&&p.level===3&&p.face==='occluder').map(p=>
   Array.from({length:p.end-p.start},(_,i)=>coord(mesh,p.start+i)[1]))
  return ranges.filter(ys=>ys.some(y=>y<capY-1e-7)).map(ys=>[Math.min(...ys),Math.max(...ys)])
 }
 assert.deepEqual(span(stack),[],'continuous occupied floors need no support overlay')
 for(const entries of [stack.filter(p=>p.level!==2),[stack[0],top],[top]]){
  const links=span(entries)
  assert.equal(links.length,1)
  assert.ok(Math.abs(links[0][1]-(BASE+3*W))<1e-7,'support does not meet underside')
  const floor=entries.at(-2)?.level
  if(floor===undefined)assert.ok(links[0][0]<=-.42,'support stops above terrain')
  else{
   const roof=BASE+(floor+1)*W
   assert.ok(links[0][0]<=roof-.57&&links[0][0]>roof-.75,'support does not meet the sloped roof below')
  }
 }
 const raised=span([top],{baseY:1,supportGroundY:.4})
 assert.equal(raised[0][0],.4,'custom terrain elevation must be explicit and honored')
})
