import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex')
const baseline=read(new URL('./dense-block-twin-spans-baseline.json',import.meta.url))
const report=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const plan=new Map([
 ['-7,-2',{class:'plainMass',anchor:true,style:'READY',row:[0,1,1],example:'w1127330929'}],
 ['-7,-1',{class:'plainMass',anchor:false,style:'READY',row:[1,2,2],example:'w1127330929'}],
 ['-6,-2',{class:'plainMass',anchor:false,style:'BLOCKED: modeled facade missing',row:[5,6,7]}],
 ['-9,12',{class:'modeledParapetOnly',anchor:true,style:'READY',row:[0,1,1],example:'w502049453'}],
 ['-9,13',{class:'modeledParapetOnly',anchor:false,style:'READY',row:[0,1,1],example:'w502049453'}]
])
const before=new Map((prior?.cells??baseline.rows).filter(r=>plan.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(report[k],baseline[k])
assert.equal(before.size,5)
assert.equal(report.cells.length,1008)
assert.equal(sha(report.cells.map(c=>before.get(c.tile.join(','))??c)),prior?sha(prior.cells):baseline.cellsSha256)
const summary=structuredClone(prior?.summary??baseline.summary)
for(const [k,n] of [['insetBuildings',2],['withFacade',2],['withEstimatedFacade',2],['insetPanels',4],
 ['mainTriangles',64],['styleReadyCells',4],['anyFacadeCells',3]])summary[k]+=n
summary.classes.modeledFacade+=2
summary.classes.modeledParapetOnly--
summary.classes.plainMass--
assert.deepEqual(report.summary,summary)
for(const [k,p] of plan){
 const b=before.get(k),next=structuredClone(b),actual=report.cells.find(c=>c.tile.join(',')===k)
 for(const s of p.anchor?['intersects','anchored']:['intersects']){
  assert.ok(next[s][p.class]>0)
  next[s][p.class]--
  next[s].modeledFacade++
 }
 if(p.example){
  next.examples.modeledFacade=p.example
  delete next.examples[p.class]
 }
 next.style=p.style
 assert.deepEqual(actual,next,k)
 assert.deepEqual([b.intersects.modeledFacade,next.intersects.modeledFacade,next.overlaps],p.row)
 assert.equal(next.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(k,next.style,next.intersects.modeledFacade+'/'+next.overlaps)
}
