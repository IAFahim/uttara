import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {isLakeFootway,lakeWalk} from '../site/civic-lake.js'

const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url)))
const walk=lakeWalk(world)
test('The civic visit is exactly the source lake and two original paved paths',()=>{
 assert.ok(walk)
 assert.equal(walk.lake.id,'w40212199')
 assert.deepEqual(walk.paths.map(p=>p.osmId),['w957182266','w957175542'])
 assert.deepEqual(walk.entrance,[1455.5,345.9])
 assert.ok(walk.paths[0].pts.includes(walk.entrance))
 assert.deepEqual(world.roads.filter(isLakeFootway).map(p=>p.osmId).sort(),['w957175542','w957182266'])
 assert.deepEqual(walk.bounds,[1345.4,171.7,1468.8,709.5])
})
test('Reject an unverified lake or entrance instead of inventing a replacement',()=>{
 assert.ok(walk)
 const reject=mutate=>{
  const bad=structuredClone({water:[walk.lake],roads:walk.paths})
  mutate(bad)
  assert.equal(lakeWalk(bad),null)
 }
 reject(w=>w.roads[0].pts=w.roads[0].pts.filter(([x,z])=>x!==1455.5||z!==345.9))
 reject(w=>w.roads[0].osmId='w7')
 reject(w=>w.roads[0].bridge=true)
 reject(w=>delete w.water[0].name)
})
