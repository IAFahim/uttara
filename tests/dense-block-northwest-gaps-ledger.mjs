import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p)),sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const frozen=read(new URL('dense-block-northwest-gaps-baseline.json',import.meta.url))
const next=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const base=process.argv[3]&&read(process.argv[3]),row=a=>a.tile.join(',')
const ready=new Map([['-17,2',[17,22]],['-17,4',[2,4]],['-17,11',[0,2]]])
const held=new Map([['-17,1',[10,11,37]],['-16,2',[10,11,15]]])
const previous=new Map(frozen.entries.map(([a])=>[row(a),a]))
assert.equal(previous.size,5);assert.equal(next.cells.length,1008)
for(const key of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(next[key],frozen[key]);if(base)assert.equal(base[key],frozen[key])
}
const restored=next.cells.map(c=>previous.get(row(c))??c),summary=structuredClone(next.summary)
for(const key of ['withFacade','withEstimatedFacade','insetBuildings'])summary[key]-=9
summary.anyFacadeCells--;summary.styleReadyCells-=3;summary.insetPanels-=17;summary.mainTriangles-=272
summary.classes.modeledFacade-=9;summary.classes.modeledParapetOnly+=5;summary.classes.plainMass+=4
if(base){
 assert.equal(sha(base.cells),frozen.cellsSha256);assert.deepEqual(base.summary,frozen.summary)
 assert.deepEqual(restored,base.cells);assert.deepEqual(summary,base.summary)
}
for(const [a,b] of frozen.entries){
 const k=row(a),actual=next.cells.find(r=>row(r)===k)
 assert.deepEqual(actual,b,k)
 if(ready.has(k)){
  const [lo,hi]=ready.get(k);assert.deepEqual([a.intersects.modeledFacade,b.intersects.modeledFacade,b.overlaps,b.style],[lo,hi,hi,'READY'])
  console.log('READY',k,lo+'→'+hi+'/'+hi)
 }else{
  const [lo,hi,total]=held.get(k);assert.deepEqual([a.intersects.modeledFacade,b.intersects.modeledFacade,b.overlaps,b.style],[lo,hi,total,'BLOCKED: modeled facade missing'])
  console.log('BLOCKED',k,lo+'→'+hi+'/'+total)
 }
 assert.equal(b.individualFidelity,'BLOCKED: not individually verified from all sides')
}
