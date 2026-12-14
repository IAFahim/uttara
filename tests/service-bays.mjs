import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cityProfile,emitCityFacades} from '../site/city-building.js'
import {emitServiceBayFacades} from '../site/service-bays.js'
import {makeFeatures} from '../site/render-geometry.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=file=>JSON.parse(readFileSync(new URL('../site/data/'+file+'.json',import.meta.url)))
const world=read('world'),shops=indexStreetEvidence(read('street-evidence'),world).byBuilding
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
function parts(id,opts={}){
  const o=model.registry.get('buildings:'+id),out=[]
  emitServiceBayFacades(model,o,{context:true,shops:shops.get(id),detailed:true,serviceBays:true,...opts},p=>out.push(p))
  return out.filter(p=>p.part?.startsWith('service-'))
}
for(const [id,n] of [['w167583435',3],['w501374603',3],['w1085670065',1]]){
  const out=parts(id)
  assert.equal(out.filter(p=>p.part==='service-shutter').length,n,id)
  assert.equal(out.filter(p=>p.part==='service-jamb').length,n*2,id)
  assert.ok(out.every(p=>p.swatch&&[p.x,p.z,p.y,p.yaw,p.w,p.h,p.d].every(Number.isFinite)))
  assert.deepEqual(parts(id,{context:false}),[])
  assert.deepEqual(parts(id,{serviceBays:false}),[])
  const noRoad={...model,grid:new Map([...model.grid].map(([k,group])=>[k,group.filter(o=>o.layer!=='roads')]))}
  const o=model.registry.get('buildings:'+id),withNoRoad=[]
  emitServiceBayFacades(noRoad,o,{context:true,serviceBays:true},p=>withNoRoad.push(p))
  assert.ok(!withNoRoad.some(p=>p.part?.startsWith('service-')))
}
assert.deepEqual(parts('w501312203'),[])
for(const id of ['w504742578','w167583435']){
  const o=model.registry.get('buildings:'+id)
  for(const sparse of [true,false]){
    const opts={context:true,shops:shops.get(id),detailed:true,sparse}
    const legacy=[],preview=[]
    const before=emitCityFacades(model,o,opts,p=>legacy.push(p))
    const after=emitServiceBayFacades(model,o,opts,p=>preview.push(p))
    assert.deepEqual(after,before)
    assert.deepEqual(preview,legacy)
  }
}
console.log('3 mapped service frontages and clearance controls passed')
