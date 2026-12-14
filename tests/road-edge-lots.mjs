import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,nearestFeature,polygonArea} from '../site/render-geometry.js'
import {applyLotSetbacks} from '../site/lot-setback-preview.js'

const read=p=>JSON.parse(readFileSync(new URL('../site/data/'+p,import.meta.url)))
const world=read('world.json'),plan=read('lot-setback-preview.json')
const byId=new Map(world.buildings.map(f=>[f.id,f]))
const tilt=(a,b,c)=>Math.sign((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))
const intersects=(a,b,c,d)=>tilt(a,b,c)*tilt(a,b,d)<=0&&tilt(c,d,a)*tilt(c,d,b)<=0&&
  [0,1].every(i=>Math.max(Math.min(a[i],b[i]),Math.min(c[i],d[i]))<=Math.min(Math.max(a[i],b[i]),Math.max(c[i],d[i])))
const simple=ring=>ring.every((a,i)=>ring.every((c,j)=>j<=i+1||!i&&j===ring.length-1||!intersects(a,ring[i+1],c,ring[(j+1)%ring.length])))
assert.ok(!simple([[0,0],[2,2],[0,2],[2,0]]))
const changed=new Set()
for(const [id,source,lot] of plan.rows){
  const f=byId.get(id)
  assert.ok(f&&!changed.has(id)&&!f.holes?.length,id)
  changed.add(id)
  assert.equal(JSON.stringify(f.pts),JSON.stringify(source),id)
  assert.ok(lot.length>=3&&lot.length<=12&&simple(lot),id)
  assert.ok(lot.every((a,i)=>Math.hypot(a[0]-lot[(i+1)%lot.length][0],a[1]-lot[(i+1)%lot.length][1])>=.034),id)
  const area=Math.abs(polygonArea(lot)),before=Math.abs(polygonArea(source))
  assert.ok(area>=Math.max(18,.75*before)&&area<before,id)
}
assert.ok(changed.size>4000&&changed.has('w904367954'))
const f=byId.get('w904367954'),fixture={metadata:world.metadata,buildings:[f]},fixturePlan={...plan,rows:plan.rows.filter(r=>r[0]===f.id)}
const model=makeFeatures(fixture),owner=model.registry.get('buildings:'+f.id)
const saved=JSON.stringify(f),son=structuredClone(owner.rr),bb=owner.b.slice()
assert.equal(applyLotSetbacks(model,fixture,{...fixturePlan,source:'different'}),0)
assert.equal(applyLotSetbacks(model,fixture,fixturePlan,bb),0)
assert.equal(applyLotSetbacks(model,fixture,{...fixturePlan,rows:[null, ['unknown',[],[]]]}),0)
assert.equal(applyLotSetbacks(model,fixture,{...fixturePlan,rows:[[f.id,son[0],son[0].map(([x,z])=>[x+100,z])]]}),0)
assert.equal(nearestFeature(model,-1452,-2794)?.id,f.id)
assert.equal(applyLotSetbacks(model,fixture,fixturePlan),1)
assert.equal(nearestFeature(model,-1452,-2794),null)
assert.equal(nearestFeature(model,-1452,-2787)?.id,f.id)
assert.equal(owner.lotSetback.mode,'road-edge-lot-estimate')
assert.deepEqual(owner.rr,son)
assert.equal(JSON.stringify(f),saved)
console.log('PASS road-edge estimates: '+changed.size+' exact source records, simple loops, bounded area and unchanged Painter-protected input.')

const corner=byId.get('w504749154'),cornerWorld={metadata:world.metadata,buildings:[corner]},cornerModel=makeFeatures(cornerWorld)
const pavementPoint=[337.4510588168397,1553.161929146851]
assert.equal(nearestFeature(cornerModel,...pavementPoint)?.id,corner.id)
assert.equal(applyLotSetbacks(cornerModel,cornerWorld,plan),1)
assert.equal(nearestFeature(cornerModel,...pavementPoint),null)
