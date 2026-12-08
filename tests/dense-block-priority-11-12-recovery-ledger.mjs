import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex')
const f=read(new URL('dense-block-priority-11-12-recovery-baseline.json',import.meta.url))
const now=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(now[k],f[k])
 if(prior)assert.equal(prior[k],f[k])
}
assert.equal(now.cells.length,1008)
assert.equal(f.rows.length,3)
const key=r=>r.tile.join(',')
const reserved=new Set(f.rows.map(([r])=>key(r)))
const before=prior?new Map(prior.cells.map(r=>[key(r),r])):new Map(f.rows.map(([r])=>[key(r),r]))
assert.equal(sha(now.cells.map(r=>reserved.has(key(r))?before.get(key(r)):r)),prior?sha(prior.cells):f.cellsSha256)
const sum=structuredClone(prior?.summary??f.summary)
for(const [k,n] of [['insetBuildings',19],['withFacade',19],['withEstimatedFacade',19],['insetPanels',33],['mainTriangles',528]])sum[k]+=n
sum.classes.modeledFacade+=19;sum.classes.modeledParapetOnly-=13;sum.classes.plainMass-=6
assert.deepEqual(now.summary,sum)
for(const [old,want] of f.rows){
 const k=key(old),base=before.get(k),actual=now.cells.find(r=>key(r)===k),expected=structuredClone(base)
 assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
 for(const kind of ['anchored','intersects'])for(const group of Object.keys(old[kind]))expected[kind][group]+=want[kind][group]-old[kind][group]
 for(const group of new Set([...Object.keys(old.examples),...Object.keys(want.examples)])){
  if(old.examples[group]===want.examples[group])continue
  assert.equal(base.examples[group],old.examples[group],k+' combined representative moved; verify a fresh combined census')
  if(group in want.examples)expected.examples[group]=want.examples[group]
  else delete expected.examples[group]
 }
 assert.deepEqual(actual,expected,k)
 console.log(k,actual.style,base.intersects.modeledFacade+'→'+actual.intersects.modeledFacade+'/'+actual.overlaps)
}
