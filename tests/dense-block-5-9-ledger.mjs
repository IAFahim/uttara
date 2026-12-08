import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex')
const fixture=read(new URL('dense-block-5-9-baseline.json',import.meta.url))
const report=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const expectedShifts=new Map([
 ['-6,9',{intersects:[3,-3,0],anchored:[3,-3,0],row:[17,20,32]}],
 ['-5,9',{intersects:[56,-51,-5],anchored:[53,-48,-5],row:[53,109,110]}],
 ['-4,9',{intersects:[1,-1,0],anchored:[0,0,0],row:[69,70,132]}]
])
const before=new Map((prior?.cells??fixture.rows).filter(r=>expectedShifts.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(report[k],fixture[k])
assert.equal(before.size,3)
assert.equal(report.cells.length,1008)
const restored=report.cells.map(r=>before.get(r.tile.join(','))??r)
assert.equal(sha(restored),prior?sha(prior.cells):fixture.cellsSha256)
const expectedSummary=structuredClone(prior?.summary??fixture.summary)
for(const k of ['insetBuildings','withFacade','withEstimatedFacade'])expectedSummary[k]+=56
expectedSummary.insetPanels+=109
expectedSummary.mainTriangles+=1744
expectedSummary.classes.modeledFacade+=56
expectedSummary.classes.modeledParapetOnly-=51
expectedSummary.classes.plainMass-=5
assert.deepEqual(report.summary,expectedSummary)
for(const [key,delta] of expectedShifts){
 const old=before.get(key),next=structuredClone(old),actual=report.cells.find(r=>r.tile.join(',')===key)
 for(const s of ['anchored','intersects'])for(const [j,k] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())next[s][k]+=delta[s][j]
 if(key==='-5,9')next.examples={modeledFacade:'w1127348347',plainMass:'w991188545'}
 assert.deepEqual(actual,next,key)
 assert.deepEqual([old.intersects.modeledFacade,next.intersects.modeledFacade,next.overlaps],delta.row)
 assert.equal(next.style,'BLOCKED: modeled facade missing')
 assert.equal(next.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(key,'BLOCKED',delta.row.join('/'))
}
