import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {buildPainterGrid} from '../site/painter-grid.js'
import {buildSector3Topology} from '../site/painter-sector3-topology.js'
import {buildSector3Cells,alignSector3Footprints} from '../site/painter-sector3-cells.js'
import {planSector3MapSeed} from '../site/painter-sector3-seed.js'
import {makeFeatures} from '../site/render-geometry.js'
import {cityProfile} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {createVoxelPainter} from '../site/painter-voxels.js'

const read=k=>JSON.parse(readFileSync(new URL('../site/data/'+k+'.json',import.meta.url)))
const world=read('world'),city=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const mapped=indexStreetEvidence(read('street-evidence'),world).byBuilding
const grid=buildPainterGrid(world,city),frame=buildSector3Topology(world)
const cells=alignSector3Footprints(city,frame,[...grid,...buildSector3Cells(city,frame,grid).cells],mapped)
const seed=planSector3MapSeed(city,cells,mapped)
const plots=cells.filter(c=>!seed.blockedCellIds.has(c.id)&&(c.mappedId==null||seed.replacedIds.has(c.mappedId)))
const prefix='sector3-road-frame:w24525346:11106946393:266684321:266684321:'
const a=prefix+'0:0',b=prefix+'1:0'
const hit=(cellId,level,face,edge)=>({cellId,level,face,edge})
const grade=cellId=>hit(cellId,0,'ground')
const roof=(cellId,level)=>hit(cellId,level,'top')
const side=(cellId,level,edge)=>hit(cellId,level,'side',edge)
const at=(cellId,level)=>({cellId,level})
const fixture=options=>{
 let writes=0,changes=0,raw=options?.draft??null
 const storage={getItem:()=>raw,setItem(k,v){raw=v;writes++}}
 const p=createVoxelPainter(options?.reverse?[...plots].reverse():plots,{seed:seed.entries,storage,onChange:()=>changes++})
 assert.ok(p.neighbor(a,2)?.id===b)
 return {p,counters:()=>({writes,changes,raw})}
}
function place(p,pick,swatch='residence'){
 const target=p.target(pick,false,swatch)
 assert.ok(target)
 assert.ok(p.apply(target,swatch))
}
const added=(p,before)=>p.entries().filter(e=>!before.some(v=>v.cellId===e.cellId&&v.level===e.level))

test('right-clicking the only supporting grade floor is atomic on a real Sector 3 lot',()=>{
 const {p,counters}=fixture(),seedState=p.exportState()
 place(p,grade(a))
 place(p,roof(a,0),'apartment')
 place(p,roof(a,1),'mall')
 assert.ok(p.undo())
 assert.ok(p.canRedo())
 const target=p.target(side(a,0,3),true),stack=p.exportState(),before=counters()
 assert.deepEqual(target,at(a,0))
 assert.equal(p.apply(target,null),false,'right-click must not leave the upper floor suspended')
 assert.equal(p.removalStatus(target),'unsupported-span')
 assert.ok(p.begin())
 assert.equal(p.apply(target,'clear'),false)
 assert.equal(p.commit(),false)
 assert.equal(p.exportState(),stack)
 assert.deepEqual(counters(),before)
 assert.ok(p.canRedo())
 assert.equal(p.get(a,0),'residence')
 assert.equal(p.get(a,1),'apartment')
 assert.ok(p.redo())
 assert.equal(p.get(a,2),'mall')
 assert.ok(p.undo())
 assert.ok(p.undo())
 assert.ok(p.undo())
 assert.equal(p.exportState(),seedState)
})

test('one carved floor preserves a genuine face-connected span; Undo and Redo each take one step',()=>{
 const run=reverse=>{
  const {p,counters}=fixture({reverse}),initial=p.entries()
  place(p,grade(a),'shop')
  place(p,grade(b))
  place(p,roof(a,0),'apartment')
  place(p,side(a,1,2),'mall')
  const target=p.target(side(a,0,3),true), before=p.exportState(), prior=counters()
  assert.ok(p.begin())
  assert.ok(p.apply(target,null),'the existing face-connected span must stay')
  assert.equal(p.exportState(),before)
  assert.equal(counters().writes,prior.writes)
  assert.ok(p.commit())
  assert.deepEqual(added(p,initial),[
   {...at(a,1),swatch:'apartment'},{...at(b,0),swatch:'residence'},{...at(b,1),swatch:'mall'},
  ])
  const after=p.exportState()
  assert.equal(counters().writes,prior.writes+1)
  assert.equal(counters().changes,prior.changes+1)
  assert.ok(p.undo())
  assert.equal(p.exportState(),before)
  assert.equal(p.removalStatus(target),'supported-span')
  assert.ok(p.redo())
  assert.equal(p.exportState(),after)
  assert.equal(fixture({draft:after}).p.exportState(),after)
  return after
 }
 assert.equal(run(false),run(true))
})

test('a single floor and stuck legacy pieces remain erasable without writing on restore',()=>{
 const {p}=fixture(),baseline=p.exportState()
 place(p,grade(a),'shop')
 const lone=p.target(roof(a,0),true)
 assert.equal(p.removalStatus(lone),'safe')
 assert.ok(p.apply(lone,null))
 assert.equal(p.exportState(),baseline)
 const packet=JSON.parse(baseline)
 packet.voxels.push({...at(a,2),swatch:'apartment'},{...at(a,3),swatch:'mall'})
 const legacy=JSON.stringify(packet),{p:q,counters}=fixture({draft:legacy})
 assert.equal(q.storageStatus(),'restored')
 assert.deepEqual(counters(),{writes:0,changes:0,raw:legacy})
 assert.equal(q.get(a,2),'apartment')
 assert.equal(q.get(a,3),'mall')
 place(q,grade(b),'open')
 assert.equal(q.get(a,2),'apartment')
 const clean=q.target(roof(a,3),true)
 assert.ok(q.apply(clean,null))
 assert.equal(q.get(a,2),'apartment')
 assert.equal(q.get(b,0),'open')
 assert.equal(counters().writes,2)
})

test('removing a side-grown connector cannot strand a neighboring floor',()=>{
 const {p,counters}=fixture()
 place(p,grade(a))
 place(p,roof(a,0))
 place(p,side(a,1,2),'shop')
 const target=p.target(side(a,1,3),true)
 const before=counters()
 assert.equal(p.apply(target,null),false,'upper neighbor may depend on this connector even with no floor directly above')
 assert.equal(p.removalStatus(target),'unsupported-span')
 assert.deepEqual(counters(),before)
 assert.equal(p.get(b,1),'shop')
})
