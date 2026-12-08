import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {cityProfile,cityInsetWalls,emitCityFacades,prepareCityInset} from '../site/city-building.js'
import {candidateSparseBay} from '../site/architecture-sparse-cells.js'
import {hasInsetPilot} from '../site/architecture-inset-bd.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=f=>JSON.parse(readFileSync(new URL('../site/data/'+f,import.meta.url)))
const world=read('world.json'),m=makeFeatures(world,cityProfile),ev=indexStreetEvidence(read('street-evidence.json'),world)
const id='w988076685',excluded='w988076683',road='w1387959664:12848432164:12848432163'
const o=m.registry.get('buildings:'+id),b=m.registry.get('buildings:'+excluded)
const opts=o=>({context:true,shops:ev.byBuilding.get(o.id),detailed:true})
assert.equal(emitCityFacades(m,o,opts(o),()=>assert.fail('pre-existing projected façade')).parts,0)
assert.ok(hasInsetPilot(id));assert.ok(!hasInsetPilot(excluded))
assert.ok(b.area>480);assert.equal(candidateSparseBay(m,b,opts(b),[0,.5,road]),undefined)
assert.equal(prepareCityInset(m,b,opts(b)),undefined)
const plan=prepareCityInset(m,o,opts(o));assert.ok(plan);assert.equal(plan.edge,3)
assert.equal(plan.road,road);assert.equal(plan.depth,.22);assert.equal(plan.levels,3)
const group={features:[o]},args=[group,null,new Map(),null]
const base=geometry(...args),receipts=[],candidate=geometry(...args,null,cityInsetWalls(m,ev.byBuilding,true,r=>receipts.push(r)))
assert.deepEqual(receipts,[{id,mode:'style-estimate',openings:3,triangles:50}])
assert.equal((candidate.main.i.length-base.main.i.length)/3,48)
assert.equal((candidate.main.v.length-base.main.v.length)/11,108)
assert.deepEqual(candidate.shadows,base.shadows);assert.deepEqual(candidate.props,base.props)
const roof=v=>v.filter((_,i,a)=>a[i-i%11+9]===6)
assert.deepEqual(roof(candidate.main.v),roof(base.main.v))
const off=geometry(...args,null,cityInsetWalls(m,ev.byBuilding,false,()=>assert.fail('evidence-mode regression')))
assert.deepEqual(off,base)
if(process.argv.length===4){
 const [prior,now]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f)))
 for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(now[k],prior[k],k)
 assert.equal(prior.cells.length,1008);assert.equal(now.cells.length,1008)
 const moved=[];for(let i=0;i<now.cells.length;i++){
  const [a,b]=[prior.cells[i],now.cells[i]]
  if(JSON.stringify(a)!==JSON.stringify(b))moved.push([a,b])
 }
 assert.equal(moved.length,1);const [[a,b]]=moved;assert.deepEqual(a.tile,[-10,-4])
 for(const k of ['intersects','anchored']){assert.equal(b[k].modeledParapetOnly,a[k].modeledParapetOnly-1);assert.equal(b[k].modeledFacade,a[k].modeledFacade+1);assert.equal(b[k].plainMass,1)}
 for(const k of ['style','geometry','individualFidelity','overlaps','owned','roads'])assert.equal(b[k],a[k])
 assert.equal(a.intersects.modeledFacade,14);assert.equal(b.intersects.modeledFacade,15);assert.equal(b.overlaps,16)
 assert.deepEqual(b.examples,{modeledFacade:'w493750255',plainMass:excluded})
 const s=now.summary,p=prior.summary
 for(const k of ['styleReadyCells','exactReadyCells','records','massReadyCells','withParapet','actualFacadeBoxes'])assert.equal(s[k],p[k])
 for(const [k,n] of [['insetBuildings',1],['insetOpenings',3],['mainTriangles',48],['withFacade',1],['withEstimatedFacade',1]])assert.equal(s[k],p[k]+n,k)
 console.log('[-10,-4] 14→15 of 16 modeled; # of READY cells unchanged; exact all 1,008 neighboring cell rows verified')
}
console.log('w988076685: 3 inward openings, +48 triangles/+108 vertices, same roof and shadow; w988076683 remains ineligible')
