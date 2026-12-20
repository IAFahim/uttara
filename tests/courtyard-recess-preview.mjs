import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,swatch} from '../site/render-geometry.js'
import {cityProfile,cityInsetWalls} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {appendSmuct} from '../site/landmarks/smuct.js'
import {makeSmallInsetPreview,frontageSeparated} from '../site/small-inset-preview.js'
const load=n=>JSON.parse(readFileSync(new URL('../site/data/'+n,import.meta.url)))
const world=load('world.json'),evidence=indexStreetEvidence(load('street-evidence.json'),world)
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const base=cityInsetWalls(model,evidence.byBuilding,true,undefined,true,true,evidence)
let hit
const preview=makeSmallInsetPreview(model,evidence.byBuilding,base,r=>hit=r)
const raw=(o,w)=>geometry({features:[o]},null,new Map(),null,appendSmuct,w)
const faces=(m,select)=>Array.from({length:m.i.length/3},(_,i)=>m.i.slice(3*i,3*i+3).map(k=>m.v.slice(k*11,k*11+11))).filter(select)
const p=model.registry.get('buildings:r7316191')
const old=raw(p,base),now=raw(p,preview)
assert.equal(hit?.mode,'courtyard-recess-estimate','exact mapped high-clearance court must receive detail')
assert.deepEqual([hit.id,hit.openings],['r7316191',2])
assert.deepEqual(old.shadows,now.shadows)
assert.deepEqual(faces(old.main,t=>t.every(v=>v[9]===6)),faces(now.main,t=>t.every(v=>v[9]===6)))
assert.deepEqual(faces(old.main,t=>t.every(v=>v[1]<=3.1&&v[6]===swatch('glass'))),faces(now.main,t=>t.every(v=>v[1]<=3.1&&v[6]===swatch('glass'))))
assert.ok(now.main.i.length>old.main.i.length)
for(const id of ['r6354179','r6572320','r7377702','r7377724']){
  const a=model.registry.get('buildings:'+id);hit=null
  assert.deepEqual(raw(a,preview),raw(a,base),id+' narrow, nonrectangular or multiple court must remain unchanged')
  assert.equal(hit,null)
}
const {courtyardRecessPlan}=await import('../site/courtyard-recess-preview.js')
const plan=courtyardRecessPlan(model,p,undefined,0,frontageSeparated)
assert.ok(plan)
const control=(building=p,shops=null,parts=0,m=model)=>courtyardRecessPlan(m,building,shops,parts,frontageSeparated)
for(const blocked of [control({...p,f:{...p.f,name:'no guess'}}),control({...p,gameFootprintEstimate:true}),control(p,[{}]),control(p,null,1)])assert.equal(blocked,null)
const filled={id:'obstruction',layer:'buildings',b:[-1e6,-1e6,1e6,1e6],rr:[p.rr[1]]}
const clogged=new Map(Array.from(model.grid,([k,a])=>[k,[...a,filled]]))
assert.equal(control(p,null,0,{...model,grid:clogged}),null)
const other=model.registry.get('buildings:r8930692')
hit=null;const otherOld=raw(other,base),otherNow=raw(other,preview)
assert.deepEqual([hit?.id,hit?.openings],['r8930692',2])
assert.deepEqual(faces(otherOld.main,t=>t.every(v=>v[9]===6)),faces(otherNow.main,t=>t.every(v=>v[9]===6)))
console.log('Two genuinely mapped courts received 4 upper recesses; stock, narrow, irregular, multi-void, filled, protected, ground, roof and shadows checked.')
