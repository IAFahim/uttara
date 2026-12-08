import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex')
const baseline=read(new URL('./dense-block-18-5-baseline.json',import.meta.url))
const report=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const shifts=new Map([
 ['-18,5',{intersects:7,anchored:7,row:[1,8,8],examples:{modeledFacade:'w593327905'},style:'READY'}],
 ['-17,5',{intersects:1,anchored:0,row:[37,38,39],examples:{modeledFacade:'w587809935',plainMass:'w593327716'},style:'BLOCKED: modeled facade missing'}]
])
const before=new Map((prior?.cells??baseline.rows).filter(r=>shifts.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(report[k],baseline[k])
assert.equal(before.size,2)
assert.equal(report.cells.length,1008)
assert.equal(sha(report.cells.map(c=>before.get(c.tile.join(','))??c)),prior?sha(prior.cells):baseline.cellsSha256)
const summary=structuredClone(prior?.summary??baseline.summary)
for(const k of ['insetBuildings','withFacade','withEstimatedFacade'])summary[k]+=7
summary.styleReadyCells++
summary.insetPanels+=14
summary.mainTriangles+=224
summary.classes.modeledFacade+=7
summary.classes.modeledParapetOnly-=7
assert.deepEqual(report.summary,summary)
for(const [key,p] of shifts){
 const b=before.get(key),next=structuredClone(b),actual=report.cells.find(r=>r.tile.join(',')===key)
 for(const s of ['anchored','intersects']){
  assert.equal(next[s].modeledParapetOnly,p[s])
  next[s].modeledFacade+=p[s]
  next[s].modeledParapetOnly-=p[s]
 }
 next.examples=p.examples
 next.style=p.style
 assert.deepEqual(actual,next,key)
 assert.deepEqual([b.intersects.modeledFacade,next.intersects.modeledFacade,next.overlaps],p.row)
 assert.equal(next.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(key,p.style,p.row.join('/'))
}
