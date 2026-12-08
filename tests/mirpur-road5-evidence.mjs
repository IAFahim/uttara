import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades,prepareCityInset} from '../site/city-building.js'
import {insetFront} from '../site/architecture-inset-bd.js'
import {candidateSparseBay} from '../site/architecture-sparse-cells.js'
import {shallowStreetFront} from '../site/architecture-shallow-bd.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=f=>JSON.parse(readFileSync(new URL('../site/data/'+f,import.meta.url)))
const world=read('world.json'),evidence=indexStreetEvidence(read('street-evidence.json'),world),model=makeFeatures(world,cityProfile)
const target=model.registry.get('buildings:w1420796802'),block=JSON.parse(readFileSync(new URL('./targeted-insets-v15.json',import.meta.url))).cells.find(r=>r.tile.join(',')==='-5,-12')
const park=world.green.find(r=>r.id==='w367576233'),priorWhiteHouse=model.registry.get('buildings:w587809874')
const getWay=id=>world.roads.filter(r=>r.osmId===id)
assert.equal(target.f.type,'yes')
assert.equal(target.f.heightSource,'type-estimate')
assert.ok(!target.f.name&&!target.art.reference&&!target.art.photoPlaced)
assert.equal(Math.round(target.area*1000),11305)
assert.deepEqual([target.cx,target.cn].map(x=>Math.floor(x/256)),[-5,-12])
assert.equal(block.overlaps,164)
assert.equal(block.intersects.modeledParapetOnly+block.intersects.plainMass,1)
assert.match(block.style,/^BLOCKED/)
const e={context:true,shops:evidence.byBuilding.get(target.id),detailed:true,priorParts:0}
assert.ok(!e.shops?.length)
assert.equal(emitCityFacades(model,target,e,()=>assert.fail('unsupported projected facade')).parts,0)
assert.equal(insetFront(model,target,e),null)
assert.ok(!prepareCityInset(model,target,e)&&!candidateSparseBay(model,target,e)&&!shallowStreetFront(model,target,e))
const arg=[{features:[target]},null,new Map(),null,null]
assert.deepEqual(geometry(...arg,cityInsetWalls(model,evidence.byBuilding,true,()=>assert.fail('unverified receipt'),false)),geometry(...arg))

const segments=(a,closed=false)=>a.slice(1).map((q,i)=>[a[i],q]).concat(closed?[[a.at(-1),a[0]]]:[])
function toSegment([x,z],[[a,b],[c,d]]){
 const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)))
 return Math.hypot(x-a-t*u,z-b-t*v)
}
const cross=([a,b],[c,d],[x,z])=>(c-a)*(z-b)-(d-b)*(x-a)
function distance(a,b){
 let d=Infinity
 for(const p of a)for(const q of b){
  assert.ok(cross(...p,q[0])*cross(...p,q[1])>=0||cross(...q,p[0])*cross(...q,p[1])>=0,'crossing boundaries')
  d=Math.min(d,...p.map(v=>toSegment(v,q)),...q.map(v=>toSegment(v,p)))
 }
 return d
}
const shape=segments(target.rr[0],true)
const distTo=id=>Math.min(...getWay(id).map(o=>distance(shape,segments(o.pts))))
const m3=n=>Math.round(n*1000)/1000
assert.equal(park.name,'DOHS Playground')
assert.equal(m3(distance(shape,segments(park.pts,true))),34.831)
assert.ok(Math.min(...target.rr[0].map(v=>v[0]))>Math.max(...park.pts.map(v=>v[0])))
assert.equal(getWay('w456169099')[0].name,'Road 5')
assert.equal(m3(distTo('w456169099')),3.758)
assert.equal(getWay('w359176497')[0].name,'Road 05')
assert.equal(m3(distTo('w359176497')),86.810)
assert.equal(m3(distTo('w504690919')),39.968)

const radians=x=>x*Math.PI/180
function bearing(from,to){
 const [φ1,φ2]=[from[0],to[0]].map(radians),d=radians(to[1]-from[1])
 return (Math.atan2(Math.sin(d)*Math.cos(φ2),Math.cos(φ1)*Math.sin(φ2)-Math.sin(φ1)*Math.cos(φ2)*Math.cos(d))*180/Math.PI+360)%360
}
assert.equal(priorWhiteHouse.f.type,'yes')
const biruliaBearing=bearing([23.865169,90.337814],[23.8670402,90.3390952])
const away=Math.abs(((biruliaBearing-229.82923906531+540)%360)-180)
assert.ok(biruliaBearing>31&&biruliaBearing<34&&away>160)
console.log(JSON.stringify({block:'-5,-12',remaining:target.id,road5M:3.758,otherRoad05M:86.810,parkM:34.831,actualFacade:0,rejectedComparator:{id:priorWhiteHouse.id,bearing:m3(biruliaBearing),headingAwayDeg:m3(away)}}))
