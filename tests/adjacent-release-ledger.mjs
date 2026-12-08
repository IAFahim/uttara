import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const read=p=>JSON.parse(readFileSync(p))
const base=read(new URL('./adjacent-release-baseline.json',import.meta.url))
const current=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(current[k],base[k])
const old=new Map(base.cells.map(c=>[c.tile.join(','),c]))
const edits=new Map([
 ['-15,4',[[1,-1,0],[0,0,0],{modeledFacade:'w587696299',modeledParapetOnly:'w587696312',plainMass:'w587696319'}]],
 ['-15,5',[[27,-19,-8],[27,-19,-8],{modeledFacade:'w587696304',plainMass:'w593266860'}]],
 ['-4,-6',[[1,0,-1],[1,0,-1],{modeledFacade:'w502253561'}]]
])
assert.equal(old.size,edits.size)
for(const [key,[intersects,anchored,examples]] of edits){
 const expected=structuredClone(old.get(key))
 for(const [scope,delta] of [['intersects',intersects],['anchored',anchored]]){
  for(const [i,k] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())expected[scope][k]+=delta[i]
 }
 expected.examples=examples
 if(key==='-4,-6')expected.style='READY'
 assert.deepEqual(current.cells.find(c=>c.tile.join(',')===key),expected,key)
}
const restored=current.cells.map(r=>old.get(r.tile.join(','))??r)
assert.equal(restored.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),base.cellsSha256)
const s=structuredClone(base.summary)
for(const [k,v] of [['styleReadyCells',1],['withFacade',28],['withEstimatedFacade',28],['insetBuildings',28],['insetPanels',53],['mainTriangles',848]])s[k]+=v
s.classes.modeledFacade+=28;s.classes.modeledParapetOnly-=19;s.classes.plainMass-=9
assert.deepEqual(current.summary,s)
console.log('Three block rows changed: [-4,-6] complete; [-15,5] 50/51; [-15,4] 24/34.')
