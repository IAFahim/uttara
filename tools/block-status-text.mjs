import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'

const path='site/data/city-building-status.txt'
const ledger=JSON.parse(readFileSync('site/data/city-building-coverage.json','utf8'))
const s=ledger.summary,seen=new Set()
let ready=0,missing=0,unmapped=0
const lines=ledger.cells.map(c=>{
  assert.ok(c.tile.length===2&&c.tile.every(Number.isInteger))
  const key=c.tile.join(',')
  assert.ok(!seen.has(key),key);seen.add(key)
  const modeled=c.intersects.modeledFacade+c.intersects.photoPlaced
  const remaining=c.intersects.plainMass+c.intersects.modeledParapetOnly
  assert.equal(modeled+remaining,c.overlaps,key)
  assert.equal(c.style,!c.overlaps?'BLOCKED: no mapped footprints':remaining?'BLOCKED: modeled facade missing':'READY',key)
  if(!c.overlaps){unmapped++;return 'BLOCKED ['+key+'] | no mapped building footprints'}
  if(remaining){missing++;return 'BLOCKED ['+key+'] | '+modeled+'/'+c.overlaps+' modeled; '+remaining+' missing'}
  ready++;return 'READY ['+key+'] | '+modeled+'/'+c.overlaps+' modeled'
})
assert.deepEqual([seen.size,ready,missing,unmapped],[s.cells,s.styleReadyCells,s.overlapCells-s.styleReadyCells,s.noFootprintCells])
const report=[
  'Uttara building façade status · '+s.cells+' map cells',
  'READY means every overlapping mapped footprint has a modeled façade or placed study, not a surveyed replica.',
  'BLOCKED means some mapped footprints still lack a façade, or no footprints are mapped in that cell.',
  'A footprint crossing a boundary is counted in every cell it overlaps.',
  'READY '+ready+' | BLOCKED '+missing+' incomplete occupied + '+unmapped+' without mapped footprints',
  '',...lines,''
].join('\n')
if(process.argv[2]==='--write')writeFileSync(path,report)
else if(process.argv[2]==='--verify')assert.equal(readFileSync(path,'utf8'),report,'Regenerate '+path)
else process.stdout.write(report)
