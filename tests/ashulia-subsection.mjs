import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {Mesh,geometry,makeFeatures,findRoad,swatch} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {insetFront} from '../site/architecture-inset-bd.js'
import {ashuliaSubsectionId as id,ashuliaSubsectionPlan,ashuliaSubsectionWall,writeAshuliaSubsection} from '../site/architecture-ashulia-subsection.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {appendSmuct} from '../site/landmarks/smuct.js'

const json=f=>JSON.parse(readFileSync(new URL('../site/data/'+f,import.meta.url)))
const w=json('world.json'),m=makeFeatures(w,cityProfile),e=indexStreetEvidence(json('street-evidence.json'),w)
const o=m.registry.get('buildings:'+id),op=n=>({context:true,shops:e.byBuilding.get(n.id),detailed:true})
const projected=(n,put)=>emitCityFacades(m,n,op(n),put),priorParts=projected(o,()=>assert.fail('old facade')).parts
assert.equal(priorParts,0)
const opts={...op(o),priorParts,projected},p=ashuliaSubsectionPlan(m,o,opts)
assert.ok(p);assert.ok(Math.abs(p.center-p.width/2+.8)<1e-9)
assert.equal(insetFront(m,o,opts),null)
assert.equal(p.r-p.l,2.34);assert.equal(p.depth,.22);assert.equal(p.h,9.3)
for(const off of [{context:false},{projected:undefined},{priorParts:1},{shops:[{}]},{projected:(n,emit)=>emit({y:4,x:NaN})}])
 assert.equal(ashuliaSubsectionPlan(m,o,{...opts,...off}),undefined)
assert.equal(ashuliaSubsectionPlan(m,{...o,f:{...o.f,name:'Wrong'}},opts),undefined)
const at=(u,d)=>[p.a[0]+p.ux*u+p.nx*d,p.a[1]+p.uz*u+p.nz*d]
const local=([x,z])=>[(x-p.a[0])*p.ux+(z-p.a[1])*p.uz,(x-p.a[0])*p.nx+(z-p.a[1])*p.nz]
const [px,pz]=at(3.7,1.2),[qx,qz]=at(p.center,-.20)
const withObstacle=(p0)=>({...opts,projected:(n,emit)=>{projected(n,emit);emit(p0)}})
assert.equal(ashuliaSubsectionPlan(m,o,withObstacle({x:px,z:pz,y:5,w:14,d:.5,h:10})),undefined)
assert.equal(ashuliaSubsectionPlan(m,o,withObstacle({x:qx,z:qz,y:5,w:1,d:.12,h:5,yaw:Math.atan2(p.nx,p.nz)})),undefined)
assert.deepEqual(ashuliaSubsectionPlan(m,o,withObstacle({x:px,z:pz,y:30,w:14,d:.5,h:1})),p)
const segs=r=>r.map((v,i)=>[r[(i+1)%r.length],v])
function gap(a,b){
 const contains=([x,y],r)=>r.reduce((inside,[a,b],i)=>{const [c,d]=r[(i+1)%r.length];return (b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b)?!inside:inside},false)
 assert.ok(!a.some(v=>contains(v,b))&&!b.some(v=>contains(v,a)),'contained polygons')
 function span(p0,p1,x){
  const [u,v]=p1.map((t,i)=>t-p0[i]),[s,t]=x.map((t,i)=>t-p0[i]),clamp=Math.min(1,Math.max(0,(u*s+v*t)/(u*u+v*v)))
  return Math.hypot(s-u*clamp,t-v*clamp)
 }
 let d=Infinity
 const side=([x,y],[X,Y],[u,v])=>(X-x)*(v-y)-(Y-y)*(u-x)
 for(const [a0,a1] of segs(a))for(const [b0,b1] of segs(b)){
  assert.ok(side(a0,a1,b0)*side(a0,a1,b1)>0||side(b0,b1,a0)*side(b0,b1,a1)>0)
  d=Math.min(d,span(a0,a1,b0),span(a0,a1,b1),span(b0,b1,a0),span(b0,b1,a1))
 }
 return d
}
const blocker=m.registry.get('buildings:w593240036'),neighborGap=gap(p.sight,blocker.rr[0].map(local))
assert.ok(neighborGap>.18,neighborGap)
let closestDetail=Infinity,nDetails=0
const overlaps=b=>b[0]<-4035&&b[2]>-4100&&b[1]<3310&&b[3]>3235
for(const group of m.groups)if(group.layer==='buildings'&&overlaps(group.b)){
 for(const n of group.features)if(n!==o&&overlaps(n.b)){
  projected(n,q=>{
   const C=Math.cos(q.yaw??0),S=Math.sin(q.yaw??0),r=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
    const u=i*q.w/2,d=j*q.d/2;return local([q.x+u*C+d*S,q.z-u*S+d*C])
   })
   nDetails++;closestDetail=Math.min(closestDetail,gap(p.sight,r))
  })
 }
}
assert.ok(nDetails>0&&closestDetail>.18,closestDetail)
const mesh=new Mesh();assert.equal(writeAshuliaSubsection(mesh,p),3)
assert.deepEqual([mesh.v.length/11,mesh.i.length/3],[112,50])
const coord=(x,i)=>x.v.slice(i*11,i*11+3),tris=x=>Array.from({length:x.i.length/3},(_,i)=>x.i.slice(i*3,i*3+3).map(v=>coord(x,v)))
const vkey=v=>v.map(x=>Math.round(x*1e6)).join(','),fkey=t=>t.map(vkey).sort().join('|')
const T=tris(mesh),edge=(a,b)=>[vkey(a),vkey(b)].sort().join('|'),seams=new Map()
assert.equal(new Set(T.map(fkey)).size,50)
for(const tr of T){
 for(const [x,y,nz] of tr){
  const [u,d]=local([x,-nz]);assert.ok(d<=1e-9&&d>=-.22-1e-9&&u>=-1e-9&&u<=p.width+1e-9&&y>=0&&y<=9.3)
 }
 for(const [a,b] of segs(tr)){
  const k=edge(a,b),d=seams.get(k)??[0,0];seams.set(k,[d[0]+1,d[1]+(vkey(a)<vkey(b)?1:-1)])
 }
}
const [[ax,az],[bx,bz]]=[p.a,p.b],outer=[[ax,0,-az],[bx,0,-bz],[bx,p.h,-bz],[ax,p.h,-az]],border=new Set(segs(outer).map(([a,b])=>edge(a,b)))
for(const [k,[n,b]] of seams)if(border.delete(k))assert.equal(n,1);else assert.deepEqual([n,b],[2,0],k)
assert.equal(border.size,0)
const inPlane=([x,y,nz])=>{const [u,d]=local([x,-nz]);return [u,y,d]}
for(const y of [1.61,4.71,7.81]){
 const hits=T.flatMap((r,i)=>{
  const [A,B,C]=r.map(inPlane),X=B[0]-A[0],Y=B[1]-A[1],U=C[0]-A[0],V=C[1]-A[1],d=X*V-Y*U
  if(Math.abs(d)<1e-9)return []
  const z=p.center+.045-A[0],q=y-A[1],s=(z*V-q*U)/d,t=(X*q-Y*z)/d
  return s>=0&&t>=0&&s+t<=1?[[A[2]+s*(B[2]-A[2])+t*(C[2]-A[2]),mesh.v[mesh.i[i*3]*11+6]]]:[]
 })
 assert.ok(hits.length&&hits.every(([d,m])=>Math.abs(d+.22)<1e-9&&m===swatch('glass')))
}
const draw=(g,d)=>geometry(g,null,new Map(),null,appendSmuct,d),g={features:[o]},r=[]
const old=draw(g),fresh=draw(g,(mesh)=>ashuliaSubsectionWall(mesh,p,v=>r.push(v)))
const receipt={id,mode:'style-estimate',basis:'mapped-offset-side-estimate',openings:3,triangles:50}
assert.deepEqual(r,[receipt])
const kept=new Set(tris(fresh.main).map(fkey)),removed=tris(old.main).map(fkey).filter(x=>!kept.has(x)).sort()
assert.deepEqual(removed,[fkey(outer.slice(0,3)),fkey([outer[0],outer[2],outer[3]])].sort())
assert.deepEqual(fresh.shadows,old.shadows);assert.deepEqual(fresh.props,old.props)
const roof=m=>m.v.filter((_,i,a)=>a[i-i%11+9]===6)
assert.deepEqual(roof(fresh.main),roof(old.main))
if(process.argv.includes('--installed')){
 const v=[]
 assert.deepEqual(draw(g,cityInsetWalls(m,e.byBuilding,true,x=>v.push(x))),fresh);assert.deepEqual(v,[receipt])
 assert.deepEqual(draw(g,cityInsetWalls(m,e.byBuilding,false,()=>assert.fail('evidence-only'))),old)
}
const v=m.groups.find(q=>q.features.includes(o)),fallback=cityInsetWalls(m,e.byBuilding,true)
const a0=draw(v,(mesh,n)=>n===o?mesh:fallback(mesh,n)),b0=draw(v,(mesh,n)=>n===o?ashuliaSubsectionWall(mesh,p):fallback(mesh,n))
const bytes=m=>m.v.length/11*28+m.i.length*2
assert.ok(b0.main.v.length/11<=65535)
assert.equal(bytes(b0.main)-bytes(a0.main),3312)
assert.deepEqual(b0.shadows,a0.shadows);assert.deepEqual(b0.props,a0.props)
const lane=findRoad(m,...at(p.center,0),{radius:38,paved:true,elevation:0})
assert.ok(lane.dist>25&&lane.dist<26)
assert.ok(w.roads.some(r=>r.id===p.road))
const flags=process.argv.indexOf('--ledger')
if(flags>=0){
 const fixture=JSON.parse(readFileSync(new URL('./ashulia-subsection-v16.json',import.meta.url))),ledger=JSON.parse(readFileSync(process.argv[flags+1]))
 const after=structuredClone(fixture.row)
 for(const kind of ['intersects','anchored']){after[kind].modeledParapetOnly--;after[kind].modeledFacade++}
 after.style='READY';delete after.examples.modeledParapetOnly;after.examples.modeledFacade=id
 assert.deepEqual(ledger.cells.find(r=>r.tile.join(',')==='-16,12'),after)
 const before=ledger.cells.map(r=>r.tile.join(',')==='-16,12'?fixture.row:r)
 assert.equal(createHash('sha256').update(JSON.stringify(before)).digest('hex'),fixture.cellsSha256)
 const s=structuredClone(fixture.summary)
 for(const [k,v] of [['styleReadyCells',1],['insetBuildings',1],['insetOpenings',3],['mainTriangles',48],['withFacade',1],['withEstimatedFacade',1]])s[k]+=v
 s.classes.modeledFacade++;s.classes.modeledParapetOnly--
 assert.deepEqual(ledger.summary,s)
}
console.log(JSON.stringify({id,center:p.center,fromOldCenter:p.center-p.width/2,neighborGap,closestDetail,nDetails,roadDist:lane.dist,bytes:3312}))
