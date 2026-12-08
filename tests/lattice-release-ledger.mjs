import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const read=p=>JSON.parse(readFileSync(p))
const base=read(new URL('./lattice-release-baseline.json',import.meta.url))
const releasePath=process.argv[2]
const current=read(releasePath??new URL('../site/data/city-building-coverage.json',import.meta.url))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(current[k],base[k])
const old=new Map(base.cells.map(c=>[c.tile.join(','),c]))
const edits=new Map([
 ['-16,4',[[1,-1,0],[0,0,0],false,{modeledParapetOnly:'w587696345'}]],
 ['-15,4',[[10,-6,-4],[10,-6,-4],true,{modeledFacade:'w587696299'}]],
 ['-6,9',[[3,-3,0],[3,-3,0],false]],
 ['-5,9',[[56,-51,-5],[53,-48,-5],false,{modeledFacade:'w1127348347',plainMass:'w991188545'}]],
 ['-4,9',[[1,-1,0],[0,0,0],false]]
])
assert.equal(old.size,edits.size)
for(const [key,[intersects,anchored,ready,examples]] of edits){
 const expected=structuredClone(old.get(key))
 for(const [scope,delta] of [['intersects',intersects],['anchored',anchored]]){
  for(const [i,k] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())expected[scope][k]+=delta[i]
 }
 if(examples)expected.examples=key==='-16,4'?{...expected.examples,...examples}:examples
 if(ready)expected.style='READY'
 const now=current.cells.find(c=>c.tile.join(',')===key)
 if(!releasePath&&['-16,4','-5,9'].includes(key)){
  assert.equal(now.overlaps,expected.overlaps)
  assert.ok(now.intersects.modeledFacade>=expected.intersects.modeledFacade,key)
  assert.equal(now.individualFidelity,expected.individualFidelity)
 }else assert.deepEqual(now,expected,key)
}
if(releasePath){
const restored=current.cells.map(r=>old.get(r.tile.join(','))??r)
assert.equal(restored.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),base.cellsSha256)
const s=structuredClone(base.summary)
for(const [k,v] of [['styleReadyCells',1],['withFacade',66],['withEstimatedFacade',66],['insetBuildings',66],['insetPanels',129],['mainTriangles',2064]])s[k]+=v
s.classes.modeledFacade+=66;s.classes.modeledParapetOnly-=57;s.classes.plainMass-=9
assert.deepEqual(current.summary,s)
}
console.log(releasePath?'Five lattice release rows changed.':'The released [-15,4] READY row and adjacent receipts are intact.')
