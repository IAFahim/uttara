import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {denseBlockTwinSpans} from '../site/data/dense-block-twin-spans.js'
import {denseBlockPlan,hasDenseBlockEstimate,inspectDenseWall} from '../site/architecture-dense-block.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {walkRoadSections} from '../site/road-junctions.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const assets=f=>readFileSync(new URL('../site/'+f,import.meta.url)),json=f=>JSON.parse(assets(f)),sha=b=>createHash('sha256').update(b).digest('hex')
const data=json('data/world.json'),street=indexStreetEvidence(json('data/street-evidence.json'),data),audit=json('data/block-audit.json')
const m=makeFeatures(data,cityProfile),pins=new Map(denseBlockTwinSpans.map(r=>[r[0],r]))
const scope=new Map([['-7,-2',['w1127330929',1]],['-7,-1',['w1127330929',2]],
 ['-9,12',['w502049453',1]],['-9,13',['w502049453',1]]])
const installed=process.argv.includes('--installed')
assert.equal(pins.size,2)
assert.equal(denseBlockTwinSpans.length,pins.size)
assert.ok(!pins.has('w1443463367'))
assert.equal(sha(JSON.stringify(denseBlockTwinSpans)), '98e6028339797bf2273adaa8a1a557815c441308be7b06f85c0c3e57bccff550')
for(const [f,h] of Object.entries({
 'data/world.json':'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc',
 'data/block-audit.json':'86fca86f6faabc43bb10a5bd7ddd7b919b162a3e2db320215951b88b66cea2a9',
 'data/street-evidence.json':'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c',
 'textures/base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
 'textures/emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
 'textures/attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'
}))assert.equal(sha(assets(f)),h,f)
function clip(r,d,v,s){
 const a=[]
 for(let j=0,i=r.length-1;j<r.length;i=j++){
  const p=r[i],q=r[j],x=(p[d]-v)*s,y=(q[d]-v)*s
  if((x<0)!==(y<0)){const t=x/(x-y),u=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];u[d]=v;a.push(u)}
  if(y>=0)a.push(q)
 }
 return a
}
function area(o,[x,z,X,Z]){
 return o.rr.reduce((v,p,i)=>v+(i?-1:1)*Math.abs(polygonArea(clip(clip(clip(clip(p,0,x,1),0,X,-1),1,z,1),1,Z,-1))),0)
}
const touch=(p,q)=>p[0]<=q[2]&&p[2]>=q[0]&&p[1]<=q[3]&&p[3]>=q[1]
const distinctBuildings=new Map()
for(const [cell,[id,total]] of scope){
 const bound=audit.tiles.find(x=>x.tile.join(',')===cell).bounds
 const features=m.groups.filter(g=>g.layer==='buildings'&&touch(g.b,bound)).flatMap(g=>g.features).filter(o=>touch(o.b,bound)&&area(o,bound)>1e-7)
 assert.equal(features.length,total,cell)
 assert.ok(features.some(n=>n.id===id),cell)
 for(const n of features)distinctBuildings.set(n.id,n)
}
const tileBuildings=[...distinctBuildings.values()]
assert.equal(tileBuildings.length,3)
const neighborParts=(n,put,detailed)=>emitCityFacades(m,n,{context:true,detailed,shops:street.byBuilding.get(n.id)},put)
const opt=o=>({context:true,priorParts:0,shops:street.byBuilding.get(o.id),neighborParts})
let oldRs=[],newRs=[]
const before=cityInsetWalls(m,street.byBuilding,true,r=>oldRs.push(r),id=>!pins.has(id))
const after=cityInsetWalls(m,street.byBuilding,true,r=>newRs.push(r))
const draw=(g,w)=>geometry(g,null,new Map(),null,null,w)
const packed=q=>28*q.v.length/11+q.i.length*2
const str=v=>v.map(p=>Math.round(p*1e6)).join(',')
const tris=(q,n=11)=>Array.from({length:q.i.length/3},(_,j)=>q.i.slice(j*3,j*3+3).map(i=>q.v.slice(i*11,i*11+n)))
const key=t=>t.map(str).sort().join('|')
const roof=q=>tris(q).filter(t=>t.every(p=>p[9]===6))
const rawPoly=(q)=>Array.from({length:q.i.length/3},(_,i)=>q.i.slice(i*3,i*3+3).map(j=>[q.v[j*11],-q.v[j*11+2]]))
const bbox=p=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))]
function separated(a,b){
 for(const r of [a,b])for(let i=0;i<r.length;i++){
  const p=r[i],q=r[(i+1)%r.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz)
  if(len<1e-9)continue
  const F=([x,z])=>((z-p[1])*dx-(x-p[0])*dz)/len,A=a.map(F),B=b.map(F)
  if(Math.min(...A)>Math.max(...B)+1e-8||Math.min(...B)>Math.max(...A)+1e-8)return true
 }
 return false
}
function paddedClear(o,s){
 const half=s.half+.28,at=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 const box=[at(-half,-.205),at(half,-.205),at(half,2.18),at(-half,2.18)],B=bbox(box)
 const limit=[B[0]-70,B[1]-70,B[2]+70,B[3]+70]
 for(const g of m.groups){
  if(!['buildings','roads','water','channels'].includes(g.layer)||!touch(g.b,limit))continue
  for(const a of g.features){
   if(a===o||!touch(a.b,limit))continue
   if(a.layer==='buildings'){
    if(!separated(box,a.rr[0]))return false
    for(const detailed of [false,true]){
     let failed=false
     neighborParts(a,q=>{
      const c=Math.cos(q.yaw??0),s=Math.sin(q.yaw??0)
      const footprint=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[q.x+i*q.w*c/2+j*q.d*s/2,q.z-i*q.w*s/2+j*q.d*c/2])
      if(!separated(box,footprint))failed=true
     },detailed)
     if(failed)return false
    }
   }else{
    if(rawPoly(draw({features:[a]}).main).some(p=>!separated(box,p)))return false
    if(a.layer==='roads'&&!(a.f.tunnel&&a.f.tunnel!=='no')&&!(Number(a.f.layer)<0)){
     for(const path of new Set([a.rr[0],a.profile?.points||a.streetPath||a.rr[0]])){
      let prev,failed=false
      walkRoadSections(path,a.width+.36,(_,l,r)=>{if(prev&&!separated(box,[prev[0],prev[1],r,l]))failed=true;prev=[l,r]})
      if(failed)return false
     }
    }
   }
  }
 }
 return true
}
const shapes=[],missOld=[],missNew=[]
let triangles=0,vertices=0,panels=0
for(const o of tileBuildings){
 oldRs=[];newRs=[]
 const g={features:[o]},pin=pins.get(o.id),opt0=opt(o),a=draw(g,before),b=draw(g,after)
 const modeled=neighborParts(o,()=>{},true).parts
 if(!modeled&&!oldRs.length&&!o.art.photoPlaced)missOld.push(o.id)
 if(!modeled&&!newRs.length&&!o.art.photoPlaced)missNew.push(o.id)
 if(!pin){assert.deepEqual(a,b,o.id);continue}
 assert.equal(oldRs.length,0)
 assert.equal(modeled,0)
 const [id,edge,t,kind,r]=pin,s=inspectDenseWall(m,o,opt0,edge,t)
 assert.equal(r,o.rr[0].flat().join(','))
 assert.ok(s&&kind===0&&!opt0.shops?.length)
 assert.ok(paddedClear(o,s),id+' additional 0.18 m view-band clearance')
 assert.deepEqual([edge,t],[id==='w502049453'?2:0,.5])
 const Pos=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 const L=s.half+.65,px=Pos(-L,-.65),py=Pos(L,-.65),q=Pos(-L,2.65),u=Pos(L,2.65)
 const field=[Math.min(px[0],py[0],q[0],u[0]),Math.min(px[1],py[1],q[1],u[1]),Math.max(px[0],py[0],q[0],u[0]),Math.max(px[1],py[1],q[1],u[1])]
 const hasP=p=>touch([p[0],p[1],p[0],p[1]],field)
 for(const a of street.poles)assert.ok(!hasP(a.pt),a.id)
 for(const a of street.lines)for(let j=1;j<a.pts.length;j++){
  const p=a.pts[j-1],q=a.pts[j]
  assert.ok(!touch([Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1])],field),a.id)
 }
 for(const a of [...data.landmarks,...(data.props??[]),...(data.trees??[])])if(a.pt||Number.isFinite(a.x+a.z))assert.ok(!hasP(a.pt??[a.x,a.z]),a.id)
 if(!installed){assert.equal(hasDenseBlockEstimate(id),false);continue}
 assert.deepEqual(denseBlockPlan(m,o,opt0),s)
 assert.equal(denseBlockPlan(m,o,{...opt0,priorParts:1}),null)
 const drift=o.rr[0].map(([x,z],i)=>i===0?[x+.02,z]:[x,z])
 assert.equal(denseBlockPlan(m,{...o,rr:[drift]},opt0),null)
 const w=newRs[0],pans=s.half>1.02?2:1
 assert.deepEqual(newRs,[{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:pans,openings:0,triangles:pans===2?34:18}])
 assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props);assert.deepEqual(roof(a.main),roof(b.main))
 const start=[s.a[0],s.min,-s.a[1]],end=[s.b[0],s.min,-s.b[1]]
 const A=[s.a[0],s.h,-s.a[1]],B=[s.b[0],s.h,-s.b[1]]
 const shape=tris(b.main),has=new Set(shape.map(key))
 const removed=tris(a.main).filter(t=>!has.has(key(t))).map(t=>key(t.map(v=>v.slice(0,3)))).sort()
 assert.deepEqual(removed,[key([start,end,B]),key([start,B,A])].sort(),id)
 const previous=new Set(tris(a.main).map(key))
 for(const t0 of shape.filter(t=>!previous.has(key(t))))for(const v of t0){
  const U=(v[0]-s.x)*s.ux+(-v[2]-s.z)*s.uz,D=(v[0]-s.x)*s.nx+(-v[2]-s.z)*s.nz
  assert.ok(U>=-s.u-1e-7&&U<=s.width-s.u+1e-7&&D>=-.160001&&D<=1e-7&&v[1]>=0&&v[1]<=s.h,id)
 }
 panels+=pans;triangles+=b.main.i.length/3-a.main.i.length/3;vertices+=(b.main.v.length-a.main.v.length)/11
 shapes.push(a.main.v.length)
}
assert.deepEqual(new Set(missOld),new Set(pins.keys()))
const o=m.registry.get('buildings:w502049453'),p=o.rr[0]
for(const edge of [0,1])assert.equal(inspectDenseWall(m,o,opt(o),edge,.5),null)
const road=m.registry.get('roads:w340140992:3473468312:6062712749'),sg=Math.sign(polygonArea(p))
assert.equal(road.width,12)
assert.equal(road.f.widthSource,'class-estimate')
const side=(a,b,q)=>sg*((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))
function overlap(poly){
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],q=[]
  for(let j=0;j<poly.length;j++){
   const A=poly[j],B=poly[(j+1)%poly.length],x=side(a,b,A),y=side(a,b,B)
   if((x<0)!==(y<0)){const t=x/(x-y);q.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t])}
   if(y>=0)q.push(B)
  }
  poly=q
 }
 return Math.abs(polygonArea(poly))
}
function segmentOverlap(a,b){
 let lo=0,hi=1
 for(let i=0;i<p.length;i++){
  const A=p[i],B=p[(i+1)%p.length],x=side(A,B,a),y=side(A,B,b)
  if(x<0&&y<0)return 0
  if((x<0)!==(y<0)){const t=x/(x-y);if(x<0)lo=Math.max(lo,t);else hi=Math.min(hi,t)}
 }
 return Math.max(0,hi-lo)*Math.hypot(b[0]-a[0],b[1]-a[1])
}
const centerline=road.rr[0].slice(1).reduce((a,x,i)=>a+segmentOverlap(road.rr[0][i],x),0)
const ribbon=rawPoly(draw({features:[road]}).main).reduce((a,q)=>a+overlap(q),0)
assert.equal(centerline,0)
assert.ok(Math.abs(ribbon-7.1141812996938825)<1e-7)
const plan=inspectDenseWall(m,o,opt(o),2,.5),L=plan.width/2,h=plan.half+.28
const rect=(l,d,r,u)=>[[l,d],[r,d],[r,u],[l,u]]
const criticalShapes=[rect(-plan.half,-.16,plan.half,-.16),rect(-L,-.1601,L,.0001),rect(-h,-.205,h,2.18),rect(-.01,1.63,.01,1.65)]
const limits=[[2.2006,2.0206],[1.8948,1.7148],[2.1381,1.9581],[4.0795,3.8995]]
const loc=([x,z])=>[(x-plan.x)*plan.ux+(z-plan.z)*plan.uz,(x-plan.x)*plan.nx+(z-plan.z)*plan.nz]
function margin(a,b){
 let best=-Infinity
 for(const r of [a,b])for(let j=0;j<r.length;j++){
  const p=r[j],q=r[(j+1)%r.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz)
  if(len<1e-9)continue
  const f=([x,z])=>((z-p[1])*dx-(x-p[0])*dz)/len,A=a.map(f),B=b.map(f)
  best=Math.max(best,Math.min(...A)-Math.max(...B),Math.min(...B)-Math.max(...A))
 }
 return best
}
const roadSets=[[],[]]
for(const g of m.groups.filter(g=>g.layer==='roads'))for(const n of g.features){
 if(n.b[0]>o.b[2]+70||n.b[2]<o.b[0]-70||n.b[1]>o.b[3]+70||n.b[3]<o.b[1]-70)continue
 roadSets[0].push(...rawPoly(draw({features:[n]}).main).map(r=>r.map(loc)))
 if(!(n.f.tunnel&&n.f.tunnel!=='no')&&!(+n.f.layer<0))for(const path of new Set([n.rr[0],n.profile?.points||n.streetPath||n.rr[0]])){
  let prev
  walkRoadSections(path,n.width+.36,(_,a,b)=>{if(prev)roadSets[1].push([prev[0],prev[1],b,a].map(loc));prev=[a,b]})
 }
}
for(const [i,v] of criticalShapes.entries())for(const [j,roads] of roadSets.entries()){
 assert.ok(roads.length>0)
 const gap=Math.min(...roads.map(r=>margin(v,r)))
 assert.ok(gap>limits[i][j]&&gap<limits[i][j]+.001,[i,j,gap])
}

if(installed){
 assert.deepEqual(missNew,[]);assert.equal(shapes.length,2);assert.equal(panels,4)
 assert.equal(triangles,64)
 const groups=m.groups.filter(g=>g.layer==='buildings'&&g.features.some(n=>pins.has(n.id)))
 let bytes=0
 for(const g of groups){
  const a=draw(g,before),b=draw(g,after)
  assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
  assert.ok(b.main.v.length/11<=65535)
  bytes+=packed(b.main)-packed(a.main)
 }
 assert.equal(bytes,vertices*28+triangles*6)

 console.log(JSON.stringify({before:0,after:2,total:2,unmodeled:missNew,panels,triangles,vertices,bytes,groups:groups.length}))
}else console.log('Both paired-cell source pins clear the existing opaque guard and padded strip.')
