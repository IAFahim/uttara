import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {smallWallEstimate} from '../site/architecture-small-wall-bd.js'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {appendSmuct} from '../site/landmarks/smuct.js'

const read=p=>JSON.parse(readFileSync(p,'utf8')),data='site/data/'
const releasePath=process.argv[2]
const baseline=read('tests/north-estimate-v16.json'),ledger=read(releasePath??data+'city-building-coverage.json'),world=read(data+'world.json')
const model=makeFeatures(world,cityProfile),e=indexStreetEvidence(read(data+'street-evidence.json'),world)
const wanted=new Set(['w593266715','w593266708']),seen=new Set()
const old=cityInsetWalls(model,e.byBuilding,true,undefined,false)
const off=cityInsetWalls(model,e.byBuilding,false,()=>assert.fail('evidence-only mode applied estimate'))
const roof=m=>m.v.filter((_,i,a)=>a[i-i%11+9]===6)
for(const g of model.groups)if(g.layer==='buildings'&&g.features.some(o=>wanted.has(o.id))){
 for(const o of g.features){
  const args=[{features:[o]},null,new Map(),null,appendSmuct],rs=[]
  const a=geometry(...args,old),b=geometry(...args,cityInsetWalls(model,e.byBuilding,true,r=>rs.push(r),id=>wanted.has(id)))
  if(!wanted.has(o.id)){assert.deepEqual(b,a,o.id);continue}
  assert.deepEqual(rs,[{id:o.id,mode:'style-estimate',openings:0,panels:1,triangles:18}]);seen.add(o.id)
  assert.deepEqual(roof(a.main),roof(b.main));assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
  assert.equal((b.main.i.length-a.main.i.length)/3,16)
  assert.deepEqual(geometry(...args,off),geometry(...args))
  const opts={context:true,shops:e.byBuilding.get(o.id),priorParts:0}
  assert.equal(emitCityFacades(model,o,opts,()=>assert.fail('projecting detail appeared')).parts,0)
  const p=smallWallEstimate(model,o,opts)
  assert.ok(p&&p.road===null&&p.nz>.99&&p.front===2&&p.depth===.12)
  const v=(u,f)=>[p.x+p.ux*u+p.nx*f,p.z+p.uz*u+p.nz*f]
  const rr=[v(-.4,.35),v(.4,.35),v(.4,1.35),v(-.4,1.35)]
  const bb=rr.reduce(([a,b,c,d],[x,z])=>[Math.min(a,x),Math.min(b,z),Math.max(c,x),Math.max(d,z)],[Infinity,Infinity,-Infinity,-Infinity])
  const grid=new Map(model.grid),key=[Math.floor(p.x/512),Math.floor(p.z/512)].join(',')
  grid.set(key,[...(grid.get(key)||[]),{id:'blocked-sight-control',layer:'buildings',b:bb,rr:[rr]}])
  assert.equal(smallWallEstimate({...model,grid},o,opts),null)
 }
}
assert.deepEqual(seen,wanted)
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(ledger[k],baseline[k])
const oldCells=new Map(baseline.cells.map(c=>[c.tile.join(','),c]))
for(const [k,anchored,id] of [['-14,6',false,'w593266715'],['-14,7',true,'w593266708'],['-15,6',true,'w593266715']]){
 const was=oldCells.get(k),want=structuredClone(was),now=ledger.cells.find(c=>c.tile.join(',')===k)
 for(const f of anchored?['intersects','anchored']:['intersects']){
  assert.ok(want[f].plainMass>0);want[f].plainMass--;want[f].modeledFacade++
 }
 if(id<want.examples.modeledFacade)want.examples.modeledFacade=id
 if(!want.intersects.plainMass)delete want.examples.plainMass
 if(!want.intersects.plainMass&&!want.intersects.modeledParapetOnly)want.style='READY'
 if(!releasePath&&k==='-15,6'){
  assert.equal(now.overlaps,was.overlaps)
  assert.ok(now.intersects.modeledFacade>=want.intersects.modeledFacade)
 }else assert.deepEqual(now,want,k)
}
if(releasePath){
 const restored=ledger.cells.map(c=>oldCells.get(c.tile.join(','))??c)
 assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),baseline.cellsSha256)
 const sum=structuredClone(baseline.summary)
 for(const k of ['styleReadyCells','withFacade','withEstimatedFacade','insetBuildings','insetPanels'])sum[k]+=2
 sum.mainTriangles+=32;sum.classes.plainMass-=2;sum.classes.modeledFacade+=2
 assert.deepEqual(ledger.summary,sum)
}
console.log('North release geometry still applies: [-14,6], [-14,7], and the shared footprint in [-15,6]')
