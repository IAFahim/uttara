import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildingMeasures,facadeClearance,findRoad,makeFeatures,Mesh,palette,polygonArea} from '../site/render-geometry.js'
import {architectureProfile} from '../site/architecture.js'
import {stableFacadeEdges} from '../site/facade-placement.js'
import {residentialForm,emitResidentialFacade} from '../site/architecture-residential-bd.js'

const box=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]
const apt={id:'w124',type:'apartments',levels:6,pts:box(-8,2,16,12)}
const ctx={area:192,height:18.6,levels:6}
const form=residentialForm(apt,ctx)
assert.equal(form.mode,'mapped-residential')
assert.equal(form.use,'residential')
assert.equal(form.kind,'stacked')
const unnamed={id:'w419',type:'yes',pts:box(-8,2,16,12)}
assert.equal(residentialForm(unnamed,ctx),null)
const guess=residentialForm(unnamed,{area:192,height:13.6,context:true})
assert.equal(guess.mode,'style-estimate')
assert.equal(guess.use,null)
assert.equal(guess.count,4)
assert.equal(residentialForm(unnamed,{area:72,height:10.2,context:true}).kind,'compact')
for(const feature of [{...unnamed,name:'Mosque'},{...unnamed,name:'Named Building'},{...unnamed,shop:'clothes'},{...unnamed,amenity:'school'},{...unnamed,'building:part':'yes'},{...unnamed,type:'commercial'},{...unnamed,type:'school'},{...unnamed,id:'foo'},{...unnamed,pts:[[0,0]]}]){
  assert.equal(residentialForm(feature,{...ctx,context:true}),null)
}
assert.equal(residentialForm(apt,{...ctx,profile:{reference:{}}}),null)
assert.equal(residentialForm(apt,{...ctx,area:900}),null)
const s={x:20,z:50,y:0,yaw:1.221730476,width:16,height:18.6,form,clearance:1.1,faceDistance:7.3,roadGrade:.11,roadClass:'residential',primary:true,entry:true,lod:2}
function emit(s){
  const t=[],n=emitResidentialFacade(s,p=>t.push(p))
  assert.equal(n,t.length)
  return t
}
const close=emit(s),mid=emit({...s,lod:1})
assert.ok(mid.length>55&&close.length>mid.length&&close.length<550)
assert.deepEqual(close,emit({...s,cameraX:-102,cell:22,frame:76,pose:{x:21,z:50}}))
for(const p of mid)assert.deepEqual(close.find(a=>a.part===p.part),p)
assert.ok(close.some(p=>p.part.startsWith('entry-tread')))
const recess=close.find(p=>p.part.startsWith('balcony-opening-')),rail=close.find(p=>p.part.startsWith('guard-top-'))
assert.ok(Math.hypot(recess.x-rail.x,recess.z-rail.z)>.6)
assert.ok(close.some(p=>p.part==='front-parapet-edge'))
assert.ok(close.some(p=>p.part.startsWith('screen-rail')))
assert.ok(close.some(p=>p.swatch==='brick'||p.swatch==='plaster'))
assert.ok(emit({...s,form:guess,height:guess.height}).every(p=>!p.part.startsWith('entry-')))
for(const other of [{primary:false},{clearance:0},{roadClass:'footway'},{roadClass:'railway'},{roadGrade:5},{faceDistance:27},{faceDistance:NaN},{width:NaN},{yaw:Infinity},{profile:{ground:'shop'}},{profile:{reference:{}}},{profile:{shops:[{id:'store'}]}},{lod:0}]){
  assert.deepEqual(emit({...s,...other}),[])
}

const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8')),before=JSON.stringify(world)
const model=makeFeatures(world,architectureProfile)
const candidates=model.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features).sort((a,b)=>a.id.localeCompare(b.id)), eligible={strict:0,style:0,rendered:0,guarded:0}
function probe(o){const p=o.rr[0],sign=polygonArea(p)>0?1:-1,edges=[]
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
    if(len<4||len>27)continue
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,nx=dz/len*sign,nz=-dx/len*sign
    const road=findRoad(model,x,z,{radius:32,paved:true}),faceDistance=road?Math.hypot(x-road.x,z-road.z):Infinity
    if(!road||(road.x-x)*nx+(road.z-z)*nz<=Math.max(1,faceDistance*.35))continue
    const clearance=facadeClearance(model,o,x,z,nx,nz,len,Math.max(0,Math.min(1.60,faceDistance-road.width*.5-.85)))
    edges.push({j:i,x,z,yaw:Math.atan2(nx,nz),width:len,clearance,faceDistance,roadClass:road.road.f.highway,roadGrade:road.y,rank:len+25})
  }
  return stableFacadeEdges(edges.filter(e=>e.clearance>=.095),false,1)[0]
}
const check=(s,parts)=>{
  const mesh=new Mesh(),keys=new Set()
  for(const p of parts){
    assert.ok(!keys.has(p.part),p.part);keys.add(p.part);mesh.box(p)
    assert.ok([p.x,p.y,p.z,p.w,p.h,p.d,p.yaw].every(Number.isFinite))
    assert.ok(p.w>0&&p.h>0&&p.d>0&&Object.hasOwn(palette,p.swatch))
    const dx=p.x-s.x,dz=p.z-s.z,localX=dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw),localZ=dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw)
    assert.ok(Math.abs(localX)+p.w*.5<s.width*.5)
    assert.ok(localZ+p.d*.5<=s.clearance+.001&&localZ-p.d*.5>=-.001)
    assert.ok(p.y+p.h*.5<=s.y+s.height+.001&&p.y-p.h*.5>=s.y-.001)
  }
  assert.ok(mesh.v.every(Number.isFinite)&&mesh.i.every(i=>i>=0&&i<mesh.v.length/11))
  assert.ok(parts.length<=1100)
}
check(s,close)
assert.ok(close.filter(p=>p.solidBottom).length>=15)
assert.ok(close.filter(p=>p.part.startsWith('concrete-slab-')).every(p=>p.solidBottom))
assert.ok(!close.find(p=>p.part.startsWith('guard-top-')).solidBottom)
for(const [i,o] of candidates.entries()){
  const {min,h,levels}=buildingMeasures(o),base={area:o.area,height:h-min,levels,profile:o.art}
  const strict=residentialForm(o.f,base),style=residentialForm(o.f,{...base,context:true})
  eligible.strict+=+!!strict;eligible.style+=+(style?.mode==='style-estimate')
  if(!style||i%53)continue
  const e=probe(o)
  if(!e)continue
  const input={...e,form:style,y:min,height:h-min,lod:2}
  const actual=emit(input)
  if(!actual.length)continue
  eligible.rendered++;eligible.guarded+=+actual.some(p=>p.part.startsWith('guard-top-'));check(input,actual)
}
assert.ok(eligible.strict>=2500&&eligible.style>=35000&&eligible.rendered>=60&&eligible.guarded>=5,JSON.stringify(eligible))
assert.equal(JSON.stringify(world),before)
assert.equal(facadeClearance({grid:new Map([['0,0',[{layer:'buildings',b:[-3,0,3,1.1],rr:[box(-3,0,6,1.1)]}] ]])},{},.1,.8,0,1,8,1.6),0)
console.log('PASS',eligible,'checked against source geometry, one stable frontage per building; original map unchanged.')
