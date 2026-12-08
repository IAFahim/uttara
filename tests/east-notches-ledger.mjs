import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const fix=read(new URL('./east-notches-baseline.json',import.meta.url))
const next=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const fresh=process.argv[3]?read(process.argv[3]):null
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(next[k],fix[k])
const key='-4,9',row=s=>s.find(r=>r.tile.join(',')===key),prior=fresh?row(fresh.cells):fix.row
const expected=structuredClone(prior)
assert.equal(expected.intersects.modeledFacade,128)
assert.equal(expected.overlaps,132)
for(const k of ['anchored','intersects']){
 assert.equal(expected[k].plainMass,3)
 assert.equal(expected[k].modeledParapetOnly,1)
 expected[k].plainMass=0
 expected[k].modeledFacade+=3
}
delete expected.examples.plainMass
assert.equal(expected.examples.modeledParapetOnly,'w502257874')
assert.equal(expected.style,'BLOCKED: modeled facade missing')
assert.equal(expected.individualFidelity,'BLOCKED: not individually verified from all sides')
assert.deepEqual(row(next.cells),expected)
assert.equal(next.cells.length,1008)
assert.equal(sha(next.cells.map(r=>r.tile.join(',')===key?prior:r)),fresh?sha(fresh.cells):fix.cellsSha256)
const summary=structuredClone(fresh?.summary??fix.summary)
for(const [k,v] of [['withFacade',3],['insetBuildings',3],['insetPanels',9],['withEstimatedFacade',3],['mainTriangles',144]])summary[k]+=v
summary.classes.modeledFacade+=3
summary.classes.plainMass-=3
assert.deepEqual(next.summary,summary)
console.log('BLOCKED [-4,9] 131/132: w502257874 unchanged; all 1007 other cells and exact fidelity unchanged.')
