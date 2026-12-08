import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p)),sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const frozen=read(new URL('dense-block-northwest-kernel-baseline.json',import.meta.url))
const args=process.argv.slice(2),legacy=args.includes('--legacy'),files=args.filter(p=>p!=='--legacy')
const next=read(files[0]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const base=files[1]&&read(files[1]),row=a=>a.tile.join(',')
const ready=new Map([['-18,8',[10,29]]])
const held=new Map([['-18,7',[30,32,69]]])
const previous=new Map(frozen.entries.map(([a])=>[row(a),a]))
assert.equal(previous.size,2);assert.equal(next.cells.length,1008)
for(const key of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(next[key],frozen[key]);if(base)assert.equal(base[key],frozen[key])
}
const restored=next.cells.map(c=>previous.get(row(c))??c),summary=structuredClone(next.summary)
for(const key of ['withFacade','withEstimatedFacade','insetBuildings'])summary[key]-=19
summary.styleReadyCells--;summary.insetPanels-=38;summary.mainTriangles-=608
summary.classes.modeledFacade-=19;summary.classes.modeledParapetOnly+=16;summary.classes.plainMass+=3
if(base){
 assert.equal(sha(base.cells),frozen.cellsSha256);assert.deepEqual(base.summary,frozen.summary)
 assert.deepEqual(restored,base.cells);assert.deepEqual(summary,base.summary)
}
for(const [a,b] of frozen.entries){
 const k=row(a),actual=next.cells.find(r=>row(r)===k)
 assert.deepEqual(actual,b,k)
 if(ready.has(k)){
  const [lo,hi]=ready.get(k);assert.deepEqual([a.intersects.modeledFacade,b.intersects.modeledFacade,b.overlaps,b.style],[lo,hi,hi,'READY'])
  if(!legacy)console.log('READY',k,lo+'→'+hi+'/'+hi)
 }else{
  const [lo,hi,total]=held.get(k);assert.deepEqual([a.intersects.modeledFacade,b.intersects.modeledFacade,b.overlaps,b.style],[lo,hi,total,'BLOCKED: modeled facade missing'])
  if(!legacy)console.log('BLOCKED',k,lo+'→'+hi+'/'+total)
 }
 assert.equal(b.individualFidelity,'BLOCKED: not individually verified from all sides')
}
if(legacy)process.stdout.write(JSON.stringify({...next,cells:restored,summary})+'\n')
