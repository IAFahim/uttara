import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p)),sha=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex')
const frozen=read(new URL('dense-block-6-9-baseline.json',import.meta.url))
const next=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const delta=new Map([
 ['-7,9',{intersects:[1,-1,0],anchored:[0,0,0],baseline:[12,13,23]}],
 ['-6,8',{intersects:[2,-2,0],anchored:[1,-1,0],baseline:[14,16,22]}],
 ['-6,9',{intersects:[10,-9,-1],anchored:[9,-8,-1],baseline:[20,30,32]}],
 ['-5,8',{intersects:[1,-1,0],anchored:[0,0,0],baseline:[19,20,38]}]
])
const priorAffected=new Map((prior?.cells??frozen.rows).filter(r=>delta.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(next[k],frozen[k])
 if(prior)assert.equal(prior[k],frozen[k])
}
assert.equal(next.cells.length,1008)
assert.equal(priorAffected.size,4)
const recovered=next.cells.map(r=>priorAffected.get(r.tile.join(','))??r)
assert.equal(sha(recovered),prior?sha(prior.cells):frozen.cellsSha256)
const sum=structuredClone(prior?.summary??frozen.summary)
for(const k of ['withFacade','withEstimatedFacade','insetBuildings'])sum[k]+=10
sum.insetPanels+=20
sum.mainTriangles+=320
sum.classes.modeledFacade+=10
sum.classes.modeledParapetOnly-=9
sum.classes.plainMass-=1
assert.deepEqual(next.summary,sum)
for(const [key,change] of delta){
 const old=priorAffected.get(key),r=structuredClone(old),actual=next.cells.find(o=>o.tile.join(',')===key)
 for(const k of ['anchored','intersects'])for(const [i,type] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())
  r[k][type]+=change[k][i]
 if(key==='-6,9')r.examples.modeledParapetOnly='w1328708562'
 assert.deepEqual(actual,r,key)
 if(!prior)assert.deepEqual([old.intersects.modeledFacade,r.intersects.modeledFacade,r.overlaps],change.baseline)
 assert.equal(actual.style,'BLOCKED: modeled facade missing')
 assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(key,old.intersects.modeledFacade+'→'+actual.intersects.modeledFacade+'/'+actual.overlaps)
}
