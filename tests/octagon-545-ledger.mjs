import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const fixture=read(new URL('./octagon-545-baseline.json',import.meta.url))
const now=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const fresh=process.argv[3]?read(process.argv[3]):null
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(now[k],fixture[k])
const key='-5,9',find=t=>t.find(x=>x.tile.join(',')===key),old=fresh?find(fresh.cells):fixture.row
const expected=structuredClone(old)
assert.equal(old.examples.plainMass,'w991188545')
assert.equal(old.intersects.modeledFacade,109);assert.equal(old.overlaps,110)
for(const n of ['intersects','anchored']){
 assert.equal(expected[n].plainMass,1)
 expected[n].plainMass--
 expected[n].modeledFacade++
}
delete expected.examples.plainMass
expected.style='READY'
assert.equal(expected.individualFidelity,'BLOCKED: not individually verified from all sides')
assert.deepEqual(find(now.cells),expected)
assert.equal(now.cells.length,1008)
assert.equal(sha(now.cells.map(r=>r.tile.join(',')===key?old:r)),fresh?sha(fresh.cells):fixture.cellsSha256)
const c=structuredClone(fresh?.summary??fixture.summary)
for(const [k,n] of [['styleReadyCells',1],['withFacade',1],['insetBuildings',1],['insetPanels',3],['withEstimatedFacade',1],['mainTriangles',48]])c[k]+=n
c.classes.modeledFacade++
c.classes.plainMass--
assert.deepEqual(now.summary,c)
console.log('READY [-5,9] 110/110 styled; exact fidelity and other 1007 cells unchanged.')
