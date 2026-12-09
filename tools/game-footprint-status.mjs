import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gameFootprintEstimates} from '../site/data/game-footprint-estimates.js'

const rows=new Map()
for(const {id,tile,wall,label} of gameFootprintEstimates){
 assert.equal(label,'Game-only footprint estimate',id)
 assert.ok(Array.isArray(tile)&&tile.length===2&&tile.every(Number.isInteger),id)
 const k=tile.join(','),r=rows.get(k)??[...tile,0,0]
 r[2]++;r[3]+=Number(Boolean(wall));rows.set(k,r)
}
const target=new URL('../site/data/game-footprint-status.txt',import.meta.url)
const message=[
 'Uttara game-only footprint estimate ledger',
 'These 3D edits are not surveyed and do not change the source completeness ledger.',
 'Each owner block below counts each installed estimate once.',
 'TOTAL '+gameFootprintEstimates.length+' game footprint estimates | '+gameFootprintEstimates.filter(r=>r.wall).length+' checked wall inserts',
 '',
 ...[...rows.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(([x,z,n,w])=>`ESTIMATE [${x},${z}] | ${n} cut footprints | ${w} checked wall inserts`),
 ''
].join('\n')
switch(process.argv[2]){
 case '--write':writeFileSync(target,message);break
 case '--verify':assert.equal(readFileSync(target,'utf8'),message,'stale game footprint estimate ledger');break
 default:process.stdout.write(message)
}
