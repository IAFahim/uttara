import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex')
const baseline=read(new URL('./dense-block-west-one-baseline.json',import.meta.url))
const report=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const selected=new Map([['-18,1',['w587809878',false]],['-18,3',['w587809867',true]],['-17,0',['w592300034',true]],
 ['-17,3',['w587809866',true]],['-16,-9',['w1443465043',true]],['-16,-8',['w502042984',true]]])
const spill=new Map([
 ['-17,1',{anchor:true,row:[9,10,37]}],
 ['-17,2',{anchor:false,row:[16,17,22],updated:{modeledParapetOnly:'w587809879'}}],
 ['-15,-9',{anchor:false,row:[0,1,4],updated:{modeledFacade:'w1443465043'}}]
])
const keys=new Set([...selected.keys(),...spill.keys()])
const before=new Map((prior?.cells??baseline.rows).filter(r=>keys.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(report[k],baseline[k])
assert.equal(before.size,9)
assert.equal(report.cells.length,1008)
assert.equal(sha(report.cells.map(c=>before.get(c.tile.join(','))??c)),prior?sha(prior.cells):baseline.cellsSha256)
const summary=structuredClone(prior?.summary??baseline.summary)
for(const [k,n] of [['insetBuildings',6],['withFacade',6],['withEstimatedFacade',6],['insetPanels',12],
 ['mainTriangles',192],['styleReadyCells',6],['anyFacadeCells',7]])summary[k]+=n
summary.classes.modeledFacade+=6
summary.classes.modeledParapetOnly-=6
assert.deepEqual(report.summary,summary)
const find=k=>report.cells.find(c=>c.tile.join(',')===k)
for(const k of keys){
 const p=selected.get(k),t=spill.get(k),b=before.get(k),next=structuredClone(b),actual=find(k)
 for(const s of p?p[1]?['intersects','anchored']:['intersects']:t.anchor?['intersects','anchored']:['intersects']){
  assert.ok(next[s].modeledParapetOnly>0)
  next[s].modeledParapetOnly--
  next[s].modeledFacade++
 }
 if(p){
  next.examples={modeledFacade:p[0]}
  next.style='READY'
  assert.deepEqual([b.intersects.modeledFacade,next.intersects.modeledFacade,next.overlaps],[0,1,1])
 }else{
  Object.assign(next.examples,t.updated??{})
  assert.equal(next.style,'BLOCKED: modeled facade missing')
  assert.deepEqual([b.intersects.modeledFacade,next.intersects.modeledFacade,next.overlaps],t.row)
 }
 assert.deepEqual(actual,next,k)
 assert.equal(next.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(k,next.style,next.intersects.modeledFacade+'/'+next.overlaps)
}
const held=prior?prior.cells.find(c=>c.tile.join(',')==='-16,-5'):baseline.held
assert.deepEqual(find('-16,-5'),held)
assert.equal(held.style,'BLOCKED: modeled facade missing')
assert.equal(held.examples.modeledParapetOnly,'w1443463367')
console.log('-16,-5 BLOCKED existing mapped restaurant association; no anonymous substitution')
