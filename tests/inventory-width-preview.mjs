import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,findRoad} from '../site/render-geometry.js'
import {applyInventoryRoadWidths} from '../site/lot-setback-preview.js'

const read=name=>JSON.parse(readFileSync(new URL('../site/data/'+name,import.meta.url),'utf8'))
const world=read('world.json'),plan=read('road-width-inventory.json'),stock=makeFeatures(world),candidate=makeFeatures(world)
const source=stock.registry.get('roads:w1054316796:391698686:391698688')
const road=candidate.registry.get('roads:'+source.id),key=plan.rows[0][0]
const mesh=o=>geometry({features:[o]},null,new Map(),null).main
const [x,z]=[3986.6,609.8]

assert.equal(applyInventoryRoadWidths(candidate,world,{...plan,source:'old'}),0)
assert.equal(applyInventoryRoadWidths(candidate,world,{...plan,rows:[[key,[[0,0],[0,1]]],...plan.rows.slice(1)]}),0)
assert.equal(applyInventoryRoadWidths(candidate,world,plan,[3900,500,4100,650]),0)
assert.deepEqual(mesh(source),mesh(road))
assert.equal(applyInventoryRoadWidths(candidate,world,plan),27)
assert.equal(applyInventoryRoadWidths(candidate,world,plan),0)
assert.strictEqual(source.f,road.f)
assert.deepEqual(source.rr,road.rr)
assert.equal(road.width,9)
assert.equal(findRoad(candidate,x,z,{paved:true}).width,9)
assert.equal(findRoad(candidate,x,z,{paved:true,renderedPavement:true}).width,5.5)
assert.notDeepEqual(mesh(road),mesh(source))

const touched=new Set(plan.rows.flatMap(([id])=>{
 const {f}=candidate.registry.get('roads:'+id)
 return [f.startNode,f.endNode]
}))
for(const group of candidate.groups)for(const o of group.features){
 if(group.layer!=='roads'||touched.has(o.f.startNode)||touched.has(o.f.endNode))continue
 assert.deepEqual(o.streetPath,stock.registry.get('roads:'+o.id).streetPath)
 assert.deepEqual(o.streetCorners,stock.registry.get('roads:'+o.id).streetCorners)
}
console.log('PASS: official road width is opt-in, leaves raw geometry untouched, and rejects stale or protected matches.')
