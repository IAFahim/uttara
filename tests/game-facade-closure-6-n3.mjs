import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {game6N3Id,game6N3Basis,game6N3Pin} from '../site/architecture-game-6-n3.js'
import {denseBlockPlan,hasDenseBlockEstimate,inspectDenseWall} from '../site/architecture-dense-block.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const data=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const w=data('world'),a=data('block-audit'),e=indexStreetEvidence(data('street-evidence'),w)
const source=makeFeatures(w,cityProfile),game=makeFeatures(w,cityProfile,gameFootprintFor)
const canonical=source.registry.get('buildings:'+game6N3Id),o=game.registry.get('buildings:'+game6N3Id)
assert.equal(canonical.f,o.f)
assert.deepEqual(canonical.rr,o.rr)
assert.equal(o.gameFootprintEstimate,undefined)
assert.equal(gameFootprintFor(o.f),null)
const opt={context:true,gameOnly:true,priorParts:0,streetEvidence:e,neighborParts:(q,put,detailed)=>emitCityFacades(game,q,{context:true,detailed,shops:e.byBuilding.get(q.id)},put)}
const plan=denseBlockPlan(game,o,opt)
assert.ok(plan)
assert.equal(plan.basis,game6N3Basis)
assert.equal(plan.h,9.3)
assert.deepEqual([plan.edge,plan.t,plan.half,plan.depth],[6,.5,1.48,.16])
assert.equal(hasDenseBlockEstimate(o.id),false)
assert.equal(hasDenseBlockEstimate(o.id,true),true)
assert.equal(denseBlockPlan(game,o,{...opt,gameOnly:false}),null)
assert.equal(inspectDenseWall(game,o,opt,5,.5),null)
assert.equal(inspectDenseWall(game,o,opt,6,.51),null)
assert.equal(denseBlockPlan(game,o,{...opt,streetEvidence:{...e,poles:[{pt:[plan.x,plan.z]}]}}),null)
assert.equal(denseBlockPlan(game,o,{...opt,streetEvidence:null}),null)
assert.equal(game6N3Pin({...o,f:{...o.f,pts:o.f.pts.toReversed()}},opt),null)
assert.equal(game6N3Pin({...o,rr:[o.rr[0].map(([x,z],i)=>i?[x,z]:[x+.0001,z])]},opt),null)
const wet={layer:'water',rr:[[[plan.x-1,plan.z-1],[plan.x+1,plan.z-1],[plan.x+1,plan.z+1],[plan.x-1,plan.z+1]]],b:[plan.x-1,plan.z-1,plan.x+1,plan.z+1]}
assert.equal(denseBlockPlan({...game,groups:[...game.groups,{layer:'water',b:wet.b,features:[wet]}]},o,opt),null)
const draw=(m,f,enable,on)=>geometry({features:[f]},null,new Map(),null,null,cityInsetWalls(m,e.byBuilding,true,on,true,enable,e))
const rs=[],old=draw(source,canonical,false,()=>assert.fail('canonical façade must stay absent')),now=draw(game,o,true,t=>rs.push(t))
assert.deepEqual(now.shadows,old.shadows)
assert.deepEqual(now.props,old.props)
assert.equal(now.main.i.length-old.main.i.length,32*3)
assert.deepEqual(rs,[{id:game6N3Id,mode:'style-estimate',basis:game6N3Basis,panels:2,openings:0,triangles:34}])
const tris=m=>Array.from({length:m.i.length/3},(_,j)=>m.i.slice(j*3,j*3+3).map(i=>m.v.slice(i*11,i*11+11)))
const point=v=>v.slice(0,3).map(x=>Math.round(x*1e7)).join(',')
const key=t=>t.map(point).sort().join('|')
const T=tris(old.main),N=tris(now.main),raw=new Set(T.map(key)),decorated=new Set(N.map(key))
const [A,B,C,D]=[[plan.a[0],0,-plan.a[1]],[plan.b[0],0,-plan.b[1]],[plan.b[0],plan.h,-plan.b[1]],[plan.a[0],plan.h,-plan.a[1]]]
assert.deepEqual(T.filter(t=>!decorated.has(key(t))).map(key).sort(),[key([A,B,C]),key([A,C,D])].sort())
const ec=(a,b)=>[point(a),point(b)].sort().join('|'),exterior=new Set([[A,B],[B,C],[C,D],[D,A]].map(([a,b])=>ec(a,b))),edges=new Map()
let face=0
for(const q of N.filter(t=>!raw.has(key(t)))){
 const p=[]
 for(let i=0;i<3;i++){
  const a=q[i],b=q[(i+1)%3],k=ec(a,b),v=edges.get(k)??[0,0]
  v[0]++;v[1]+=point(a)<point(b)?1:-1;edges.set(k,v)
  const x=Math.fround(a[0])-plan.x,z=-Math.fround(a[2])-plan.z
  const u=x*plan.ux+z*plan.uz,d=x*plan.nx+z*plan.nz
  assert.ok(u>=-plan.u-.001&&u<=plan.width-plan.u+.001&&d>=-.161&&d<=.001&&a[1]>=0&&a[1]<=9.3)
  p.push([u,a[1]])
 }
 face+=Math.abs(polygonArea(p))
}
for(const [k,v] of edges)assert.deepEqual(exterior.has(k)?v.slice(0,1):v,exterior.has(k)?[1]:[2,0],k)
assert.ok([...exterior].every(k=>edges.has(k)))
assert.ok(Math.abs(face-plan.width*plan.h)<.002)
function bound(p,k,u,s){
 const out=[]
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[j],b=p[i],x=(a[k]-u)*s,y=(b[k]-u)*s
  if((x<0)!==(y<0)){const v=x/(x-y);out.push([a[0]+v*(b[0]-a[0]),a[1]+v*(b[1]-a[1])])}
  if(y>=0)out.push(b)
 }
 return out
}
const area=(o,[x,z,X,Z])=>o.rr.reduce((n,r,i)=>n+(i?-1:1)*Math.abs(polygonArea(bound(bound(bound(bound(r,0,x,1),0,X,-1),1,z,1),1,Z,-1))),0)
const blocks=a.tiles.filter(t=>t.tile[0]===6&&[-3,-2].includes(t.tile[1]))
const buildings=m=>m.groups.filter(r=>r.layer==='buildings').flatMap(r=>r.features)
const all=buildings(game),src=buildings(source)
for(const t of blocks){
 const candidates=m=>m.filter(o=>o.b[0]<=t.bounds[2]&&o.b[2]>=t.bounds[0]&&o.b[1]<=t.bounds[3]&&o.b[3]>=t.bounds[1]&&area(o,t.bounds)>1e-7)
 const prior=candidates(src),after=candidates(all),target=t.tile.join(',')==='6,-3'
 assert.deepEqual(after.map(o=>o.id).sort(),prior.map(o=>o.id).sort())
 assert.equal(prior.length,target?1:4)
 assert.ok(prior.some(x=>x.id===game6N3Id))
 const ledger=data('game-building-coverage').cells.find(r=>r.tile.join(',')===t.tile.join(','))
 assert.equal(ledger.intersects.modeledFacade,1)
 assert.equal(ledger.style,target?'READY':'BLOCKED: modeled facade missing')
}
console.log('Verified [6,-3] game-only 1/1, source 0/1; unchanged silhouette, 32 added opaque wall triangles, [6,-2] remains blocked.')
