import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
const releasePath=process.argv[2]
const baseline=read('./post16-coverage-baseline.json'),actual=releasePath?JSON.parse(readFileSync(releasePath)):read('../site/data/city-building-coverage.json')
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(actual[k],baseline[k])
const wanted=new Map([
 ['-16,12',['w593240034','modeledParapetOnly']],
 ['-5,-3',['w988163008','modeledParapetOnly']],
 ['-5,1',['w1127331071','modeledParapetOnly']],
 ['-9,-4',['w988076682','plainMass']]
])
const old=new Map(baseline.cells.map(row=>[row.tile.join(','),row]))
assert.equal(old.size,wanted.size)
for(const [key,[id,kind]] of wanted){
 const row=structuredClone(old.get(key))
 for(const k of ['intersects','anchored']){
  assert.equal(row[k][kind],1)
  row[k][kind]--;row[k].modeledFacade++
 }
 assert.equal(row.examples[kind],id)
 delete row.examples[kind]
 if(id<row.examples.modeledFacade)row.examples.modeledFacade=id
 row.style='READY'
 assert.deepEqual(actual.cells.find(c=>c.tile.join(',')===key),row,key)
}
if(releasePath){
const reverted=actual.cells.map(c=>old.get(c.tile.join(','))??c)
assert.equal(reverted.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(reverted)).digest('hex'),baseline.cellsSha256)
const s=structuredClone(baseline.summary)
for(const k of ['styleReadyCells','withFacade','withEstimatedFacade','insetBuildings'])s[k]+=4
s.insetPanels+=17;s.insetOpenings+=3;s.mainTriangles+=643
s.classes.modeledFacade+=4;s.classes.modeledParapetOnly-=3;s.classes.plainMass--
assert.deepEqual(actual.summary,s)
}
console.log('Verified four block rows changed from merged PR #16; all four style READY, no new surveyed claims.')
