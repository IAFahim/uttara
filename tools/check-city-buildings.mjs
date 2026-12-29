import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const key=p=>p.join(','),idx=(p,size)=>p.map(x=>Math.floor(x/size))
const digest=b=>createHash('sha256').update(b).digest('hex')
const need=(test,msg)=>{if(!test)throw Error(msg)}
function area(r){
  if(!r.length)return 0
  const [x,z]=r[0]
  let a=0
  for(let i=1;i+1<r.length;i++)a+=(r[i][0]-x)*(r[i+1][1]-z)-(r[i+1][0]-x)*(r[i][1]-z)
  return Math.abs(a*.5)
}
const net=r=>area(r[0])-r.slice(1).reduce((a,h)=>a+area(h),0)
function clip(r,d,value,sign){
  const out=[]
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[j],b=r[i],ad=(a[d]-value)*sign,bd=(b[d]-value)*sign
    if((ad<0)!==(bd<0)){
      const f=ad/(ad-bd),p=[a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]
      p[d]=value;out.push(p)
    }
    if(bd>=0)out.push(b)
  }
  return out
}
const intersection=(rings,b)=>net(rings.map(r=>clip(clip(clip(clip(r,0,b[0],1),0,b[2],-1),1,b[1],1),1,b[3],-1)))
function anchor(rings){
  const zs=[...new Set(rings.flatMap(r=>r.map(p=>p[1])))].sort((a,b)=>a-b)
  need(zs.length>=2,'ring has no interior')
  const centre=(zs[0]+zs.at(-1))*.5
  let z=centre
  if(zs.includes(z)){
    const candidates=zs.slice(1).map((v,i)=>(v+zs[i])*.5)
    z=candidates.reduce((a,b)=>Math.abs(a-centre)<=Math.abs(b-centre)?a:b)
  }
  const xs=[]
  for(const r of rings)for(let j=0,i=r.length-1;j<r.length;i=j++){
    const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z))xs.push(a[0]+(z-a[1])/(b[1]-a[1])*(b[0]-a[0]))
  }
  xs.sort((a,b)=>a-b)
  need(xs.length>=2&&xs.length%2===0,'ring has invalid scanline')
  let hit=0
  for(let i=2;i<xs.length;i+=2)if(xs[i+1]-xs[i]>xs[hit+1]-xs[hit])hit=i
  need(xs[hit+1]>xs[hit],'ring has empty scanline')
  return [(xs[hit]+xs[hit+1])*.5,z]
}
function meshCheck(m,id){
  const v=m.v,t=m.i,n=v.length/11
  need(Number.isInteger(n)&&n>=3&&t.length>=3&&t.length%3===0&&v.every(Number.isFinite),id+': invalid mesh buffer')
  let walls=0,roofs=0,lo=Infinity,hi=-Infinity
  const decks=new Set()
  for(let i=0;i<t.length;i+=3){
    const [a,b,c]=[t[i],t[i+1],t[i+2]]
    need([a,b,c].every(k=>Number.isInteger(k)&&k>=0&&k<n),id+': bad index')
    const j=a*11,k=b*11,l=c*11,ax=v[k]-v[j],ay=v[k+1]-v[j+1],az=v[k+2]-v[j+2],bx=v[l]-v[j],by=v[l+1]-v[j+1],bz=v[l+2]-v[j+2]
    const horiz=Math.abs(az*bx-ax*bz),vert=Math.abs(ay*bz-az*by)+Math.abs(ax*by-ay*bx)
    if(vert>1e-8)walls++
    if(horiz>1e-8&&ay===0&&by===0){
      roofs++
      if(v[j+9]===6&&v[k+9]===6&&v[l+9]===6)decks.add(v[j+1])
    }
    lo=Math.min(lo,v[j+1],v[k+1],v[l+1]);hi=Math.max(hi,v[j+1],v[k+1],v[l+1])
  }
  need(walls>0&&roofs>0&&hi>lo,id+': lacks walls, roof, or height')
  return {decks:decks.size,triangles:t.length/3}
}
function boxCheck(q,id){
  need([q.x,q.y,q.z,q.w,q.h,q.d,q.yaw??0].every(Number.isFinite)&&q.w>0&&q.h>0&&q.d>0,id+': invalid detail box')
}
const classes=['photoPlaced','modeledFacade','modeledParapetOnly','plainMass']
const counts=()=>Object.fromEntries(classes.map(k=>[k,0]))
const plus=o=>Object.values(o).reduce((a,b)=>a+b,0)
function statuses(cell){
  let blockout,geometry
  if(!cell.overlaps){
    blockout='BLOCKED: no mapped footprints';geometry='BLOCKED: no mapped footprints'
  }else{
    geometry='READY'
    blockout=cell.intersects.plainMass||cell.intersects.modeledParapetOnly?'BLOCKED: modeled facade missing':'READY'
  }
  return {geometry,style:blockout,individualFidelity:cell.overlaps?'BLOCKED: not individually verified from all sides':'BLOCKED: no mapped footprints'}
}
function test(){
  const r=[[0,0],[8,0],[8,8],[0,8]],h=[[2,1],[6,1],[6,7],[2,7]],u=[[0,0],[8,0],[8,8],[6,8],[6,2],[2,2],[2,8],[0,8]]
  assert.deepEqual(anchor([r,h]),[1,4]);assert.deepEqual(anchor([u]),[1,4])
  assert.deepEqual(anchor([r.toReversed(),h.toReversed()]),[1,4]);assert.deepEqual(anchor([r.slice(1).concat([r[0]]),h]),[1,4])
  assert.equal(intersection([r,h],[0,0,4,8]),20);assert.equal(intersection([r],[8,0,16,8]),0)
  assert.equal(intersection([u],[0,3,8,8]),20)
  assert.deepEqual(idx([-.1,256],256),[-1,1])
  assert.throws(()=>anchor([[[1,0],[2,0],[3,0]]]))
  assert.match(statuses({overlaps:0,intersects:counts()}).geometry,/^BLOCKED/)
  assert.match(statuses({overlaps:1,intersects:{...counts(),plainMass:1}}).style,/^BLOCKED/)
  assert.equal(statuses({overlaps:1,intersects:{...counts(),modeledFacade:1}}).style,'READY')
  assert.match(statuses({overlaps:1,intersects:{...counts(),modeledParapetOnly:1}}).style,/^BLOCKED/)
  assert.throws(()=>meshCheck({i:[1,2,9],v:Array(33).fill(0)},'invalid'));assert.throws(()=>boxCheck({x:NaN},'invalid'))
}
async function run(root,out,verify,lines,game){
  const src=p=>join(root,p),load=p=>import(pathToFileURL(src('site/'+p)).href)
  const inputs=['architecture-source-walls.js','architecture-game-7-n4.js','architecture-game-w499025852.js','architecture-game-6-n3.js','architecture-game-6-n2.js','architecture-rivers-edge-estimate.js','architecture-game-opposite-w502283581.js','game-footprints.js','data/game-footprint-estimates.js','city-building.js','render-geometry.js','mrt6-station-grade.js','renderer.js','architecture.js','architecture-residential-bd.js','architecture-shallow-bd.js','architecture-sparse-cells.js','architecture-inset-bd.js','architecture-baunia-long.js','architecture-small-wall-bd.js','architecture-dense-block.js','architecture-priority-11-12-recovery.js','data/dense-block-priority-11-12-recovery.js','architecture-central-11-notch.js','architecture-east-notches.js','architecture-octagon-545.js','architecture-inland-bd.js','architecture-concave-north.js','data/dense-block-15-6.js','data/dense-block-15-5.js','data/dense-block-15-4.js','data/dense-block-16-4.js','data/dense-block-16-5.js','data/dense-block-5-9.js','data/dense-block-6-9.js','data/dense-block-4-9.js','data/dense-block-17-5.js','data/dense-block-5-8.js','data/dense-block-16-6.js','data/dense-block-18-5.js','data/dense-block-west-one.js','data/onegap-south.js','data/dense-block-twin-spans.js','data/dense-block-central-gaps.js','data/dense-block-northwest-gaps.js','data/dense-block-northwest-connect.js','data/dense-block-sw-lowgaps.js','data/dense-block-east-affordable.js','data/dense-block-northwest-closure.js','data/dense-block-east-extended.js','data/dense-block-sw-courtyards.js','data/dense-block-central-strip.js','data/dense-block-northwest-kernel.js','data/dense-block-far-east.js','data/dense-block-sw-pair.js','data/dense-block-central-two.js','data/dense-block-sw-corners.js','data/dense-block-17-7.js','data/dense-block-largest-south.js','data/dense-block-largest-south-rest.js','data/dense-block-largest-south-tail.js','data/dense-block-largest-south-odd.js','data/dense-block-largest-south-precise.js','data/dense-block-priority-2m2.js','data/dense-block-17-6.js','data/dense-block-3-n1.js','data/dense-block-4-n1.js','data/dense-block-priority-4-12.js','architecture-priority-4-12-exact.js','data/dense-block-priority-4-12-exact.js','data/dense-block-priority-11-12-east.js','data/dense-block-m11-m13.js','data/dense-block-m11-m13-followup.js','data/dense-block-2-n1.js','data/dense-block-18-7.js','data/dense-block-priority-11-12-west.js','data/dense-block-m17-m7.js','data/dense-block-priority-10-12.js','data/dense-block-2-n1-irregular.js','data/dense-block-6-8.js','architecture-ashulia-subsection.js','architecture-sector18-flat.js','architecture-sector18-east.js','landmarks/sector18-community.js','data/inset-static-64.js','data/inset-static-192.js','data/sparse-cell-frontages.js','city-facade-alternate.js','roof-massing.js','facade-placement.js','modules.js','shopfronts.js','street-evidence.js','landmarks/smuct.js','iubat-study.js','uu-study/model.js','vendor/earcut.js','road-junctions.js','flyover.js']
  const inputFingerprints=()=>Object.fromEntries(inputs.map(f=>[f,digest(readFileSync(src('site/'+f)))]))
  const inputHashes=inputFingerprints()
  const {makeFeatures,buildingMeasures,geometry}=await load('render-geometry.js')
  const {cityProfile,emitCityFacades,cityInsetWalls}=await load('city-building.js')
  const {isIubatStudy,emitIubatStudy}=await load('iubat-study.js'),{matchesSmuct,appendSmuct}=await load('landmarks/smuct.js')
  const {matchesUniversity}=await load('uu-study/model.js'),{indexStreetEvidence}=await load('street-evidence.js')
  need(typeof emitCityFacades==='function','requires the integrated city renderer; will not substitute mock façades')
  const wb=readFileSync(src('site/data/world.json')),world=JSON.parse(wb),ab=readFileSync(src('site/data/block-audit.json')),audit=JSON.parse(ab)
  need(digest(wb)===audit.worldSha256&&audit.regionalSourceSha256===world.metadata.regionalInputSha256,'stale map/source audit')
  const eb=readFileSync(src('site/data/street-evidence.json')),evidence=indexStreetEvidence(JSON.parse(eb),world)
  need(evidence,'invalid street evidence')
  const {gameFootprintFor}=await load('game-footprints.js')
  const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),game?gameFootprintFor:undefined),size=audit.cellSizeM,sourceIds=new Set(),seen=new Set(),cells=new Map()
  const s={cells:0,overlapCells:0,anchorCells:0,massReadyCells:0,styleReadyCells:0,anyFacadeCells:0,exactReadyCells:0,noFootprintCells:0,roadWithoutFootprints:0,records:0,osmFeatures:0,unnamed:0,classes:counts(),withParapet:0,withFacade:0,withEstimatedFacade:0,actualFacadeBoxes:0,insetBuildings:0,insetOpenings:0,insetPanels:0,mainTriangles:0,heightSources:{},conflictingHeights:0,placedIds:[],referenceFactsOnly:[],linkedStudyOnly:[]}
  for(const t of audit.tiles){
    const k=key(t.tile)
    need(!cells.has(k),'duplicate audit key '+k)
    cells.set(k,{tile:t.tile,roads:t.roadSegments,overlaps:t.buildings,owned:0,sourceOwners:0,unnamedOwned:0,anchored:counts(),intersects:counts(),heightSources:{},examples:{},bounds:t.bounds})
  }
  const sorted=[...world.buildings].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),overrides=new Map()
  let inset
  const walls=cityInsetWalls(model,evidence.byBuilding,true,r=>{need(!inset,r.id+': multiple inset receipts');inset=r},true,Boolean(game),evidence)
  for(const f of sorted){
    const id=f.id,o=model.registry.get('buildings:'+id)
    need(!seen.has(id)&&(o?.source??o?.f)===f,id+': duplicate or missing render record');seen.add(id)
    const rr=o.source?[f.pts,...(f.holes??[])]:o.rr
    need(rr.every(r=>r.length>=3&&r.every(p=>p.length===2&&p.every(Number.isFinite)))&&net(rr)>0,id+': invalid polygon')
    const a=anchor(rr),ak=key(idx(a,size)),c=cells.get(ak);need(c&&c.overlaps,id+': anchor outside an audited footprint cell')
    c.owned++;s.records++
    if(!sourceIds.has(f.osmId)){sourceIds.add(f.osmId);c.sourceOwners++}
    if(!f.name){s.unnamed++;c.unnamedOwned++}
    const {min,h,levels}=buildingMeasures(o);need([min,h,levels].every(Number.isFinite)&&min>=0&&h>min&&levels>0,id+': invalid dimensions')
    need(['type-estimate','levels-estimate','height'].includes(f.heightSource),id+': invalid height source')
    s.heightSources[f.heightSource]=(s.heightSources[f.heightSource]||0)+1;c.heightSources[f.heightSource]=(c.heightSources[f.heightSource]||0)+1
    if(f.heightReview)s.conflictingHeights++
    let smuct=false
    inset=undefined
    const m=geometry({features:[o]},null,overrides,null,(mesh,b)=>{smuct=appendSmuct(mesh,b);return smuct},walls).main
    const shape=meshCheck(m,id)
    const hasDeck=shape.decks>1&&!!o.art.cityMassing
    let iubat=false,boxes=0
    if(isIubatStudy(f)){const x=emitIubatStudy(f,q=>{boxCheck(q,id);boxes++});need(x?.geometryParts===boxes&&boxes>0,id+': no study geometry');iubat=true}
    need(smuct===matchesSmuct(f)&&!!o.art.photoPlaced===(iubat||smuct),id+': photo placement disagrees with geometry')
    let emitted=0
    const detail=emitCityFacades(model,o,{context:true,shops:evidence.byBuilding.get(id),detailed:true},q=>{boxCheck(q,id);emitted++})
    need(Number.isInteger(detail.estimateParts)&&detail.estimateParts>=0&&detail.estimateParts<=emitted&&detail.parts===emitted,id+': facade return/count mismatch')
    if(inset){
      const openings=inset.openings??0,panels=inset.recessedPanels??inset.panels??0
      need(!emitted&&inset.id===id&&inset.mode==='style-estimate'&&Number.isInteger(openings)&&openings>=0&&Number.isInteger(panels)&&panels>=0&&openings+panels>0&&inset.triangles>0,id+': invalid inset receipt')
      s.insetBuildings++;s.insetOpenings+=openings;s.insetPanels+=panels
    }
    s.withFacade+=Number(emitted>0||!!inset);s.withEstimatedFacade+=Number(detail.estimateParts>0||!!inset);s.actualFacadeBoxes+=emitted
    if(iubat||smuct)s.placedIds.push(id)
    else if(matchesUniversity(f))s.linkedStudyOnly.push(id)
    else if(o.art.reference)s.referenceFactsOnly.push(id)
    s.mainTriangles+=shape.triangles;s.withParapet+=Number(hasDeck)
    const kind=iubat||smuct?'photoPlaced':(emitted||inset)?'modeledFacade':hasDeck?'modeledParapetOnly':'plainMass'
    s.classes[kind]++;c.anchored[kind]++
    const box=o.source?[Math.min(...rr[0].map(p=>p[0])),Math.min(...rr[0].map(p=>p[1])),Math.max(...rr[0].map(p=>p[0])),Math.max(...rr[0].map(p=>p[1]))]:o.b
    const left=idx(box.slice(0,2),size),right=idx(box.slice(2),size)
    let hit=false
    for(let i=left[0];i<=right[0];i++)for(let j=left[1];j<=right[1];j++){
      const cell=cells.get(key([i,j]));if(!cell)continue
      if(intersection(rr,cell.bounds)<=1e-7)continue
      if(o.source)need(intersection(o.rr,cell.bounds)>1e-7,id+': game cut lost a mapped cell')
      cell.intersects[kind]++;cell.examples[kind]??=id;if(cell===c)hit=true
    }
    need(hit,id+': anchor has no area overlap')
  }
  s.osmFeatures=sourceIds.size
  const table=[...cells.values()]
  for(const c of table){
    need(plus(c.intersects)===c.overlaps&&plus(c.anchored)===c.owned,key(c.tile)+': source overlap count mismatch')
    delete c.bounds
    Object.assign(c,statuses(c));s.cells++;s.exactReadyCells+=Number(c.individualFidelity==='READY');s.anchorCells+=Number(c.owned>0);s.overlapCells+=Number(c.overlaps>0);s.massReadyCells+=Number(c.geometry==='READY');s.styleReadyCells+=Number(c.style==='READY');s.anyFacadeCells+=Number(c.intersects.modeledFacade+c.intersects.photoPlaced>0);s.noFootprintCells+=Number(!c.overlaps);s.roadWithoutFootprints+=Number(!c.overlaps&&c.roads>0)
  }
  need(s.records===world.metadata.counts.buildings&&s.osmFeatures===audit.summary.sourceFootprintFeatures&&s.overlapCells===audit.summary.tilesWithFootprints&&s.cells===audit.summary.tiles,'source reconciliation failed')
  need(table.reduce((n,c)=>n+c.sourceOwners,0)===s.osmFeatures,'OSM feature owner count mismatch')
  assert.deepEqual(inputFingerprints(),inputHashes,'renderer changed while auditing; rerun on a fixed tree')
  const report={auditScriptSha256:digest(readFileSync(fileURLToPath(import.meta.url))),inputHashes,schema:game?'uttara-game-building-coverage-v1':'uttara-city-building-coverage-v1',source:world.metadata.attribution,license:world.metadata.license,snapshot:world.metadata.sourceTimestamp,worldSha256:digest(wb),blockAuditSha256:digest(ab),streetEvidenceSha256:digest(eb),cellSizeM:size,scope:audit.scope,summary:s,cells:table}
  const payload=JSON.stringify(report)+'\n'
  if(verify)need(readFileSync(verify,'utf8')===payload,'stale city coverage ledger: regenerate --out '+verify)
  if(out)writeFileSync(out,payload)
  if(lines)for(const c of table)console.log((c.style==='READY'?'READY':'BLOCKED')+' '+key(c.tile)+' | '+c.overlaps+' footprints intersect | '+(c.style==='READY'?'every intersecting footprint emits facade geometry or has a placed photo study':c.style.slice(9))+' | '+c.individualFidelity)
  else console.log(JSON.stringify(s))
}
try{
  const opts={},args=process.argv.slice(2)
  for(let i=0;i<args.length;i++){
    const k=args[i];need(['--repo','--out','--verify','--lines','--self-test','--game'].includes(k)&&!(k in opts),'unknown or duplicate option: '+k)
    if(k==='--lines'||k==='--self-test'||k==='--game')opts[k]=true
    else {need(args[i+1]&&!args[i+1].startsWith('--'),'missing value: '+k);opts[k]=args[++i]}
  }
  need(!(opts['--out']&&opts['--verify']),'choose --out or --verify, not both')
  test()
  if(opts['--self-test'])console.log('city coverage invariants passed')
  else await run(resolve(opts['--repo']||fileURLToPath(new URL('..',import.meta.url))),opts['--out'],opts['--verify'],opts['--lines'],opts['--game'])
}catch(e){console.error(e.message);process.exitCode=1}
