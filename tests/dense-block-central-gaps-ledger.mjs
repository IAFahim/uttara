import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const read=p=>JSON.parse(readFileSync(p)),sha=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex')
const frozen=read(new URL('dense-block-central-gaps-baseline.json',import.meta.url))
const next=read((process.argv[2]==='-'?0:process.argv[2])??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const tiles=new Map([['-11,-3',['w1130591139',21,22]],['-10,-2',['w1450322927',2,3]],['-9,8',['w501890831',0,1]],['-9,11',['w991162388',0,1]]])
const oldRows=new Map((prior?.cells??frozen.rows).filter(r=>tiles.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(next[k],frozen[k]);if(prior)assert.equal(prior[k],frozen[k])
}
assert.equal(next.cells.length,1008);assert.equal(oldRows.size,4)
const restored=next.cells.map(r=>oldRows.get(r.tile.join(','))??r)
if(prior)assert.equal(sha(restored),sha(prior.cells))
const previous=structuredClone(next.summary)
for(const k of ['withFacade','withEstimatedFacade','insetBuildings','styleReadyCells'])previous[k]-=4
previous.anyFacadeCells-=2
previous.insetPanels-=8
previous.mainTriangles-=128
previous.classes.modeledFacade-=4
previous.classes.modeledParapetOnly+=4
if(prior)assert.deepEqual(previous,prior.summary)
const replay=spawnSync(process.execPath,[fileURLToPath(new URL('onegap-release-ledger.mjs',import.meta.url)),'-'],{input:JSON.stringify({...next,cells:restored,summary:previous}),stdio:['pipe','inherit','inherit']})
assert.ifError(replay.error)
assert.equal(replay.status,0)
for(const [key,[representative,before,total]] of tiles){
 const old=oldRows.get(key),r=structuredClone(old),actual=next.cells.find(o=>o.tile.join(',')===key)
 for(const k of ['anchored','intersects']){r[k].modeledFacade++;r[k].modeledParapetOnly--}
 delete r.examples.modeledParapetOnly
 r.examples.modeledFacade=representative
 r.style='READY'
 assert.deepEqual(actual,r,key)
 assert.deepEqual([old.intersects.modeledFacade,actual.intersects.modeledFacade,actual.overlaps],[before,total,total])
 assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log('READY',key,before+'→'+total+'/'+total)
}
const key='-10,-5',blocked=next.cells.find(r=>r.tile.join(',')===key)
assert.deepEqual(blocked,(prior?.cells??frozen.rows).find(r=>r.tile.join(',')===key))
assert.equal(blocked.intersects.modeledFacade,13);assert.equal(blocked.overlaps,14)
console.log('BLOCKED',key,'13/14; 11-point outline unsupported and no safe existing kernel')
