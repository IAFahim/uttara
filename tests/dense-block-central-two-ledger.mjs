import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync(f)),sha=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex')
const f=read(new URL('dense-block-central-two-baseline.json',import.meta.url))
const now=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256']){
 assert.equal(now[k],f[k])
 if(prior)assert.equal(prior[k],f[k])
}
assert.equal(now.cells.length,1008)
assert.equal(f.rows.length,3)
const key=r=>r.tile.join(',')
const before=new Map(f.rows.map(([r])=>[key(r),r]))
assert.equal(before.size,3)
assert.equal(sha(now.cells.map(r=>before.get(key(r))??r)),prior?sha(prior.cells):f.cellsSha256)
const sum=structuredClone(prior?.summary??f.summary)
for(const [k,n] of [['insetBuildings',14],['withFacade',14],['withEstimatedFacade',14],['insetPanels',28],['mainTriangles',448],['styleReadyCells',2]])sum[k]+=n
sum.classes.modeledFacade+=14
sum.classes.modeledParapetOnly-=11
sum.classes.plainMass-=3
assert.deepEqual(now.summary,sum)
let ready=0,sourceOnly=0,added=0
for(const [old,expected] of f.rows){
 const k=key(old)
 if(prior)assert.deepEqual(prior.cells.find(r=>key(r)===k),old,k)
 const changed=now.cells.find(r=>key(r)===k)
 assert.deepEqual(changed,expected,k)
 assert.equal(changed.individualFidelity,'BLOCKED: not individually verified from all sides')
 assert.equal(key(changed),k)
 const [a,b]=[old.intersects.modeledFacade,changed.intersects.modeledFacade]
 const [x,y]=[old.anchored.modeledFacade,changed.anchored.modeledFacade]
 assert(b>a&&y>=x)
 ready+=Number(changed.style==='READY')
 sourceOnly+=Number(x===y)
 added+=y-x
 console.log(k,changed.style,a+'→'+b+'/'+changed.overlaps)
}
assert.deepEqual([ready,sourceOnly,added],[2,0,14])
