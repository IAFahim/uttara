import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,findRoad} from '../site/render-geometry.js'
import {cityProfile,cityInsetWalls} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {appendSmuct} from '../site/landmarks/smuct.js'
import {frontageSeparated,makeSmallInsetPreview} from '../site/small-inset-preview.js'
import {insetFront} from '../site/architecture-inset-bd.js'

const load=name=>JSON.parse(readFileSync(new URL('../site/data/'+name,import.meta.url)))
const world=load('world.json'),evidence=indexStreetEvidence(load('street-evidence.json'),world)
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const base=cityInsetWalls(model,evidence.byBuilding,true,undefined,true,true,evidence)
const receipts=[]
const preview=makeSmallInsetPreview(model,evidence.byBuilding,base,r=>receipts.push(r))
const mesh=(id,walls)=>geometry({features:[model.registry.get('buildings:'+id)]},null,new Map(),null,appendSmuct,walls).main
const openings=['w501312203','w1323966887','w502540118','w502529151','w500107069','w989177156','w502525277','w502010127','w501639029','w1255480536','w1425068426','w441452869']
for(const id of openings){
 const n=receipts.length,before=mesh(id,base),after=mesh(id,preview)
 assert.equal(receipts.length,n+1,id+' did not add a recessed wall')
 const applied=receipts.at(-1)
 assert.equal(applied.id,id)
 assert.equal(applied.openings,3)
 assert.equal(applied.mode,'style-estimate')
 if(['w501639029','w1255480536','w1425068426','w441452869'].includes(id)){assert.equal(applied.exposure,'yard');assert.equal(applied.clearance,8)}
 assert.ok(after.i.length>before.i.length)
 assert.ok(applied.triangles*3>after.i.length-before.i.length)
 const bounds=m=>{
  const v=m.v,lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity)
  for(let i=0;i<v.length;i+=11)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],v[i+a]);hi[a]=Math.max(hi[a],v[i+a])}
  return [...lo,...hi]
 }
 assert.ok(bounds(after).every((v,i)=>Math.abs(v-bounds(before)[i])<1e-8),id+' added a protrusion')
 const roof=m=>{
  const faces=[]
  for(let i=0;i<m.i.length;i+=3){
   const tri=m.i.slice(i,i+3).map(k=>m.v.slice(k*11,k*11+11))
   if(tri.every(v=>v[9]===6&&v[1]===tri[0][1]&&v[4]>.95))faces.push(tri)
  }
  return faces
 }
 assert.ok(roof(before).length,id+' has no upward roof geometry')
 assert.deepEqual(roof(after),roof(before),id+' roof geometry changed')
 assert.deepEqual(mesh(id,preview),after,id+' rebuilt differently')
}
for(const id of ['w490287434','w875683196','w587809868','w499025852','w502283581']){
 const n=receipts.length
 assert.deepEqual(mesh(id,preview),mesh(id,base),id+' changed authored or existing geometry')
 assert.equal(receipts.length,n)
}
console.log(`PASS: ${openings.length} recessed-wall witnesses preserve world bounds and roofs; 5 authored or existing buildings unchanged`)

for(const id of ['w502281029','w505249112','w610204234','w500069041']){
 const o=model.registry.get('buildings:'+id)
 const n=receipts.length,before=mesh(id,base),after=mesh(id,preview)
 assert.ok(after.i.length>before.i.length,id+' lost its modeled façade')
 assert.equal(receipts.length,n+1)
 const applied=receipts.at(-1)
 assert.equal(applied.id,id)
 assert.equal(applied.openings,3)
 if(applied.exposure==='yard'){
  assert.equal(applied.clearance,8)
  continue
 }
 const options={context:true,priorParts:0,irregular:true,eligibleRoads:true,maxArea:900}
 const p=insetFront(model,o,options)||insetFront(model,o,{...options,separate:frontageSeparated})
 const {x,z,ux,uz,nx,nz,half}=p
 const q=findRoad(model,x,z,{radius:38,paved:true,elevation:0,accept:road=>road.id===p.road})
 const run=(q.dist-q.width*.5)/q.dist,dx=(q.x-x)*run,dz=(q.z-z)*run
 const at=u=>[x+u*ux+.02*nx,z+u*uz+.02*nz]
 const left=at(-half-.09),right=at(half+.09)
 const outside=[right,[right[0]+dx,right[1]+dz],[left[0]+dx,left[1]+dz],left]
 assert.ok(frontageSeparated(outside,o.rr[0]),id+' street approach goes through its own shell')
}

const house={id:'w123',f:{type:'house',levels:2},rr:[[[0,0],[6,0],[6,6],[0,6]]],area:36,layer:'buildings',b:[0,0,6,6]}
const street=(id,z,highway,extra={})=>({id,layer:'roads',f:{highway,...extra},rr:[[[-10,z],[16,z]]],width:5})
const publicRoad=street('pub',-17,'residential'), path=street('path',-1,'footway')
const privateLane=street('priv',-3,'service',{access:'private'}), raised=street('raised',-2,'residential',{bridge:'yes'})
const options={context:true,priorParts:0,irregular:true}
const at=(roads,eligibleRoads)=>{
  const items=[house,...roads]
  const grid=new Map(['0,0','-1,0','0,-1','-1,-1'].map(k=>[k,items]))
  return insetFront({grid},house,{...options,eligibleRoads})
}
const original=at([publicRoad],false)
assert.equal(original?.road,'pub')
for(const decoy of [path,privateLane,raised]){
  assert.equal(at([decoy,publicRoad],false),null)
  assert.deepEqual(at([decoy,publicRoad],true),original)
  assert.equal(at([decoy],true),null)
}
assert.deepEqual(at([publicRoad],true),original)

const concave=[[0,-3],[1,-3],[1,-13],[5,-13],[5,-3],[6,-3],[6,-14],[0,-14]]
const blocker={id:'w456',layer:'buildings',b:[0,-14,6,-3],rr:[concave]}
const closed={...blocker,rr:[[[0,-3],[6,-3],[6,-14],[0,-14]]]}
const gapRoad=street('gap',-12,'residential')
const withBlocker=(neighbor,separate,...others)=>{
 const items=[house,gapRoad,neighbor,...others]
 const grid=new Map(['0,0','-1,0','0,-1','-1,-1'].map(k=>[k,items]))
 return insetFront({grid},house,{...options,separate})
}
assert.equal(withBlocker(blocker),null)
assert.equal(withBlocker(blocker,frontageSeparated)?.road,'gap')
assert.equal(withBlocker(closed,frontageSeparated),null)
const beside=x=>({id:'w789',layer:'buildings',b:[x,-7,x+.8,-4],rr:[[[x,-7],[x+.8,-7],[x+.8,-4],[x,-4]]]})
assert.equal(withBlocker(blocker,frontageSeparated,beside(4.263)),null,'3 mm gap must not clear')
assert.equal(withBlocker(blocker,frontageSeparated,beside(4.267))?.road,'gap','7 mm gap should clear')
const outer=[[0,0],[4,0],[4,4],[0,4]]
assert.equal(frontageSeparated(outer,[[1,1],[3,1],[3,3],[1,3]]),false)
assert.equal(frontageSeparated(outer,[[1,-1],[2,-1],[2,5],[1,5]]),false)
assert.equal(frontageSeparated(outer,[[4.003,1],[5,1],[5,3],[4.003,3]]),false)

const blank={...house,art:{kind:'mapped-shell'},area:12.25,rr:[[[0,0],[3.5,0],[3.5,3.5],[0,3.5]]],b:[0,0,3.5,3.5]}
const rectangles=[
 [[-4,-4],[-.05,-4],[-.05,10],[-4,10]],
 [[3.55,-4],[10,-4],[10,10],[3.55,10]],
 [[-4,3.55],[10,3.55],[10,10],[-4,10]],
 [[-4,-4],[10,-4],[10,-.05],[-4,-.05]]
]
const shape=(ring,i)=>({id:'n'+i,layer:'buildings',rr:[ring],
 b:[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))]})
function testYard(house,walls){
 const grid=new Map(['0,0','-1,0','0,-1','-1,-1'].map(k=>[k,[house,...walls.map(shape)]]))
 const receipts=[],stock=geometry({features:[house]},null,new Map()).main
 const meshed=geometry({features:[house]},null,new Map(),null,null,makeSmallInsetPreview({grid},new Map(),m=>m,r=>receipts.push(r))).main
 return {stock,meshed,receipts}
}
const side=testYard(blank,rectangles.slice(0,3))
assert.equal(side.receipts.length,1,'a clear yard needs a modeled wall opening even without mapped street frontage')
assert.equal(side.receipts[0].openings,2)
assert.equal(side.receipts[0].exposure,'yard')
assert.ok(side.meshed.v.some((v,i)=>i%11===2&&v<0&&v>-.24),'glass must be recessed into the unblocked south wall')
const closedYard=testYard(blank,rectangles)
assert.deepEqual(closedYard.meshed,closedYard.stock,'never place openings against a neighbor')
assert.deepEqual(closedYard.receipts,[])
const named=testYard({...blank,f:{...blank.f,name:'Verified home'}},[])
assert.deepEqual(named.meshed,named.stock)

const offsetWall={...house,id:'w918',f:{type:'house',levels:2},art:{kind:'mapped-shell'},area:64,
  rr:[[[0,0],[8,0],[8,8],[0,8]]],b:[0,0,8,8]}
const slab=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]
const walls=[slab(-.2,-1,-.05,9),slab(8.05,-1,8.2,9),slab(-1,8.05,9,8.3),slab(3.45,-4,8.4,-1)]
const open=testYard(offsetWall,walls)
assert.equal(open.receipts.length,1,'the clear end of a side wall needs an opening even when the midpoint is blocked')
assert.ok(open.receipts[0].clearance>=4.5)
assert.ok(open.receipts[0].view[0]<2)
assert.deepEqual(testYard(offsetWall,[...walls,slab(-.05,-4,3.45,-1)]).receipts,[])
const extents=m=>[0,1,2].map(k=>{
 const values=m.v.filter((_,i)=>i%11===k)
 return [Math.min(...values),Math.max(...values)]
})
assert.deepEqual(extents(open.meshed),extents(open.stock),'an offset opening does not move the wall endpoints or roof')
const slotWalls=[...rectangles.slice(0,3),
 [[-4,-9],[1.08,-9],[1.08,-.05],[-4,-.05]],
 [[2.42,-9],[10,-9],[10,-.05],[2.42,-.05]]
]
const slot=testYard(blank,slotWalls)
assert.equal(slot.receipts.length,1,'a narrow clear yard should get a recessed window')
assert.equal(slot.receipts[0].clearance,8)
assert.equal(slot.receipts[0].openings,2)
assert.ok(slot.meshed.v.some((v,i)=>i%11===2&&v<-.08&&v>-.24),'glass remains inside the source wall')
assert.deepEqual(extents(slot.meshed),extents(slot.stock))
const blockedSlot=testYard(blank,[...slotWalls,[[1.05,-4],[2.45,-4],[2.45,-3],[1.05,-3]]])
assert.deepEqual(blockedSlot.meshed,blockedSlot.stock,'do not shorten the clearance to fit a window')

const quarterWalls=[...walls.slice(0,3),slab(-1,-9,1.84,-.05),slab(3.18,-9,9,-.05)]
const quarter=testYard(offsetWall,quarterWalls)
assert.equal(quarter.receipts.length,1,'an off-center gap away from the middle and wall ends needs a window')
assert.ok(quarter.receipts[0].view[0]>2.48&&quarter.receipts[0].view[0]<2.54)
assert.deepEqual(extents(quarter.stock),extents(quarter.meshed))
assert.deepEqual(testYard(offsetWall,[...quarterWalls,slab(1.83,-5,3.2,-1)]).receipts,[])

const gapWalls=[...walls.slice(0,3),slab(-1,-9,2.37,-.05),slab(3.65,-9,9,-.05)]
const gap=testYard(offsetWall,gapWalls)
assert.equal(gap.receipts.length,1,'a window can fit a clear gap between the sampled quarter points')
assert.ok(gap.receipts[0].view[0]>2.99&&gap.receipts[0].view[0]<3.02)
assert.deepEqual(extents(gap.stock),extents(gap.meshed))
assert.deepEqual(testYard(offsetWall,[...gapWalls,slab(2.35,-5,3.67,-1)]).receipts,[])

const industrial={...offsetWall,id:'w232',f:{type:'industrial',height:8.1},area:440,
  rr:[[[0,0],[22,0],[22,20],[0,20]]],b:[0,0,22,20]}
for(const ring of [industrial.rr[0],[...industrial.rr[0]].reverse()]){
 const out=testYard({...industrial,rr:[ring]},[])
 assert.equal(out.receipts.length,1,'a mapped industrial shell needs structurally modeled cladding')
 assert.equal(out.receipts[0].mode,'industrial-cladding-estimate')
 assert.equal(out.receipts[0].walls,4)
 assert.equal(out.receipts[0].bays,24)
 assert.deepEqual(extents(out.stock),extents(out.meshed))
 const roof=mesh=>{const p=[];for(let i=0;i<mesh.v.length;i+=11)if(mesh.v[i+9]===6)p.push(mesh.v.slice(i,i+11));return p}
 assert.deepEqual(roof(out.stock),roof(out.meshed))
 const inward=(x,z)=>Math.min(x,22-x,z,20-z)
 for(let i=0;i<out.meshed.v.length;i+=11){
   const [x,,z]=out.meshed.v.slice(i,i+3)
   assert.ok(inward(x,-z)>=-1e-9&&inward(x,-z)<=.07500001)
 }
 assert.ok(out.meshed.v.some((z,i)=>i%11===2&&Math.abs(z+.075)<1e-9),'the wall must have real recessed faces')
 assert.equal(out.meshed.i.length/3-out.stock.i.length/3,out.receipts[0].triangles-8)
 const v=out.meshed.v
 for(let i=0;i<out.meshed.i.length;i+=3){
   const [a,b,c]=out.meshed.i.slice(i,i+3).map(j=>j*11)
   if(v[a+9]===6||!v[a+4])continue
   const y=(v[b+2]-v[a+2])*(v[c]-v[a])-(v[b]-v[a])*(v[c+2]-v[a+2])
   assert.ok(y*v[a+4]>0,'recess caps must face their free space at either winding')
 }
}
const anonymous=testYard({...industrial,f:{type:'yes',height:8.1}},[])
assert.ok(anonymous.receipts.every(r=>r.mode!=='industrial-cladding-estimate'))
for(const f of [{...industrial.f,name:'Named factory'},
 {type:'industrial',height:17},{...industrial.f,levels:3}]){
 const out=testYard({...industrial,f},[])
 assert.deepEqual(out.meshed,out.stock)
 assert.deepEqual(out.receipts,[])
}
