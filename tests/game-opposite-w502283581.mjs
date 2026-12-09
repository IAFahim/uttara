import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures,buildingMeasures,polygonArea} from '../site/render-geometry.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {oppositeGameWallPlan,oppositeId} from '../site/architecture-game-opposite-w502283581.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const data=f=>JSON.parse(readFileSync(new URL('../site/data/'+f+'.json',import.meta.url))),W=data('world'),street=indexStreetEvidence(data('street-evidence'),W)
const M=makeFeatures(W,cityProfile,gameFootprintFor),o=M.registry.get('buildings:'+oppositeId),r=o.rr[0]
const opt={context:true,gameOnly:true,priorParts:0,streetEvidence:street,projected:(q,put)=>{
 for(const detailed of [false,true])emitCityFacades(M,q,{context:true,detailed,shops:street.byBuilding.get(q.id)},put)
}}
const p=oppositeGameWallPlan(M,o,opt)
assert.ok(p)
assert.equal(p.basis,'game-only-opposite-side-opaque-relief')
assert.deepEqual(p.eye,[821.7781209395155,-272.97275831004845])
assert.equal(p.edge,3);assert.equal(p.t,.5)
assert.equal(buildingMeasures(o).h,9.3)
assert.equal(oppositeGameWallPlan(M,o,{...opt,gameOnly:false}),null)
assert.equal(oppositeGameWallPlan(M,o,{...opt,context:false}),null)
assert.equal(oppositeGameWallPlan(M,o,{...opt,priorParts:1}),null)
assert.equal(oppositeGameWallPlan(M,o,{...opt,shops:[{id:'changed'}]}),null)
assert.equal(oppositeGameWallPlan(M,o,{...opt,streetEvidence:null}),null)
assert.equal(oppositeGameWallPlan(M,o,{...opt,streetEvidence:{...street,poles:[{pt:p.eye}]}}),null)
assert.equal(oppositeGameWallPlan(M,{...o,gameFootprintEstimate:{}},opt),null)
assert.equal(oppositeGameWallPlan(M,{...o,f:{...o.f,height:9.31}},opt),null)
assert.equal(oppositeGameWallPlan(M,{...o,f:{...o.f,name:'changed source'}},opt),null)
assert.equal(oppositeGameWallPlan(M,{...o,rr:[r.toReversed()]},opt),null)
assert.equal(oppositeGameWallPlan(M,{...o,f:{...o.f,osmId:'w123'}},opt),null)
assert.equal(oppositeGameWallPlan(M,{...o,rr:[r.map((v,i)=>i===0?[v[0]+.001,v[1]]:v)]},opt),null)
const fake={...o,id:'fake',rr:[[[821,-273.7],[822.8,-273.7],[822.8,-272.4],[821,-272.4]]],b:[821,-273.7,822.8,-272.4]}
assert.equal(oppositeGameWallPlan({...M,groups:[...M.groups,{layer:'buildings',b:fake.b,features:[fake]}]},o,opt),null)
const road=M.registry.get('roads:w496413368:4881225562:4881226373')
const changed={...M,groups:M.groups.map(g=>({...g,features:g.features.map(q=>q!==road?q:{...road,f:{...road.f,layer:1}})}))}
assert.equal(oppositeGameWallPlan(changed,o,opt),null)
assert.equal(emitCityFacades(M,o,{context:true,detailed:true},()=>{}).parts,0)
const receipts=[],draw=(enabled,cb)=>geometry({features:[o]},null,new Map(),null,null,cityInsetWalls(M,street.byBuilding,true,cb,true,enabled,street))
const canonical=draw(false,()=>assert.fail('must be absent from canonical mode')),game=draw(true,x=>receipts.push(x))
assert.deepEqual(canonical.shadows,game.shadows)
assert.deepEqual(canonical.props,game.props)
assert.equal(game.main.i.length-canonical.main.i.length,32*3)
assert.deepEqual(receipts,[{id:oppositeId,mode:'style-estimate',basis:'game-only-opposite-side-opaque-relief',panels:2,openings:0,triangles:34}])
const xyzkey=v=>v.slice(0,3).map(x=>Math.round(x*1e7)).join(',')
const triangles=m=>Array.from({length:m.i.length/3},(_,j)=>m.i.slice(3*j,3*j+3).map(i=>m.v.slice(i*11,i*11+11)))
const ts=triangles(canonical.main),post=triangles(game.main),all=new Set(post.map(t=>t.map(xyzkey).sort().join('|')))
const triangleKey=t=>t.map(xyzkey).sort().join('|')
const old=new Set(ts.map(triangleKey))
const A=[p.a[0],0,-p.a[1]],B=[p.b[0],0,-p.b[1]],C=[p.b[0],p.h,-p.b[1]],D=[p.a[0],p.h,-p.a[1]]
assert.deepEqual(ts.filter(t=>!all.has(triangleKey(t))).map(triangleKey).sort(),[triangleKey([A,B,C]),triangleKey([A,C,D])].sort())
const surf=post.filter(t=>!old.has(triangleKey(t))),keys=new Map(),outer=new Set()
const ek=(a,b)=>[xyzkey(a),xyzkey(b)].sort().join('|')
for(const [a,b] of [[A,B],[B,C],[C,D],[D,A]])outer.add(ek(a,b))
let planar=0
for(const t of surf){
 const q=[]
 for(let i=0;i<3;i++){
  const a=t[i],b=t[(i+1)%3],key=ek(a,b),z=keys.get(key)??[0,0]
  z[0]++;z[1]+=xyzkey(a)<xyzkey(b)?1:-1;keys.set(key,z)
  const u=(a[0]-p.x)*p.ux+(-a[2]-p.z)*p.uz,d=(a[0]-p.x)*p.nx+(-a[2]-p.z)*p.nz
  assert(u>=-p.u-1e-7&&u<=p.width-p.u+1e-7&&d>=-.16-1e-7&&d<=1e-7&&a[1]>=0&&a[1]<=9.3)
  q.push([u,a[1]])
 }
 planar+=Math.abs(polygonArea(q))
}
for(const [k,z] of keys)assert.deepEqual(outer.has(k)?z.slice(0,1):z,outer.has(k)?[1]:[2,0],k)
assert.ok([...outer].every(k=>keys.has(k)))
assert.ok(Math.abs(planar-p.width*p.h)<1e-6)
console.log('Exact one-ID game-only opposite-side reserve: clearance and mutation vetoes, canonical unchanged, 32 new triangles with original wall absent, intact exterior seams and no outside-footprint triangles.')
