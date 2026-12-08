import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cityProfile,cityFacadeEdges,emitCityFacades,prepareCityInset} from '../../site/city-building.js'
import {makeFeatures,findRoad} from '../../site/render-geometry.js'

const read=x=>JSON.parse(readFileSync(new URL('../../site/data/'+x,import.meta.url)))
const world=read('world.json'),model=makeFeatures(world,cityProfile),id='w1127330897',roadId='w498147126'
const o=model.registry.get(id), f=o?.f
assert(f&&f.id===id&&f.osmId===id)
assert.equal(world.buildings.filter(b=>b.osmId===id).length,1)
assert.equal(f.type,'yes')
assert(!f.name&&!f.levels&&!f.holes?.length)
assert.equal(f.height,9.3)
assert.equal(f.heightSource,'type-estimate')
assert.deepEqual(f.pts,[[285.2,-525.1],[284.4,-536.7],[353.1,-541.7],[353.9,-530.1]])
assert(Math.abs(o.area-800.92)<.001)
const [edge,...other]=cityFacadeEdges(model,o)
assert.equal(edge.j,0)
assert(edge.len>11.62&&edge.len<11.64)
assert.equal(edge.clear,1.6)
assert.equal(edge.roadClass,'residential')
assert(other.every(e=>!e.roadClass))
const at=[edge.x,edge.z], road=findRoad(model,...at,{radius:36,paved:true,elevation:0})
assert.equal(road.road.f.osmId,roadId)
assert(Math.abs(edge.faceDistance-35.36049)<.001)
assert.equal(road.road.f.widthSource,'class-estimate')
assert.equal(road.width,5.5)
const to=[road.x,road.z],between=(x,a,b)=>x>=Math.min(a,b)-1e-9&&x<=Math.max(a,b)+1e-9
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const on=(a,b,c)=>Math.abs(cross(a,b,c))<1e-9&&between(c[0],a[0],b[0])&&between(c[1],a[1],b[1])
function intersects(a,b,c,d){
  return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||(
    cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)
}
function meets(p,q,r){
  let inside=false
  for(let i=0;i<r.length;i++){
    const a=r[i],b=r[(i+1)%r.length]
    if(intersects(p,q,a,b))return true
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside
  }
  return inside
}
for(const g of model.groups.filter(g=>g.layer==='water'||g.layer==='buildings'))for(const b of g.features){
  if(b===o||b.b[0]>Math.max(at[0],to[0])||b.b[2]<Math.min(at[0],to[0])||
    b.b[1]>Math.max(at[1],to[1])||b.b[3]<Math.min(at[1],to[1]))continue
  assert(!meets(at,to,b.rr[0]),'packed mapped footprint intersects facing segment: '+b.id)
}
assert.deepEqual(emitCityFacades(model,o,{context:true,detailed:true},()=>assert.fail('unverified facade emitted')),{parts:0,estimateParts:0})
assert.equal(prepareCityInset(model,o),undefined)
assert(!o.art?.photoPlaced)
const cell=JSON.parse(readFileSync(new URL('../targeted-insets-v15.json',import.meta.url))).cells.find(c=>c.tile[0]===1&&c.tile[1]===-3)
assert.equal(cell.geometry,'READY')
assert.equal(cell.style,'BLOCKED: modeled facade missing')
assert.equal(cell.individualFidelity,'BLOCKED: not individually verified from all sides')
assert.equal(cell.examples.modeledParapetOnly,id)
assert.deepEqual(cell.intersects,{photoPlaced:0,modeledFacade:12,modeledParapetOnly:1,plainMass:0})
const near=model.registry.get('w1588335281'),d=Math.hypot(near.cx-o.cx,near.cn-o.cn)
assert.equal(near.f.name,'Tarakabbo')
assert(d>190&&d<260)
console.log(JSON.stringify({block:cell.tile,id,area:o.area,road:road.road.f.osmId,edge:edge.len,
  roadDistance:edge.faceDistance,intersects:cell.intersects,nearbyNamedBuilding:d}))
