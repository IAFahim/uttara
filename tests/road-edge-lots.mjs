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
for(const [id,source,lot,mode] of plan.rows){
  const f=byId.get(id)
  assert.ok(f&&!changed.has(id)&&!f.holes?.length,id)
  changed.add(id)
  assert.equal(JSON.stringify(f.pts),JSON.stringify(source),id)
  if(mode==='whole'){
    assert.ok(simple(source)&&lot.length===6)
    continue
  }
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

import {innerParapet} from '../site/roof-massing.js'
import {lotInsetWalls} from '../site/lot-setback-preview.js'
import {buildingMeasures,swatch} from '../site/render-geometry.js'

const witness=total.registry.get('buildings:w904367962'),cutRing=witness.lotSetback.rings[0]
assert.ok(innerParapet(witness.rr[0]))
assert.equal(innerParapet(cutRing),null)
const drawCut=(o,shops=new Map(),context=true)=>{
 const receipts=[]
 const draw=lotInsetWalls(total,shops,context,r=>receipts.push(r),true,true)
 const m=geometry({features:[o]},null,new Map(),null,null,draw).main
 const heights=new Set(m.v.filter((_,i,v)=>i%11===1&&v[i+8]===6))
 return {m,receipts,heights}
}
const {m:skin,receipts,heights}=drawCut(witness)
assert.equal(heights.size,2,'Link Road 9: restore the lost deck and parapet cap')
assert.equal(Math.max(...heights),buildingMeasures(witness).h)
assert.equal(receipts.length,1)
const screen=receipts[0]
assert.equal(screen.basis,'road-edge-stair-screen')
assert.equal(screen.openings,9)
assert.equal(screen.mode,'style-estimate')
const base=cutRing[screen.edge],end=cutRing[(screen.edge+1)%cutRing.length],outward=Math.sign(polygonArea(cutRing))
const len=Math.hypot(end[0]-base[0],end[1]-base[1])
let glass=0,roofArea=0
for(let k=0;k<skin.v.length;k+=11){
 if(skin.v[k+6]!==swatch('glass'))continue
 const x=skin.v[k]-base[0],z=-skin.v[k+2]-base[1]
 const depth=outward*((end[0]-base[0])*z-(end[1]-base[1])*x)/len
 assert.ok(Math.abs(depth-.18)<1e-6,'the glazed back must sit 18 cm behind the actual cut')
 glass++
}
assert.equal(glass,screen.openings*4)
for(let k=0;k<skin.i.length;k+=3){
 const indices=skin.i.slice(k,k+3).map(j=>j*11)
 if(indices.every(j=>skin.v[j+9]===6))roofArea+=Math.abs(polygonArea(indices.map(j=>[skin.v[j],-skin.v[j+2]])))
}
assert.ok(Math.abs(roofArea-Math.abs(polygonArea(cutRing)))<1e-6)
assert.deepEqual(drawCut(witness,new Map(),false).m,mesh(witness))
assert.deepEqual(drawCut(witness,new Map([[witness.id,[{}]]])).m,mesh(witness))
assert.deepEqual(drawCut({...witness,art:{...witness.art,reference:true}}).m,mesh(witness))
assert.deepEqual(drawCut({...witness,lotSetback:undefined}).receipts,[])
assert.deepEqual(drawCut(refitted).m,mesh(refitted))
assert.equal(emitCityFacades(total,witness,{context:true},()=>{}).parts,0,'no authored front was added')

// Road 27: clear the asphalt without shrinking the house or unhooking the frontage.
assert.equal(nearestFeature(total,1794.1,1173.66)?.id,'w24576556:6124106951:1683090875','Road 27: the asphalt must pick the street, not the former wall')
const wholeRows=plan.rows.filter(row=>row[3]==='whole')
assert.ok(wholeRows.length>=40)
let rigidBoxes=0
for(const [key,source] of wholeRows){
 const house=total.registry.get('buildings:'+key)
 const {offset:[dx,dz],rings:[ring],mode}=house.lotSetback
 assert.equal(mode,'game-placement-estimate')
 assert.deepEqual(house.rr,[source])
 assert.deepEqual(ring,source.map(([x,z])=>[x+dx,z+dz]))
 assert.ok(simple(ring)&&Math.abs(polygonArea(ring)-polygonArea(source))<1e-6)
 const original={...house,lotSetback:undefined}
 const before=mesh(original),after=mesh(house)
 assert.equal(before.i.length,after.i.length)
 assert.equal(before.v.length,after.v.length)
 for(let i=0;i<before.v.length;i+=11){
  assert.ok(Math.abs(after.v[i]-before.v[i]-dx)<1e-6&&Math.abs(after.v[i+2]-before.v[i+2]+dz)<1e-6,key)
  assert.equal(after.v[i+1],before.v[i+1])
 }
 for(const detailed of [true,false]){
  const sourceParts=details(house,detailed,emitCityFacades)
  const rendered=details(house,detailed)
  assert.deepEqual(rendered,sourceParts.map(p=>({...p,x:p.x+dx,z:p.z+dz})))
  rigidBoxes+=rendered.length
 }
}
assert.ok(rigidBoxes>0)
const registered=total.registry.get('buildings:w444132706')
assert.equal(nearestFeature(total,1776.94,1173.91,0),registered,'a new rear strip outside the mapped bounds remains selectable')
assert.ok(vertices(registered).every(p=>findRoad(total,...p).dist>=4.25))
const sample=wholeRows.find(([id])=>id===registered.id)
const example={metadata:world.metadata,buildings:[registered.f,byId.get(sample[2][5])],roads:[world.roads.find(r=>r.id===sample[2][0])]}
const run=(row,guard,patch={})=>{
 const data={...example,buildings:[{...registered.f,...patch},example.buildings[1]]}
 return applyLotSetbacks(makeFeatures(data,cityProfile),data,{...plan,rows:[row]},guard)
}
assert.equal(run(sample),1)
assert.equal(run(sample,registered.lotSetback.bounds),0)
assert.equal(run(sample,undefined,{name:'Surveyed'}),0)
for(const [i,v] of [[0,'unknown'],[1,[0,0]],[2,null],[3,1],[4,40],[5,null]]){
 const altered=structuredClone(sample)
 altered[2][i]=v
 assert.equal(run(altered),0)
}
