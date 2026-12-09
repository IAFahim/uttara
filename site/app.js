import { matchesSmuct } from './landmarks/smuct.js'
import { matchesUniversity } from './uu-study/model.js'
import { isIubatStudy, iubatStudy } from './iubat-study.js'
import { readOverrides } from './world-contract.js'
import { makeAudit } from './audit.js'
import { indexStreetEvidence, describeMappedHeight } from './street-evidence.js'
import { connectedKitFor } from './connected-kit.js'
import { createBuildDraft } from './build-draft.js'
const cityStyle = new URLSearchParams(globalThis.location?.search??'').get('style')!=='reference'
const $ = (id) => document.getElementById(id)
const text = (id, value) => { $(id).textContent = value }
const show = (node, yes) => { node.hidden = !yes }
const fmt = Intl.NumberFormat('en')
const state = { world: null, ctl: null, mode: 'orbit', light: 'gold', focus: null, items: [], pose: null, edits: {}, layers: { roads:true, buildings:true, water:true, props:true }, map: { x:0, z:0, zoom:1 } }
let storage
try { storage = localStorage; const saved = JSON.parse(storage.getItem('uttara:block-edits:v1') || '{}'); if (saved && !Array.isArray(saved) && typeof saved==='object') state.edits = saved } catch {}
const valid = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])
const pts = (f) => f?.pts ?? f?.points ?? []
const named = (f) => typeof f?.name === 'string' && f.name.trim().length>0
const classify = (f) => f.highway ?? f.kind ?? f.class ?? 'road'
const keyOf = (f) => String(f?.id ?? f?.osmId ?? '')
const norm = (s) => String(s).toLocaleLowerCase().replace(/[\s\-_]+/g,' ').trim()
const allModes = () => [...document.querySelectorAll('[data-mode]')]
const modeTips = {orbit:'Drag to orbit · scroll to zoom',street:'Drag to look · WASD to move',map:'Drag to pan · scroll to zoom'}
const textureUrls = { base:'./textures/base.png', emission:'./textures/emission.png', attributes:'./textures/attributes.png' }
const mainCanvas = $('map'), miniCanvas = $('mini')
const upper = new Set(['motorway','trunk','primary','secondary','primary_link','trunk_link','motorway_link','secondary_link'])
let miniTransform, mapTransform, miniLayer, audit, auditFocus, buildDraft, buildLot
let draftKey
const draftKindText={home:'residence',shop:'shop',mall:'mall',road:'road',park:'park',clear:'open space'}
function refreshBuildDraft(message,persist=true){
  if(!buildDraft)return
  const draft=buildDraft.snapshot()
  for(const b of document.querySelectorAll('[data-brush]'))b.setAttribute('aria-pressed',String(b.dataset.brush===draft.selected))
  $('draftUndo').disabled=!draft.canUndo
  $('draftRedo').disabled=!draft.canRedo
  $('draftReset').disabled=!draft.edits.length&&!draft.canUndo&&!draft.canRedo
  if(message)text('draftStatus',message)
  state.ctl?.setBuildDraft?.(draft.edits)
  if(persist)try{storage?.setItem(draftKey,buildDraft.save())}catch{}
  drawMain()
}
function setupBuildDraft(world){
  if(!cityStyle)return
  const source=world.metadata?.regionalInputSha256,feature=world.buildings.find(f=>f.id==='w351315313')
  buildLot=connectedKitFor(feature,source)
  if(!buildLot)return
  const lotFingerprint=[buildLot.id,buildLot.height,...buildLot.shell.flat()].join(':')
  draftKey='uttara:connected-build-draft:v1:'+source+':'+lotFingerprint
  $('buildDraft').dataset.storageKey=draftKey
  buildDraft=createBuildDraft({sourceFingerprint:source,lotFingerprint,lots:[{id:buildLot.id,available:true,touching:false,occupied:true,allowed:['home','park']}]})
  let reason='One checked Road 6 plot is available for draft edits.'
  try{const saved=storage?.getItem(draftKey);if(saved&&!buildDraft.load(saved).ok)reason='Saved draft does not match this map.'}catch{}
  refreshBuildDraft(reason,false)
}
function lotContains([x,z]){
  const ring=buildLot?.shell??[]
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[i],[bx,bz]=ring[j]
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
  }
  return inside
}
function placeDraft(p){
  const kind=buildDraft?.snapshot().selected
  if(!kind)return
  if(!lotContains(p)){refreshBuildDraft('Not placed: outside the checked plot. Roads and unverified lots are protected.',false);return}
  const result=buildDraft.apply({target:'lot',id:buildLot.id})
  refreshBuildDraft(result.ok?'Draft: '+draftKindText[kind]+' on Road 6.':result.code==='no-op'?'No change to this draft.':'Not placed: this tool has no fitting checked footprint.',result.ok)
}
function paintDraft(ctx,tr){
  if(!buildDraft||!buildLot)return
  const {selected,edits}=buildDraft.snapshot()
  const edit=edits.find(e=>e.target==='lot'&&e.id===buildLot.id)
  if(!edit&&!selected)return
  ctx.save();ctx.beginPath()
  for(const [i,p] of buildLot.shell.entries()){const [x,y]=tr.to(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)}
  ctx.closePath();ctx.lineWidth=2;ctx.strokeStyle='#f6cf8b'
  if(edit){ctx.fillStyle=edit.kind==='park'?'#76ad7088':edit.kind==='clear'?'#dcb48688':'#d0824f88';ctx.fill()}
  ctx.stroke();ctx.restore()
}

function boundsFrom(world) {
  const b=world.bounds
  if (Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3]) return b
  let a=[Infinity,Infinity,-Infinity,-Infinity]
  for (const f of [...world.roads,...world.buildings]) for (const p of pts(f)) if (valid(p)) {
    a[0]=Math.min(a[0],p[0]);a[1]=Math.min(a[1],p[1]);a[2]=Math.max(a[2],p[0]);a[3]=Math.max(a[3],p[1])
  }
  if (!a.every(Number.isFinite)||a[2]<=a[0]||a[3]<=a[1]) throw new Error('No valid mapped bounds.')
  return a
}
function coordinate(f) {
  if (valid(f.center)) return f.center
  const p=pts(f)
  return p.length?p[Math.floor(p.length/2)]:null
}
function makeAtlas(w,streetEvidence) {
  const byName=new Map()
  const features=(a,type)=>a.filter(f=>named(f)&&valid(coordinate(f))).map(f=>({id:keyOf(f),name:f.name.trim(),p:coordinate(f),type,f}))
  for (const f of [...features(w.sectors,'Sector'),...features(w.landmarks,'Landmark'),...features(w.buildings,'Building'),...features(w.roads,'Road')]) {
    const k=norm(f.name)
    const o=byName.get(k)
    if (!o || (f.type==='Road'&&o.type==='Road'&&pts(f.f).length>pts(o.f).length)) byName.set(k,f)
  }
  const sort=new Intl.Collator('en',{numeric:true}).compare
  return [...byName.values(),...features(streetEvidence?.shops??[],'Mapped shop')].sort((a,b)=>sort(a.name,b.name)||sort(a.id,b.id))
}
function drawResults() {
  if (!state.world) return
  const box=$('results'), query=norm($('search').value)
  const initial=state.items.filter(i=>i.type!=='Road'&&i.type!=='Mapped shop')
  const results=(query?state.items.filter(i=>norm(i.name).includes(query)||norm(i.name).replaceAll(' ','').includes(query.replaceAll(' ',''))||(i.f.localName&&norm(i.f.localName).includes(query))||(i.f.id===iubatStudy.id&&'iubat'.includes(query))):initial.length?initial:state.items).slice(0,query?12:7)
  box.replaceChildren()
  if (!results.length) {const p=document.createElement('span');p.className='muted';p.textContent='No mapped names match.';box.append(p);return}
  for (const item of results) {
    const button=document.createElement('button'), name=document.createElement('span'), type=document.createElement('small')
    button.type='button';name.textContent=item.name;type.textContent=item.type;button.append(name,type)
    button.addEventListener('click',()=>focusItem(item))
    box.append(button)
  }
}
function focusItem(item) {
  if (!valid(item.p)) return
  jump(item.p)
  select(item.f, item.type)
  if (matchMedia('(max-width:680px)').matches) togglePanel(false)
}
function jump(p) {
  state.map.x=p[0];state.map.z=p[1]
  if (state.mode==='map') {
    state.map.zoom=Math.max(state.map.zoom,3)
    drawMain()
  } else state.ctl?.focus?.(p[0],p[1],{street:state.mode==='street'})
  state.pose={x:p[0],z:p[1]}
  if($('blockAudit')?.open)audit?.focusAt(p)
  drawMini()
}
function featureFrom(value) {
  if (value && typeof value==='object') {
    if (value.feature) return value.feature
    const id=keyOf(value)
    return state.featureKeys?.get(id) ?? value
  }
  return state.featureKeys?.get(String(value))
}
function select(f,type=null) {
  show($('selection'),Boolean(f))
  state.focus=f??null
  if (!f) { drawMini();return }
  const id=keyOf(f)
  show($('selectedStudy'),matchesUniversity(f))
  const isRoad=state.roadKeys?.has(id) || Boolean(f.highway) || type==='Road'
  const isBuilding=!isRoad&&Array.isArray(pts(f))&&pts(f).length>=3&&typeof f.heightSource==='string'
  text('selType',type || (isRoad ? 'MAPPED ROAD' : isBuilding ? 'MAPPED BUILDING OUTLINE' : 'MAPPED FEATURE'))
  text('selName',named(f)?f.name:(isRoad?'Unnamed '+classify(f).replaceAll('_',' '):isBuilding?'Unnamed building':'Mapped feature'))
  const osm=$('osmFeature')
  if(osm){
    const part=String(f.osmId??keyOf(f)).match(/^([wnr])(\d+)(?::|$)/)
    if(part)osm.href='https://www.openstreetmap.org/'+({w:'way',n:'node',r:'relation'}[part[1]])+'/'+part[2]
    show(osm,Boolean(part))
  }
  const facts=[]
  if (isRoad) {
    facts.push(classify(f).replaceAll('_',' '))
    if (Number.isFinite(Number(f.width))&&Number(f.width)>0) facts.push('~'+Math.round(Number(f.width))+' m wide')
    if (f.bridge) facts.push('bridge layer')
  } else if(type==='Mapped shop'){
    facts.push(f.kind.replaceAll('_',' '))
    facts.push(f.buildingId?'Mapped location inside a footprint; entrance unverified':'Mapped location; building not verified')
  } else if(isBuilding){
    const height=isIubatStudy(f)?'Photo-based model: about 40 m · historic OSM tag 6 storeys · not surveyed':matchesSmuct(f)?'Photo-based model · campus reports 10 storeys · not surveyed':describeMappedHeight(f)
    if(height)facts.push(height)
    const shops=state.streetEvidence?.byBuilding.get(id)?.length??0
    if(shops)facts.push(shops===1?'1 mapped shop':shops+' mapped shops')
  }
  if (id) facts.push('ID '+id)
  text('selSummary',facts.join(' · ') || 'Named point in the map dataset')
  show($('surfaceControls'),Boolean(isRoad&&id))
  $('surface').value=state.edits[id]??''
  drawMini()
}
function setMode(mode) {
  if (!state.world || !['orbit','street','map'].includes(mode)) return
  if (mode!=='map'&&!state.ctl) mode='map'
  const from=state.mode
  if(mode==='map'&&from!=='map'&&state.pose&&Number.isFinite(state.pose.x)&&Number.isFinite(state.pose.z))
    state.map={...state.map,x:state.pose.x,z:state.pose.z}
  state.mode=mode
  for (const b of allModes()) b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
  show(mainCanvas,mode==='map')
  show($('mapZoom'),mode==='map')
  show($('buildDraft'),mode==='map'&&!!buildDraft)
  show($('world'),mode!=='map')
  text('tip',modeTips[mode])
  if (mode==='map') drawMain()
  else {state.ctl.resize?.();if(from==='map'&&state.map){state.ctl.setMode?.(mode);state.ctl.focus?.(state.map.x,state.map.z,{street:mode==='street',distance:state.pose?.distance||310})}else state.ctl.setMode?.(mode)}
}
function togglePanel(next) {
  show($('panel'),next)
  $('panelToggle').setAttribute('aria-expanded',String(next))
}
function reset() {
  if (!state.world) return
  let [x,z,X,Z]=state.world.bounds
  state.map={x:(x+X)/2,z:(z+Z)/2,zoom:1}
  state.pose=null
  state.ctl?.reset?.()
  if (state.mode==='street'&&state.ctl) setMode('orbit')
  if (state.mode==='map') drawMain()
  drawMini()
}
function rectCanvas(canvas) {
  const r=canvas.getBoundingClientRect()
  if (!r.width||!r.height) return null
  const ratio=Math.min(devicePixelRatio||1,1.65), w=Math.round(r.width*ratio),h=Math.round(r.height*ratio)
  if (canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  return [w,h]
}
function projection(w,h,cx,cz,scale) {
  return {w,h,cx,cz,scale,to:([x,z])=>[w/2+(x-cx)*scale,h/2-(z-cz)*scale],
    from:(x,y)=>[(x-w/2)/scale+cx,cz-(y-h/2)/scale]}
}
function getTransform(w,h,mini) {
  const [x,z,X,Z]=state.world.bounds
  const fit=Math.min(w/(X-x),h/(Z-z))*(mini?.95:.86)
  return mini?projection(w,h,(x+X)/2,(z+Z)/2,fit):projection(w,h,state.map.x,state.map.z,fit*state.map.zoom)
}
function painter(ctx, tr, simple) {
  const w=state.world
  const layers=state.layers
  ctx.fillStyle=simple?'#0d2020':'#101c1c'
  ctx.fillRect(0,0,tr.w,tr.h)
  const p=tr.to, range=tr.from(0,0), end=tr.from(tr.w,tr.h)
  const paint=(features, {width=1, stroke='#91a19a',fill=null,minPixels=0}={})=>{
    if(fill)ctx.fillStyle=fill;else ctx.beginPath()
    for (const f of features){
      const pp=pts(f)
      if(pp.length<2||!valid(pp[0])) continue
      const b=f.bbox
      if(Array.isArray(b)&&b.length===4&&(b[2]<range[0]||b[0]>end[0]||b[3]<end[1]||b[1]>range[1]||Math.max(b[2]-b[0],b[3]-b[1])*tr.scale<minPixels))continue
      const rings=fill?[pp,...(f.holes??[])]:[pp]
      if(fill)ctx.beginPath()
      for(const ring of rings){
        if(!ring.length||!valid(ring[0]))continue
        let a=p(ring[0]);ctx.moveTo(a[0],a[1])
        for (let i=1;i<ring.length;i++)if(valid(ring[i])){a=p(ring[i]);ctx.lineTo(a[0],a[1])}
        if (fill) ctx.closePath()
      }
      if(fill)ctx.fill('evenodd')
    }
    if(!fill&&width){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  paint(w.green,{fill:'#1b372c',width:0})
  if(layers.water) {
    paint(w.water,{fill:'#19545b',width:0})
    paint(w.waterways,{stroke:'#376b70',width:simple?.45:Math.max(.5,Math.min(2.8,tr.scale*4))})
  }
  if(layers.buildings&&!simple) paint(w.buildings,{fill:'#2c3832',width:0,minPixels:.8})
  if(layers.roads) {
    paint(w._minor,{width:simple?.65:Math.max(.6,Math.min(2.4,tr.scale*4)),stroke:simple?'#5c7166':'#667b6c'})
    paint(w._major,{width:simple?1.8:Math.max(1.75,Math.min(9,tr.scale*11)),stroke:simple?'#c3ad78':'#cab382'})
    const colors={mud:'#b47b52',concrete:'#e1dfd2',asphalt:'#e5c185'}
    for(const [id,v] of Object.entries(state.edits)){
      const f=state.featureKeys?.get(id)
      if(f&&colors[v])paint([f],{width:simple?1.7:Math.max(1.9,Math.min(7,tr.scale*8)),stroke:colors[v]})
    }
  }
  const marks=w.sectors.map(f=>({f,p:coordinate(f)})).filter(o=>valid(o.p))
  ctx.font=simple?'600 9px system-ui':'700 13px system-ui'
  ctx.textAlign='center';ctx.textBaseline='middle'
  for (const {f,p:pt} of marks) {
    if(!named(f))continue
    const [sx,sy]=p(pt)
    if(sx<0||sy<0||sx>tr.w||sy>tr.h)continue
    const label=simple?(f.name.match(/\d+/)?.[0]??'•'):f.name
    const tw=ctx.measureText(label).width
    ctx.fillStyle='#111d18e5';ctx.fillRect(sx-tw/2-3,sy-7,tw+6,14)
    ctx.fillStyle=simple?'#bdedd0':'#d3f5d8';ctx.fillText(label,sx,sy)
  }
}
function marker(ctx,tr,pt,color,radius) {
  if(!valid(pt))return
  const [x,y]=tr.to(pt)
  ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
  ctx.lineWidth=2;ctx.strokeStyle='#132421';ctx.stroke()
}
function paintAudit(ctx,tr){
  if(!auditFocus||!$('blockAudit')?.open)return
  const [x,z]=auditFocus.tile.map(n=>n*auditFocus.size)
  const a=tr.to([x,z+auditFocus.size]),b=tr.to([x+auditFocus.size,z])
  ctx.fillStyle='#bdf4af2c';ctx.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1])
  ctx.strokeStyle='#bdf4afe0';ctx.lineWidth=1.6;ctx.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1])
}
let pendingMap=false
function drawMain() {
  if(!state.world||state.mode!=='map'||pendingMap)return
  pendingMap=true
  requestAnimationFrame(()=>{
    pendingMap=false
    if(state.mode!=='map')return
    const dim=rectCanvas(mainCanvas);if(!dim)return
    mapTransform=getTransform(...dim,false)
    const c=mainCanvas.getContext('2d');painter(c,mapTransform,false);paintAudit(c,mapTransform);paintDraft(c,mapTransform)
    marker(c,mapTransform,coordinate(state.focus??{}),'#ffd099',6)
  })
}
function drawMini() {
  if(!state.world)return
  const dim=rectCanvas(miniCanvas);if(!dim)return
  if(!miniLayer||miniLayer.width!==dim[0]||miniLayer.height!==dim[1]){
    miniLayer=document.createElement('canvas');[miniLayer.width,miniLayer.height]=dim;
    miniTransform=getTransform(...dim,true);painter(miniLayer.getContext('2d'),miniTransform,true)
  }
  const ctx=miniCanvas.getContext('2d');ctx.drawImage(miniLayer,0,0);paintAudit(ctx,miniTransform)
  const p=state.ctl?.getPose?.()||state.pose
  if(p) marker(ctx,miniTransform,[p.x,p.z??p.north],'#bdf4af',4)
  marker(ctx,miniTransform,coordinate(state.focus??{}),'#ffd099',3)
}
function fromEvent(canvas,e,t) {
  const r=canvas.getBoundingClientRect()
  return t.from((e.clientX-r.left)*t.w/r.width,(e.clientY-r.top)*t.h/r.height)
}
let start, pinch
const touches=new Map()
const zoomBy=(factor)=>{if(state.mode!=='map')return;state.map.zoom=Math.min(35,Math.max(.6,state.map.zoom*factor));drawMain()}
$('zoomIn').addEventListener('click',()=>zoomBy(1.4))
$('zoomOut').addEventListener('click',()=>zoomBy(1/1.4))
mainCanvas.addEventListener('pointerdown',e=>{
  if(!mapTransform)return
  mainCanvas.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,[e.clientX,e.clientY])
  if(touches.size===2){
    const [a,b]=touches.values();pinch={gap:Math.hypot(a[0]-b[0],a[1]-b[1]),zoom:state.map.zoom}
    start=null;return
  }
  if(touches.size>1)return
  start={x:e.clientX,y:e.clientY,button:e.button,cx:state.map.x,cz:state.map.z,scale:mapTransform.scale*mainCanvas.getBoundingClientRect().width/mapTransform.w}
})
mainCanvas.addEventListener('pointermove',e=>{
  if(!touches.has(e.pointerId))return
  touches.set(e.pointerId,[e.clientX,e.clientY])
  if(touches.size===2&&pinch?.gap>6){
    const [a,b]=touches.values(),gap=Math.hypot(a[0]-b[0],a[1]-b[1])
    state.map.zoom=Math.min(35,Math.max(.6,pinch.zoom*gap/pinch.gap));drawMain();return
  }
  if(!start)return
  if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>=5)start.moved=true
  state.map.x=start.cx-(e.clientX-start.x)/start.scale;state.map.z=start.cz+(e.clientY-start.y)/start.scale;drawMain()
})
mainCanvas.addEventListener('pointerup',e=>{
  touches.delete(e.pointerId);if(touches.size<2)pinch=null
  if(start?.button===0&&!start.moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5&&mapTransform&&buildDraft?.snapshot().selected){
    placeDraft(fromEvent(mainCanvas,e,mapTransform));start=null;return
  }
  if(state.layers.roads&&start&&!start.moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5&&mapTransform) {
    const p=fromEvent(mainCanvas,e,mapTransform)
    let best, dist=25/mapTransform.scale
    for (const f of state.world?.roads??[]) {
      const path=pts(f)
      for(let i=1;i<path.length;i++) {
        const [x,z]=path[i-1], [X,Z]=path[i], dx=X-x,dz=Z-z,dd=dx*dx+dz*dz
        const t=dd?Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-z)*dz)/dd)):0
        const d=Math.hypot(p[0]-x-dx*t,p[1]-z-dz*t)
        if(d<dist){dist=d;best=f}
      }
    }
    select(best,'Road')
  }
  start=null
})
mainCanvas.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);start=null;pinch=null})
mainCanvas.addEventListener('keydown',e=>{if(e.key==='Enter'&&state.mode==='map'&&buildDraft?.snapshot().selected){e.preventDefault();placeDraft([state.map.x,state.map.z])}})
mainCanvas.addEventListener('wheel',e=>{
  if(state.mode!=='map')return
  e.preventDefault()
  zoomBy(Math.exp(-e.deltaY*.0015))
},{passive:false})
miniCanvas.addEventListener('click',e=>{if(miniTransform)jump(fromEvent(miniCanvas,e,miniTransform))})
$('search').addEventListener('input',drawResults)
$('panelToggle').addEventListener('click',()=>togglePanel($('panel').hidden))
$('reset').addEventListener('click',reset)
$('clearSelection').addEventListener('click',()=>select(null))
for(const b of allModes())b.addEventListener('click',()=>setMode(b.dataset.mode))
for(const b of document.querySelectorAll('[data-brush]'))b.addEventListener('click',()=>{
  if(!buildDraft)return
  buildDraft.select(b.dataset.brush)
  refreshBuildDraft(draftKindText[b.dataset.brush]+' selected. Click the highlighted Road 6 plot or press Enter when focused on the plan.')
})
$('draftLocate').addEventListener('click',()=>{
  if(!buildLot)return
  const points=buildLot.shell,mid=points.reduce(([x,z],[px,pz])=>[x+px/points.length,z+pz/points.length],[0,0])
  state.map={x:mid[0],z:mid[1],zoom:35};drawMain();mainCanvas.focus({preventScroll:true})
})
$('draftUndo').addEventListener('click',()=>{if(buildDraft?.undo().ok)refreshBuildDraft('Draft edit undone.')})
$('draftRedo').addEventListener('click',()=>{if(buildDraft?.redo().ok)refreshBuildDraft('Draft edit restored.')})
$('draftReset').addEventListener('click',()=>{if(buildDraft?.reset().ok)refreshBuildDraft('Draft reset. The mapped source is unchanged.')})
for(const b of document.querySelectorAll('[data-light]')) b.addEventListener('click',()=>{
  state.light=b.dataset.light
  for(const b of document.querySelectorAll('[data-light]'))b.setAttribute('aria-pressed',String(b.dataset.light===state.light))
  state.ctl?.setLighting?.(state.light)
})
for (const node of document.querySelectorAll('[data-layer]')) node.addEventListener('change',()=>{
  const k=node.dataset.layer
  state.layers[k]=node.checked;state.ctl?.setLayer?.(k,node.checked);if(!node.checked&&k==='roads'&&state.roadKeys?.has(keyOf(state.focus)))select(null);miniLayer=null;drawMini();drawMain()
})
$('surface').addEventListener('change',e=>{
  const id=keyOf(state.focus)
  if(!id)return
  const value=e.target.value
  if(value)state.edits[id]=value;else delete state.edits[id]
  state.ctl?.setSurface?.(id,value||null)
  try { storage?.setItem?.('uttara:block-edits:v1',JSON.stringify(state.edits)) } catch {}
  $('exportEdits').disabled=Object.keys(state.edits).length===0
  miniLayer=null;drawMini();drawMain()
})
$('importEdits').addEventListener('change',async(e)=>{
  const file=e.target.files?.[0];e.target.value=''
  if(!file||!state.world)return
  try{
    if(file.size>1024*1024)throw new Error('This edit file is too large.')
    const {surfaces,ignored}=readOverrides(JSON.parse(await file.text()),state.world)
    for(const [id,value] of Object.entries(surfaces))state.edits[id]=value
    if(state.ctl?.setSurfaces)state.ctl.setSurfaces(surfaces)
    else for(const [id,value] of Object.entries(surfaces))state.ctl?.setSurface?.(id,value)
    try { storage?.setItem?.('uttara:block-edits:v1',JSON.stringify(state.edits)) } catch {}
    $('exportEdits').disabled=Object.keys(state.edits).length===0
    if(state.focus)$('surface').value=state.edits[keyOf(state.focus)]??''
    miniLayer=null;drawMini();drawMain()
    text('editStatus','Imported '+Object.keys(surfaces).length+' edits'+(ignored?' · ignored '+ignored:'')+'.')
  }catch(err){text('editStatus',err?.message??'Could not load these edits.')}
})
document.querySelector('label[for="importEdits"]').addEventListener('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('importEdits').click()}})
$('exportEdits').addEventListener('click',()=>{
  const uri=URL.createObjectURL(new Blob([JSON.stringify({version:1,origin:state.world?.origin,surfaces:state.edits},null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=uri;a.download='uttara-surface-overrides.json';a.click();setTimeout(()=>URL.revokeObjectURL(uri),600)
})
window.addEventListener('resize',()=>{drawMini();drawMain()})
if(matchMedia('(max-width:680px)').matches)togglePanel(false)

try{
  const streetRequest=fetch('./data/street-evidence.json').then(r=>r.ok?r.json():null).catch(()=>null)
  const r=await fetch('./data/world.json')
  if(!r.ok)throw new Error('Map data is unavailable.')
  const world=await r.json()
  $('styleMode').href=cityStyle?'?style=reference':'?style=city'
  text('styleMode',cityStyle?'Show map-evidence view':'Show Bangladesh-style architecture')
  text('styleModeCaption',cityStyle?'Bangladesh-style geometry on mapped buildings. Unverified forms are typology estimates.':'Mapped shapes and individually supported studies; no anonymous building style estimates.')
  for(const key of ['roads','buildings','water','waterways','green','sectors','landmarks']) if(!Array.isArray(world[key]))world[key]=[]
  world.bounds=boundsFrom(world)
  for(const f of world.buildings){
    const outline=pts(f);if(!outline.length||f.bbox)continue
    let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity
    for(const p of outline)if(valid(p)){x=Math.min(x,p[0]);z=Math.min(z,p[1]);X=Math.max(X,p[0]);Z=Math.max(Z,p[1])}
    if(Number.isFinite(x))f.bbox=[x,z,X,Z]
  }
  world._major=world.roads.filter(f=>upper.has(classify(f)))
  world._minor=world.roads.filter(f=>!upper.has(classify(f)))
  state.world=world
  setupBuildDraft(world)
  state.streetEvidence=indexStreetEvidence(await streetRequest,world)
  state.roadKeys=new Set(world.roads.map(keyOf).filter(Boolean))
  state.featureKeys=new Map([...world.buildings,...world.landmarks,...world.sectors,...world.roads].map(x=>[keyOf(x),x]).filter(([k])=>k))
  state.items=makeAtlas(world,state.streetEvidence)
  text('roadsCount',fmt.format(world.roads.length));text('buildingsCount',fmt.format(world.buildings.length));text('sectorsCount',fmt.format(world.sectors.length))
  drawResults();reset();drawMini()
  text('startupText','Building the 3D world…')
  try {
    const r=await import('./renderer.js')
    const options={textures:textureUrls,cityStyle,streetEvidence:state.streetEvidence,onSelect:(f,e)=>select(featureFrom(f),e?.mode==='connected-kit-draft'?'DRAFT '+draftKindText[e.kind].toUpperCase()+' · NOT MAPPED':e?.mode==='connected-kit-estimate'?'CONNECTED KIT · ARCHITECTURE ESTIMATE':e?.mode==='modeled-facade-estimate'?'MODELED FAÇADE ESTIMATE · NOT SURVEYED':e?.mode==='game-only-facade-estimate'?'GAME FACADE ESTIMATE · NOT SURVEYED':e?'GAME FOOTPRINT ESTIMATE · NOT SURVEYED':null),onView:(v)=>{state.pose=v},onError:()=>{state.ctl=null;for(const b of allModes())if(b.dataset.mode!=='map')b.disabled=true;setMode('map');text('tip','Graphics context lost · showing the 2D map')}}
    state.ctl=await r.mount($('world'),world,options)
    if(!state.ctl)throw new Error('Renderer is unavailable')
    if(buildDraft)state.ctl.setBuildDraft?.(buildDraft.snapshot().edits)
    state.ctl.setLighting?.(state.light)
    const relevant=Object.fromEntries(Object.entries(state.edits).filter(([id,v])=>state.roadKeys.has(id)&&['asphalt','mud','concrete'].includes(v)))
    if(state.ctl.setSurfaces)state.ctl.setSurfaces(relevant)
    else for(const [id,v] of Object.entries(relevant))state.ctl.setSurface?.(id,v)
    setMode('orbit')
  } catch(err) {
    console.warn('3D unavailable:', err?.message??'Unknown')
    for(const b of allModes()) if(b.dataset.mode!=='map')b.disabled=true
    setMode('map');text('tip','2D fallback · drag to pan · scroll to zoom')
  }
  const zam=world.landmarks.find(f=>named(f)&&norm(f.name).replaceAll(' ','').includes('zamzamtower')&&valid(coordinate(f)))
  if(zam&&state.ctl&&$('streetTour')){
    show($('streetTour'),true)
    $('streetTour').addEventListener('click',()=>{setMode('street');jump(coordinate(zam));select(zam,'Mapped landmark');if(matchMedia('(max-width:680px)').matches)togglePanel(false)})
  }
  const kalshi=world.roads.find(f=>f.bridge&&/kalshi flyover/i.test(f.name??''))
  if(kalshi&&state.ctl&&$('flyoverTour')){
    const at=[-250.5,-3001.6]
    show($('flyoverTour'),true)
    $('flyoverTour').addEventListener('click',()=>{
      setMode('street');jump(at);state.ctl.focus?.(...at,{street:true,lookAt:[-257.8,-3002.3]})
      select(kalshi,'Mapped flyover')
      if(matchMedia('(max-width:680px)').matches)togglePanel(false)
    })
  }
  $('exportEdits').disabled=Object.keys(state.edits).length===0
  show($('startup'),false)
  const auditRead=path=>fetch(path).then(r=>r.ok?r.json():null).catch(()=>null)
  Promise.all([auditRead('./data/block-audit.json'),auditRead('./data/city-building-coverage.json')]).then(([d,cityCoverage])=>{
    if(!d)return
    audit=makeAudit(d,{title:$('auditBlock'),facts:$('auditFacts'),status:$('auditStatus'),styleStatus:$('auditStyle'),checked:$('auditReviewed'),
      prev:$('auditPrev'),next:$('auditNext'),current:$('auditCurrent'),panel:$('blockAudit')},
      {storage,jump,cityCoverage,sectorNear:([x,z])=>{let best=null,d=Infinity;for(const s of world.sectors){const p=coordinate(s);if(!valid(p)||!named(s))continue;const k=(p[0]-x)**2+(p[1]-z)**2;if(k<d){d=k;best=s.name}}return best},current:()=>{const p=state.ctl?.getPose?.()??state.pose;return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)?[p.x,p.z]:[state.map.x,state.map.z]},
       onFocus:(b,size)=>{auditFocus={tile:b.tile,size};drawMain();drawMini()}})
  }).catch(()=>{})
  setInterval(drawMini,300)
}catch(err){
  text('startupText',err?.message||'The map could not be loaded.')
  for(const b of allModes())b.disabled=true
}
