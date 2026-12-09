import assert from 'node:assert/strict'
import test from 'node:test'
import {createVoxelPainter} from '../site/painter-voxels.js'

const make=(id,x)=>({id,blockId:'scope-base',row:0,col:x,cornerIds:['a','b','c','d'].map(q=>q+id),corners:[[x,0],[x+1,0],[x+1,1],[x,1]]})
const cells=[make('plot1',0),make('plot2',2)]
const worldSeed=[{cellId:'plot1',level:0,swatch:'residence'},{cellId:'plot1',level:1,swatch:'residence'}]
test('the mapped baseline lives in an independent draft key and never overwrites prior edits',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
 const legacy=createVoxelPainter(cells,{storage,storageKey:'starter'})
 legacy.apply({cellId:'plot2',level:0},'shop')
 const previous=map.get('starter')
 const pilot=()=>createVoxelPainter(cells,{storage,storageKey:'road-frame',seed:worldSeed})
 const model=pilot()
 assert.deepEqual(model.entries(),worldSeed)
 model.apply({cellId:'plot1',level:1},null)
 const reopened=pilot()
 assert.equal(reopened.get('plot1',1),null)
 assert.equal(reopened.storageStatus(),'restored')
 assert.equal(map.get('starter'),previous)
 assert.ok(reopened.reset())
 assert.deepEqual(reopened.entries(),worldSeed)
 assert.ok(reopened.undo())
 assert.equal(reopened.get('plot1',1),null)
})
test('unknown cells, unsupported swatches or duplicate mapped rows fail closed',()=>{
 for(const seed of [[{...worldSeed[0],cellId:'not-in-frame'}],[{...worldSeed[0],swatch:'unknown'}],[worldSeed[0],worldSeed[0]],[null]]){
  assert.throws(()=>createVoxelPainter(cells,{seed}),/Invalid map seed/)
 }
})
