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

const yardExpect=new Map([
 ['r17232470',1],['r7345041',1],['r7346847',1],
 ['w1030629517',7],['w1032421691',1],['w1035193889',7],['w352023897',7],['w352025193',7],
 ['w441737427',7],['w500376065',6],['w501376335',7],['w501608588',1],['w501946155',7],
 ['w501962270',1],['w502252048',7],['w502526457',9],['w502544826',5],['w505279422',9],
 ['w508660861',7],['w508660883',7],['w976818276',7],['w991191768',7]
])
const yardBounds=m=>Array.from({length:3},(_,a)=>{
 const v=m.v.filter((_,i)=>i%11===a)
 return [Math.min(...v),Math.max(...v)]
})
const yardRoof=m=>Array.from({length:m.i.length/3},(_,i)=>m.i.slice(i*3,i*3+3).map(k=>m.v.slice(k*11,k*11+11)))
 .filter(t=>t.every(v=>v[9]===6&&v[1]===t[0][1]&&v[4]>.95))
const yardDist=(p,a,b)=>{
 const x=b[0]-a[0],z=b[1]-a[1],d=x*x+z*z
 const q=d?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/d)):0
 return Math.hypot(p[0]-a[0]-q*x,p[1]-a[1]-q*z)
}
const yardCross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const yardIn=(p,ring)=>{
 let count=0
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length]
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))count++
 }
 return count%2===1
}
const yardGap=(a,b)=>{
 if(yardIn(a[0],b)||yardIn(b[0],a))return 0
 let gap=Infinity
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
  const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length]
  if(yardCross(p,q,r)*yardCross(p,q,s)<0&&yardCross(r,s,p)*yardCross(r,s,q)<0)return 0
  gap=Math.min(gap,yardDist(p,r,s),yardDist(q,r,s),yardDist(r,p,q),yardDist(s,p,q))
 }
 return gap
}
const yardNeighborIndex=[...new Set([...model.grid.values()].flat())].filter(o=>o.layer==='buildings')
const yardPlans={context:true,priorParts:0,maxArea:900,maxYardVertices:24,irregular:true,eligibleRoads:true,separate:frontageSeparated,yard:'multi'}
let yardOpeningCount=0,yardMultiCount=0
for(const [id,bays] of yardExpect){
 const o=model.registry.get('buildings:'+id),n=receipts.length,before=mesh(id,base),after=mesh(id,preview)
 assert.equal(receipts.length,n+1,id+' did not emit a yard-side opening')
 const hit=receipts.at(-1)
 assert.equal(hit.id,id)
 assert.equal(hit.exposure,'yard')
 assert.equal(hit.clearance,8)
 assert.equal(hit.bays??1,bays,id+' window-bay count')
 assert.equal(hit.openings,bays*3,id+' must emit three real openings per bay')
 assert.equal((after.i.length-before.i.length)/3,bays*62-2,id+' index-count coverage')
 assert.ok(yardBounds(before).flat().every((n,i)=>Math.abs(n-yardBounds(after).flat()[i])<1e-8),id+' world bounds moved')
 const ro=yardRoof(before)
 assert.ok(ro.length,id+' has no roof control')
 assert.deepEqual(yardRoof(after),ro,id+' roof changed')
 yardOpeningCount+=hit.openings
 if(bays===1)continue
 yardMultiCount++
 const plan=insetFront(model,o,yardPlans)
 assert.equal(plan.bands.length,bays,id+' plan vs renderer band count')
 assert.equal(plan.covered,hit.coverage)
 assert.equal(plan.span,hit.span)
 assert.ok(plan.covered>=.25&&plan.span>=.55,id+' sparse centered ribbon does not qualify')
 assert.ok(plan.width>28&&plan.width<=45)
 for(const [i,p] of plan.bands.entries()){
  assert.equal(p.edge,plan.edge)
  assert.equal(p.depth,.22)
  assert.equal(p.half,1.17)
  assert.ok(Math.abs(p.offset)+p.half+.025<p.width/2)
  if(i)assert.ok(p.offset-plan.bands[i-1].offset>2*p.half+.5,id+' adjacent strips overlap')
  const at=(x,d)=>[p.x+x*p.ux-d*p.nx,p.z+x*p.uz-d*p.nz]
  const n=p.half+.24,strip=[at(-n,-.02),at(n,-.02),at(n,-8),at(-n,-8)]
  assert.ok(yardGap(strip,o.rr[0])>.005,id+' yard ray crossed its own perimeter')
  for(const x of [-p.half,0,p.half])for(const d of [.025,p.depth,p.depth+.035]){
   const v=at(x,d)
   assert.ok(yardIn(v,o.rr[0])&&!o.rr.slice(1).some(h=>yardIn(v,h)),id+' recess penetrated its received shell')
  }
  const lx=Math.min(...strip.map(x=>x[0]))-.005,lz=Math.min(...strip.map(x=>x[1]))-.005
  const hx=Math.max(...strip.map(x=>x[0]))+.005,hz=Math.max(...strip.map(x=>x[1]))+.005
  for(const b of yardNeighborIndex)
   if(b!==o&&b.b[0]<=hx&&b.b[2]>=lx&&b.b[1]<=hz&&b.b[3]>=lz)assert.ok(yardGap(strip,b.rr[0])>.005,id+' band strikes '+b.id)
 }
}
assert.equal(yardOpeningCount,357)
assert.equal(yardMultiCount,16)
const yardTarget=model.registry.get('buildings:w508660861'),yardOriginal=insetFront(model,yardTarget,yardPlans)
const yardMiddle=yardOriginal.bands.find(p=>p.offset===0),yardCenter=[yardMiddle.x+yardMiddle.nx*5,yardMiddle.z+yardMiddle.nz*5]
const buffer=.22
const yardInjected={id:'test-neighbor-in-certified-strip',layer:'buildings',rr:[[
 [yardCenter[0]-buffer,yardCenter[1]-buffer],[yardCenter[0]+buffer,yardCenter[1]-buffer],
 [yardCenter[0]+buffer,yardCenter[1]+buffer],[yardCenter[0]-buffer,yardCenter[1]+buffer]
]],b:[yardCenter[0]-buffer,yardCenter[1]-buffer,yardCenter[0]+buffer,yardCenter[1]+buffer]}
const yardGrid=new Map(model.grid)
const yardCell=yardCenter.map(v=>Math.floor(v/512)).join(',')
yardGrid.set(yardCell,[...(yardGrid.get(yardCell)??[]),yardInjected])
const yardBlocked=insetFront({...model,grid:yardGrid},yardTarget,yardPlans)
assert.ok(yardBlocked?.bands.length>=3,'blocked middle should not erase other eligible strips')
assert.ok(yardBlocked.bands.every(p=>Math.hypot(p.x-yardMiddle.x,p.z-yardMiddle.z)>p.half),'blocked middle was not rejected')
console.log('PASS: all 22 yard-side receipts; 357 windows, 16 multibay walls, unchanged bounds/roofs and synthetic obstruction rejection')

{
const rect=(l,b,r,t)=>[[l,b],[r,b],[r,t],[l,t]]
const house={id:'w123',f:{type:'house',levels:2},art:{kind:'mapped-shell'},rr:[rect(0,0,3,3)],area:9,b:[0,0,3,3],layer:'buildings'}
const ob=(l,b,r,t,i)=>({id:'n'+i,rr:[rect(l,b,r,t)],b:[l,b,r,t],layer:'buildings'})
const neighbors=[
  ob(-10,-10,-.05,10,1),ob(3.05,-10,10,10,2),ob(-10,3.05,10,10,3),ob(-10,-10,10,-.05,4)
]
function run(h,o){
 const grid=new Map(['0,0','-1,0','0,-1','-1,-1'].map(k=>[k,[h,...o]]))
 const receipts=[]
 const map={features:[h]}
 const orig=geometry(map,null,new Map()).main
 const got=geometry(map,null,new Map(),null,null,makeSmallInsetPreview({grid},new Map(),m=>m,x=>receipts.push(x))).main
 return {orig,got,receipts}
}
const open=run(house,neighbors.slice(0,3))
assert.equal(open.receipts.length,1,'clear yard on compact mapped house needs one modeled wall')
assert.equal(open.receipts[0].openings,2)
assert.equal(open.receipts[0].exposure,'yard')
assert.equal(open.receipts[0].clearance,8)
assert.ok(open.got.i.length>open.orig.i.length)
for(const v of [
 run(house,neighbors),
 run({...house,f:{...house.f,name:'verified landmark'}},[]),
 run({...house,f:{...house.f,type:'school'}},[]),
 run({...house,art:{...house.art,reference:true}},[]),
 run({...house,gameFootprintEstimate:true},[]),
 run({...house,area:7.5,rr:[rect(0,0,2.5,3)],b:[0,0,2.5,3]},[]),
]){
 assert.deepEqual(v.receipts,[])
 assert.deepEqual(v.got,v.orig)
}
console.log('compact red/green + six strict negative controls passed')
}

await import("./commercial-upper-preview.mjs")

await import("./courtyard-recess-preview.mjs")
