import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,findRoad} from '../site/render-geometry.js'
import {applyInventoryRoadWidths,applyImageryPavement} from '../site/lot-setback-preview.js'

const read=name=>JSON.parse(readFileSync(new URL('../site/data/'+name,import.meta.url),'utf8'))
const world=read('world.json'),plan=read('road-width-inventory.json'),stock=makeFeatures(world),candidate=makeFeatures(world)
const source=stock.registry.get('roads:w1054316796:391698686:391698688')
const road=candidate.registry.get('roads:'+source.id),[shah,atipara]=plan.routes,key=shah.rows[0][0]
const imagery=read('pavement-preview.json'),previewRef=makeFeatures(world)
const atiparaId='w367608775:10015455583:4926266063'
const atiparaRoad=candidate.registry.get('roads:'+atiparaId)
const atiparaRaw=stock.registry.get('roads:'+atiparaId)
const [ax,az]=[3985.0,1867.2]
const mesh=o=>geometry({features:[o]},null,new Map(),null).main
const [x,z]=[3986.6,609.8]

assert.equal(applyInventoryRoadWidths(candidate,world,{...plan,source:'old'}),0)
assert.equal(applyInventoryRoadWidths(candidate,world,{...plan,routes:[{...shah,rows:[[key,[[0,0],[0,1]]],...shah.rows.slice(1)]},atipara]}),0)
assert.equal(applyInventoryRoadWidths(candidate,world,plan,[3900,500,4100,650]),0)
assert.deepEqual(mesh(source),mesh(road))
assert.equal(applyInventoryRoadWidths(candidate,world,{...plan,routes:[shah,{...atipara,rows:atipara.rows.slice().reverse()}]}),0)
assert.equal(applyInventoryRoadWidths(candidate,world,plan,[3975,1850,4000,1880]),0)
assert.equal(applyInventoryRoadWidths(candidate,world,plan),37)
assert.equal(applyInventoryRoadWidths(candidate,world,plan),0)
assert.strictEqual(source.f,road.f)
assert.deepEqual(source.rr,road.rr)
assert.equal(road.width,9)
assert.equal(findRoad(candidate,x,z,{paved:true}).width,9)
assert.equal(findRoad(candidate,x,z,{paved:true,renderedPavement:true}).width,5.5)
assert.notDeepEqual(mesh(road),mesh(source))

assert.strictEqual(atiparaRaw.f,atiparaRoad.f)
assert.deepEqual(atiparaRaw.rr,atiparaRoad.rr)
assert.equal(findRoad(candidate,ax,az,{paved:true}).width,9)
assert.equal(findRoad(candidate,ax,az,{paved:true,renderedPavement:true}).width,7)
assert.notDeepEqual(mesh(atiparaRaw),mesh(atiparaRoad))

const touched=new Set(plan.routes.flatMap(route=>route.rows).flatMap(([id])=>{
 const {f}=candidate.registry.get('roads:'+id)
 return [f.startNode,f.endNode]
}))
for(const group of candidate.groups)for(const o of group.features){
 if(group.layer!=='roads'||touched.has(o.f.startNode)||touched.has(o.f.endNode))continue
 assert.deepEqual(o.streetPath,stock.registry.get('roads:'+o.id).streetPath)
 assert.deepEqual(o.streetCorners,stock.registry.get('roads:'+o.id).streetCorners)
}
assert.equal(applyImageryPavement(previewRef,world,imagery),imagery.rows.length)
assert.equal(applyImageryPavement(candidate,world,imagery),imagery.rows.length)
for(const {id} of imagery.rows){
 const ref=previewRef.registry.get('roads:'+id),now=candidate.registry.get('roads:'+id)
 assert.equal(now.inventoryPavement,undefined)
 assert.deepEqual(now.pavementPreview,ref.pavementPreview)
 assert.deepEqual(mesh(now),mesh(ref))
}
console.log('PASS: official road width is opt-in, leaves raw geometry untouched, and rejects stale or protected matches.')
