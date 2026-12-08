import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p))
const baseline=read(new URL('./north-close-release-baseline.json',import.meta.url))
const current=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const old=new Map(baseline.cells.map(c=>[c.tile.join(','),c]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(current[k],baseline[k])
const planned=new Map([
 ['-17,5',[[8,-7,-1],[3,-3,0]]],
 ['-16,5',[[55,-46,-9],[51,-42,-9]]],
 ['-16,6',[[2,-2,0],[1,-1,0]]],
 ['-4,9',[[3,0,-3],[3,0,-3]]]
])
assert.equal(old.size,planned.size)
for(const [key,[intersects,anchored]] of planned){
 const expected=structuredClone(old.get(key))
 for(const [k,d] of [['intersects',intersects],['anchored',anchored]])for(const [i,v] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())expected[k][v]+=d[i]
 if(key==='-16,5'){
  expected.examples={modeledFacade:'w587696304'}
  expected.style='READY'
 }
 if(key==='-4,9'){
  delete expected.examples.plainMass
  assert.equal(expected.examples.modeledParapetOnly,'w502257874')
 }
 assert.deepEqual(current.cells.find(r=>r.tile.join(',')===key),expected,key)
}
const restored=current.cells.map(r=>old.get(r.tile.join(','))??r)
assert.equal(restored.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),baseline.cellsSha256)
const s=structuredClone(baseline.summary)
for(const [k,n] of [['styleReadyCells',1],['withFacade',58],['withEstimatedFacade',58],['insetBuildings',58],['insetPanels',116],['mainTriangles',1856]])s[k]+=n
s.classes.modeledFacade+=58;s.classes.modeledParapetOnly-=46;s.classes.plainMass-=12
assert.deepEqual(current.summary,s)
console.log('Exactly four rows changed and [-16,5] is complete.')
