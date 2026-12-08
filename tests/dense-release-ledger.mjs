import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const read=p=>JSON.parse(readFileSync(p)),baseline=read(new URL('./dense-release-baseline.json',import.meta.url))
const releasePath=process.argv[2]
const actual=read(releasePath??new URL('../site/data/city-building-coverage.json',import.meta.url))
const cells=new Map(baseline.cells.map(c=>[c.tile.join(','),c]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(actual[k],baseline[k])
for(const [id,[intersects,anchored,examples]] of new Map([
 ['-16,6',[[5,-4,-1],[4,-3,-1],{modeledFacade:'w1275364926',modeledParapetOnly:'w1275364929',plainMass:'w593266473'}]],
 ['-15,5',[[3,-3,0],[1,-1,0],{modeledFacade:'w587696304',plainMass:'w587696305',modeledParapetOnly:'w587696314'}]],
 ['-15,6',[[142,-117,-25],[133,-109,-24],{modeledFacade:'w1275364931'}]],
 ['-15,7',[[5,-5,0],[4,-4,0],{modeledFacade:'w1275364930',modeledParapetOnly:'w593266207',plainMass:'w593266211'}]]
])){
 const old=structuredClone(cells.get(id))
 for(const [key,delta] of [['intersects',intersects],['anchored',anchored]]){
  for(const [i,kind] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())old[key][kind]+=delta[i]
 }
 old.examples=examples
 if(id==='-15,6')old.style='READY'
 const now=actual.cells.find(c=>c.tile.join(',')===id)
 if(!releasePath&&old.style!=='READY'){
  assert.equal(now.overlaps,old.overlaps)
  assert.ok(now.intersects.modeledFacade>=old.intersects.modeledFacade,id)
  assert.equal(now.individualFidelity,old.individualFidelity)
 }else assert.deepEqual(now,old,id)
}
if(releasePath){
const restored=actual.cells.map(c=>cells.get(c.tile.join(','))??c)
assert.equal(restored.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),baseline.cellsSha256)
const s=structuredClone(baseline.summary)
for(const [k,v] of [['styleReadyCells',1],['withFacade',142],['withEstimatedFacade',142],['insetBuildings',142],['insetOpenings',45],['insetPanels',239],['mainTriangles',4544]])s[k]+=v
s.classes.modeledFacade+=142;s.classes.modeledParapetOnly-=117;s.classes.plainMass-=25
assert.deepEqual(actual.summary,s)
}
console.log(releasePath?'Dense release: only the target and three adjacent rows changed.':'Dense block and its three adjacent ledger rows are intact.')
