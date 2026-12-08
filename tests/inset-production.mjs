import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cityProfile,cityInsetWalls} from '../site/city-building.js'
import {hasInsetPilot} from '../site/architecture-inset-bd.js'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {appendSmuct} from '../site/landmarks/smuct.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const read=p=>JSON.parse(readFileSync('site/data/'+p)),w=read('world.json')
const evidence=indexStreetEvidence(read('street-evidence.json'),w),model=makeFeatures(w,cityProfile)
const onlyPilot=decorate=>(mesh,o)=>hasInsetPilot(o.id)?decorate(mesh,o):mesh
const receipts=[],walls=onlyPilot(cityInsetWalls(model,evidence.byBuilding,true,r=>receipts.push(r))),disabled=cityInsetWalls(model,evidence.byBuilding,false,()=>assert.fail('disabled inset'))
const overrides=new Map(),bytes=(m,shadow=false)=>m.v.length/11*(shadow?12:28)+m.i.length*(m.v.length/11>65535?4:2)
const build=(g,decorate)=>geometry(g,null,overrides,null,appendSmuct,decorate),targets=new Set()
let vertices=0,triangles=0,gpu=0
for(const g of model.groups){
 const sampled=g.features.filter(o=>o.layer==='buildings'&&hasInsetPilot(o.id))
 if(!sampled.length)continue
 const before=build(g),after=build(g,walls),off=build(g,disabled)
 assert.deepEqual(off,before);assert.deepEqual(after.shadows,before.shadows);assert.deepEqual(after.props,before.props)
 vertices+=(after.main.v.length-before.main.v.length)/11;triangles+=(after.main.i.length-before.main.i.length)/3
 gpu+=bytes(after.main)-bytes(before.main)
 for(const o of g.features){
  const single={features:[o]},original=build(single),local=[]
  const changed=build(single,onlyPilot(cityInsetWalls(model,evidence.byBuilding,true,r=>local.push(r))))
  if(!local.length){assert.deepEqual(changed,original,o.id);continue}
  assert.ok(hasInsetPilot(o.id));assert.equal(local.length,1,o.id);assert.equal(local[0].id,o.id)
  assert.notEqual(o.id,'w986663086');assert.notEqual(o.id,'w587809868')
  assert.equal(changed.main.i.length-original.main.i.length,(local[0].triangles-2)*3)
  assert.deepEqual(changed.main.v.filter((_,i,a)=>a[i-i%11+9]===6),original.main.v.filter((_,i,a)=>a[i-i%11+9]===6))
  targets.add(o.id)
 }
}
assert.equal(targets.size,11);assert.equal(receipts.length,11)
assert.deepEqual(new Set(receipts.map(r=>r.id)),targets)
assert.ok(triangles<=600&&gpu<65536)
console.log(JSON.stringify({applied:[...targets].sort(),vertices,triangles,gpu,openings:receipts.reduce((n,r)=>n+r.openings,0)}))
