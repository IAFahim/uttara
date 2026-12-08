import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {cityProfile,cityInsetWalls,emitCityFacades} from '../site/city-building.js'
import {denseBlock15_6} from '../site/data/dense-block-15-6.js'
import {hasDenseBlockEstimate,denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {appendSmuct} from '../site/landmarks/smuct.js'

const src=f=>readFileSync(new URL('../site/data/'+f,import.meta.url)),raw=src('world.json')
assert.equal(createHash('sha256').update(raw).digest('hex'),'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc')
const w=JSON.parse(raw),m=makeFeatures(w,cityProfile),ev=indexStreetEvidence(JSON.parse(src('street-evidence.json')),w)
const receipt=[],legacy=[],ids=new Set(denseBlock15_6.map(r=>r[0]))
assert.equal(ids.size,142);assert.equal(denseBlock15_6.length,142)
import {denseBlock15_5} from '../site/data/dense-block-15-5.js'
import {denseBlock15_4} from '../site/data/dense-block-15-4.js'
import {denseBlock5_9} from '../site/data/dense-block-5-9.js'
import {denseBlock16_4} from '../site/data/dense-block-16-4.js'
import {denseBlock16_5} from '../site/data/dense-block-16-5.js'
import {denseBlock16_6} from '../site/data/dense-block-16-6.js'
import {denseBlock17_5} from '../site/data/dense-block-17-5.js'
import {denseBlock18_5} from '../site/data/dense-block-18-5.js'
import {denseBlock5_8} from '../site/data/dense-block-5-8.js'
const later=new Set([...denseBlock15_5,...denseBlock15_4,...denseBlock5_9,...denseBlock16_4,...denseBlock16_5,...denseBlock16_6,...denseBlock17_5,...denseBlock18_5,...denseBlock5_8].map(r=>r[0]))
const walls=cityInsetWalls(m,ev.byBuilding,true,r=>receipt.push(r),id=>!later.has(id))
const old=cityInsetWalls(m,ev.byBuilding,true,r=>legacy.push(r),id=>!hasDenseBlockEstimate(id))
const inactive=cityInsetWalls(m,ev.byBuilding,false,()=>assert.fail('estimate emitted in evidence-only mode'))
const neighborParts=(o,emit,detailed)=>emitCityFacades(m,o,{context:true,shops:ev.byBuilding.get(o.id),detailed},emit)
const opts=o=>({context:true,priorParts:0,shops:ev.byBuilding.get(o.id),neighborParts})
const draw=(o,fn)=>geometry({features:[o]},null,new Map(),null,appendSmuct,fn)
function overlap(rect,p){
 for(const ring of [p,rect])for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],u=b[0]-a[0],v=b[1]-a[1],proj=p=>(p[0]-a[0])*v-(p[1]-a[1])*u
  const x=rect.map(proj),y=p.map(proj)
  if(Math.max(...x)<=Math.min(...y)+1e-8||Math.min(...x)>=Math.max(...y)-1e-8)return false
 }
 return true
}
const bd=[[-3840,1536],[-3584,1536],[-3584,1792],[-3840,1792]]
const key=(m,i)=>m.v.slice(i*11,i*11+3).map(v=>Math.round(v*1e6)).join(',')
function topology(m){
 const E=new Map(),T=new Set()
 for(let i=0;i<m.i.length;i+=3){
  const I=m.i.slice(i,i+3),tri=I.map(j=>m.v.slice(j*11,j*11+11))
  const a=tri[1].slice(0,3).map((v,i)=>v-tri[0][i]),b=tri[2].slice(0,3).map((v,i)=>v-tri[0][i])
  assert.ok(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-9)
  assert.ok(tri.flat().every(Number.isFinite))
  const t=JSON.stringify(tri);assert.ok(!T.has(t),'duplicate triangle');T.add(t)
  for(let j=0;j<3;j++){
   const a=key(m,I[j]),b=key(m,I[(j+1)%3]),k=a<b?a+'|'+b:b+'|'+a,s=E.get(k)??[0,0]
   s[0]++;s[1]+=a<b?1:-1;E.set(k,s)
  }
 }
 return {T,E}
}
const info={groups:0,unchanged:0,addedTriangles:0,addedVertices:0,extraPackedBytes:0,mass:0,already:0,new:0,glass:0,panels:0,openings:0}
const audited=new Set()
for(const g of m.groups)if(g.layer==='buildings'&&g.features.some(o=>ids.has(o.id))){
 info.groups++
 const a=geometry(g,null,new Map(),null,appendSmuct,old),b=geometry(g,null,new Map(),null,appendSmuct,walls)
 assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
 assert.ok(b.main.v.length/11<=65535)
 const di=b.main.i.length-a.main.i.length,dv=(b.main.v.length-a.main.v.length)/11
 info.addedTriangles+=di/3;info.addedVertices+=dv;info.extraPackedBytes+=dv*28+di*2
 for(const o of g.features){
  const prev=legacy.length,n=receipt.length,A=draw(o,old),B=draw(o,walls)
  const inBlock=overlap(bd,o.rr[0]),q=opts(o)
  if(inBlock){info.mass++;if(!ids.has(o.id))assert.ok(o.art.photoPlaced||legacy.length===prev+1||emitCityFacades(m,o,{...q,detailed:true},()=>{}).parts);if(!ids.has(o.id))info.already++}
  if(!ids.has(o.id)){assert.deepEqual(A,B);assert.deepEqual(legacy.slice(prev),receipt.slice(n));info.unchanged++;continue}
  assert.ok(inBlock);audited.add(o.id);assert.equal(legacy.length,prev);assert.equal(n+1,receipt.length)
  assert.deepEqual(draw(o,inactive),draw(o,undefined));assert.deepEqual(A.shadows,B.shadows);assert.deepEqual(A.props,B.props)
  const r=receipt[n],plan=denseBlockPlan(m,o,q);assert.ok(plan);assert.equal(r.id,o.id);assert.equal(r.mode,'style-estimate')
  assert.equal(q.shops?.length??0,0);assert.equal(emitCityFacades(m,o,{...q,detailed:true},()=>assert.fail('existing facade')).parts,0)
  for(const bad of [{...q,shops:[{}]},{...q,context:false},{...q,priorParts:1},{...q,neighborParts:null}])assert.equal(denseBlockPlan(m,o,bad),null)
  for(const gg of [{...o.f,name:'Other'},{...o.f,height:10},{...o.f,heightReview:true},{...o.f,type:'retail'}])assert.equal(denseBlockPlan(m,{...o,f:gg},q),null)
  const alt=o.rr[0].map(([x,z],i)=>[x+(i===0?.01:0),z]);assert.equal(denseBlockPlan(m,{...o,rr:[alt]},q),null)
  for(const [edge,t] of [[NaN,.5],[-1,.5],[0,NaN],[1,Infinity],[1,0]])assert.equal(inspectDenseWall(m,o,q,edge,t),null)
  const newMesh=topology(B.main),oldMesh=topology(A.main),gone=[...oldMesh.T].filter(t=>!newMesh.T.has(t))
  assert.equal(gone.length,2)
  for(const token of gone)for(const v of JSON.parse(token))assert.ok([plan.a,plan.b].some(([x,z])=>Math.abs(v[0]-x)<1e-8&&Math.abs(v[2]+z)<1e-8))
  for(const [k,[n,s]]of oldMesh.E){if(n!==2||s)assert.deepEqual(newMesh.E.get(k),[n,s],o.id+' existing open seam')}
  for(const [k,v]of newMesh.E)assert.deepEqual(v,oldMesh.E.get(k)??[2,0],o.id+' created open seam/winding error')
  const outer=o.rr[0],sign=Math.sign(polygonArea(outer))
  assert.equal(sign,-1)
  for(const token of newMesh.T)if(!oldMesh.T.has(token)){
   const [a,b,c]=JSON.parse(token),u=b.slice(0,3).map((x,i)=>x-a[i]),v=c.slice(0,3).map((x,i)=>x-a[i])
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n)
   for(const p of [a,b,c])assert.ok(n.reduce((s,x,i)=>s+x*p[i+3],0)/length<-.999)
  }
  for(const token of newMesh.T)if(!oldMesh.T.has(token))for(const v of JSON.parse(token)){
   assert.ok(v[1]>=0&&v[1]<=9.3);for(let i=0;i<4;i++){const a=outer[i],b=outer[(i+1)%4];assert.ok(sign*((b[0]-a[0])*(-v[2]-a[1])-(b[1]-a[1])*(v[0]-a[0]))>=-1e-7)}
  }
  info.glass+=Number(!!plan.window);info.panels+=r.panels??0;info.openings+=r.openings;info.new++
 }
}
assert.deepEqual(audited,ids)
assert.deepEqual([info.mass,info.already,info.new,info.glass,info.openings,info.panels,info.addedTriangles],[202,60,142,15,45,239,4544])
const subject=m.registry.get('w593266488'),q=opts(subject),p=denseBlockPlan(m,subject,q)
assert.deepEqual([p.edge,p.t,!!p.window],[3,.32,false])
const xy=(u,v)=>[p.x+p.ux*u+p.nx*v,p.z+p.uz*u+p.nz*v]
const ring=[xy(-.16,.55),xy(.16,.55),xy(.16,.8),xy(-.16,.8)],bbox=r=>[Math.min(...r.map(q=>q[0])),Math.min(...r.map(q=>q[1])),Math.max(...r.map(q=>q[0])),Math.max(...r.map(q=>q[1]))]
const obstruct=(layer,rr,more={})=>{const o={id:'control',layer,b:bbox(rr),rr:[rr],f:{},...more};return {...m,groups:[...m.groups,{layer,b:o.b,features:[o]}]}}
for(const layer of ['water','buildings'])assert.equal(denseBlockPlan(obstruct(layer,ring),subject,q),null)
const pts=[xy(-3,.65),xy(3,.65)]
assert.equal(denseBlockPlan(obstruct('roads',pts,{width:2,f:{highway:'path',layer:0}}),subject,q),null)
for(const d of [true,false])assert.equal(denseBlockPlan(m,subject,{...q,neighborParts:(o,emit,detailed)=>{if(detailed===d)emit({x:xy(0,.8)[0],z:xy(0,.8)[1],y:2,w:.6,d:.7,h:1,yaw:0})}}),null)
for(const bad of [{yaw:NaN},{w:Infinity},{d:0},{h:0}])assert.equal(denseBlockPlan(m,subject,{...q,neighborParts:(o,emit)=>emit({x:0,z:0,y:2,w:1,d:1,h:1,...bad})}),null)
if(process.argv.length>2){
 assert.equal(process.argv.length,4);const [A,B]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p))),rs=[]
 for(let i=0;i<A.cells.length;i++){const x=A.cells[i],y=B.cells[i];if(JSON.stringify(x)!==JSON.stringify(y))rs.push([x.tile.join(','),x.overlaps,y.intersects.modeledFacade-x.intersects.modeledFacade,y.anchored.modeledFacade-x.anchored.modeledFacade,y.style==='READY'])}
 assert.deepEqual(rs,[['-16,6',152,5,4,false],['-15,5',51,3,1,false],['-15,6',202,142,133,true],['-15,7',192,5,4,false]])
 assert.equal(A.cells.length,1008);assert.equal(B.cells.length,1008)
 for(const f of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(A[f],B[f])
}
console.log(JSON.stringify(info))
