import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cityProfile,emitCityFacades} from '../site/city-building.js'
import {makeFeatures,nearestFeature,polygonArea,geometry,findRoad} from '../site/render-geometry.js'
import {emitRenderedFacades} from '../site/renderer.js'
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

const id='w904367944', house=byId.get(id), road=world.roads.find(r=>r.id==='w441943622:3639344625:4396310500')
const rowWorld={metadata:world.metadata,buildings:[house],roads:[road,world.roads.find(r=>r.id==='w676546541:4396310500:4396310501')]}
const local=makeFeatures(rowWorld,cityProfile),shell=local.registry.get('buildings:'+id),lane=local.registry.get('roads:'+road.id)
const hit=[-1462,-2745.6],front=[-1462,-2728]
const mesh=o=>geometry({features:[o]},null,new Map(),null).main
const street=mesh(lane),dist=p=>findRoad(local,...p).dist-lane.width/2
const vertices=o=>{
 const {v}=mesh(o),out=[]
 for(let k=0;k<v.length;k+=11)out.push([Math.fround(v[k]),Math.fround(-v[k+2])])
 return out
}
const frontage=()=>{
 const boxes=[]
 for(const detailed of [true,false]){
  const {parts}=emitRenderedFacades(local,shell,{context:true,detailed},q=>boxes.push(q))
  assert.ok(parts>0)
 }
 return boxes
}
const prior=frontage()
assert.equal(nearestFeature(local,...hit),shell)
assert.ok(dist(hit)<0&&vertices(shell).some(p=>dist(p)<0))
applyLotSetbacks(local,rowWorld,plan)
assert.equal(nearestFeature(local,...hit)?.id,lane.id,'Road 11 pavement must no longer pick the rear wall')
assert.equal(nearestFeature(local,...front),shell)
assert.ok(vertices(shell).every(p=>dist(p)>=1.5),'keep at least 1.5 m between pavement and shell')
assert.deepEqual(mesh(lane),street)
assert.deepEqual(shell.rr,[house.pts])
assert.deepEqual(frontage(),prior)
const originalRing=shell.rr,originalArea=shell.area
try{
 shell.rr=shell.lotSetback.rings
 shell.area=Math.abs(polygonArea(shell.rr[0]))
 assert.deepEqual(frontage(),prior)
}finally{
 shell.rr=originalRing
 shell.area=originalArea
}

const total=makeFeatures(world,cityProfile)
const frontRows=plan.rows.filter(r=>r[3]==='fit-front')
const refitted=total.registry.get('buildings:w502337317')
const details=(o,detailed,emit=emitRenderedFacades)=>{
 const parts=[]
 const result=emit(total,o,{context:true,detailed},q=>parts.push(q))
 assert.equal(result.parts,result.estimateParts)
 return parts
}
const beforeFront=details(refitted,true)
assert.ok(beforeFront.length>0)
const original=frontRows.map(([key])=>{
 const o=total.registry.get('buildings:'+key)
 return [details(o,false),details(o,true)]
})
assert.equal(applyLotSetbacks(total,world,plan),plan.rows.length)
assert.notDeepEqual(details(refitted,true),beforeFront,'Road 3A: the furnished front must follow its new wall')
for(const [index,[key,source,lot]] of frontRows.entries()){
 const o=total.registry.get('buildings:'+key)
 assert.deepEqual(o.rr,[source])
 assert.deepEqual(o.lotSetback.rings,[lot])
 for(const [lod,detailed] of [false,true].entries()){
  const boxes=details(o,detailed),prior=original[index][lod]
  assert.deepEqual(details(o,detailed,emitCityFacades),prior,key+': preview must not change source facade queries')
  assert.ok(boxes.length>=prior.length&&boxes.some(p=>p.part.startsWith('window-inset-')),key)
  const yaw=boxes[0].yaw,sn=Math.sin(yaw),cs=Math.cos(yaw),sign=Math.sign(polygonArea(lot))
  if(prior.length)assert.ok(Math.cos(prior[0].yaw-yaw)>=Math.cos(Math.PI/12),key+': wrong side of block')
  const attached=lot.some(([x,z],j)=>{
   const [x1,z1]=lot[(j+1)%lot.length],dx=x1-x,dz=z1-z,len=Math.hypot(dx,dz)
   if(Math.abs(sign*dz/len-sn)>1e-7||Math.abs(-sign*dx/len-cs)>1e-7)return false
   return boxes.every(p=>{
    const u=(p.x-x)*dx/len+(p.z-z)*dz/len
    const t=(p.x-x)*sn+(p.z-z)*cs,back=t-p.d/2
    return p.yaw===yaw&&u>=p.w/2&&u<=len-p.w/2&&back>=-1e-7&&t+p.d/2<=1.240001&&
      (!p.part.startsWith('pier-')||back<1e-7)
   })
  })
  assert.ok(attached,key+': front overhangs or floats off the new wall')
 }
}
const road3a=total.registry.get('roads:w34151806:3789420071:391694402')
const bank=road3a.rr[0][0][0]-road3a.width/2
assert.ok(road3a.rr[0].every(p=>p[0]===1291)&&road3a.width===5.5)
assert.ok(refitted.rr[0].some(p=>p[0]>bank))
assert.ok(vertices(refitted).every(p=>p[0]<=bank-1.5))
for(const detailed of [true,false])for(const p of details(refitted,detailed)){
 const side=Math.abs(Math.cos(p.yaw))*p.w/2+Math.abs(Math.sin(p.yaw))*p.d/2
 assert.ok(p.x+side<=bank-1.5,'keep clearance to the outermost balcony')
}
