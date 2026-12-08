import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {priority2N1Irregular} from '../site/data/dense-block-2-n1-irregular.js'
import {eastNotchesBasis,hasEastNotchedEstimate,eastNotchedPlan} from '../site/architecture-east-notches.js'
import {inlandWallMesh,inlandWallPlan,writeInlandWall} from '../site/architecture-inland-bd.js'
import {hasDenseBlockEstimate} from '../site/architecture-dense-block.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {Mesh,geometry,makeFeatures,polygonArea,swatch} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=f=>readFileSync(new URL('../site/'+f,import.meta.url))
const json=f=>JSON.parse(read(f)),sha=b=>createHash('sha256').update(b).digest('hex')
const world=json('data/world.json'),e=indexStreetEvidence(json('data/street-evidence.json'),world),m=makeFeatures(world,cityProfile)
for(const [file,digest] of Object.entries({
 'data/world.json':'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc',
 'data/street-evidence.json':'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c',
 'textures/base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
 'textures/emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
 'textures/attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'
}))assert.equal(sha(read(file)),digest,file)
const installed=process.argv.includes('--installed')
assert.equal(Object.isFrozen(priority2N1Irregular),true)
const rejected=['w502553745','w504665382','w502257874']
for(const id of rejected)assert.ok(!hasEastNotchedEstimate(id)&&!hasDenseBlockEstimate(id),id)
const tested=[]
for(const [id,[edge,half,outline]] of priority2N1Irregular){
const [B,R,W]=id==='w502062517'?[3.49,45.28,218.10]:[1.95,28.64,Infinity]
const span=half*2
const o=m.registry.get('buildings:'+id),ring=o.rr[0],shops=e.byBuilding.get(o.id)
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
assert.equal(ring.length*2,outline.split(',').length)
assert.equal(ring.flat().join(','),outline)
assert.equal(o.f.pts.flat().join(','),outline)
assert.equal(hasEastNotchedEstimate(id),true)
const turns=ring.map((p,i)=>Math.sign(cross(p,ring[(i+1)%ring.length],ring[(i+2)%ring.length])))
assert.ok(turns.includes(1)||turns.includes(-1))
assert.ok(!shops?.length)
const projected=(n,put)=>{for(const detailed of [false,true])emitCityFacades(m,n,{context:true,shops:e.byBuilding.get(n.id),detailed},put)}
const opts={context:true,shops,priorParts:0,projected}
projected(o,()=>assert.fail('preceding projected portion'))
const p=eastNotchedPlan(m,o,opts)
assert.ok(p&&!inlandWallPlan(m,o,opts)&&!hasDenseBlockEstimate(o.id))
assert.equal(p.basis,eastNotchesBasis)
assert.equal(p.a,ring[edge]);assert.equal(p.b,ring[(edge+1)%ring.length])
assert.ok(Math.abs(p.r-p.l-span)<1e-8)
assert.ok(Math.abs((p.r+p.l)/2-p.width/2)<1e-8)
assert.equal(p.depth,.16);assert.equal(p.air,2.18)
assert.ok(p.margins.road>R&&p.margins.building>B)
assert.ok(Number.isFinite(W)?p.margins.water>W:p.margins.water===Infinity)

const worldAt=(u,d)=>[p.a[0]+u*p.ux+d*p.nx,p.a[1]+u*p.uz+d*p.nz]
const local=([x,z])=>[(x-p.a[0])*p.ux+(z-p.a[1])*p.uz,(x-p.a[0])*p.nx+(z-p.a[1])*p.nz]
const within=(q,{left=p.l-.70,right=p.r+.70,behind=-.70,front=p.air+.70}={})=>q[0]>=left&&q[0]<=right&&q[1]>=behind&&q[1]<=front
const boundsTouch=(points,d=.70)=>{
 const u=points.map(x=>x[0]),z=points.map(x=>x[1])
 return Math.min(...u)<=p.r+d&&Math.max(...u)>=p.l-d&&Math.min(...z)<=p.air+d&&Math.max(...z)>=-d
}
for(const row of e.poles)assert.ok(!within(local(row.pt)),row.id)
for(const row of e.lines)for(let i=1;i<row.pts.length;i++)assert.ok(!boundsTouch(row.pts.slice(i-1,i+1).map(local)),row.id)
for(const f of [...world.landmarks,...(world.trees??[]),...(world.props??[])])if(f.pt||Number.isFinite(f.x+f.z))assert.ok(!within(local(f.pt??[f.x,f.z])),f.id)
const center=(p.l+p.r)/2,insert=worldAt(center,1.4)
const fakeR=[[center-.22,1.1],[center+.22,1.1],[center+.22,1.7],[center-.22,1.7]].map(([u,d])=>worldAt(u,d))
const box=[insert[0]-.5,insert[1]-.5,insert[0]+.5,insert[1]+.5]
const fake={layer:'buildings',id:'guard-tower',f:{height:3},rr:[fakeR],b:box,area:.25}
const groups=(layer,features)=>[...m.groups,{layer,b:box,features}]
assert.equal(eastNotchedPlan({...m,groups:groups('buildings',[fake])},o,{...opts,projected(n,put){if(n!==fake)projected(n,put)}}),undefined)
const road={layer:'roads',id:'guard-road',width:1.6,f:{},rr:[[worldAt(center-2,1.4),worldAt(center+2,1.4)]],b:box}
assert.equal(eastNotchedPlan({...m,groups:groups('roads',[road])},o,opts),undefined)
const water={layer:'water',b:box,features:[{layer:'water',id:'guard-flood',rr:[fakeR],b:box}]}
assert.equal(eastNotchedPlan({...m,groups:[...m.groups,water]},o,opts),undefined)
assert.equal(eastNotchedPlan(m,o,{...opts,projected(n,put){put({x:insert[0],z:insert[1],y:4,w:1,h:1,d:1})}}),undefined)
assert.equal(eastNotchedPlan(m,o,{...opts,projected(n,put){put({x:insert[0],z:insert[1],y:4,w:1,h:1,d:NaN})}}),undefined)
for(const no of [{context:false},{priorParts:1},{shops:[{}]},{projected:null}])assert.equal(eastNotchedPlan(m,o,{...opts,...no}),undefined)
for(const no of [{id:'w502253561'},{name:'Unknown'},{osmId:'w502253561'},{heightSource:'levels-estimate'},{heightReview:true},{type:'school'},
 {pts:o.f.pts.map((q,i)=>i===4?[q[0]+.1,q[1]]:q)}])assert.equal(eastNotchedPlan(m,{...o,f:{...o.f,...no}},opts),undefined)
assert.equal(eastNotchedPlan(m,{...o,rr:[ring.slice(0,4)]},opts),undefined)
assert.equal(eastNotchedPlan(m,{...o,rr:[ring.toReversed()]},opts),undefined)
assert.equal(eastNotchedPlan(m,{...o,rr:[[...ring.slice(1),ring[0]]]},opts),undefined)
for(const shape of [undefined,null,{0:ring,length:1},{},[],[null],[[]],[[0,1,2]],[[[1,2,3],...ring.slice(1)]],[[[NaN,0],...ring.slice(1)]],[[[String(ring[0][0]),ring[0][1]],...ring.slice(1)]],[ring,ring]]){
 assert.doesNotThrow(()=>assert.equal(eastNotchedPlan(m,{...o,rr:shape},opts),undefined))
 assert.doesNotThrow(()=>assert.equal(eastNotchedPlan(m,{...o,f:{...o.f,pts:shape}},opts),undefined))
}
assert.doesNotThrow(()=>assert.equal(eastNotchedPlan(m,{...o,f:null},opts),undefined))
assert.doesNotThrow(()=>assert.equal(eastNotchedPlan(null,o,opts),undefined))
for(const badModel of [{groups:null},{groups:{}},{groups:2}])assert.doesNotThrow(()=>assert.equal(eastNotchedPlan(badModel,o,opts),undefined))
for(const other of [...rejected,'w142010123'])assert.doesNotThrow(()=>assert.equal(eastNotchedPlan(m,{...o,id:other,f:{...o.f,osmId:other,id:other}},opts),undefined))
for(const hidden of [{reference:{}},{photoPlaced:true},{retailBuilding:true}])assert.equal(eastNotchedPlan(m,{...o,art:{...o.art,...hidden}},opts),undefined)
const exactIndependent=(u,d)=>[p.a[0]+u*p.ux+d*p.nx,p.a[1]+u*p.uz+d*p.nz]
for(const d of [-.205,-.16,-.09,-.02,0])for(let i=0;i<=100;i++)assert.ok(contains(exactIndependent(p.l-.28+(span+.56)*i/100,d)))


const key=t=>t.map(x=>Math.round(1e6*x)).join(',')
const tKey=t=>t.map(key).sort().join('|')
const eKey=(a,b)=>[key(a),key(b)].sort().join('|')
const tri=(mesh,n=3)=>Array.from({length:mesh.i.length/3},(_,j)=>mesh.i.slice(j*3,j*3+3).map(i=>mesh.v.slice(i*11,i*11+n)))
const stored=([x,z],y)=>[x,y,-z]
const corners=[stored(p.a,p.min),stored(p.b,p.min),stored(p.b,p.h),stored(p.a,p.h)]
const edges=new Set(corners.map((q,i)=>eKey(q,corners[(i+1)%4])))
const mesh=new Mesh(),counts=new Map()
writeInlandWall(mesh,p,swatch('concrete'))
assert.equal(mesh.i.length/3,50);assert.equal(mesh.v.length/11,112)
assert.ok(!mesh.v.some((v,i)=>i%11===6&&v===swatch('glass')))
function contains([x,z]){
 let inside=false
 for(let j=0;j<ring.length;j++){
  const a=ring[j],b=ring[(j+1)%ring.length]
  if(Math.abs(cross(a,b,[x,z]))<1e-7&&x>=Math.min(a[0],b[0])-1e-8&&x<=Math.max(a[0],b[0])+1e-8&&
     z>=Math.min(a[1],b[1])-1e-8&&z<=Math.max(a[1],b[1])+1e-8)return true
  if((a[1]>z)!==(b[1]>z)&&x<a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]))inside=!inside
 }
 return inside
}
const tris=tri(mesh)
assert.equal(new Set(tris.map(tKey)).size,tris.length)
for(const t of tris){
 const verts=t.map(([x,y,z])=>{const [u,d]=local([x,-z]);return [u,y,d]})
 for(const [u,y,d] of verts)assert.ok(u>=-1e-9&&u<=p.width+1e-9&&y>=0&&y<=p.h&&d>=-.16000001&&d<=1e-8)
 const [a,b,c]=t,ab=b.map((v,i)=>v-a[i]),ac=c.map((v,i)=>v-a[i])
 assert.ok(Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[0]*ac[2]-ab[2]*ac[0],ab[0]*ac[1]-ab[1]*ac[0])>1e-8)
 for(let i=0;i<=16;i++)for(let j=0;i+j<=16;j++){
  const mix=k=>(a[k]*(16-i-j)+b[k]*i+c[k]*j)/16
  assert.ok(contains([mix(0),-mix(2)]),[mix(0),-mix(2)])
 }
 for(let i=0;i<3;i++){
  const A=t[i],B=t[(i+1)%3],k=eKey(A,B),[n,dir]=counts.get(k)??[0,0]
  counts.set(k,[n+1,dir+(key(A)<key(B)?1:-1)])
 }
}
for(const [k,[n,dir]] of counts)if(edges.delete(k))assert.equal(n,1)
else assert.deepEqual([n,dir],[2,0],k)
assert.equal(edges.size,0)

const localTris=tris.map(t=>t.map(([x,y,z])=>[local([x,-z])[0],y,local([x,-z])[1]]))
for(const y of [1.95,5.05,8.15])for(const u of [p.l+1,center,p.r-1]){
 const depths=localTris.flatMap(([a,b,c])=>{
  const x=b[0]-a[0],w=c[0]-a[0],z=b[1]-a[1],v=c[1]-a[1],det=x*v-z*w
  if(Math.abs(det)<1e-8)return []
  const k=((u-a[0])*v-(y-a[1])*w)/det,h=(x*(y-a[1])-z*(u-a[0]))/det
  return k>=-1e-8&&h>=-1e-8&&k+h<=1+1e-8?[a[2]+k*(b[2]-a[2])+h*(c[2]-a[2])]:[]
 })
 assert.ok(depths.length>0&&depths.every(v=>Math.abs(v+.16)<1e-8),[u,y,depths])
}
const draw=(g,w)=>geometry(g,null,new Map(),null,null,w),one={features:[o]},receipt=[]
const existing=cityInsetWalls(m,e.byBuilding,true),without=cityInsetWalls(m,e.byBuilding,true,undefined,ownerId=>ownerId!==id)
const next=(mesh,b)=>b===o?inlandWallMesh(mesh,p,r=>receipt.push(r)):without(mesh,b),expected=draw(one,next),base=draw(one)
assert.deepEqual(receipt,[{id:o.id,mode:'style-estimate',basis:eastNotchesBasis,openings:0,recessedPanels:3,triangles:50}])
const vertices=new Set(tri(expected.main,11).map(tKey))
const removed=tri(base.main,11).filter(t=>!vertices.has(tKey(t))).map(t=>tKey(t.map(v=>v.slice(0,3)))).sort()
assert.deepEqual(removed,[tKey(corners.slice(0,3)),tKey([corners[0],corners[2],corners[3]])].sort())
assert.deepEqual(draw(one,existing),installed?expected:base)
assert.deepEqual(expected.shadows,base.shadows);assert.deepEqual(expected.props,base.props)
const chunk=m.groups.find(g=>g.features.includes(o)),c0=draw(chunk,without),c1=draw(chunk,next),packed=x=>x.v.length/11*28+x.i.length*2
assert.deepEqual(c0.shadows,c1.shadows);assert.deepEqual(c0.props,c1.props)
assert.equal(packed(c1.main)-packed(c0.main),3312);assert.ok(c1.main.v.length/11<65536)
assert.equal(c1.main.i.length/3-c0.main.i.length/3,48)
const ydist=tri(expected.main,11).filter(t=>t.every(v=>v[9]===6))
assert.deepEqual(ydist,tri(base.main,11).filter(t=>t.every(v=>v[9]===6)))
let waterTriangles=0,nearest=Infinity
for(const g of m.groups.filter(g=>g.layer==='water'||g.layer==='channels'))for(const n of g.features){
 if(n.b[0]>p.b[0]+150||n.b[2]<p.a[0]-150||n.b[1]>p.a[1]+150||n.b[3]<p.b[1]-150)continue
 for(const t of tri(draw({features:[n]}).main)){
  const q=t.map(([x,,z])=>local([x,-z])),U=q.map(v=>v[0]),D=q.map(v=>v[1])
  const u=Math.max(p.l-Math.max(...U),Math.min(...U)-p.r,0)
  const d=Math.max(-.205-Math.max(...D),Math.min(...D)-p.air,0)
  nearest=Math.min(nearest,Math.hypot(u,d));waterTriangles++
 }
}
assert.ok(nearest>20,nearest)
tested.push({id:o.id,basis:p.basis,sourceWidth:p.width,margins:p.margins,waterTriangles,independentWaterDistanceBound:nearest,mainBytes:3312,triangles:48})
}
console.log(JSON.stringify(tested))
