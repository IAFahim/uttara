import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { getAuditBlocks,makeAudit } from '../site/audit.js'
const example={schema:'uttara-block-audit-v1',cellSizeM:256,tiles:[
 {tile:[0,0],bounds:[0,0,256,256],roadSegments:12,buildings:39,buildingHeightStatus:{height:1,'levels-estimate':2,'type-estimate':36},conflictingBuildingHeightTags:1,flags:['unjoined_same_grade']},
 {tile:[0,1],bounds:[0,272,256,500],roadSegments:4,buildings:9,buildingHeightStatus:{height:0,'levels-estimate':0,'type-estimate':9},flags:[]}
]}
const normalized=getAuditBlocks(example)
assert.deepEqual(normalized.blocks[1].center,[128,386])
assert.equal(normalized.byTile.get('0,0'),0)
assert.throws(()=>getAuditBlocks({cellSizeM:0,tiles:[]}))
const e=()=>({events:new Map(),addEventListener(k,fn){this.events.set(k,fn)},fire(k){this.events.get(k)?.()}})
const el=Object.fromEntries(['title','facts','status','checked','prev','next','current','panel'].map(k=>[k,e()]))
const visited=[],saved=new Map()
const ctl=makeAudit(example,el,{jump:p=>visited.push(p),current:()=>[20,300],sectorNear:()=> 'Sector 13',
 storage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}})
assert.match(el.title.textContent,/Block 0 \/ 0 · near Sector 13/)
assert.equal(el.facts.textContent,'12 road segments · 39 footprints · 38 estimated heights · 1 conflicting height tag')
el.checked.checked=true;el.checked.fire('change')
assert.match(el.status.textContent,/1 reviewed by you/)
el.next.fire('click');assert.deepEqual(visited,[[128,386]])
assert.equal(el.checked.checked,false)
assert.doesNotMatch(el.facts.textContent,/conflicting height tags?/)
el.current.fire('click');assert.match(el.title.textContent,/Block 0 \/ 1/)
assert.equal(ctl.focusAt([400,400]),false);assert.match(el.status.textContent,/No source audit/)
if(process.argv.includes('--real')){
  const actual=JSON.parse(await readFile('site/data/block-audit.json','utf8'))
  const a=getAuditBlocks(actual)
  assert.ok(a.blocks.length>900);assert.equal(a.size,256)
  assert.equal(a.byTile.size,a.blocks.length)
  console.log('Verified all '+a.blocks.length+' distinct review blocks')
}
console.log('Block audit: clip-center selection, navigation, height counts, review state, and off-map fallback.')
