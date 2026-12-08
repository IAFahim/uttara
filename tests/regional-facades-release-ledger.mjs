import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const read=p=>JSON.parse(readFileSync(p))
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const [file,fixture='regional-facades-release-baseline.json',...previous]=process.argv.slice(2)
const replayPlan=read(new URL(fixture,import.meta.url))
const live=read((file==='-'?0:file)??new URL('../site/data/city-building-coverage.json',import.meta.url))
const {beforeCellsSha256,afterCellsSha256,delta,changes}=replayPlan
assert.equal(live.cells.length,1008)
assert.equal(hash(live.cells),afterCellsSha256)
const pairs=new Map(changes.map(([old,next])=>[old.tile.join(','),[old,next]]))
assert.equal(pairs.size,changes.length)
let closures=0
const prior=live.cells.map(row=>{
 const pair=pairs.get(row.tile.join(','))
 if(!pair)return row
 const [old,next]=pair
 assert.deepEqual(row,next)
 assert.equal(next.individualFidelity,old.individualFidelity)
 assert.equal(next.overlaps,old.overlaps)
 assert.equal(next.roads,old.roads)
 assert.ok(next.intersects.modeledFacade>old.intersects.modeledFacade)
 if(next.style==='READY')closures++
 return old
})
assert.equal(hash(prior),beforeCellsSha256)
assert.equal(closures,delta.styleReadyCells)
const summary=structuredClone(live.summary)
for(const [key,value] of Object.entries(delta)){
 if(key==='classes')for(const [kind,n] of Object.entries(value))summary.classes[kind]-=n
 else summary[key]-=value
}
const earlier=previous.length?import.meta.url:new URL('dense-block-central-gaps-ledger.mjs',import.meta.url)
const legacy=spawnSync(process.execPath,[fileURLToPath(earlier),'-',...previous],{input:JSON.stringify({...live,cells:prior,summary}),stdio:['pipe','inherit','inherit']})
assert.ifError(legacy.error)
assert.equal(legacy.status,0)
console.log(`Exact release ledger: ${changes.length} rows changed, ${closures} newly READY.`)
