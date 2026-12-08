import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p))
const base=read(new URL('./neighbor-release-baseline.json',import.meta.url))
const releasePath=process.argv[2]
const next=read(releasePath??new URL('../site/data/city-building-coverage.json',import.meta.url))
const before=new Map(base.cells.map(c=>[c.tile.join(','),c]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(next[k],base[k])
const changes=new Map([
 ['-18,5',[[8,-7,-1],[7,-7,0],true,{modeledFacade:'w593327905'}]],
 ['-17,5',[[19,-11,-8],[18,-10,-8],false,{modeledFacade:'w587809935',plainMass:'w593327716'}]],
 ['-17,6',[[1,-1,0],[1,-1,0],false]],
 ['-16,6',[[76,-71,-5],[72,-68,-4],true,{modeledFacade:'w1275364926'}]],
 ['-16,7',[[4,-3,-1],[3,-2,-1],false]],
 ['-5,7',[[1,-1,0],[1,-1,0],false]],
 ['-5,8',[[18,-18,0],[16,-16,0],true,{modeledFacade:'w1007187920'}]],
 ['-4,8',[[2,-2,0],[1,-1,0],false]]
])
assert.equal(before.size,changes.size)
for(const [key,[intersects,anchored,ready,examples]] of changes){
 const expected=structuredClone(before.get(key))
 for(const [scope,d] of [['intersects',intersects],['anchored',anchored]])for(const [i,v] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())expected[scope][v]+=d[i]
 if(examples)expected.examples=examples
 if(ready)expected.style='READY'
 const now=next.cells.find(c=>c.tile.join(',')===key)
 if(!releasePath&&!ready){
  assert.equal(now.overlaps,expected.overlaps)
  assert.ok(now.intersects.modeledFacade>=expected.intersects.modeledFacade,key)
  assert.equal(now.individualFidelity,expected.individualFidelity)
 }else assert.deepEqual(now,expected,key)
}
if(releasePath){
const restored=next.cells.map(c=>before.get(c.tile.join(','))??c)
assert.equal(restored.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),base.cellsSha256)
const s=structuredClone(base.summary)
for(const [k,n] of [['styleReadyCells',3],['anyFacadeCells',1],['withFacade',119],['withEstimatedFacade',119],['insetBuildings',119],['insetPanels',235],['mainTriangles',3760]])s[k]+=n
s.classes.modeledFacade+=119;s.classes.modeledParapetOnly-=106;s.classes.plainMass-=13
assert.deepEqual(next.summary,s)
}
console.log(releasePath?'Exactly eight neighboring release rows changed.':'The three released neighboring READY rows and cross-cell receipts are intact.')
