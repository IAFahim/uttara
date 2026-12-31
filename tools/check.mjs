import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { exportTiles } from './export-tiles.mjs'
const origin={lat:23.863,lon:90.379};const trial={origin,roads:[{id:'w1',pts:[[-26,-26],[26,26]],bridge:true,layer:1,surface:'asphalt',lanes:'2',startNode:41,endNode:42}],sectors:[{id:'sector-1',center:[3,4]}],waterways:[{id:'w2',pts:[[1,0],[2,3]]}]}
const split=exportTiles(trial,16)
assert.deepEqual(split.tiles.map(x=>x.tile),[[-2,-2],[-1,-1],[0,0],[1,1]])
const pieces=split.tiles.flatMap(t=>t.roads)
assert.deepEqual(pieces[0].pts,[[-26,-26],[-16,-16]])
assert.deepEqual(pieces.at(-1).pts,[[16,16],[26,26]])
assert.equal(new Set(pieces.map(p=>p.id)).size,4)
assert.ok(pieces.every(p=>p.sourceId==='w1'&&p.bridge&&p.layer===1))
assert.deepEqual(exportTiles(trial,16),split)
assert.equal(pieces[0].startNode,41);assert.equal(pieces.at(-1).endNode,42)
assert.ok(pieces.every(p=>p.surface==='asphalt'&&p.lanes==='2'))
assert.equal(split.tiles.flatMap(t=>t.sectors).length,1)
assert.equal(split.tiles.flatMap(t=>t.waterways).length,1)
const lake=exportTiles({water:[{id:'lake1',center:[2,2],pts:[[-2,-2],[33,2],[1,16]]}]},16)
assert.equal(lake.tiles.flatMap(t=>t.water).length,1)
assert.ok(lake.tiles.find(t=>t.tile[0]===2).refs.some(r=>r.id==='lake1'&&r.owner.join(',')==='0,0'))
const changed=exportTiles(trial,16,{version:1,origin,surfaces:{w1:'mud',unknown:'concrete'}})
assert.ok(changed.tiles.flatMap(t=>t.roads).every(r=>r.surface==='mud'))
assert.equal(changed.ignoredSurfaceOverrides,1)
assert.throws(()=>exportTiles(trial,16,{version:1,origin:{lat:24,lon:90.379},surfaces:{w1:'mud'}}))
assert.throws(()=>exportTiles(trial,0))
if(!process.argv.includes('--source-only')){
  await import('../tests/model-gallery.mjs')
  await import('../tests/road-edge-lots.mjs')
  await import('../tests/exterior-road-bends.mjs')
  await import('../tests/pavement-preview.mjs')
  await import('../tests/inventory-width-preview.mjs')
  await import('../tests/mrt6-grade.mjs')
  const w=JSON.parse(await readFile('site/data/world.json','utf8'))
  assert.ok(Array.isArray(w.roads)&&w.roads.length>50)
  assert.ok(Array.isArray(w.buildings)&&w.buildings.length>100)
  for (const which of ['roads','buildings']){
    let n=0
    for(const f of w[which]){
      const p=f.pts??f.points
      assert.ok(Array.isArray(p)&&p.length>=(which==='roads'?2:3))
      assert.ok(p.every(q=>Array.isArray(q)&&Number.isFinite(q[0])&&Number.isFinite(q[1])))
      ++n
    }
    console.log(which,n)
  }
  assert.deepEqual([...new Set(w.sectors.map(s=>s.number))].sort((a,b)=>a-b),Array.from({length:18},(_,i)=>i+1))
  const ids=new Set(), endpoints=new Map()
  for(const r of w.roads){
    assert.ok(typeof r.id==='string'&&r.id&&!ids.has(r.id))
    ids.add(r.id)
    const pp=r.pts??r.points
    for(const [id,p] of [[r.startNode,pp[0]],[r.endNode,pp.at(-1)]]){
      if(id==null)continue
      const before=endpoints.get(id)
      if(before)assert.deepEqual(before,p,'OSM node '+id+' spans different coordinates')
      else endpoints.set(id,p)
    }
  }
  assert.ok(endpoints.size>100)
  const hashes={
    base:'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
    emission:'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
    attributes:'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'
  }
  for(const [k,h] of Object.entries(hashes)){
    const png=await readFile('site/textures/'+k+'.png')
    assert.equal(createHash('sha256').update(png).digest('hex'),h)
    assert.equal(png.readUInt32BE(16),128);assert.equal(png.readUInt32BE(20),128)
  }
  const map=exportTiles(w)
  assert.ok(map.tiles.length>10)
  console.log('verified original PixPal PNGs and '+map.tiles.length+' modular tiles')
}
