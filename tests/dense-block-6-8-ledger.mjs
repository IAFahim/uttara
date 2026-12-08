import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p)),sha=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex')
const frozen=read(new URL('dense-block-6-8-baseline.json',import.meta.url))
const next=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const target=r=>r.tile.join(',')==='-6,8'
const old=prior?.cells.find(target)??frozen.row,expected=structuredClone(old)
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(next[k],frozen[k]);if(prior)assert.equal(prior[k],frozen[k])
}
assert.equal(next.cells.length,1008)
assert.equal(sha(next.cells.map(r=>target(r)?old:r)),prior?sha(prior.cells):frozen.cellsSha256)
const sum=structuredClone(prior?.summary??frozen.summary)
for(const k of ['withFacade','withEstimatedFacade','insetBuildings'])sum[k]+=6
sum.styleReadyCells++
sum.insetPanels+=12
sum.mainTriangles+=192
sum.classes.modeledFacade+=6
sum.classes.modeledParapetOnly-=6
assert.deepEqual(next.summary,sum)
for(const k of ['anchored','intersects']){expected[k].modeledFacade+=6;expected[k].modeledParapetOnly-=6}
delete expected.examples.modeledParapetOnly
expected.style='READY'
const actual=next.cells.find(target)
assert.deepEqual(actual,expected)
assert.deepEqual([old.intersects.modeledFacade,actual.intersects.modeledFacade,actual.overlaps],[16,22,22])
assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
console.log('READY -6,8 16→22/22; all other 1,007 rows unchanged')
