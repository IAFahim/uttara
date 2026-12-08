import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {cityInsetWalls,cityProfile} from '../site/city-building.js'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {appendSmuct} from '../site/landmarks/smuct.js'

const read=p=>JSON.parse(readFileSync(p,'utf8'))
const baseline=read('tests/targeted-insets-v15.json'),path='site/data/'
const ledger=read(path+'city-building-coverage.json'),world=read(path+'world.json')
const evidence=indexStreetEvidence(read(path+'street-evidence.json'),world),model=makeFeatures(world,cityProfile)
const targets=new Map([
 ['w587809874',{key:'-16,1',from:'modeledParapetOnly',openings:0,panels:1,triangles:18}],
 ['w988076683',{key:'-10,-4',from:'plainMass',openings:7,panels:14,triangles:426}],
 ['w1420796802',{key:'-5,-12',from:'plainMass',openings:0,panels:1,triangles:18}],
 ['w1127330897',{key:'1,-3',from:'modeledParapetOnly',openings:0,panels:8,triangles:226}]
])
const roofs=m=>m.v.filter((_,i,a)=>a[i-i%11+9]===6),seen=new Set()
const prior=cityInsetWalls(model,evidence.byBuilding,true,undefined,false),off=cityInsetWalls(model,evidence.byBuilding,false,()=>assert.fail('evidence-only targeted receipt'))
let net=0,openings=0,panels=0
for(const g of model.groups){
 if(g.layer!=='buildings'||!g.features.some(o=>targets.has(o.id)))continue
 for(const o of g.features){
  const rs=[],production=cityInsetWalls(model,evidence.byBuilding,true,r=>rs.push(r),id=>targets.has(id))
  const args=[{features:[o]},null,new Map(),null,appendSmuct],before=geometry(...args,prior),after=geometry(...args,production)
  if(!targets.has(o.id)){assert.deepEqual(after,before,o.id);continue}
  assert.equal(rs.length,1,o.id);seen.add(o.id)
  const expected=targets.get(o.id),r=rs[0],p=r.panels??r.recessedPanels??0
  assert.deepEqual([r.id,r.mode,r.openings,p,r.triangles],[o.id,'style-estimate',expected.openings,expected.panels,expected.triangles])
  assert.equal((after.main.i.length-before.main.i.length)/3,r.triangles-2)
  assert.deepEqual(roofs(after.main),roofs(before.main))
  assert.deepEqual(after.shadows,before.shadows);assert.deepEqual(after.props,before.props)
  const [l,b,h,t]=o.b
  for(let j=0;j<after.main.v.length;j+=11){
   const [x,y,z]=after.main.v.slice(j,j+3)
   assert.ok(Number.isFinite(x+y+z)&&x>=l-1e-7&&x<=h+1e-7&&-z>=b-1e-7&&-z<=t+1e-7,o.id)
  }
  assert.deepEqual(geometry(...args,off),geometry(...args),o.id)
  net+=r.triangles-2;openings+=r.openings;panels+=p
 }
}
assert.deepEqual(seen,new Set(targets.keys()));assert.deepEqual([net,openings,panels],[680,7,24])
if(process.argv.includes('--verify-ledger')){
 for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(ledger[k],baseline[k])
 const cells=new Map(baseline.cells.map(c=>[c.tile.join(','),c]))
 const slug=c=>c.tile.join(',')
 for(const [id,q] of targets){
  const old=cells.get(q.key),got=ledger.cells.find(c=>slug(c)===q.key),want=structuredClone(old)
  assert.equal(old.style,'BLOCKED: modeled facade missing')
  for(const k of ['intersects','anchored']){
   assert.equal(want[k][q.from],1)
   want[k][q.from]--;want[k].modeledFacade++
  }
  if(id<want.examples.modeledFacade)want.examples.modeledFacade=id
  delete want.examples[q.from];want.style='READY'
  assert.deepEqual(got,want,q.key)
 }
 const shared=cells.get('-9,-4'),sharedWant=structuredClone(shared)
 sharedWant.intersects.plainMass--;sharedWant.intersects.modeledFacade++
 assert.deepEqual(ledger.cells.find(c=>slug(c)==='-9,-4'),sharedWant,'Sector 18 footprint crosses the next block')
 const priorCells=ledger.cells.map(c=>cells.get(slug(c))??c)
 assert.equal(createHash('sha256').update(JSON.stringify(priorCells)).digest('hex'),baseline.cellsSha256)
 const want=structuredClone(baseline.summary)
 for(const k of ['styleReadyCells','withFacade','withEstimatedFacade','insetBuildings'])want[k]+=targets.size
 want.insetOpenings+=openings;want.insetPanels=panels;want.mainTriangles+=net
 want.classes.modeledFacade+=targets.size;want.classes.modeledParapetOnly-=2;want.classes.plainMass-=2
 assert.deepEqual(ledger.summary,want)
}
console.log(JSON.stringify({complete:[...targets.values()].map(x=>x.key),net,openings,panels,estimated:true}))
