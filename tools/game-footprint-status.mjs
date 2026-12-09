import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {game7N4Ids} from '../site/architecture-game-7-n4.js'
import {gameFootprintEstimates} from '../site/data/game-footprint-estimates.js'

const rows=new Map()
for(const {id,tile,wall,label} of gameFootprintEstimates){
 assert.equal(label,'Game-only footprint estimate',id)
 assert.ok(Array.isArray(tile)&&tile.length===2&&tile.every(Number.isInteger),id)
 const k=tile.join(','),r=rows.get(k)??[...tile,0,0]
 r[2]++;r[3]+=Number(Boolean(wall));rows.set(k,r)
}
const center=rows.get('3,-1')
assert.ok(center&&center[2]===15&&center[3]===15,'[3,-1] cut-wall fixture drift')
center[3]++
assert.ok(!rows.has('6,-3'),'[6,-3] contains only an unchanged-envelope wall')
rows.set('6,-3',[6,-3,0,1])
assert.ok(!rows.has('6,-2'),'[6,-2] contains only unchanged-envelope walls')
rows.set('6,-2',[6,-2,0,3])
assert.ok(!rows.has('-7,-10'),'[-7,-10] contains only an unchanged-envelope wall')
rows.set('-7,-10',[-7,-10,0,1])
assert.ok(!rows.has('7,-4'),'[7,-4] contains only unchanged-envelope walls')
rows.set('7,-4',[7,-4,0,game7N4Ids.length])
const read=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const game=read('game-building-coverage'),source=read('city-building-coverage')
assert.equal(game.schema,'uttara-game-building-coverage-v1')
assert.equal(game.worldSha256,source.worldSha256)
const closed=game.cells.filter((r,i)=>r.style==='READY'&&source.cells[i].style!=='READY')
assert.ok(closed.some(r=>r.tile.join(',')==='3,-1'&&r.overlaps===222))
assert.ok(closed.some(r=>r.tile.join(',')==='6,-3'&&r.overlaps===1))
assert.ok(closed.some(r=>r.tile.join(',')==='6,-2'&&r.overlaps===4))
assert.ok(closed.some(r=>r.tile.join(',')==='7,-4'&&r.overlaps===game7N4Ids.length))
const target=new URL('../site/data/game-footprint-status.txt',import.meta.url)
const message=[
 'Uttara game-only footprint estimate ledger',
 'These 3D edits are not surveyed and do not change the source completeness ledger.',
 'Each estimate is counted once, under its review block.',
 'TOTAL '+gameFootprintEstimates.length+' game footprint estimates | '+([...rows.values()].reduce((n,r)=>n+r[3],0))+' checked wall inserts',
 '',
 'GAME READY '+game.summary.styleReadyCells+' | SOURCE READY '+source.summary.styleReadyCells,
 ...closed.map(r=>`READY (game façade overlay only) [${r.tile.join(',')}] | ${r.overlaps}/${r.overlaps} mapped outlines covered`),
 '',
 ...[...rows.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(([x,z,n,w])=>`ESTIMATE [${x},${z}] | ${n} cut footprints | ${w} checked wall inserts`),
 ''
].join('\n')
switch(process.argv[2]){
 case '--write':writeFileSync(target,message);break
 case '--verify':assert.equal(readFileSync(target,'utf8'),message,'stale game footprint estimate ledger');break
 default:process.stdout.write(message)
}
