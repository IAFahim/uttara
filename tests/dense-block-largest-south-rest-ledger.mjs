import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,polygonArea} from '../site/render-geometry.js'
import {cityProfile,cityInsetWalls,emitCityFacades} from '../site/city-building.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const tail=process.argv.includes('--tail'),precise=process.argv.includes('--precise'),cohort=precise?'Precise':tail?'Tail':'Rest'
const leaf=await import('../site/data/dense-block-largest-south-'+cohort.toLowerCase()+'.js')
const pins=process.argv.includes('--both')?[...leaf.denseBlockLargestSouthRest,...(await import('../site/data/dense-block-largest-south-tail.js')).denseBlockLargestSouthTail]:leaf['denseBlockLargestSouth'+cohort]
const json=p=>JSON.parse(readFileSync(p))
const data=x=>json(new URL('../site/data/'+x+'.json',import.meta.url))
const prior=json(process.argv[2]),report=json(process.argv[3])
const world=data('world'),audit=data('block-audit'),model=makeFeatures(world,cityProfile)
const evidence=indexStreetEvidence(data('street-evidence'),world),groups=model.groups.filter(g=>g.layer==='buildings'),applied=new Map()
const ids=new Set(pins.map(r=>r[0])),oldClasses={modeledParapetOnly:0,plainMass:0}
const old=new Map(prior.cells.map(c=>[c.tile.join(','),c]))
assert.equal(report.cells.length,1008);assert.equal(old.size,1008);assert.equal(ids.size,pins.length)
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(report[k],prior[k])
function clipped(r,B){
 const [x,z,X,Z]=B
 for(const [k,v,s] of [[0,x,1],[1,z,1],[0,X,-1],[1,Z,-1]]){
  const out=[]
  for(let i=0;i<r.length;i++){
   const a=r[i],b=r[(i+1)%r.length],A=(a[k]-v)*s,B=(b[k]-v)*s
   if((A<0)!==(B<0)){const t=A/(A-B);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
   if(B>=0)out.push(b)
  }
  r=out
 }
 return Math.abs(polygonArea(r))
}
function owner(r){
 const zs=[...new Set(r.map(v=>v[1]))].sort((a,b)=>a-b),mid=(zs[0]+zs.at(-1))/2
 const y=zs.includes(mid)?zs.slice(1).map((v,i)=>(v+zs[i])/2).reduce((a,b)=>Math.abs(a-mid)<=Math.abs(b-mid)?a:b):mid
 const span=[]
 for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length]
  if((a[1]>y)!==(b[1]>y))span.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))
 }
 assert.equal(span.length,2)
 return [Math.floor((span[0]+span[1])/2/256),Math.floor(y/256)].join(',')
}
function previousClass(o){
 const q=geometry({features:[o]},null,new Map()).main,decks=new Set()
 for(let i=0;i<q.i.length;i+=3){
  const p=q.i.slice(i,i+3).map(j=>q.v.slice(j*11,j*11+11))
  if(p.every(d=>d[9]===6&&d[1]===p[0][1])&&Math.abs(polygonArea(p.map(v=>[v[0],v[2]])))>1e-8)decks.add(p[0][1])
 }
 return o.art.cityMassing&&decks.size>1?'modeledParapetOnly':'plainMass'
}

let panels=0
for(const [id,e,t,k,ring] of pins){
 const o=model.registry.get('buildings:'+id),p=o.rr[0],key=owner(p),tag=previousClass(o)
 assert.equal(k,0);assert.equal(p.flat().join(','),ring)
 const a=p[e],b=p[(e+1)%4],w=Math.hypot(a[0]-b[0],a[1]-b[1])
 panels+=Math.min(1.48,w*.24,t*w-.38,(1-t)*w-.38)>1.02?2:1
 oldClasses[tag]++
 for(const c of audit.tiles){
  const [x,z,X,Z]=c.bounds
  if(o.b[0]>=X||o.b[2]<=x||o.b[1]>=Z||o.b[3]<=z||clipped(p,c.bounds)<=1e-7)continue
  const id0=c.tile.join(','),v=applied.get(id0)??[]
  v.push([id,tag,id0===key]);applied.set(id0,v)
 }
}
const summary=structuredClone(prior.summary),rows=[]
summary.insetBuildings+=pins.length;summary.withFacade+=pins.length;summary.withEstimatedFacade+=pins.length;summary.insetPanels+=panels;summary.mainTriangles+=panels*16
summary.classes.modeledFacade+=pins.length
for(const kind of Object.keys(oldClasses))summary.classes[kind]-=oldClasses[kind]
for(const actual of report.cells){
 const key=actual.tile.join(','),before=old.get(key),diff=applied.get(key)
 if(!diff){assert.deepEqual(actual,before,key);continue}
 const expect=structuredClone(before)
 for(const [id,kind,owned] of diff){
  for(const type of owned?['anchored','intersects']:['intersects']){
   expect[type][kind]--;expect[type].modeledFacade++
   assert.ok(expect[type][kind]>=0,id)
  }
 }
 const bounds=audit.tiles.find(t=>t.tile.join(',')===key).bounds,[x,z,X,Z]=bounds
 const local=groups.filter(g=>g.b[0]<X&&g.b[2]>x&&g.b[1]<Z&&g.b[3]>z).flatMap(g=>g.features).filter(o=>o.b[0]<X&&o.b[2]>x&&o.b[1]<Z&&o.b[3]>z&&o.rr.reduce((a,r,i)=>a+(i?-1:1)*clipped(r,bounds),0)>1e-7).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
 assert.equal(local.length,before.overlaps)
 const examples={}
 let receipt
 const walls=cityInsetWalls(model,evidence.byBuilding,true,r=>receipt=r)
 for(const o of local){
  receipt=null
  geometry({features:[o]},null,new Map(),null,null,walls)
  const det=emitCityFacades(model,o,{context:true,shops:evidence.byBuilding.get(o.id),detailed:true},()=>{})
  const k=o.art.photoPlaced?'photoPlaced':det.parts||receipt?'modeledFacade':previousClass(o)
  examples[k]??=o.id
 }
 expect.examples=examples
 if(!expect.intersects.plainMass&&!expect.intersects.modeledParapetOnly){expect.style='READY';summary.styleReadyCells+=Number(before.style!=='READY')}
 summary.anyFacadeCells+=Number(before.intersects.modeledFacade+before.intersects.photoPlaced===0)
 assert.deepEqual(actual,expect,key)
 assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
 rows.push([key,before.intersects.modeledFacade,actual.intersects.modeledFacade,actual.overlaps,actual.intersects.plainMass+actual.intersects.modeledParapetOnly,actual.style])
}
assert.deepEqual(report.summary,summary)
console.log(JSON.stringify({pins:pins.length,panels,triangles:panels*16,oldClasses,rows}))
