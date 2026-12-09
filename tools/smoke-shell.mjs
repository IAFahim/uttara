import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const html=await readFile('site/index.html','utf8')
const world=JSON.parse(await readFile('site/data/world.json','utf8'))
const street=JSON.parse(await readFile('site/data/street-evidence.json','utf8').catch(()=> 'null'))
const noop=()=>{}
const ctx=new Proxy({measureText:x=>({width:x.length*6})},{get:(x,k)=>x[k]??noop})
class Element {
  constructor(tag='DIV'){this.tagName=tag;this.children=[];this.events={};this.attributes={};this.hidden=false;this.classes=new Set();this.classList={toggle:(k,on)=>{if(on===undefined)on=!this.classes.has(k);if(on)this.classes.add(k);else this.classes.delete(k);return !!on}};this.dataset={};this.style={};this.value='';this.checked=true;this.textContent=''}
  addEventListener(k,f){(this.events[k]??=[]).push(f)}
  append(...xs){this.children.push(...xs)}
  replaceChildren(...xs){this.children=xs}
  setAttribute(k,v){this.attributes[k]=v}
  getAttribute(k){return this.attributes[k]}
  getBoundingClientRect(){return this.hidden?{width:0,height:0,left:0,top:0}:{width:860,height:520,left:0,top:0}}
  getContext(kind){return kind==='2d'?ctx:null}
  remove(){this.removed=true}
  setPointerCapture(){}
  async fire(k,arg={}){for(const f of this.events[k]??[])await f({target:this,preventDefault(){},...arg})}
}
const elements=new Map([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,new Element()]))
for(const id of ['map','mini'])elements.get(id).tagName='CANVAS'
const groups={}
for(const attr of ['mode','light','layer']){
  groups[attr]=[...html.matchAll(new RegExp('data-'+attr+'="([^"]+)"','g'))].map(([,v])=>{
    const e=new Element('BUTTON');e.dataset[attr]=v;return e
  })
}
globalThis.document={
  getElementById:id=>elements.get(id),
  querySelectorAll:s=>groups[s.slice(6,-1)]??[],
  querySelector:()=>new Element('LABEL'),
  createElement:tag=>new Element(tag.toUpperCase())
}
globalThis.window={addEventListener:noop}
globalThis.matchMedia=()=>({matches:false})
globalThis.devicePixelRatio=1
globalThis.requestAnimationFrame=(f)=>{f(0);return 1}
globalThis.setInterval=()=>0
const storage=new Map()
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
globalThis.fetch=async(url)=>{if(url==='./data/street-evidence.json'&&street)return{ok:true,json:async()=>street};if(url!=='./data/world.json')return{ok:false};return{ok:true,json:async()=>world}}
const warn=console.warn
console.warn=noop
try{await import('../site/app.js')}finally{console.warn=warn}
const get=id=>elements.get(id)
assert.equal(get('startup').hidden,true,get('startupText').textContent)
assert.equal(get('scene').classes.has('is-painting'),false)
assert.equal(get('tip').textContent,'2D fallback · drag to pan · scroll to zoom')
assert.equal(get('map').hidden,false)
assert.equal(get('sectorsCount').textContent,'18')
assert.equal(groups.mode.filter(e=>e.attributes['aria-pressed']==='true')[0].dataset.mode,'map')
get('search').value='Sector 13'
await get('search').fire('input')
assert.equal(get('results').children[0].children[0].textContent,'Sector 13')
await get('results').children[0].fire('click')
assert.equal(get('selName').textContent,'Sector 13')
if(street){
  get('search').value='Kacchi Bhai'
  await get('search').fire('input')
  const shop=get('results').children.find(b=>b.children?.[1]?.textContent==='Mapped shop')
  assert.ok(shop)
  await shop.fire('click')
  assert.match(get('selSummary').textContent,/entrance unverified/)
  assert.match(get('osmFeature').href,/openstreetmap.org\/node\//)
}
get('search').value='IUBAT'
await get('search').fire('input')
const study=get('results').children.find(b=>b.children?.[1]?.textContent==='Building')
assert.ok(study)
await study.fire('click')
assert.match(get('selSummary').textContent,/Photo-based model: about 40 m.*not surveyed/)
assert.equal(get('selectedStudy').hidden,true)
get('search').value='Uttara University'
await get('search').fire('input')
for(const x of get('results').children.filter(b=>b.children?.[1]?.textContent==='Building')){await x.fire('click');if(get('selectedStudy').hidden===false)break}
assert.equal(get('selectedStudy').hidden,false)
await get('zoomIn').fire('click')
await get('zoomOut').fire('click')
await get('clearSelection').fire('click')
assert.equal(get('selection').hidden,true)
const roadsToggle=groups.layer.find(e=>e.dataset.layer==='roads')
roadsToggle.checked=false;await roadsToggle.fire('change')
roadsToggle.checked=true;await roadsToggle.fire('change')
const road=world.roads.find(x=>x.name?.trim())
assert.ok(road)
get('search').value=road.name
await get('search').fire('input')
const result=get('results').children.find(b=>b.children?.[1]?.textContent==='Road')
assert.ok(result)
await result.fire('click')
assert.equal(get('surfaceControls').hidden,false)
get('surface').value='mud'
await get('surface').fire('change')
const edited=JSON.parse(storage.get('uttara:block-edits:v1'))
assert.equal(Object.values(edited)[0],'mud')
assert.equal(get('exportEdits').disabled,false)
get('importEdits').files=[{size:256,text:async()=>JSON.stringify({version:1,origin:world.origin,surfaces:{[road.id]:'concrete',unknown:'mud'}})}]
await get('importEdits').fire('change')
assert.match(get('editStatus').textContent,/Imported 1 edits · ignored 1/)
const check=groups.layer.find(e=>e.dataset.layer==='roads')
check.checked=false;await check.fire('change');assert.equal(get('selection').hidden,true)
console.log('CLI shell smoke: fallback, Sector 13, map input, road edit/import, layer controls')
