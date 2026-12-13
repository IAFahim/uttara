import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades,prepareCityInset} from '../site/city-building.js'
import {hasInsetBuilding,hasInsetV13} from '../site/architecture-inset-bd.js'
import {insetStatic192} from '../site/data/inset-static-192.js'
import {appendSmuct} from '../site/landmarks/smuct.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {positiveOverlap,selectInsetBatch} from './inset-static-192-selection.mjs'

const read=f=>readFileSync(new URL(f,import.meta.url)),json=f=>JSON.parse(read(f)),sha=s=>createHash('sha256').update(s).digest('hex')
const prior=json('./inset-static-192-v13.json'),world=json('../site/data/world.json'),audit=json('../site/data/block-audit.json')
for(const [f,k] of [['world.json','worldSha256'],['block-audit.json','blockAuditSha256'],['street-evidence.json','streetEvidenceSha256']])
 assert.equal(sha(read('../site/data/'+f)),prior[k])
const model=makeFeatures(world,cityProfile),evidence=indexStreetEvidence(json('../site/data/street-evidence.json'),world)
const rank=selectInsetBatch(model,evidence,audit,prior,hasInsetV13)
const ids=new Set(insetStatic192)
assert.deepEqual(rank.ids,insetStatic192)
assert.equal(sha(insetStatic192.join('\n')+'\n'),prior.idSha256)
assert.equal(ids.size,192);assert.equal(rank.plans.size,prior.admissible);assert.equal(rank.rankHistory.length,prior.rankCount)
assert.deepEqual(rank.moved,prior.moved)

const receipt=[],oldReceipts=[],seen=new Set()
const apply=cityInsetWalls(model,evidence.byBuilding,true,r=>receipt.push(r),false)
const old=cityInsetWalls(model,evidence.byBuilding,true,r=>oldReceipts.push(r),false)
const original=(m,o)=>hasInsetV13(o.id)?old(m,o):m
const disabled=cityInsetWalls(model,evidence.byBuilding,false,()=>assert.fail('disabled style emitted an inset'))
const draw=(g,d)=>geometry(g,null,new Map(),null,appendSmuct,d)
const n=m=>m.v.length/11,bytes=m=>n(m)*28+m.i.length*(n(m)>65535?4:2)
const roof=m=>m.v.filter((v,i,a)=>a[i-i%11+9]===6)
const fields=['modeledParapetOnly','plainMass','modeledFacade','photoPlaced']
const stats={groups:0,maximumGroupVertices:0,oldPacked:0,newPacked:0,triangles:0,vertices:0,openings:0,incidences:0,unchanged:0}
const rows=new Map(prior.cells.map(([x,z,a,b,c,d,total,anchors,example])=>[x+','+z,{base:[a,b,c,d],total,anchors,example,change:[0,0,0,0],anchorChange:[0,0,0,0],ids:[]}]))
assert.equal(rows.size,1008)
const change=(counts,from)=>{counts[from]--;counts[2]++}
function tileAnchor(p){
 const zs=[...new Set(p.map(q=>q[1]))].sort((a,b)=>a-b),mid=(zs[0]+zs.at(-1))*.5
 const z=zs.includes(mid)?zs.slice(1).map((v,i)=>(zs[i]+v)*.5).reduce((a,b)=>Math.abs(a-mid)<=Math.abs(b-mid)?a:b):mid
 const xs=p.flatMap(([x,y],i)=>{
  const [X,Y]=p[(i+1)%p.length]
  return (y>z)!==(Y>z)?[x+(z-y)/(Y-y)*(X-x)]:[]
 })
 assert.equal(xs.length,2)
 return [Math.floor((xs[0]+xs[1])*.5/256),Math.floor(z/256)].join(',')
}
const cornerKey=t=>t.map(v=>v.slice(0,3).map(x=>Math.round(x*1e6)).join(',')).sort().join('|')
function indexed(m){
 const map=new Map()
 for(let i=0;i<m.i.length;i+=3){
  const t=m.i.slice(i,i+3).map(j=>m.v.slice(j*11,j*11+11)),key=JSON.stringify(t)
  assert.ok(!map.has(key));map.set(key,cornerKey(t))
 }
 return map
}
function verifyWall(a,b,p){
 const before=indexed(a),after=indexed(b),gone=[...before].filter(([k])=>!after.has(k)).map(([,v])=>v).sort()
 const v=[[p.a[0],p.min,-p.a[1]],[p.b[0],p.min,-p.b[1]],[p.b[0],p.h,-p.b[1]],[p.a[0],p.h,-p.a[1]]]
 assert.deepEqual(gone,[cornerKey(v.slice(0,3)),cornerKey([v[0],v[2],v[3]])].sort())
 assert.ok([...after.values()].every(v=>!gone.includes(v)))
 assert.deepEqual(roof(a),roof(b))
}
const classOfMass=(o,m)=>o.art.cityMassing&&new Set(roof(m).filter((v,i)=>i%11===1)).size>1?0:1
const activePrior=new Set()
for(const group of model.groups)if(group.layer==='buildings'){
 const affected=group.features.some(o=>ids.has(o.id))
 for(const o of group.features)assert.equal(hasInsetBuilding(o.id),hasInsetV13(o.id)||ids.has(o.id))
 if(affected){
  stats.groups++
  const a=draw(group,original),b=draw(group,apply)
  assert.ok(a.main.i.length&&b.main.i.length&&n(a.main)<=65535&&n(b.main)<=65535)
  assert.ok(n(a.shadows)<=65535&&n(b.shadows)<=65535)
  assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
  stats.maximumGroupVertices=Math.max(stats.maximumGroupVertices,n(b.main))
  stats.oldPacked+=bytes(a.main);stats.newPacked+=bytes(b.main)
  stats.triangles+=(b.main.i.length-a.main.i.length)/3;stats.vertices+=n(b.main)-n(a.main)
 }
 for(const o of group.features)if(affected||hasInsetV13(o.id)){
  const g={features:[o]},j=receipt.length,k=oldReceipts.length,a=draw(g,original),b=draw(g,apply)
  if(!ids.has(o.id)){
   assert.deepEqual(b,a,o.id);stats.unchanged++
   assert.deepEqual(receipt.slice(j),oldReceipts.slice(k),o.id)
   if(oldReceipts.length!==k){assert.equal(oldReceipts.length-k,1);activePrior.add(o.id)}
   continue
  }
  seen.add(o.id);assert.ok(!hasInsetV13(o.id))
  assert.deepEqual(draw(g,disabled),a)
  const opt={context:true,shops:evidence.byBuilding.get(o.id),detailed:true}
  assert.equal(emitCityFacades(model,o,opt,()=>{}).parts,0)
  assert.ok(!o.f.name&&!o.art.reference&&!o.art.photoPlaced&&!opt.shops?.length)
  const plan=prepareCityInset(model,o,opt)
  assert.deepEqual(plan,rank.plans.get(o.id))
  assert.deepEqual(receipt.slice(j),[{id:o.id,mode:'style-estimate',openings:3,triangles:50}])
  stats.openings+=plan.levels
  assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
  verifyWall(a.main,b.main,plan)
  const kind=classOfMass(o,a.main)
  change(rows.get(tileAnchor(o.rr[0])).anchorChange,kind)
  const [l,d,r,u]=o.b.map(v=>Math.floor(v/256))
  for(let x=l;x<=r;x++)for(let z=d;z<=u;z++){
   const key=x+','+z,cell=rows.get(key),b=rank.bounds.get(key)
   if(cell&&b&&positiveOverlap(o.rr[0],b)){change(cell.change,kind);cell.ids.push(o.id);stats.incidences++}
  }
 }
}
assert.deepEqual(seen,ids);assert.equal(activePrior.size,75)
assert.equal(stats.openings,576);assert.equal(stats.triangles,9216);assert.equal(stats.vertices,20736)
assert.deepEqual([stats.groups,stats.maximumGroupVertices,stats.unchanged],[59,43475,9782])
const neighboringStationMeshBytes=10360
assert.deepEqual([stats.oldPacked,stats.newPacked],[15068110+neighboringStationMeshBytes,15704014+neighboringStationMeshBytes])
assert.equal(stats.newPacked-stats.oldPacked,635904);assert.ok(stats.newPacked-stats.oldPacked<.7*2**20)
const byCell=[...rows].flatMap(([k,c])=>c.change[2]?[[k,c.change[2],c.base[0]+c.base[1]-c.change[2]]]:[])
assert.deepEqual(byCell,rank.moved);assert.equal(byCell.length,94);assert.equal(stats.incidences,224)
const complete=byCell.filter(r=>r[2]===0).map(r=>r[0]);assert.deepEqual(complete,[])
const plus=(a,b)=>a.map((v,i)=>v+b[i])
const dict=a=>Object.fromEntries(fields.map((k,i)=>[k,a[i]]))

function rectangleArea(r,b){
 for(const [axis,at,sign] of [[0,b[0],1],[1,b[1],1],[0,b[2],-1],[1,b[3],-1]]){
  const out=[]
  for(let i=0;i<r.length;i++){
   const a=r[i],c=r[(i+1)%r.length],u=(a[axis]-at)*sign,v=(c[axis]-at)*sign
   if((u<0)!==(v<0)){const t=u/(u-v);out.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t])}
   if(v>=0)out.push(c)
  }
  r=out
 }
 return Math.abs(polygonArea(r))
}
if(process.argv.includes('--verify-ledger')){
 const ledger=json('../site/data/city-building-coverage.json')
 for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(ledger[k],prior[k])
 assert.equal(ledger.cells.length,rows.size)
 assert.equal(sha(JSON.stringify(ledger.cells.map(({intersects,anchored,examples,style,...rest})=>rest))),prior.cellInvariantSha256)
 const buildings=model.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),types=new Map()
 function builtClass(o){
  if(types.has(o.id))return types.get(o.id)
  const v=o.art.photoPlaced?3:ids.has(o.id)||activePrior.has(o.id)||emitCityFacades(model,o,{context:true,shops:evidence.byBuilding.get(o.id),detailed:true},()=>{}).parts?2:classOfMass(o,draw({features:[o]}).main)
  types.set(o.id,v);return v
 }
 function newExample(bounds,which){
  const [l,d,r,u]=bounds
  return buildings.find(o=>o.b[0]<r&&o.b[2]>l&&o.b[1]<u&&o.b[3]>d&&
   rectangleArea(o.rr[0],bounds)-o.rr.slice(1).reduce((a,h)=>a+rectangleArea(h,bounds),0)>1e-7&&builtClass(o)===which)?.id
 }
 for(const c of ledger.cells){
  const key=c.tile.join(','),row=rows.get(key),now=plus(row.base,row.change)
  assert.deepEqual(c.intersects,dict(now),key)
  assert.deepEqual(c.anchored,dict(plus(row.anchors,row.anchorChange)),key)
  const example=Object.fromEntries(fields.flatMap((kind,i)=>{
   if(!now[i])return []
   const p=row.example[i],val=i===2?[p,...row.ids].filter(Boolean).sort()[0]:ids.has(p)?newExample(rank.bounds.get(key),i):p
   assert.ok(val,key+': missing '+kind)
   return [[kind,val]]
  }))
  assert.deepEqual(c.examples,example,key)
  assert.equal(c.style,!row.total?'BLOCKED: no mapped footprints':now[0]+now[1]?'BLOCKED: modeled facade missing':'READY',key)
 }
 const expected=structuredClone(prior.summary)
 for(const [k,v] of [['insetBuildings',ids.size],['insetOpenings',stats.openings],['mainTriangles',stats.triangles],['withFacade',ids.size],['withEstimatedFacade',ids.size],['styleReadyCells',complete.length]])expected[k]+=v
 for(let i=0;i<fields.length;i++)expected.classes[fields[i]]+=[...rows.values()].reduce((a,c)=>a+c.anchorChange[i],0)
 expected.anyFacadeCells=[...rows.values()].filter(c=>c.base[2]+c.base[3]+c.change[2]>0).length
 assert.deepEqual(ledger.summary,expected)
}
console.log(JSON.stringify({ranked:rank.plans.size,selected:seen.size,unchangedV13Insets:activePrior.size,stats,complete,moved:byCell}))
