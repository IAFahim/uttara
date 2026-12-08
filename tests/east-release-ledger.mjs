import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const read=p=>JSON.parse(readFileSync(p))
const base=read(new URL('./east-release-baseline.json',import.meta.url))
const releasePath=process.argv[2]
const current=read(releasePath??new URL('../site/data/city-building-coverage.json',import.meta.url))
const before=new Map(base.cells.map(c=>[c.tile.join(','),c]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(current[k],base[k])
const changes=new Map([
 ['-7,9',[[1,-1,0],[0,0,0]]],
 ['-6,8',[[2,-2,0],[1,-1,0]]],
 ['-6,9',[[10,-9,-1],[9,-8,-1],x=>({...x,modeledParapetOnly:'w1328708562'})]],
 ['-5,8',[[1,-1,0],[0,0,0]]],
 ['-4,8',[[2,-2,0],[0,0,0]]],
 ['-4,9',[[58,-57,-1],[58,-57,-1],()=>({modeledFacade:'w1082311325',modeledParapetOnly:'w502257874',plainMass:'w1432500726'})]],
 ['-3,9',[[3,-3,0],[0,0,0],()=>({modeledFacade:'w1082311330',modeledParapetOnly:'w1432949208',plainMass:'w490300254'})]]
])
assert.equal(before.size,changes.size)
for(const [key,[intersects,anchored,examples]] of changes){
 const expected=structuredClone(before.get(key))
 for(const [k,d] of [['intersects',intersects],['anchored',anchored]])for(const [i,v] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())expected[k][v]+=d[i]
 if(examples)expected.examples=examples(expected.examples)
 assert.equal(expected.style,'BLOCKED: modeled facade missing')
 const now=current.cells.find(c=>c.tile.join(',')===key)
 if(!releasePath&&["-4,9"].includes(key)){
  assert.equal(now.overlaps,expected.overlaps)
  assert.ok(now.intersects.modeledFacade>=expected.intersects.modeledFacade,key)
  assert.equal(now.individualFidelity,expected.individualFidelity)
 }else assert.deepEqual(now,expected,key)
}
if(releasePath){
const restored=current.cells.map(r=>before.get(r.tile.join(','))??r)
assert.equal(restored.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),base.cellsSha256)
const s=structuredClone(base.summary)
for(const [k,n] of [['withFacade',68],['withEstimatedFacade',68],['insetBuildings',68],['insetPanels',134],['mainTriangles',2144]])s[k]+=n
s.classes.modeledFacade+=68;s.classes.modeledParapetOnly-=66;s.classes.plainMass-=2
assert.deepEqual(current.summary,s)
}
console.log("Eastern release ledger invariants passed.")
