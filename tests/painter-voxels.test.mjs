import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {buildPainterGrid, PAINTER_BLOCK_ID} from '../site/painter-grid.js'
import {createVoxelPainter, VOXEL_HEIGHT, VOXEL_MAX_LEVEL, VOXEL_SWATCHES} from '../site/painter-voxels.js'

const cell = (blockId,row,col,offset=0) => {
 const corners=[[col,row],[col+1,row],[col+1,row+1],[col,row+1]].map(([x,y])=>[x+offset,y])
 return {id:blockId+':'+row+':'+col,blockId,row,col,corners,cornerIds:corners.map(p=>p.join(',')),centroid:[col+offset+.5,row+.5]}
}
const grid = [cell('west',0,0),cell('west',0,1),cell('west',1,0),cell('east',0,2)]
const [a,b,c,d] = grid.map(x=>x.id)
const hit = (cellId,level,face,edge) => ({cellId,level,face,edge})
const at = (cellId,level) => ({cellId,level})
const fresh = options => createVoxelPainter(grid,{seed:false,...options})

test('a ground click builds a voxel; side and top extend exactly once', () => {
 const p = fresh()
 assert.equal(VOXEL_HEIGHT,3.2)
 assert.equal(VOXEL_MAX_LEVEL,9)
 assert.deepEqual(VOXEL_SWATCHES,['residence','shop','apartment','mall','green','open'])
 assert.deepEqual(p.target(hit(a,0,'ground')),at(a,0))
 assert.equal(p.target(hit(a,0,'ground'),true),null)
 assert.equal(p.apply(p.target(hit(a,0,'ground')),'residence'),true)
 assert.equal(p.target(hit(a,0,'ground')),null)
 assert.equal(p.get(a,0),'residence')
 assert.equal(p.neighbor(a,1).id,b)
 assert.equal(p.neighbor(b,3).id,a)
 assert.equal(p.neighbor(a,2).id,c)
 assert.equal(p.neighbor(c,0).id,a)
 assert.equal(p.neighbor(b,1),null)
 assert.equal(p.target(hit(b,0,'top')),null)
 assert.equal(p.target(hit(b,0,'side',3),true),null)
 assert.equal(p.target(hit(a,0,'side',6),true),null)
 assert.equal(p.target(hit(b,0,'side',1)),null)
 assert.deepEqual(p.target(hit(a,0,'top')),at(a,1))
 assert.ok(p.apply(p.target(hit(a,0,'top')),'apartment'))
 assert.deepEqual(p.target(hit(a,1,'side',1)),at(b,1))
 assert.ok(p.apply(p.target(hit(a,1,'side',1)),'mall'))
 assert.equal(p.get(b,0),null)
 assert.equal(p.get(b,1),'mall')
 assert.equal(p.target(hit(a,1,'side',1)),null)
 assert.deepEqual(p.target(hit(b,1,'ground')),at(b,0))
 assert.deepEqual(p.target(hit(b,1,'top'),true),at(b,1))
 assert.ok(p.apply(p.target(hit(b,1,'top'),true),'clear'))
 assert.equal(p.get(b,1),null)
 assert.ok(p.undo())
 assert.equal(p.get(b,1),'mall')
 assert.equal(p.get(a,1),'apartment')
 assert.ok(p.redo())
 assert.equal(p.get(b,1),null)
 for (let n=1;n<VOXEL_MAX_LEVEL;n++) assert.ok(p.apply(p.target(hit(a,n,'top')),'shop'))
 assert.equal(p.target(hit(a,VOXEL_MAX_LEVEL,'top')),null)
 assert.equal(p.target(hit(a,9,'side',3)),null)
 assert.equal(p.apply(at('missing',0),'shop'),false)
 assert.equal(p.apply(at(a,-1),'shop'),false)
 assert.equal(p.apply(at(a,1.8),'shop'),false)
 assert.equal(p.apply(at(a,10),'shop'),false)
 assert.equal(p.apply(at(a,0),'__proto__'),false)
 assert.deepEqual(p.target(hit(a,9,'side',1),true),at(a,9))
 assert.equal(p.get(d,0),null)
})

test('one drag is one undo point; cancellation and no-op drags never persist', () => {
 const cache = new Map()
 let saves=0
 const storage={getItem:k=>cache.get(k),setItem(k,v){saves++;cache.set(k,v)}}
 const p=fresh({storage})
 assert.equal(p.storageStatus(),'empty')
 const initial=p.exportState()
 assert.ok(p.begin())
 assert.equal(p.begin(),false)
 assert.ok(p.apply(at(a,0),'shop'))
 assert.ok(p.apply(at(a,1),'residence'))
 assert.ok(p.apply(at(b,1),'apartment'))
 assert.equal(p.get(b,1),'apartment')
 assert.equal(p.exportState(),initial)
 assert.equal(p.canUndo(),false)
 assert.equal(p.undo(),false)
 assert.equal(p.reset(),false)
 assert.equal(p.importState(initial),false)
 assert.equal(saves,0)
 assert.ok(p.commit())
 assert.equal(saves,1)
 assert.equal(p.storageStatus(),'saved')
 const placed=p.exportState()
 assert.ok(p.undo())
 assert.equal(p.exportState(),initial)
 assert.equal(saves,2)
 assert.equal(p.canUndo(),false)
 assert.ok(p.redo())
 assert.equal(p.exportState(),placed)
 assert.equal(saves,3)
 assert.ok(p.begin())
 assert.ok(p.apply(at(a,1),null))
 assert.ok(p.cancel())
 assert.equal(p.get(a,1),'residence')
 assert.equal(p.exportState(),placed)
 assert.equal(saves,3)
 assert.ok(p.begin())
 assert.ok(p.apply(at(a,1),null))
 assert.ok(p.apply(at(a,1),'residence'))
 assert.equal(p.commit(),false)
 assert.equal(saves,3)
 assert.ok(p.undo())
 assert.ok(p.canRedo())
 assert.ok(p.apply(at(d,0),'mall'))
 assert.equal(p.canRedo(),false)
 assert.equal(p.redo(),false)
})

test('undo retention is bounded; Reset and imports undo exactly once', () => {
 const p=fresh({historyLimit:2})
 for (const x of [a,b,c,d]) assert.ok(p.apply(at(x,0),'shop'))
 assert.ok(p.undo())
 assert.ok(p.undo())
 assert.equal(p.undo(),false)
 assert.deepEqual(p.entries().map(v=>v.cellId),[a,b].sort())
 assert.ok(p.redo())
 assert.ok(p.redo())
 assert.equal(p.redo(),false)
 const initial=p.exportState()
 assert.ok(p.reset())
 assert.deepEqual(p.entries(),[])
 assert.ok(p.undo())
 assert.equal(p.exportState(),initial)
 assert.equal(p.importState(initial),true)
 assert.equal(p.canRedo(),true)
 const q=fresh()
 assert.ok(q.apply(at(a,2),'mall'))
 assert.ok(p.importState(q.exportState()))
 assert.deepEqual(p.entries(),q.entries())
 assert.ok(p.undo())
 assert.equal(p.exportState(),initial)
})

test('autosave restores only matching validated revisions without touching bad storage', () => {
 let raw=null, writes=0
 const storage={getItem:()=>raw,setItem:(k,v)=>{writes++;raw=v}}
 const p=fresh({storage})
 assert.ok(p.apply(at(c,0),'apartment'))
 assert.ok(p.apply(at(a,2),'shop'))
 assert.ok(p.apply(at(a,0),'mall'))
 assert.deepEqual(p.entries().map(v=>[v.cellId,v.level]),[[a,0],[a,2],[c,0]])
 const exported=p.exportState(), q=fresh({storage})
 assert.equal(q.storageStatus(),'restored')
 assert.equal(q.exportState(),exported)
 assert.equal(q.canUndo(),false)
 const packet=JSON.parse(exported), wrong={...packet,revision:'unrelated'}
 assert.equal(q.importState(wrong),false)
 const first=packet.voxels[0],variants=[
  {...packet,version:'1'},
  {...packet,unexpected:true},
  {...packet,voxels:[...packet.voxels,first]},
  {...packet,voxels:[...packet.voxels,{...first,cellId:'road:6'}]},
  {...packet,voxels:[{cellId:b,level:2,swatch:'apartment'},{...first,cellId:'road:6'}]},
  {...packet,voxels:[...packet.voxels,{...first,level:10}]},
  {...packet,voxels:[...packet.voxels,{...first,level:.5}]},
  {...packet,voxels:[...packet.voxels,{...first,swatch:'clear'}]},
  {...packet,voxels:[...packet.voxels,{...first,missing:true}]},
  {...packet,voxels:[...packet.voxels,null]},
  'x'.repeat(100000),
  'bad json',
 ]
 for(const v of variants) assert.equal(q.importState(v),false)
 assert.equal(q.exportState(),exported)
 assert.equal(q.canUndo(),false)
 assert.equal(writes,3)
 raw=JSON.stringify(wrong)
 const r=fresh({storage})
 assert.equal(r.storageStatus(),'invalid')
 assert.deepEqual(r.entries(),[])
 assert.equal(writes,3)
 assert.equal(raw,JSON.stringify(wrong))
 const blocked=fresh({storage:{getItem(){throw Error('read')},setItem(){throw Error('write')}}})
 assert.equal(blocked.storageStatus(),'unavailable')
 assert.ok(blocked.apply(at(a,0),'shop'))
 assert.equal(blocked.get(a,0),'shop')
 assert.equal(blocked.storageStatus(),'unavailable')
 const escaped=createVoxelPainter([],{revision:'\u0000'.repeat(120)})
 assert.equal(escaped.importState(escaped.exportState()),true)
})

test('render notification follows visible edits, not persistence-only commits', () => {
 const views=[]
 const p=fresh({onChange:()=>views.push(p.entries())})
 assert.ok(p.begin())
 assert.equal(views.length,0)
 assert.ok(p.apply(at(a,0),'shop'))
 assert.equal(views.length,1)
 assert.equal(views[0][0].swatch,'shop')
 assert.ok(p.cancel())
 assert.deepEqual(views[1],[])
 assert.ok(p.begin())
 assert.ok(p.apply(at(a,0),'shop'))
 assert.ok(p.commit())
 assert.equal(views.length,3)
 assert.ok(p.undo())
 assert.deepEqual(views[3],[])
 assert.ok(p.redo())
 assert.equal(views[4][0].swatch,'shop')
 const q=fresh()
 assert.ok(q.apply(at(b,0),'mall'))
 assert.ok(p.importState(q.exportState()))
 assert.equal(views[5][0].cellId,b)
 assert.ok(p.reset())
 assert.deepEqual(views[6],[])
})

test('real road-bounded Sector 3 grid controls data and seeded courtyard', () => {
 const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
 const cells=buildPainterGrid(world), before=JSON.stringify(cells)
 const p=createVoxelPainter(cells), reversed=createVoxelPainter([...cells].reverse())
 assert.equal(cells.length,72)
 assert.equal(p.exportState(),reversed.exportState())
 assert.equal(p.revision,reversed.revision)
 assert.equal(p.storageStatus(),'disabled')
 assert.ok(p.entries().length>120)
 assert.ok(new Set(p.entries().map(v=>v.swatch)).size===3)
 for (const c of cells) {
  const blockLink=c.blockId===PAINTER_BLOCK_ID ? c.col===5 ? 1 : -1 : c.col===0 ? 3 : -1
  if(blockLink>=0) assert.equal(p.neighbor(c.id,blockLink),null,'crosses Road 6')
  if (c.row>=2 && c.row<=3 && c.col>=2 && c.col<=3)
   assert.deepEqual(p.target(hit(c.id,0,'ground')),at(c.id,0),'seeded courtyard')
  for(let e=0;e<4;e++) {
   const n=p.neighbor(c.id,e)
   if(n) assert.equal(n.blockId,c.blockId)
  }
 }
 const courtyard=cells.find(x=>x.row===2&&x.col===2)
 assert.ok(p.apply(at(courtyard.id,0),'mall'))
 assert.ok(p.reset())
 assert.equal(p.exportState(),reversed.exportState())
 assert.equal(p.importState(createVoxelPainter(cells.slice(1)).exportState()),false)
 assert.equal(JSON.stringify(cells),before)
})
