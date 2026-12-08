import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const read=f=>JSON.parse(readFileSync(f)),hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const base=read(new URL('./concave-north-baseline.json',import.meta.url))
const next=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const code='-4,-6',original=prior?prior.cells.find(c=>c.tile.join(',')===code):base.row
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(next[k],base[k])
const expected=structuredClone(original)
const expectedSummary=structuredClone(prior?.summary??base.summary)
assert.equal(expected.style,'BLOCKED: modeled facade missing')
for(const k of ['anchored','intersects']){
 assert.equal(expected[k].plainMass,1)
 expected[k].plainMass--
 expected[k].modeledFacade++
}
assert.equal(expected.examples.plainMass,'w502253562')
assert.equal(expected.examples.modeledFacade,'w502253561')
delete expected.examples.plainMass
expected.style='READY'
assert.equal(expected.individualFidelity,'BLOCKED: not individually verified from all sides')
assert.deepEqual(next.cells.find(c=>c.tile.join(',')===code),expected)
const restored=next.cells.map(c=>c.tile.join(',')===code?original:c)
assert.equal(restored.length,1008)
assert.equal(hash(restored),prior?hash(prior.cells):base.cellsSha256)
for(const [k,n] of [['styleReadyCells',1],['insetBuildings',1],['insetPanels',3],['withFacade',1],['withEstimatedFacade',1],['mainTriangles',48]])expectedSummary[k]+=n
expectedSummary.classes.modeledFacade++
expectedSummary.classes.plainMass--
assert.deepEqual(next.summary,expectedSummary)
console.log('READY [-4,-6] 2/2 styled footprints; all 1007 other cells and exact fidelity status unchanged')
