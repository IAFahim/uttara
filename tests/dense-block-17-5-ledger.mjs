import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p)),sha=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex')
const frozen=read(new URL('dense-block-17-5-baseline.json',import.meta.url))
const next=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const delta=new Map([
 ['-18,5',{intersects:[1,0,-1],anchored:[0,0,0],baseline:[0,1,8]}],
 ['-17,5',{intersects:[18,-10,-8],anchored:[18,-10,-8],baseline:[19,37,39]}]
])
const bridge=readFileSync(new URL('../site/data/dense-block-16-5.js',import.meta.url))
assert.equal(createHash('sha256').update(bridge).digest('hex'),frozen.bridgePinsSha256)
const oldRows=new Map((prior?.cells??frozen.rows).filter(r=>delta.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(next[k],frozen[k]);if(prior)assert.equal(prior[k],frozen[k])
}
assert.equal(next.cells.length,1008);assert.equal(oldRows.size,2)
assert.equal(sha(next.cells.map(r=>oldRows.get(r.tile.join(','))??r)),prior?sha(prior.cells):frozen.cellsSha256)
const sum=structuredClone(prior?.summary??frozen.summary)
for(const k of ['withFacade','withEstimatedFacade','insetBuildings'])sum[k]+=18
sum.anyFacadeCells++
sum.insetPanels+=34
sum.mainTriangles+=544
sum.classes.modeledFacade+=18
sum.classes.modeledParapetOnly-=10
sum.classes.plainMass-=8
assert.deepEqual(next.summary,sum)
for(const [key,ch] of delta){
 const old=oldRows.get(key),r=structuredClone(old),actual=next.cells.find(o=>o.tile.join(',')===key)
 for(const k of ['anchored','intersects'])for(const [i,type] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())r[k][type]+=ch[k][i]
 if(key==='-17,5')Object.assign(r.examples,{plainMass:'w593327716',modeledParapetOnly:'w593327923'})
 else {delete r.examples.plainMass;r.examples.modeledFacade='w593327916'}
 assert.deepEqual(actual,r,key)
 if(!prior)assert.deepEqual([old.intersects.modeledFacade,r.intersects.modeledFacade,r.overlaps],ch.baseline)
 assert.equal(actual.style,'BLOCKED: modeled facade missing')
 assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(key,old.intersects.modeledFacade+'→'+actual.intersects.modeledFacade+'/'+actual.overlaps)
}
