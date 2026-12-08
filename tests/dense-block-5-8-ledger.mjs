import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p)),sha=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex')
const frozen=read(new URL('dense-block-5-8-baseline.json',import.meta.url))
const next=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const delta=new Map([
 ['-5,7',{intersects:[1,-1],anchored:[1,-1],baseline:[47,48,95]}],
 ['-5,8',{intersects:[18,-18],anchored:[16,-16],baseline:[20,38,38]}],
 ['-4,8',{intersects:[2,-2],anchored:[1,-1],baseline:[73,75,122]}]
])
const priorAffected=new Map((prior?.cells??frozen.rows).filter(r=>delta.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(next[k],frozen[k]);if(prior)assert.equal(prior[k],frozen[k])
}
assert.equal(next.cells.length,1008);assert.equal(priorAffected.size,3)
assert.equal(sha(next.cells.map(r=>priorAffected.get(r.tile.join(','))??r)),prior?sha(prior.cells):frozen.cellsSha256)
const sum=structuredClone(prior?.summary??frozen.summary)
for(const k of ['withFacade','withEstimatedFacade','insetBuildings'])sum[k]+=18
sum.styleReadyCells++
sum.insetPanels+=36
sum.mainTriangles+=576
sum.classes.modeledFacade+=18
sum.classes.modeledParapetOnly-=18
assert.deepEqual(next.summary,sum)
for(const [key,ch] of delta){
 const old=priorAffected.get(key),r=structuredClone(old),actual=next.cells.find(o=>o.tile.join(',')===key)
 for(const k of ['anchored','intersects'])for(const [i,type] of ['modeledFacade','modeledParapetOnly'].entries())r[k][type]+=ch[k][i]
 if(key==='-5,8'){delete r.examples.modeledParapetOnly;r.style='READY'}
 assert.deepEqual(actual,r,key)
 if(!prior)assert.deepEqual([old.intersects.modeledFacade,r.intersects.modeledFacade,r.overlaps],ch.baseline)
 assert.equal(actual.style,key==='-5,8'?'READY':'BLOCKED: modeled facade missing')
 assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(actual.style,key,old.intersects.modeledFacade+'→'+actual.intersects.modeledFacade+'/'+actual.overlaps)
}
