import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,polygonArea} from '../site/render-geometry.js'
import {cityProfile} from '../site/city-building.js'
import {denseBlockM11M13Followup} from '../site/data/dense-block-m11-m13-followup.js'
const read=f=>JSON.parse(readFileSync(f)),sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex')
const base=read(new URL('./dense-block-m11-m13-followup-baseline.json',import.meta.url))
const scope=read(new URL('./dense-block-m11-m13-followup-admissions.json',import.meta.url))
const world=read(new URL('../site/data/world.json',import.meta.url)),audit=read(new URL('../site/data/block-audit.json',import.meta.url)),model=makeFeatures(world,cityProfile)
const report=read(process.argv[2]??new URL('../site/data/city-building-coverage.json',import.meta.url))
const prior=process.argv[3]?read(process.argv[3]):null
const rows=new Map(base.rows.map(r=>[r.before.tile.join(','),r]))
const before=new Map((prior?.cells??base.rows.map(r=>r.before)).filter(r=>rows.has(r.tile.join(','))).map(r=>[r.tile.join(','),r]))
assert.equal(scope.baseline,base.tree)
assert.equal(sha(scope.rows),base.scopeSha256)
assert.deepEqual(scope.rows.map(r=>[r.cell,r.ids.length,r.overlaps]),[['-11,-13',126,387]])
const ids=new Set(denseBlockM11M13Followup.map(r=>r[0])),seen=new Set(),histogram={}
assert.equal(scope.rows.length,1);assert.equal(scope.disposition.length,126)
const allMissing=new Set(scope.rows.flatMap(r=>r.ids)),inScope=new Map(scope.rows.map(r=>[r.cell,new Set(r.ids)]))
assert.equal(allMissing.size,126)
for(const r of scope.disposition){
 assert.ok(allMissing.has(r.id)&&r.cells.includes('-11,-13'))
 if(r.priorDisposition==='companion-lane-border'||r.id==='w1019072492'){
  assert.ok(scope.companionMissing.includes(r.id))
  assert.deepEqual(r.cells.toSorted(),['-11,-12','-11,-13'])
 }else{
  assert.deepEqual(r.cells,['-11,-13'])
  assert.ok(inScope.get('-11,-13').has(r.id))
 }
 assert.ok(!seen.has(r.id));seen.add(r.id)
 if(r.disposition==='placed')assert.ok(ids.has(r.id))
 else assert.ok(!ids.has(r.id))
 if(r.priorDisposition==='no-padded-admission')assert.ok(r.rejectedTrials?.length)
 if(r.priorDisposition==='whole-envelope-rendered-road/water')assert.ok(r.sourceIntersections.length&&r.sourceIntersections.every(x=>x[2]>1e-7))
 histogram[r.disposition]=(histogram[r.disposition]??0)+1
}
assert.deepEqual(histogram,{
 'placed':37,'unchanged-first-cohort-hold':89
})
assert.deepEqual(scope.rows.filter(r=>r.ids.every(id=>ids.has(id))).map(r=>r.cell).sort(),base.focal)
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(report[k],base[k])
assert.equal(before.size,6)
assert.equal(report.cells.length,1008)
assert.equal(sha(report.cells.map(c=>before.get(c.tile.join(','))??c)),prior?sha(prior.cells):base.cellsSha256)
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
const applied=new Map(),oldClasses={modeledParapetOnly:0,plainMass:0}
for(const [id,,,k,pin] of denseBlockM11M13Followup){
 const o=model.registry.get('buildings:'+id),p=o.rr[0],key=owner(p),tag=previousClass(o)
 assert.equal(k,0)
 assert.equal(p.flat().join(','),pin)
 oldClasses[tag]++
 for(const c of audit.tiles){
  const [x,z,X,Z]=c.bounds
  if(o.b[0]>=X||o.b[2]<=x||o.b[1]>=Z||o.b[3]<=z||clipped(p,c.bounds)<=1e-7)continue
  const id0=c.tile.join(','),v=applied.get(id0)??[]
  v.push([id,tag,id0===key])
  applied.set(id0,v)
 }
}
assert.deepEqual(oldClasses,{modeledParapetOnly:35,plainMass:2})
assert.deepEqual(new Set(applied.keys()),new Set(rows.keys()))
const summary=structuredClone(prior?.summary??base.summary)
for(const [k,n] of [['insetBuildings',37],['withFacade',37],['withEstimatedFacade',37],['insetPanels',69],['mainTriangles',1104]])summary[k]+=n
summary.classes.modeledFacade+=37
for(const kind of Object.keys(oldClasses))summary.classes[kind]-=oldClasses[kind]
assert.deepEqual(report.summary,summary)
let closed=0,spill=0
for(const [key,effect] of applied){
 const old=before.get(key),expect=structuredClone(old),actual=report.cells.find(c=>c.tile.join(',')===key)
 for(const [id,tag,owned] of effect)for(const k of owned?['intersects','anchored']:['intersects']){
  expect[k].modeledFacade++
  expect[k][tag]--
  assert.ok(expect[k][tag]>=0,id+' '+key)
 }
 expect.examples=structuredClone(rows.get(key).examples)
 for(const [kind,count] of Object.entries(expect.intersects)){
  if(count===0){delete expect.examples[kind];continue}
  if(kind==='modeledFacade')expect.examples[kind]=[old.examples[kind],...effect.map(r=>r[0])].filter(Boolean).toSorted()[0]
  else if(old.examples[kind]&&!effect.some(([id,tag])=>tag===kind&&id===old.examples[kind]))expect.examples[kind]=old.examples[kind]
 }
 if(expect.intersects.modeledParapetOnly||expect.intersects.plainMass)spill++
 else{expect.style='READY';closed++;assert.ok(base.focal.includes(key))}
 assert.deepEqual(actual,expect,key)
 if(key==='-11,-13'&&!prior)assert.equal(actual.intersects.modeledParapetOnly+actual.intersects.plainMass,89)
 assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
 console.log(key,expect.style,expect.intersects.modeledFacade+'/'+expect.overlaps)
}
assert.equal(closed,0);assert.equal(spill,6)
