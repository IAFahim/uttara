import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gameCutWall,gameFootprintFor} from '../site/game-footprints.js'
import {gameFootprintEstimates} from '../site/data/game-footprint-estimates.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import earcut from '../site/vendor/earcut.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=p=>readFileSync(new URL('../site/data/'+p,import.meta.url))
const bytes=read('world.json'),world=JSON.parse(bytes),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),world)
const source=makeFeatures(world,cityProfile),game=makeFeatures(world,cityProfile,gameFootprintFor)
assert.equal(createHash('sha256').update(bytes).digest('hex'),'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc')
const ids=new Set(gameFootprintEstimates.map(r=>r.id))
assert.ok(ids.size>0)
assert.equal(ids.size,gameFootprintEstimates.length)
assert.equal(source.registry.size,game.registry.size)
const draw=o=>geometry({features:[o]},null,new Map()).main
function triangulate(p){
 const r=earcut(p.flat()),a=[]
 for(let i=0;i<r.length;i+=3)a.push(r.slice(i,i+3).map(j=>p[j]))
 assert.ok(Math.abs(a.reduce((n,t)=>n+Math.abs(polygonArea(t)),0)-Math.abs(polygonArea(p)))<1e-6)
 return a
}
function cross(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])}
function overlap(a,b){
 const s=Math.sign(polygonArea(b))
 let p=a
 for(let i=0;i<3&&p.length;i++){
  const q=[],u=b[i],v=b[(i+1)%3]
  for(let j=0,k=p.length-1;j<p.length;k=j++){
   const x=p[k],y=p[j],f=s*cross(u,v,x),g=s*cross(u,v,y)
   if((f>=0)!==(g>=0)){const t=f/(f-g);q.push([x[0]+(y[0]-x[0])*t,x[1]+(y[1]-x[1])*t])}
   if(g>=0)q.push(y)
  }
  p=q
 }
 return Math.abs(polygonArea(p))
}
const bb=p=>p.reduce((a,[x,z])=>[Math.min(a[0],x),Math.min(a[1],z),Math.max(a[2],x),Math.max(a[3],z)],[Infinity,Infinity,-Infinity,-Infinity])
const touch=(a,b,d)=>a[0]<=b[2]+d&&a[2]>=b[0]-d&&a[1]<=b[3]+d&&a[3]>=b[1]-d
function distance(p,a,b){
 const x=b[0]-a[0],z=b[1]-a[1],l=x*x+z*z,t=l?Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*z)/l)):0
 return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-z*t)
}
function clearance(a,b){
 let d=Infinity
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
  const p=a[i],q=a[(i+1)%a.length],u=b[j],v=b[(j+1)%b.length]
  if(cross(p,q,u)*cross(p,q,v)<0&&cross(u,v,p)*cross(u,v,q)<0)return 0
  d=Math.min(d,distance(p,u,v),distance(u,p,q))
 }
 return d
}
const cloned=[...game.registry.values()].filter(o=>o.gameFootprintEstimate&&o.layer==='buildings')
assert.deepEqual(new Set(cloned.map(o=>o.id)),ids)
const candidates=source.groups.filter(g=>['roads','water','channels'].includes(g.layer)).flatMap(g=>g.features)
for(const a of candidates){
 const b=game.registry.get(a.layer+':'+a.id)
 assert.equal(b.f,a.f)
 assert.deepEqual(b.streetPath,a.streetPath)
 assert.deepEqual(b.streetCorners,a.streetCorners)
 assert.deepEqual(b.profile,a.profile)
}
const historical=JSON.parse(readFileSync(new URL('./fixtures/c0b8-footprint-obstacles.json',import.meta.url)))
assert.equal(historical.commit,'c0b8c1097c548704ac3cfc1333cf5331a578364b')
assert.deepEqual(new Set(Object.keys(historical.tris)),ids)
let receipts=[]
const walls=cityInsetWalls(game,e.byBuilding,true,r=>receipts.push(r))
for(const r of gameFootprintEstimates){
 const a=source.registry.get('buildings:'+r.id),b=game.registry.get('buildings:'+r.id)
 assert.equal(r.label,'Game-only footprint estimate')
 assert.equal(b.source,a.f)
 assert.equal(b.gameFootprintEstimate,r)
 assert.equal(gameFootprintFor({...a.f,osmId:'w0'}),null)
 assert.equal(gameFootprintFor({...a.f,pts:[a.f.pts[0],...a.f.pts.slice(1).reverse()]}),null)
 assert.deepEqual(a.rr,[r.original])
 assert.deepEqual(b.rr,[r.result])
 assert.deepEqual({...b.f,pts:a.f.pts},a.f)
 assert.ok(b.area/a.area>=.8&&b.area<a.area,r.id)
 assert.ok(Math.abs(b.area/a.area-r.retained)<1e-6,r.id)
 const prior=triangulate(a.rr[0]),after=triangulate(b.rr[0])
 assert.ok(Math.abs(after.reduce((n,x)=>n+prior.reduce((s,y)=>s+overlap(x,y),0),0)-b.area)<1e-6,r.id)
 let repaired=false
 const nearby=[]
 for(const [index,...xy] of historical.tris[r.id]){
  const t=[[xy[0],xy[1]],[xy[2],xy[3]],[xy[4],xy[5]]],obstacle=historical.road[index]
  assert.ok(source.registry.has(obstacle),obstacle)
  nearby.push(t)
  if(prior.some(v=>overlap(v,t)>1e-7))repaired=true
  assert.ok(after.every(v=>overlap(v,t)<1e-7),r.id+' historical '+obstacle)
  assert.ok(clearance(b.rr[0],t)>=.1-1e-6,r.id+' historical clearance '+obstacle)
 }
 for(const o of candidates){
  if(!touch(a.b,o.b,8+(o.width||0)*2)||o.f.tunnel&&o.f.tunnel!=='no'||Number(o.f.layer)<0)continue
  const m=draw(game.registry.get(o.layer+':'+o.id))
  for(let i=0;i<m.i.length;i+=3){
   const t=m.i.slice(i,i+3).map(j=>[Math.fround(m.v[j*11]),-Math.fround(m.v[j*11+2])])
   if(Math.abs(polygonArea(t))<=1e-8||!touch(a.b,bb(t),.15))continue
   nearby.push(t)
   assert.ok(after.every(v=>overlap(v,t)<1e-7),r.id+' live game '+o.id)
   if(o.layer==='roads')assert.ok(prior.every(v=>overlap(v,t)<1e-7),r.id+' live source '+o.id)
   assert.ok(clearance(b.rr[0],t)>=.1-1e-6,r.id+' live clearance '+o.id)
  }
 }
 assert.ok(repaired,r.id+' had no original obstacle contact')
 receipts=[]
 const m=geometry({features:[b]},null,new Map(),null,null,walls).main
 assert.ok(m.i.length&&m.v.every(Number.isFinite),r.id)
 assert.equal(emitCityFacades(game,b,{context:true,detailed:true},()=>assert.fail(r.id+' emitted an unchecked protrusion')).parts,0)
 for(let i=0;i<m.i.length;i+=3){
  const t=m.i.slice(i,i+3).map(j=>[Math.fround(m.v[j*11]),-Math.fround(m.v[j*11+2])])
  if(Math.abs(polygonArea(t))<=1e-9)continue
  assert.ok(nearby.every(v=>overlap(t,v)<1e-7),r.id+' projected rendered mesh crosses pavement')
 }
 if(r.wall?.localStrip){
  assert.equal(gameCutWall(b),r.wall,r.id)
  assert.equal(gameCutWall(a),null,r.id)
  assert.equal(gameCutWall({...b,rr:undefined}),null,r.id)
  assert.equal(gameCutWall({...b,rr:{length:1,get 0(){assert.fail('invalid ring container indexed')}}}),null,r.id)
  assert.equal(gameCutWall({...b,rr:[b.rr[0].map((v,i)=>i?v:null)]}),null,r.id)
  assert.equal(gameCutWall({...b,source:{...a.f,pts:a.f.pts.map(([x,z],i)=>i?[x,z]:[x+.0001,z])}}),null,r.id)
  assert.equal(gameCutWall({...b,rr:[b.rr[0].map(([x,z],i)=>i?[x,z]:[x,z+.0001])]}),null,r.id)
  assert.equal(gameCutWall({...b,gameFootprintEstimate:{...r}}),null,r.id)
 }
 if(r.wall)assert.ok(receipts.some(t=>t.id===r.id&&t.mode==='style-estimate'),r.id)
}
console.log(ids.size+' labeled estimates; source, unchanged roads, bounded cuts, mesh and promoted wall fixtures verified.')
