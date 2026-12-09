import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {geometry,makeFeatures,buildingMeasures} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {gameSingleId,gameSingleBasis,singleGameWallPlan} from '../site/architecture-game-w499025852.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const read=f=>JSON.parse(readFileSync(new URL('../site/data/'+f,import.meta.url)))
const w=read('world.json'),e=indexStreetEvidence(read('street-evidence.json'),w)
const m=makeFeatures(w,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const o=m.registry.get('buildings:'+gameSingleId),raw=w.buildings.find(f=>f.id===gameSingleId)
assert.equal(o.f,raw);assert.deepEqual(o.rr,[raw.pts]);assert.equal(raw.pts.length,12)
assert.equal(gameFootprintFor(raw),null)
const neighborParts=(p,put,detailed)=>emitCityFacades(m,p,{context:true,shops:e.byBuilding.get(p.id),detailed},put)
const opt={gameOnly:true,context:true,priorParts:0,shops:e.byBuilding.get(o.id),neighborParts,streetEvidence:e}
const q=singleGameWallPlan(m,o,opt)
assert(q&&q.basis===gameSingleBasis&&!q.window);assert.deepEqual([q.edge,q.t,q.half,q.depth],[0,.5,1.48,.16])
assert.deepEqual(buildingMeasures(o),{min:0,h:9.3,levels:3,floor:3.1})
for(const delta of [{gameOnly:false},{context:false},{priorParts:1},{shops:[{id:'unverified'}]},{neighborParts:null},{streetEvidence:null}])
 assert.equal(singleGameWallPlan(m,o,{...opt,...delta}),null)
for(const rr of [null,{},[],{length:1,0:o.rr[0]},[o.rr[0].slice().reverse()],[o.rr[0].slice(1)]])
 assert.equal(singleGameWallPlan(m,{...o,rr},opt),null)
for(const d of [{height:9.4},{type:'retail'},{name:'not source'},{pts:raw.pts.toReversed()}])
 assert.equal(singleGameWallPlan(m,{...o,f:{...raw,...d}},opt),null)
const where=[q.x,q.z]
assert.equal(singleGameWallPlan(m,o,{...opt,streetEvidence:{...e,poles:[{pt:where}]}}),null)
assert.equal(singleGameWallPlan(m,o,{...opt,streetEvidence:{...e,lines:[{pts:[where,[q.x+.1,q.z+.1]]}]}}),null)
const test=(flag,targeted=true)=>{
 let rec
 const mesh=geometry({features:[o]},null,new Map(),null,null,cityInsetWalls(m,e.byBuilding,true,x=>{assert(!rec);rec=x},targeted,flag,e))
 return {rec,mesh}
}
const a=test(false),b=test(true),c=test(true,()=>false)
assert(!a.rec&&!c.rec)
assert.equal(b.rec.id,o.id);assert.equal(b.rec.mode,'style-estimate');assert.equal(b.rec.basis,gameSingleBasis)
assert.deepEqual([b.rec.panels,b.rec.openings],[2,0])
assert.deepEqual([a.mesh.main.i.length/3,b.mesh.main.i.length/3],[34,66])
assert.deepEqual(c.mesh,a.mesh);assert.deepEqual(b.mesh.shadows,a.mesh.shadows);assert.deepEqual(b.mesh.props,a.mesh.props)
const exact={id:o.id,tile:[-7,-10],originalRetention:1,gameOnly:true,readyRenderedGameOwnerCount:1,canonicalRenderedOwnerCount:0,panels:2,triangles:32,openings:0,eye:q.eye}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(exact,null,2)+'\n')
console.log('1 exact game-only facade; 100% original mapped geometry, two closed recesses; wrong source/label/utility fail closed')
