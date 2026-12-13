import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades,prepareCityInset} from '../site/city-building.js'
import {hasInsetV13,hasInsetPilot} from '../site/architecture-inset-bd.js'
import {insetStatic64} from '../site/data/inset-static-64.js'
import {appendSmuct} from '../site/landmarks/smuct.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=f=>readFileSync(new URL(f,import.meta.url)),json=f=>JSON.parse(read(f)),sha=s=>createHash('sha256').update(s).digest('hex')
const world=json('../site/data/world.json'),audit=json('../site/data/block-audit.json'),prior=json('./inset-static-64-v12.json')
const model=makeFeatures(world,cityProfile),evidence=indexStreetEvidence(json('../site/data/street-evidence.json'),world)
assert.equal(sha(read('../site/data/world.json')),prior.worldSha256)
assert.equal(sha(read('../site/data/block-audit.json')),prior.blockAuditSha256)
assert.equal(sha(read('../site/data/street-evidence.json')),prior.streetEvidenceSha256)
const ids=new Set(insetStatic64),seen=new Set()
assert.equal(ids.size,64);assert.deepEqual(Array.from(ids).sort(),insetStatic64)
assert.equal(sha(insetStatic64.join('\n')+'\n'),prior.idSha256)
assert.ok(hasInsetPilot('w988076685')&&!ids.has('w988076685'))
assert.ok(!hasInsetV13('w988076683'))
const priorOnly=decorate=>(m,o)=>hasInsetV13(o.id)?decorate(m,o):m
const apply=priorOnly(cityInsetWalls(model,evidence.byBuilding,true)),disabled=cityInsetWalls(model,evidence.byBuilding,false,()=>assert.fail('style disabled'))
const original=(m,o)=>hasInsetPilot(o.id)?apply(m,o):m
const draw=(g,d)=>geometry(g,null,new Map(),null,appendSmuct,d)
const materialVertices=(m,kind)=>m.v.filter((_,i,a)=>a[i-i%11+9]===kind)
const nVerts=m=>m.v.length/11
const packed=(m,shadow=false)=>nVerts(m)*(shadow?12:28)+m.i.length*(nVerts(m)>65535?4:2)
const corners=t=>t.map(v=>v.slice(0,3).map(n=>Math.round(n*1e6)).join(',')).sort().join('|')
function triangles(m){
 const out=new Map()
 for(let i=0;i<m.i.length;i+=3){
  const t=m.i.slice(i,i+3).map(k=>m.v.slice(k*11,k*11+11)),key=JSON.stringify(t)
  assert.ok(!out.has(key),'duplicate triangle');out.set(key,corners(t))
 }
 return out
}
function checkReplace(a,b,p){
 const old=triangles(a),now=triangles(b),removed=[...old].filter(([k])=>!now.has(k))
 const ring=[[p.a[0],p.min,-p.a[1]],[p.b[0],p.min,-p.b[1]],[p.b[0],p.h,-p.b[1]],[p.a[0],p.h,-p.a[1]]]
 assert.deepEqual(removed.map(([,k])=>k).sort(),[corners(ring.slice(0,3)),corners([ring[0],ring[2],ring[3]])].sort())
 assert.ok([...now.values()].every(k=>!removed.some(([,v])=>v===k)),'old solid wall still present')
 assert.deepEqual(materialVertices(a,6),materialVertices(b,6))
}
function overlaps(r,b){
 const [[x,z]]=r,box=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]
 for(const s of [r,box])for(let i=0;i<s.length;i++){
  const [x0,z0]=s[i],[x1,z1]=s[(i+1)%s.length],dx=x1-x0,dz=z1-z0
  const project=([a,c])=>(a-x)*dz-(c-z)*dx,v=r.map(project),w=box.map(project)
  if(Math.min(...v)>=Math.max(...w)-1e-8||Math.min(...w)>=Math.max(...v)-1e-8)return false
 }
 return true
}
assert.equal(prior.cells.length,1008)
const cells=new Map(prior.cells.map(([x,z,parapet,plain])=>[[x,z].join(','),{parapet,plain,delta:[0,0]}]))
const bByCell=new Map(audit.tiles.map(t=>[t.tile.join(','),t.bounds]))
const cost={groups:0,maxGroupVertices:0,oldPacked:0,newPacked:0,newTriangles:0,newVertices:0,openings:0,incidences:0},receipts=[]
let unchanged=0
for(const group of model.groups){
 if(group.layer!=='buildings')continue
 for(const o of group.features)assert.equal(hasInsetV13(o.id),hasInsetPilot(o.id)||ids.has(o.id))
 if(!group.features.some(o=>ids.has(o.id)))continue
 cost.groups++
 const before=draw(group,original),after=draw(group,apply)
 assert.deepEqual(after.shadows,before.shadows);assert.deepEqual(after.props,before.props)
 assert.ok(before.main.i.length&&after.main.i.length&&nVerts(after.main)<=65535,'new index format or draw chunk')
 assert.ok(nVerts(before.shadows)<=65535&&nVerts(after.shadows)<=65535)
 cost.maxGroupVertices=Math.max(cost.maxGroupVertices,nVerts(after.main))
 cost.oldPacked+=packed(before.main);cost.newPacked+=packed(after.main)
 cost.newTriangles+=(after.main.i.length-before.main.i.length)/3
 cost.newVertices+=nVerts(after.main)-nVerts(before.main)
 const recording=priorOnly(cityInsetWalls(model,evidence.byBuilding,true,r=>receipts.push(r)))
 for(const o of group.features){
  const g={features:[o]}
  const a=draw(g,original),b=draw(g,recording)
  if(!ids.has(o.id)){assert.deepEqual(b,a,o.id);unchanged++;continue}
  assert.ok(!seen.has(o.id)&&!hasInsetPilot(o.id));seen.add(o.id)
  assert.deepEqual(draw(g,disabled),a)
  const shops=evidence.byBuilding.get(o.id)
  assert.equal(emitCityFacades(model,o,{context:true,shops,detailed:true},()=>{}).parts,0)
  assert.ok(!o.f.name&&!o.art.reference&&!o.art.photoPlaced&&!shops?.length)
  const plan=prepareCityInset(model,o,{context:true,shops})
  assert.ok(plan);assert.equal(plan.levels,3)
  assert.deepEqual(receipts.at(-1),{id:o.id,mode:'style-estimate',openings:3,triangles:50})
  assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
  checkReplace(a.main,b.main,plan)
  cost.openings+=plan.levels
  const c=materialVertices(a.main,6).filter((_,j)=>j%11===1)
  const kind=new Set(c).size>1?0:1
  const [l,d,r,u]=o.b.map(v=>Math.floor(v/256))
  for(let x=l;x<=r;x++)for(let z=d;z<=u;z++){
   const key=[x,z].join(','),bounds=bByCell.get(key),cell=cells.get(key)
   if(!cell||!overlaps(o.rr[0],bounds))continue
   cell.delta[kind]++;cost.incidences++
  }
 }
}
assert.deepEqual(seen,ids)
assert.equal(receipts.filter(r=>ids.has(r.id)).length,64)
assert.equal(cost.openings,192);assert.equal(cost.newTriangles,3072);assert.equal(cost.newVertices,6912)
assert.equal(cost.groups,34);assert.equal(cost.maxGroupVertices,42719);assert.equal(unchanged,5121)
const neighboringStationMeshBytes=10360
assert.equal(cost.oldPacked,8292480+neighboringStationMeshBytes);assert.equal(cost.newPacked,8504448+neighboringStationMeshBytes)
assert.equal(cost.newPacked-cost.oldPacked,211968);assert.ok(cost.newPacked-cost.oldPacked<.22*2**20)
const affected=[...cells].filter(([,c])=>c.delta.some(Boolean))
for(const [k,c] of affected){
 assert.ok(c.parapet>=c.delta[0]&&c.plain>=c.delta[1],k)
 assert.ok(c.parapet+c.plain>c.delta[0]+c.delta[1],'claimed complete block '+k)
}
assert.equal(affected.length,prior.expectedAffected);assert.equal(cost.incidences,prior.expectedIncidences)
if(process.argv.includes('--verify-ledger')){
 const ledger=json('../site/data/city-building-coverage.json')
 for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(ledger[k],prior[k])
 assert.equal(ledger.cells.length,1008);assert.equal(ledger.summary.styleReadyCells,39);assert.equal(ledger.summary.exactReadyCells,0)
 assert.equal(ledger.summary.insetBuildings,75);assert.equal(ledger.summary.insetOpenings,225)
 for(const row of ledger.cells){
  const k=row.tile.join(','),c=cells.get(k)
  assert.equal(row.intersects.modeledParapetOnly,c.parapet-c.delta[0],k)
  assert.equal(row.intersects.plainMass,c.plain-c.delta[1],k)
 }
}
console.log(JSON.stringify({cost,unchanged,cellsImproved:affected.map(([k,c])=>[k,...c.delta,c.parapet+c.plain-c.delta[0]-c.delta[1]]),styleReadyCellsAdded:0}))
