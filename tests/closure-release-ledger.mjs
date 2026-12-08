import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const read=p=>JSON.parse(readFileSync(p))
const base=read(new URL('./closure-release-baseline.json',import.meta.url))
const releasePath=process.argv[2]
const next=read(releasePath??new URL('../site/data/city-building-coverage.json',import.meta.url))
const before=new Map(base.cells.map(c=>[c.tile.join(','),c]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(next[k],base[k])
const deltas=new Map([
 ['-16,4',[[6,-4,-2],[5,-3,-2],true,{modeledFacade:'w587696315'}]],
 ['-16,5',[[1,-1,0],[1,-1,0],false,{modeledParapetOnly:'w587696350'}]],
 ['-5,9',[[1,0,-1],[1,0,-1],true,{modeledFacade:'w1127348347'}]]
])
assert.equal(before.size,deltas.size)
for(const [key,[intersects,anchored,ready,examples]] of deltas){
 const expected=structuredClone(before.get(key))
 for(const [scope,d] of [['intersects',intersects],['anchored',anchored]])for(const [i,v] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())expected[scope][v]+=d[i]
 expected.examples=ready?examples:{...expected.examples,...examples}
 if(ready)expected.style='READY'
 const now=next.cells.find(c=>c.tile.join(',')===key)
 if(!releasePath&&!ready){
  assert.equal(now.overlaps,expected.overlaps)
  assert.ok(now.intersects.modeledFacade>=expected.intersects.modeledFacade,key)
  assert.equal(now.individualFidelity,expected.individualFidelity)
 }else assert.deepEqual(now,expected,key)
}
if(releasePath){
const restored=next.cells.map(c=>before.get(c.tile.join(','))??c)
assert.equal(restored.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),base.cellsSha256)
const s=structuredClone(base.summary)
for(const [k,n] of [['styleReadyCells',2],['withFacade',7],['withEstimatedFacade',7],['insetBuildings',7],['insetPanels',14],['mainTriangles',224]])s[k]+=n
s.classes.modeledFacade+=7;s.classes.modeledParapetOnly-=4;s.classes.plainMass-=3
assert.deepEqual(next.summary,s)
}
console.log('Closure release: [-16,4] and [-5,9] stay complete; adjacent receipt preserved.')
