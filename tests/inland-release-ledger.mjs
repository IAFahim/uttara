import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const read=p=>JSON.parse(readFileSync(p))
const base=read(new URL('./inland-release-baseline.json',import.meta.url))
const releasePath=process.argv[2]
const current=read(releasePath??new URL('../site/data/city-building-coverage.json',import.meta.url))
const src=read(new URL('../site/data/world.json',import.meta.url))
const old=new Map(base.cells.map(c=>[c.tile.join(','),c]))
const placed=new Map([
 ['-15,-13',['w593598873',true,true]],['-5,9',['w507890230',false,false]],['-5,10',['w507890230',true,true]],
 ['-4,-6',['w502253561',false,false]],['-4,-5',['w502253561',true,true]],['-3,-6',['w502253561',false,true]],['-3,-5',['w502253561',false,true]]
])
const order=new Map(src.buildings.map((f,i)=>[f.id,i]))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(current[k],base[k])
assert.equal(old.size,placed.size)
for(const [block,[id,owner,ready]] of placed){
 const prev=structuredClone(old.get(block))
 for(const k of owner?['intersects','anchored']:['intersects']){
  assert.ok(prev[k].modeledParapetOnly>0)
  prev[k].modeledParapetOnly--;prev[k].modeledFacade++
 }
 if(!prev.intersects.modeledParapetOnly)delete prev.examples.modeledParapetOnly
 if(!prev.examples.modeledFacade||order.get(id)<order.get(prev.examples.modeledFacade))prev.examples.modeledFacade=id
 if(ready)prev.style='READY'
 const now=current.cells.find(c=>c.tile.join(',')===block)
 if(!releasePath&&!ready){
  assert.equal(now.overlaps,prev.overlaps)
  assert.ok(now.intersects.modeledFacade>=prev.intersects.modeledFacade,block)
  assert.equal(now.individualFidelity,prev.individualFidelity)
 }else assert.deepEqual(now,prev,block)
}
if(releasePath){
const reverted=current.cells.map(r=>old.get(r.tile.join(','))??r)
assert.equal(reverted.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(reverted)).digest('hex'),base.cellsSha256)
const want=structuredClone(base.summary)
for(const [k,n] of [['styleReadyCells',5],['anyFacadeCells',2],['insetBuildings',3],['insetPanels',9],['withFacade',3],['withEstimatedFacade',3],['mainTriangles',144]])want[k]+=n
want.classes.modeledFacade+=3;want.classes.modeledParapetOnly-=3
assert.deepEqual(current.summary,want)
}
console.log(releasePath?'Exactly seven inland release rows changed.':'Five released inland READY rows are intact.')
