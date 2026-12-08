const sane=x=>Number.isFinite(x)&&x>0?x:0
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
const nameOf=f=>String(f.name??'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim()
const typeOf=f=>String(f.type??f.building??'yes').trim().toLowerCase()
const mass=(kind,wall,trim,roof,screen)=>Object.freeze({kind,wall,trim,roof,screen})
const kinds=Object.freeze({
  'mapped-shell':mass('mapped-shell','concrete','stone','roof','metal'),
  'low-masonry':mass('low-masonry','cream','concrete','stone','dark'),
  veranda:mass('veranda','cream','white','roof','dark'),
  terrace:mass('terrace','white','concrete','roof','metal'),
  retail:mass('retail','concrete','concrete','roof','metal'),
  utility:mass('utility','stone','concrete','roof','metal'),
  'reference-office':mass('reference-office','glass','concrete','roof','metal')
})
const matched=Object.freeze({
  w1040430990:Object.freeze({name:'sheltech rosaleen',title:'Sheltech Rosaleen',sector:4,levels:14,kind:'terrace',use:'residential',source:'https://www.sheltech-bd.com/project/sheltech-rosaleen'}),
  w875683199:Object.freeze({name:'bangladesh garment manufacturers and exporters association (bgmea)',title:'BGMEA Complex',sector:17,levels:13,unresolvedMass:true,kind:'reference-office',use:'office',source:'https://download.bgmea.com.bd/BGMEA%20Sustainability%20Report%202020.pdf#page=25'})
})
const retail=t=>/^(retail|supermarket|kiosk)$/.test(t)
const home=t=>/^(house|apartments|residential|detached|semidetached_house|terrace|bungalow)$/.test(t)
const utility=t=>/^(roof|garage|garages|shed|hangar|industrial|warehouse|commercial|office|service|train_station|transportation|greenhouse|barn|toilets)$/.test(t)
const arterial=c=>/^(trunk|primary|secondary|tertiary|residential|living_street|unclassified|service|pedestrian)(?:_link)?$/.test(c??'')
const areaOf=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return Math.abs(s)*.5}
function referenceFor(f){
  const id=String(f.id??'')
  if(!Object.hasOwn(matched,id))return null
  const record=matched[id]
  return nameOf(f)===record.name&&Array.isArray(f.pts)&&f.pts.length>=3?record:null
}
function heightOf(f,ref){
  const raw=sane(f.height),levels=sane(f.levels),tagged=f.heightSource==='height'
  if(ref?.unresolvedMass)return [raw||null,'complex-levels-no-tower-split']
  if(f.heightReview?.reason==='height-level-ratio-outside-1.8-to-8m'&&levels>=2&&raw>0)
    return [raw,'conflicting-height-use-osm-levels']
  const count=ref?.levels||levels
  const discrepant=tagged&&count>=2&&(raw/count<1.8||raw/count>8)
  if(tagged&&raw>1&&!discrepant)return [raw,'osm-height']
  if(count)return [count*3.1,ref?'owner-levels-inferred-metres':discrepant?'conflicting-height-use-osm-levels':'osm-levels-inferred-metres']
  return [raw||null,'inferred-height']
}
export function architectureProfile(f={},context={}){
  const type=typeOf(f),area=sane(context.area)||(f.pts?.length>2?Math.max(0,areaOf(f.pts)-(f.holes??[]).reduce((n,r)=>n+areaOf(r),0)):0)
  const point=(f.id==='n8860021394'||f.id==='n9670930611')&&/^zam\s*zam tower$/.test(nameOf(f))&&!f.pts?.length
  const reference=referenceFor(f),[preferredHeight,heightConfidence]=heightOf(f,reference)
  const knownLevel=reference?.levels||sane(f.levels)
  const kind=reference?.kind??(retail(type)?'retail':home(type)?(knownLevel>=8?'terrace':type==='apartments'||type==='residential'?'veranda':'low-masonry'):utility(type)?'utility':'mapped-shell')
  const confidence=point?'reference-point':reference?'owner-reference':kind==='mapped-shell'?'footprint-only':'mapped-use'
  const facesRoad=arterial(context.roadClass)&&Number.isFinite(context.roadDistance)&&context.roadDistance>=0&&context.roadDistance<=30
  const ground=kind==='retail'&&facesRoad?'shop':home(type)&&facesRoad?'entry':'blank'
  const material=String(f.material??f['building:material']??'').toLowerCase()
  const taggedWall=material==='brick'?'brick':material==='concrete'?'concrete':null
  const occupation=point?'mixed-commercial':reference?.use??(home(type)?'residential':retail(type)?'retail':kind==='utility'?'non-residential':'unknown')
  return {...kinds[kind],wall:taggedWall??kinds[kind].wall,area,confidence,occupation,heightConfidence,preferredHeight,ground,active:ground==='shop',observedUse:kind!=='mapped-shell',
    referenceLevels:reference?.levels??null,reference:reference?{title:reference.title,source:reference.source,sector:reference.sector,observedGeometry:'mapped-footprint',roof:'unmodeled'}:
      point?{title:'Zam Zam Tower',source:'https://rafyhossain.com/ventures/zamzam-tower',sector:13,observedGeometry:'landmark-point',roof:'unmodeled'}:null}
}
function frontage(s,p,box,w,h){
  if(p.kind==='retail'){
    if(p.ground!=='shop'||h<2.50)return
    const zone=Math.min(3.20,h-.29),bays=Math.min(4,Math.max(1,Math.floor(w/3.05))),bay=w/bays
    box('shop-header',0,zone-.09,.092,w,.27,.18,'concrete')
    for(let i=0;i<bays;i++){
      const x=(i+.5-bays/2)*bay
      box('shopfront-'+i,x,zone*.44,.032,bay-.14,zone*.68,.063,'glass')
      box('shop-post-'+i,x-bay*.43,zone*.44,.084,.067,zone*.75,.137,'metal')
    }
    return
  }
  if(p.ground==='entry'&&h>=2.80&&p.kind!=='terrace'){
    const width=Math.min(2.12,w*.27)
    box('entry-screen',-w*.22,1.13,.030,width,2.03,.061,p.screen)
    box('entry-lintel',-w*.22,2.26,.057,width+.19,.12,.113,p.trim)
  }
}
function panel(s,box){
  const {width,height:h}=s
  if(!Number.isFinite(width)||!Number.isFinite(h)||width<3.6||width>140||h<2.5||h>180)return
  const p=Object.hasOwn(kinds,s.profile?.kind)?s.profile:architectureProfile(s)
  if(p.kind==='mapped-shell'||p.kind==='utility')return
  const lod=clamp(Math.trunc(s.lod??2),0,2)
  if(!Number.isFinite(lod)||!lod)return
  const w=Math.min(width-.54,27),clearance=clamp(sane(s.clearance),0,1.6)
  if(p.kind==='reference-office'){
    if(h<16)return
    const pane=Math.min(w*.66,16)
    if(s.windows!==false)box('referenced-glass-plane',0,h*.51,.045,pane,h*.77,.081,'glass')
    box('referenced-concrete-fin-left',-pane*.51,h*.51,.075,.15,h*.78,.12,'concrete')
    box('referenced-concrete-fin-right',pane*.51,h*.51,.075,.15,h*.78,.12,'concrete')
    return
  }
  frontage(s,p,box,w,h)
  if(p.kind==='retail'||s.flat)return
  const fc=clamp(Math.round(sane(s.levels)||h/3.18),1,36),storey=h/fc
  if(fc<2||storey<2.15)return
  const tall=p.kind==='terrace', low=p.kind==='low-masonry'
  const bays=Math.min(low?3:2,Math.max(1,Math.floor(w/(low?3.85:7.1)))),step=w/bays
  const base=1,last=fc-1
  const floors=fc<5?[...Array(Math.max(1,last-base+1)).keys()].map(i=>base+i):[1,Math.floor((last+1)/2),last]
  for(let j=0;j<bays;j++){
    const u=(j+.5-bays*.5)*step
    const bay=Math.min(step*.70,low?2.6:5.2)
    for(const floor of floors){
      const y=floor*storey, windowH=Math.min(1.65,storey*.52),mid=y+storey*.55
      if(s.windows!==false)box('wall-opening-'+j+'-'+floor,u,mid,.035,bay,windowH,.068,low?'dark':'glass')
      if(low){
        const sill=mid-windowH/2-.076
        box('sill-'+j+'-'+floor,u,sill,.059,bay+.10,.105,.127,'concrete')
        if(lod===2)for(const k of [-1,0,1])box('grille-'+j+'-'+floor+'-'+k,u+k*bay*.29,mid,.079,.043,windowH*.94,.064,'dark')
      }else{
        const deep=clearance>=.62
        const depth=deep?Math.min(tall?.85:1.05,clearance):.145
        box('veranda-slab-'+j+'-'+floor,u,y+.098,depth*.485,bay,.18,depth,p.trim)
        if(deep&&lod===2){
          const front=depth-.066
          box('veranda-rail-'+j+'-'+floor,u,y+1.03,front,bay-.06,.055,.064,p.screen)
          for(let k=0;k<4;k++)box('veranda-post-'+j+'-'+floor+'-'+k,u+(k/3-.5)*(bay-.13),y+.601,front,.038,.827,.052,p.screen)
        }
      }
    }
  }
}
export function emitArchitecture(kind,s,box){
  if(kind==='uttara-facade')panel(s,box)
}
