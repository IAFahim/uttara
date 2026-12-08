import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {emitIubatStudy,isIubatStudy,iubatStudy} from '../site/iubat-study.js'
const w=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
const matches=w.buildings.filter(isIubatStudy)
assert.equal(matches.length,1)
const [f]=matches
assert.equal(f.id,'w490287434')
assert.equal(f.height,18.6)
assert.equal(f.levels,6)
const before=structuredClone(f)
const build=(o)=>{const p=[],receipt=emitIubatStudy(o,q=>p.push(q));return {receipt,p}}
const result=build(f), {receipt,p}=result
assert.deepEqual(f,before)
assert.deepEqual(build(f),result)
assert.deepEqual(build({...f,pts:[...f.pts].reverse()}),result)
assert.deepEqual(build({...f,pts:[...f.pts.slice(3),...f.pts.slice(0,3)]}),result)
for(const invalid of [null,{...f,id:'w490287435'},{...f,osmId:'w490286484'},{...f,name:'Separate campus annex'},{...f,type:'retail'},
  {...f,pts:f.pts.map(([x,z])=>[x+1.1,z])},{...f,pts:f.pts.map(([x,z])=>[x,-z])},{...f,holes:[f.pts]}]){
  assert.deepEqual(build(invalid),{receipt:null,p:[]})
}
assert.equal(receipt.historicalSourceLevels,6)
assert.equal(receipt.visibleFacadeBands,13)
assert.notEqual(receipt.illustrativeHeightMetres,f.height)
assert.ok(receipt.heightStatus.includes('not surveyed'))
assert.deepEqual(receipt.modeledEdges,[9,10,11,12,0])
const orient=([a,b],[c,d],[x,z])=>(c-a)*(z-b)-(d-b)*(x-a)
function inside(x,z,ring){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[j],[c,d]=ring[i]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
  }
  return hit
}
function corners(o){
 const C=Math.cos(o.yaw),S=Math.sin(o.yaw)
 return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([u,v])=>[
   o.x+u*o.w*C+v*o.d*S,o.z-u*o.w*S+v*o.d*C])
}
assert.equal(p.length,receipt.geometryParts)
assert.ok(p.length<820)
assert.equal(new Set(p.map(o=>o.id)).size,p.length)
assert.equal(new Set(p.map(o=>[o.x,o.y,o.z,o.w,o.h,o.d,o.yaw].join('/'))).size,p.length)
for(const box of p){
  assert.ok([box.x,box.y,box.z,box.w,box.h,box.d,box.yaw].every(Number.isFinite))
  assert.ok(box.w>0&&box.h>0&&box.d>0)
  assert.ok(box.y-box.h*.5>=-.001)
  if(box.surface==='documented-roof-zone'){
    assert.ok(box.y-box.h*.5>iubatStudy.illustrativeHeightMetres+.1)
    for(const q of corners(box))assert.ok(inside(...q,f.pts),box.id+' lost roof support')
  }
}
assert.deepEqual([...new Set(p.filter(o=>o.surface==='documented-roof-zone').map(o=>o.part.split(':')[1]))].sort(),['east-a','east-b','west-a','west-b'])
for(const k of ['west','east','glazed-approach','rust-cheek']){
  assert.equal(p.filter(o=>o.part.startsWith(k+':ivory-slab-')).length,13)
}
const sideMap={'west':9,'west-return':10,'glazed-approach':11,'rust-cheek':12,'east':0}
for(const box of p.filter(o=>o.surface==='documented-front')){
  const a=f.pts[sideMap[box.part.split(':')[0]]],b=f.pts[(sideMap[box.part.split(':')[0]]+1)%f.pts.length]
  assert.ok(orient(a,b,[box.x,box.z])<0,'wrong/back building side')
  if(box.part.includes('portico')||box.part.includes('column')||box.part.includes('step'))for(const q of corners(box)){
    if(inside(...q,f.pts)) assert.ok(Math.abs(orient(a,b,q))/Math.hypot(a[0]-b[0],a[1]-b[1])<.30,'portico intersects adjacent wing')
  }
}
assert.ok(p.some(o=>o.part.includes('entrance-portico-roof')))
assert.equal(iubatStudy.availableViews.length,2)
console.log(JSON.stringify({matches:matches.length,geometryParts:p.length,frontageEdges:receipt.modeledEdges,roofZones:4,daylightRhythmRows:receipt.visibleFacadeBands,sourceHeightUnchanged:f.height,illustrativeHeight:receipt.illustrativeHeightMetres}))
