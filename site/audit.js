const fmt=new Intl.NumberFormat('en')
const pt=(p)=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])
const key=([x,z])=>x+','+z
const count=(value)=>Number.isFinite(value)?fmt.format(value):Array.isArray(value)?fmt.format(value.length):'–'
const word=(v)=>typeof v==='string'?v:''
export function getAuditBlocks(data){
  const size=Number(data.cellSizeM??data.tileSizeMeters??data.tileSize??data.grid?.tileSizeMeters)
  if(!Number.isFinite(size)||size<=0||size>4096)throw new Error('Block-audit grid is missing its size.')
  const raw=data.blocks??data.tiles
  if(!Array.isArray(raw))throw new Error('Block-audit list is missing.')
  const ids=new Set()
  const blocks=[]
  for(const b of raw){
    const tile=b.tile??b.index??[b.x,b.z]
    if(!pt(tile)||!tile.every(Number.isInteger)||ids.has(key(tile)))continue
    const bounds=b.bounds;const center=pt(b.center)?b.center:Array.isArray(bounds)&&bounds.length===4&&bounds.every(Number.isFinite)?[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2]:tile.map(x=>(x+.5)*size)
    const metrics=b.counts??b.metrics??b
    const name=word(b.sectorNearest)||word(b.nearestSector?.name)||word(b.sector)||word(b.area)||(Number.isSafeInteger(b.sectorNearest)?'Sector '+b.sectorNearest:'')
    const hints=Array.isArray(b.flags)?b.flags.filter(f=>typeof f==='string').slice(0,3):[]
    ids.add(key(tile));blocks.push({tile,center,name,metrics,hints})
  }
  if(!blocks.length)throw new Error('Block-audit list is empty.')
  const byTile=new Map(blocks.map((b,i)=>[key(b.tile),i]))
  return {size,blocks,byTile}
}
export function makeAudit(data, el, options){
  const {size,blocks,byTile}=getAuditBlocks(data)
  const city=options.cityCoverage?.schema==='uttara-city-building-coverage-v1'&&options.cityCoverage.cellSizeM===size?new Map(options.cityCoverage.cells.map(b=>[key(b.tile),b])):null
  let index=0
  let reviewed
  try{reviewed=new Set(JSON.parse(options.storage?.getItem('uttara:audit-reviewed:v2')||'[]').filter(s=>typeof s==='string'))}catch{reviewed=new Set()}
  function draw(){
    const b=blocks[index],m=b.metrics
    const label=b.name||options.sectorNear?.(b.center)||''
    el.title.textContent='Block '+b.tile.join(' / ')+(label?' · near '+label:'')
    const hs=m.buildingHeightStatus
    const estimated=hs?Number(hs['levels-estimate']??0)+Number(hs['type-estimate']??0):null
    el.facts.textContent=[
      count(m.roadSegments??m.roads??m.roadSegmentsTouching??m.roadsTouching)+' road segments',
      count(m.footprints??m.buildings??m.buildingsTouching??m.buildingsAnchored)+' footprints',
      count(estimated??m.estimatedHeights??m.heightEstimated??m.estimatedBuildingHeights??m.buildingsHeightEstimated)+' estimated heights',
      ...(m.conflictingBuildingHeightTags>0?[count(m.conflictingBuildingHeightTags)+(m.conflictingBuildingHeightTags===1?' conflicting height tag':' conflicting height tags')]:[])
    ].join(' · ')
    el.status.textContent=(index+1)+' of '+fmt.format(blocks.length)+' · '+reviewed.size+' reviewed by you'+(b.hints.length?' · '+b.hints.join(', ').replaceAll('_',' '):'')
    if(el.styleStatus){
      const c=city?.get(key(b.tile))
      el.styleStatus.textContent=c?'City-style model: '+c.style+' · '+c.individualFidelity:''
    }
    el.checked.checked=reviewed.has(key(b.tile))
    el.prev.disabled=index===0;el.next.disabled=index===blocks.length-1
    options.onFocus?.(b,size)
  }
  function switchTo(i,jump){
    if(!Number.isInteger(i)||i<0||i>=blocks.length)return false
    index=i;draw()
    if(jump)options.jump(blocks[index].center)
    return true
  }
  function focusAt(p){
    if(!pt(p))return false
    const id=key(p.map(x=>Math.floor(x/size)))
    const i=byTile.get(id)
    if(i==null){el.status.textContent='No source audit for this off-map tile.';return false}
    return switchTo(i,false)
  }
  el.prev.addEventListener('click',()=>switchTo(index-1,true))
  el.next.addEventListener('click',()=>switchTo(index+1,true))
  el.current.addEventListener('click',()=>focusAt(options.current()))
  el.panel.addEventListener('toggle',()=>{if(el.panel.open)focusAt(options.current())})
  el.checked.addEventListener('change',()=>{
    const k=key(blocks[index].tile)
    if(el.checked.checked)reviewed.add(k);else reviewed.delete(k)
    try{options.storage?.setItem('uttara:audit-reviewed:v2',JSON.stringify([...reviewed]))}catch{}
    draw()
  })
  el.panel.hidden=false
  draw()
  return {focusAt}
}
