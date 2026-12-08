import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {geometry,makeFeatures,polygonArea,swatch} from '../../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades,prepareCityInset} from '../../site/city-building.js'
import {indexStreetEvidence} from '../../site/street-evidence.js'
import {sector18EastPlan,sector18EastWalls} from '../../site/architecture-sector18-east.js'

const read=name=>JSON.parse(readFileSync(new URL('../../site/data/'+name,import.meta.url)))
const world=read('world.json'),payload=read('street-evidence.json'),id='w988076682'
const rid='w1049527248:12848270000:9644990443',evidence=indexStreetEvidence(payload,world)
const shops=evidence.byBuilding.get(id),frozen=JSON.stringify(shops),model=makeFeatures(world,cityProfile),o=model.registry.get(id),road=model.registry.get(rid).f
assert.equal(shops.length,1)
assert.equal(shops[0].id,'n13640153801')
assert.equal(shops[0].attachment,'unique-cover')
const options={context:true,priorParts:emitCityFacades(model,o,{context:true,shops,detailed:true},()=>assert.fail()).parts,shops}
assert.equal(options.priorParts,0)
assert.equal(prepareCityInset(model,o,{context:true,shops}),undefined)
const p=sector18EastPlan(model,o,options)
assert(p&&p.preservedBelow===5&&p.streetNear>1.47&&p.streetFar<8.26)
assert.deepEqual([p.min,p.h,p.road],[0,9.3,rid])
assert(!sector18EastPlan(model,model.registry.get('w988076683'),options))
const render=(o,fn)=>geometry({features:[o]},[],new Map,undefined,undefined,fn)
const baseline=render(o)
for(const bad of [
 {...options,context:false},{...options,priorParts:1},{...options,shops:[]},{...options,shops:[shops[0],{...shops[0],id:'n1'}]},
 ...Object.entries({id:'n1',buildingId:'w988076683',kind:'restaurant',attachment:'same-source-footprint',center:[-2269.1,-970.1]})
  .map(([k,v])=>({...options,shops:[{...shops[0],[k]:v}]}))]){
 const plan=sector18EastPlan(model,o,bad)
 assert(!plan)
 assert.deepEqual(render(o,m=>sector18EastWalls(m,plan,()=>assert.fail())),baseline)
}
function create(f=o.f,r=road,extra=[],water=[],others=[]){
 return makeFeatures({buildings:[f,...extra],roads:[r,...others],water},cityProfile)
}
for(const f of [
 {...o.f,shop:'supermarket'},{...o.f,name:'guess'},{...o.f,height:29},{...o.f,minHeight:.2},{...o.f,heightSource:'height'},
 {...o.f,levels:10},{...o.f,pts:o.f.pts.map(([x,z])=>[x+.01,z])}]){
 const m=create(f);assert(!sector18EastPlan(m,m.registry.get(id),options))
}
for(const r of [
 {...road,layer:1},{...road,bridge:true},{...road,access:'private'},{...road,width:7},
 {...road,pts:road.pts.map(([x,z])=>[x,z-.01])}]){
 const m=create(o.f,r);assert(!sector18EastPlan(m,m.registry.get(id),options))
}
const at=(u,d)=>[p.west[0]+p.ux*u+p.nx*d,p.west[1]+p.uz*u+p.nz*d]
const obstruction={id:'w1',osmId:'w1',type:'yes',height:4,pts:[at(19,.8),at(24,.8),at(24,2),at(19,2)]}
for(const [b,w,r] of [[[obstruction],[],[]],[[],[obstruction],[]],[[],[],[{...road,id:'w2',osmId:'w2',width:3.4,pts:[at(15,-.4),at(28,-.4)],startNode:1,endNode:2}]]]){
 const m=create(o.f,road,b,w,r);assert(!sector18EastPlan(m,m.registry.get(id),options))
}
const receipts=[],candidate=render(o,m=>sector18EastWalls(m,p,r=>receipts.push(r)))
assert.deepEqual(receipts,[{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:15,openings:0,preservedBelow:5,triangles:562}])
const installed=[]
assert.deepEqual(render(o,cityInsetWalls(model,evidence.byBuilding,true,r=>installed.push(r))),candidate)
assert.deepEqual(installed,receipts)
assert.deepEqual(render(o,cityInsetWalls(model,evidence.byBuilding,false,()=>assert.fail())),baseline)
assert.equal(JSON.stringify(shops),frozen)
assert.equal(JSON.stringify(payload.shops.filter(x=>x.buildingId===id)),frozen)
assert.deepEqual(candidate.props,baseline.props)
assert.deepEqual(candidate.shadows,baseline.shadows)
function tris(m){const t=[];for(let i=0;i<m.i.length;i+=3)t.push(m.i.slice(i,i+3).map(j=>m.v.slice(j*11,j*11+11)));return t}
const clean=tris(baseline.main),changed=tris(candidate.main),start=4,n=receipts[0].triangles
assert.deepEqual([...changed.slice(0,start),...changed.slice(start+3+n)],[...clean.slice(0,start),...clean.slice(start+2)])
const uv=([x,y,z])=>{
 const a=x-p.west[0],b=-z-p.west[1]
 return [a*p.ux+b*p.uz,y,-a*p.nx-b*p.nz]
}
const area=r=>Math.abs(polygonArea(r)),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function clip(p,q){
 let r=p
 for(let i=0;i<q.length;i++){
  const a=q[i],b=q[(i+1)%q.length],out=[]
  for(let j=0;j<r.length;j++){
   const x=r[j],y=r[(j+1)%r.length],u=cross(a,b,x),v=cross(a,b,y),s=u>=-1e-10,t=v>=-1e-10
   if(s)out.push(x)
   if(s!==t){const c=u/(u-v);out.push(x.map((n,k)=>n+c*(y[k]-n)))}
  }
  r=out
 }
 return r
}
const verified=[],mats=new Set
let lower=0,upper=0,deep=0
for(const [j,t] of changed.slice(start,start+n+3).entries()){
 const sample=t.map(uv),path=sample.map(p=>p.slice(0,2))
 if(polygonArea(path)<0)path.reverse()
 const a=area(path);assert(a>1e-7)
 const box=[Math.min(...path.map(q=>q[0])),Math.min(...path.map(q=>q[1])),Math.max(...path.map(q=>q[0])),Math.max(...path.map(q=>q[1]))]
 for(const [q,r] of verified)if(box[0]<r[2]+1e-10&&box[2]>r[0]-1e-10&&box[1]<r[3]+1e-10&&box[3]>r[1]-1e-10)assert(area(clip(path,q))<1e-7)
 verified.push([path,box])
 if(j<3){
  lower+=a
  for(const [k,[x,y,d]] of sample.entries()){
   const v=t[k],orig=clean[start][0]
   assert(y>=0&&y<=5&&Math.abs(d)<1e-8)
   assert.deepEqual(v.slice(3,7),orig.slice(3,7))
   assert.deepEqual(v.slice(9,11),orig.slice(9,11))
   assert(Math.abs(v[7]-(p.width-x))<1e-8&&v[8]===y)
  }
 }else{
  upper+=a
  assert(t.every(v=>v.every(Number.isFinite)&&v[9]===0&&v[6]===t[0][6]))
  mats.add(t[0][6])
  for(const [x,y,d] of sample){
   assert(x>=-1e-8&&x<=p.width+1e-8&&y>=5&&y<=9.3&&d>=-1e-8&&d<=.19+1e-8)
   deep=Math.max(deep,d)
  }
 }
}
assert(Math.abs(lower-p.width*5)<1e-8&&Math.abs(upper-p.width*4.3)<1e-8&&Math.abs(deep-.19)<1e-8)
for(const k of ['white','dark','bluegray','aqua','terracotta'])assert(mats.has(swatch(k)))
const sha=createHash('sha256').update(Buffer.from(new Float32Array(candidate.main.v).buffer)).update(Buffer.from(new Uint16Array(candidate.main.i).buffer)).digest('hex')
console.log(JSON.stringify({...receipts[0],lowerArea:lower,upperArea:upper,maxInset:deep,streetNear:p.streetNear,streetFar:p.streetFar,sha}))
