import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex')
const baseline=read(new URL('./dense-block-4-9-baseline.json',import.meta.url))
const report=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const shifts=new Map([
 ['-4,8',{intersects:[2,-2,0],anchored:[0,0,0],row:[71,73,122]}],
 ['-4,9',{intersects:[58,-57,-1],anchored:[58,-57,-1],row:[70,128,132],examples:{modeledFacade:'w1082311325',modeledParapetOnly:'w502257874',plainMass:'w1432500726'}}],
 ['-3,9',{intersects:[3,-3,0],anchored:[0,0,0],row:[84,87,181],examples:{modeledFacade:'w1082311330',modeledParapetOnly:'w1432949208',plainMass:'w490300254'}}]
])
const before=new Map((prior?.cells??baseline.rows).filter(r=>shifts.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(report[k],baseline[k])
assert.equal(before.size,3)
assert.equal(report.cells.length,1008)
assert.equal(sha(report.cells.map(c=>before.get(c.tile.join(','))??c)),prior?sha(prior.cells):baseline.cellsSha256)
const summary=structuredClone(prior?.summary??baseline.summary)
for(const k of ['insetBuildings','withFacade','withEstimatedFacade'])summary[k]+=58
summary.insetPanels+=114
summary.mainTriangles+=1824
summary.classes.modeledFacade+=58
summary.classes.modeledParapetOnly-=57
summary.classes.plainMass--
assert.deepEqual(report.summary,summary)
for(const [key,p] of shifts){
 const b=before.get(key),next=structuredClone(b),actual=report.cells.find(r=>r.tile.join(',')===key)
 for(const s of ['anchored','intersects'])for(const [i,k] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())next[s][k]+=p[s][i]
 if(p.examples)next.examples=p.examples
 assert.deepEqual(actual,next,key)
 assert.deepEqual([b.intersects.modeledFacade,next.intersects.modeledFacade,next.overlaps],p.row)
 assert.equal(next.style,'BLOCKED: modeled facade missing')
 assert.equal(next.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(key,'BLOCKED',p.row.join('/'))
}
