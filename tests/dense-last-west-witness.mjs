import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {findRoad,geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {walkRoadSections} from '../site/road-junctions.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const id='w593266488',offset=.32,half=1.58,depth=.205,front=2
const sample=f=>readFileSync(new URL('../site/data/'+f,import.meta.url)),src=sample('world.json')
assert.equal(createHash('sha256').update(src).digest('hex'),'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc')
const world=JSON.parse(src),m=makeFeatures(world,cityProfile),e=indexStreetEvidence(JSON.parse(sample('street-evidence.json')),world)
const b=m.registry.get('buildings:'+id),p=b.rr[0],keys=['-16,6','-15,6'],opts={context:true,priorParts:0,shops:e.byBuilding.get(id),detailed:true}
assert.deepEqual(p,[[-3843.6,1659.3],[-3834.9,1659.2],[-3835,1647.9],[-3843.7,1648]])
assert.equal(b.f.type,'yes');assert.equal(b.f.heightSource,'type-estimate');assert.equal(b.f.levels,null)
assert.ok(!b.f.name&&!b.art.reference&&!b.art.photoPlaced&&!opts.shops?.length)
assert.equal(emitCityFacades(m,b,opts,()=>assert.fail('existing projecting façade')).parts,0)
const legs=p=>p.map((v,i)=>[v,p[(i+1)%p.length]])
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function cut(p,k,w,s){
 const out=[]
 for(const [a,b] of legs(p)){
  const x=(a[k]-w)*s,y=(b[k]-w)*s
  if((x<0)!==(y<0))out.push(a.map((v,i)=>v+(b[i]-v)*x/(x-y)))
  if(y>=0)out.push(b)
 }
 return out
}
const rect=(p,[x,z,u,v])=>[[0,x,1],[0,u,-1],[1,z,1],[1,v,-1]].reduce((p,args)=>cut(p,...args),p)
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const minus=(a,b)=>a.map((v,i)=>v-b[i])
const length=p=>Math.hypot(...p)
function seg(p,[a,b]){
 const d=minus(b,a),v=minus(p,a),D=dot(d,d),t=D?Math.max(0,Math.min(1,dot(d,v)/D)):0
 return length(v.map((x,i)=>x-t*d[i]))
}
const safeBox=[[-half,-depth],[half,-depth],[half,front],[-half,front]]
function distance(p,q){
 return Math.min(...p.flatMap(v=>legs(q).map(ab=>seg(v,ab))),...q.flatMap(v=>legs(p).map(ab=>seg(v,ab))))
}
const bbox=[-3890,1605,-3790,1705]
const n=m.groups.filter(g=>['roads','buildings','water'].includes(g.layer)).flatMap(g=>g.features)
  .filter(o=>o!==b&&o.b[0]<bbox[2]&&o.b[2]>bbox[0]&&o.b[1]<bbox[3]&&o.b[3]>bbox[1])
const layers={roads:Infinity,buildings:Infinity,water:Infinity}
const rendered=[]
for(const o of n){
 const {main}=geometry({features:[o]},null,new Map(),null)
 for(let i=0;i<main.i.length;i+=3){
  const t=main.i.slice(i,i+3).map(k=>[main.v[k*11],-main.v[k*11+2]])
  if(Math.abs(polygonArea(t))>1e-8)rendered.push([o,t])
 }
}
function side(i,t,w=half,d=depth){
 const [a,b]=legs(p)[i],dx=b[0]-a[0],dz=b[1]-a[1],W=Math.hypot(dx,dz),s=Math.sign(polygonArea(p))
 const u=[dx/W,dz/W],v=[s*dz/W,-s*dx/W],xy=a.map((x,j)=>x+(b[j]-x)*t)
 const local=p=>[dot(minus(p,xy),u),dot(minus(p,xy),v)],world=([x,z])=>xy.map((k,i)=>k+x*u[i]+z*v[i])
 const clip=q=>Math.abs(polygonArea(rect(q.map(local),[-w,-d,w,front])))
 const hit=new Map()
 for(const o of n){
  let worst=0
  if(o.layer==='buildings'||o.layer==='water')worst=clip(o.rr[0])-o.rr.slice(1).reduce((s,q)=>s+clip(q),0)
  if(o.layer==='buildings')emitCityFacades(m,o,{context:true,detailed:true,shops:e.byBuilding.get(o.id)},q=>{
   const c=Math.cos(q.yaw||0),s=Math.sin(q.yaw||0)
   const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[q.x+u*q.w*c/2+v*q.d*s/2,q.z-u*q.w*s/2+v*q.d*c/2])
   worst=Math.max(worst,clip(ring))
  })
  if(o.layer==='roads'&&!(o.f.tunnel&&o.f.tunnel!=='no')&&!(Number(o.f.layer)<0)){
   for(const q of o.streetCorners??[])worst=Math.max(worst,clip(q))
   for(const path of new Set([o.rr[0],o.profile?.points||o.streetPath||o.rr[0]])){
    let prev
    walkRoadSections(path,o.width+.36,(_,l,r)=>{if(prev)worst=Math.max(worst,clip([prev[0],prev[1],r]),clip([prev[0],r,l]));prev=[l,r]})
   }
  }
  if(worst>1e-8)hit.set(o.id,worst)
 }
 return {i,t,W,u,v,xy,local,world,hit}
}
const midObstacles=['w593266493','w587695698:7311763783:5660094819','w593259600:5660094819:5660103222','w593266490']
const rejected=midObstacles.map((id,i)=>+side(i,.5,.77,.15).hit.get(id).toFixed(4))
assert.ok(rejected.every(x=>x>0))
const plan=side(3,offset)
assert.ok(offset*plan.W>3.6);assert.equal(plan.hit.size,0)
for(const y of [-depth,0])for(const x of [-half,half]){
 const q=plan.world([x,y])
 assert.ok(legs(p).every(([a,b])=>Math.sign(polygonArea(p))*cross(a,b,q)>=-1e-8))
}
for(const [o,r] of rendered){
 const q=r.map(plan.local)
 assert.ok(Math.abs(polygonArea(rect(q,[-half,-depth,half,front])))<1e-8,o.id)
 layers[o.layer]=Math.min(layers[o.layer],distance(q,safeBox))
}
assert.ok(layers.buildings>.15&&layers.roads>.39)
const road=findRoad(m,...plan.xy,{radius:38,paved:true,elevation:0})
assert.equal(road.road.id,midObstacles[2]);assert.equal(road.width,5.5)
assert.ok(dot(minus([road.x,road.z],plan.xy),plan.v)/road.dist<-.2)
const audit=JSON.parse(sample('block-audit.json'))
const overlap=keys.map(k=>Math.abs(polygonArea(rect(p,audit.tiles.find(t=>t.tile.join(',')===k).bounds))))
assert.ok(overlap[0]>40&&overlap[1]>50)
console.log(JSON.stringify({id,midObstacles,rejected,west:{edge:3,offset,xy:plan.xy,drawClearance:layers,roadSetback:road.dist-road.width*.5},blocks:Object.fromEntries(keys.map((k,i)=>[k,overlap[i]]))}))

const alternate=process.argv.find(s=>s.startsWith('--adapter='))
if(process.argv.includes('--installed')||process.argv.includes('--integrated')||alternate){
 const dense=await import(alternate?pathToFileURL(resolve(alternate.slice(10))):new URL('../site/architecture-dense-block.js',import.meta.url))
 const args={...opts,neighborParts:(q,emit)=>emitCityFacades(m,q,{context:true,detailed:true,shops:e.byBuilding.get(q.id)},emit)}
 const selected=dense.denseBlockPlan(m,b,args)
 assert.deepEqual([selected.edge,selected.t,selected.half,selected.depth,selected.window],[3,.32,1.48,.16,null])
 assert.deepEqual([selected.a,selected.b],[p[3],p[0]])
 assert.ok(length(minus([selected.x,selected.z],plan.xy))<1e-8)
 assert.equal(dense.inspectDenseWall(m,b,args,3,.5),null)
 const nearbyBlocker='w593266490'
 const fake=plan.world([0,1.84])
 assert.equal(dense.denseBlockPlan(m,b,{...args,neighborParts(q,emit){
  args.neighborParts(q,emit)
  if(q.id===nearbyBlocker)emit({x:fake[0],z:fake[1],w:.04,d:.04})
 }}),null)
 assert.equal(dense.denseBlockPlan(m,{...b,rr:[p.map(([x,z],j)=>[x+(j===0?.01:0),z])]},args),null)
 const emit=planner=>geometry({features:[b]},null,new Map(),null,null,planner)
 const receipts=[],old=emit(),after=emit((mesh,o)=>dense.denseBlockWalls(mesh,m,o,args,r=>receipts.push(r)))
 assert.deepEqual(receipts,[{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:2,openings:0,triangles:34}])
 assert.equal(after.main.i.length-old.main.i.length,96);assert.equal(after.main.v.length-old.main.v.length,792)
 assert.deepEqual(emit((mesh,o)=>dense.denseBlockWalls(mesh,m,o,{...args,context:false},()=>assert.fail('disabled panel'))),old)
 if(process.argv.includes('--integrated')){
  const integrated=[]
  assert.deepEqual(emit(cityInsetWalls(m,e.byBuilding,true,r=>integrated.push(r))),after)
  assert.deepEqual(integrated,receipts)
  assert.deepEqual(emit(cityInsetWalls(m,e.byBuilding,false,()=>assert.fail('targeted estimate in evidence-only mode'))),old)
 }
 const roof=m=>m.v.filter((_,i,v)=>v[i-i%11+9]===6)
 assert.deepEqual(roof(after.main),roof(old.main))
 assert.deepEqual(after.shadows,old.shadows);assert.deepEqual(after.props,old.props)
 let vertices=0
 for(let i=0;i<after.main.v.length;i+=11){
  const [x,y,Z]=after.main.v.slice(i,i+3),z=-Z
  const [u,v]=plan.local([x,z])
  if(v>-.17&&v<-.15){
   assert.ok(Math.abs(u)<=1.48)
   assert.ok(y>1.12&&y<2.67);vertices++
  }
  assert.ok(y>=0&&y<=9.3&&legs(p).every(([a,b])=>Math.sign(polygonArea(p))*cross(a,b,[x,z])>=-1e-7))
 }
 assert.equal(vertices,24)
 function seams(mesh){
  const out=new Map(),v=i=>mesh.v.slice(i*11,i*11+3).map(x=>Math.round(x*1e7)).join(',')
  for(let j=0;j<mesh.i.length;j+=3){
   const ids=mesh.i.slice(j,j+3),pos=ids.map(i=>mesh.v.slice(i*11,i*11+3)),a=minus(pos[1],pos[0]),b=minus(pos[2],pos[0])
   assert.ok(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-8)
   for(const [a,b] of legs(ids.map(v))){
    const k=[a,b].sort().join('|'),r=out.get(k)??[0,0];r[0]++;r[1]+=a<b?1:-1;out.set(k,r)
   }
  }
  return out
 }
 const before=seams(old.main),next=seams(after.main)
 for(const [k,v] of before)if(v[0]===1)assert.deepEqual(next.get(k),v)
 for(const [k,v] of next)if(!before.has(k))assert.deepEqual(v,[2,0],k)
}
