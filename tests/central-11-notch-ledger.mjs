import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p)),sha=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex')
const frozen=read(new URL('central-11-notch-baseline.json',import.meta.url))
const after=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const target=r=>r.tile.join(',')==='-10,-5'
const old=prior?.cells.find(target)??frozen.row,want=structuredClone(old)
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(after[k],frozen[k]);if(prior)assert.equal(prior[k],frozen[k])
}
assert.equal(after.cells.length,1008)
assert.equal(sha(after.cells.map(r=>target(r)?old:r)),prior?sha(prior.cells):frozen.cellsSha256)
const sum=structuredClone(prior?.summary??frozen.summary)
for(const k of ['withFacade','withEstimatedFacade','insetBuildings','styleReadyCells'])sum[k]++
sum.insetPanels+=2
sum.mainTriangles+=32
sum.classes.modeledFacade++
sum.classes.plainMass--
assert.deepEqual(after.summary,sum)
for(const k of ['intersects','anchored']){want[k].modeledFacade++;want[k].plainMass--}
delete want.examples.plainMass
want.examples.modeledFacade='w493743834'
want.style='READY'
const now=after.cells.find(target)
assert.deepEqual(now,want)
assert.deepEqual([old.intersects.modeledFacade,now.intersects.modeledFacade,now.overlaps],[13,14,14])
assert.equal(now.individualFidelity,'BLOCKED: not individually verified from all sides')
console.log('READY -10,-5 13→14/14 modeled; other 1,007 rows unchanged')
