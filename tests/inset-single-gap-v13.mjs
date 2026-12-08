import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {cityFacadeEdges,cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {candidateSparseBay} from '../site/architecture-sparse-cells.js'
import {shallowStreetFront} from '../site/architecture-shallow-bd.js'
import {hasInsetBuilding,insetFront} from '../site/architecture-inset-bd.js'
import {findRoad,geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'

const estimated=new Set(["1,-3","-15,-13","-5,10","-3,-6","-5,-3","-5,1","-16,12","-5,-12","-16,1","-14,6","-14,7","-6,11"])
const targets={
 '-16,1':['w587809874','no-public-ground-road',0],
 '-16,12':['w593240034','blocked-corridor',2,'w593240036',.163],
 '-15,-13':['w593598873','road-band-setback',1,'w593598872:5662635629:5662635624',-1.279],
 '-14,6':['w593266715','blocked-corridor',1,'w593266714',4.475],
 '-14,7':['w593266708','blocked-corridor',2,'w593266707',4.793],
 '-6,11':['w502251246','source-area',1,606.26],
 '-5,-12':['w1420796802','source-area',0,11.305],
 '-5,-3':['w988163008','blocked-corridor',3,'w988163007',14.277],
 '-5,1':['w1127331071','road-band-setback',1,'w1116249839:9981992727:13147334984',-.158],
 '-5,10':['w507890230','no-public-ground-road',0],
 '-3,-6':['w502253561','road-band-setback',2,'w1022891945:9433754692:12850574153',.001],
 '1,-3':['w1127330897','source-area',0,800.92]
}
const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url)),json=f=>JSON.parse(read(f))
const world=json('world.json'),audit=json('block-audit.json'),ledger=json('city-building-coverage.json')
const sha=b=>createHash('sha256').update(b).digest('hex')
for(const [f,k] of [['world.json','worldSha256'],['block-audit.json','blockAuditSha256'],['street-evidence.json','streetEvidenceSha256']])assert.equal(sha(read(f)),ledger[k])
const model=makeFeatures(world,cityProfile),evidence=indexStreetEvidence(json('street-evidence.json'),world)
const buildings=model.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features)
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function intersection(r,s){
 for(let i=0;i<s.length&&r.length;i++){
  const a=s[i],b=s[(i+1)%s.length],sign=Math.sign(polygonArea(s)),out=[]
  for(let j=0;j<r.length;j++){
   const p=r[j],q=r[(j+1)%r.length],u=cross(a,b,p)*sign,v=cross(a,b,q)*sign
   if((u<0)!==(v<0)){const t=u/(u-v);out.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])])}
   if(v>=0)out.push(q)
  }
  r=out
 }
 return Math.abs(polygonArea(r))
}
const box=([l,d,r,u])=>[[l,d],[r,d],[r,u],[l,u]]
const rectArea=(rings,s)=>intersection(rings[0],s)-rings.slice(1).reduce((sum,r)=>sum+intersection(r,s),0)
const boxesMeet=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3]
const round=n=>Number(n.toFixed(3))
function edges(o){
 const p=o.rr[0],sign=Math.sign(polygonArea(p))
 return p.map((a,i)=>{
  const b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz)
  if(width<2.1||width>28)return {i,reason:'wall-width'}
  const ux=dx/width,uz=dz/width,nx=sign*uz,nz=-sign*ux,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
  const q=findRoad(model,x,z,{radius:38,paved:true,elevation:0})
  if(!q||Math.abs(q.y)>.60||!/^(?:primary|secondary|tertiary|unclassified|residential|service|living_street|pedestrian)(?:_link)?$/.test(q.road.f.highway)||q.road.f.access==='private')return {i,reason:'no-public-ground-road'}
  const rx=q.x-x,rz=q.z-z,front=rx*nx+rz*nz,road=q.road.id,roadGap=round(q.dist-q.width/2)
  if(front<.55*q.dist)return {i,reason:'not-street-facing',road,roadGap}
  if(front<q.width*.5+.10)return {i,reason:'road-band-setback',road,roadGap}
  const half=Math.min(width*.31,1.17),depth=Math.min(.22,Math.max(.13,width*.055)),at=(u,d)=>[x+u*ux-d*nx,z+u*uz-d*nz]
  const A=at(-half,depth+.035),B=at(half,depth+.035)
  if(![A,B].every(v=>p.every((a,i)=>sign*cross(a,p[(i+1)%p.length],v)>.012)))return {i,reason:'inward-depth',road,roadGap}
  const displace=v=>[v[0]+rx/q.dist*(q.dist-q.width*.5),v[1]+rz/q.dist*(q.dist-q.width*.5)]
  const L=at(-half-.09,-.02),R=at(half+.09,-.02),corridor=[A,B,R,displace(R),displace(L),L]
  const [xs,zs]=[corridor.map(p=>p[0]),corridor.map(p=>p[1])],bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
  const t=earcut(corridor.flat()),obstructions=[]
  for(const n of buildings)if(n!==o&&boxesMeet(n.b,bounds)){
   let area=0
   for(let k=0;k<t.length;k+=3)area+=rectArea(n.rr,[corridor[t[k]],corridor[t[k+1]],corridor[t[k+2]]])
   if(area>1e-7)obstructions.push([n.id,round(area)])
  }
  obstructions.sort()
  return {i,reason:obstructions.length?'blocked-corridor':'clear-corridor',road,roadGap,obstructions}
 })
}
const opts=o=>({context:true,shops:evidence.byBuilding.get(o.id),detailed:true,priorParts:0})
const noFacade=(o,targeted=false)=>{
 if(o.art.photoPlaced||emitCityFacades(model,o,opts(o),()=>{}).parts)return false
 let receipt=false
 geometry({features:[o]},null,new Map(),null,null,cityInsetWalls(model,evidence.byBuilding,true,()=>{receipt=true},targeted))
 return !receipt
}
for(const [key,[id,reason,edge,witness,value]] of Object.entries(targets)){
 const src=audit.tiles.find(t=>t.tile.join(',')===key),row=ledger.cells.find(t=>t.tile.join(',')===key),rect=box(src.bounds)
 const hits=buildings.filter(o=>boxesMeet(o.b,src.bounds)&&rectArea(o.rr,rect)>1e-7)
 assert.equal(hits.length,row.overlaps);assert.equal(row.intersects.modeledParapetOnly+row.intersects.plainMass,estimated.has(key)?0:1)
 const missing=hits.filter(o=>noFacade(o,false))
 assert.deepEqual(hits.filter(o=>noFacade(o,true)).map(o=>o.id),estimated.has(key)?[]:[id],key+": current renderer")
 assert.deepEqual(missing.map(o=>o.id),[id],key)
 const [o]=missing,d=opts(o)
 assert.equal(o.f.type,'yes');assert.equal(o.f.heightSource,'type-estimate')
 assert.ok(!o.f.name&&!o.art.reference&&!o.art.photoPlaced&&!d.shops?.length)
 assert.equal(hasInsetBuilding(id),false)
 assert.equal(insetFront(model,o,d),null);assert.ok(!shallowStreetFront(model,o,d));assert.ok(!candidateSparseBay(model,o,d))
 const detail=edges(o),proof=detail[edge],areaM2=round(o.area),overlapM2=round(rectArea(o.rr,rect))
 const clear=cityFacadeEdges(model,o).filter(e=>e.roadClass&&e.clear).map(e=>[e.j,round(e.faceDistance),round(e.clear)])
 const sourceAreaReject=o.area<12||o.area>465
 if(reason==='source-area'){
  assert.ok(sourceAreaReject,key)
  assert.equal(areaM2,witness,key)
  assert.equal(proof.reason,'clear-corridor',key)
 }else{
  assert.ok(!sourceAreaReject&&!detail.some(r=>r.reason==='clear-corridor'),key)
  assert.equal(proof.reason,reason,key)
  if(reason==='blocked-corridor')assert.deepEqual(proof.obstructions,[[witness,value]],key)
  if(reason==='road-band-setback')assert.deepEqual([proof.road,proof.roadGap],[witness,value],key)
 }
 if(key==='-14,6'||key==='-3,-6'){
  assert.equal(overlapM2,key==='-14,6'?.630:.631)
  assert.notEqual([o.cx,o.cn].map(v=>Math.floor(v/256)).join(','),key)
 }
 if(id==='w502251246')assert.deepEqual(clear,[[0,13.034,1.6],[1,6.502,1.6]])
 console.log(JSON.stringify({cell:key,id,total:hits.length,overlapM2,areaM2,reason,proof,clear}))
}
