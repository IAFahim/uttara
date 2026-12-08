import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {cityProfile,emitCityFacades,prepareCityInset} from '../../site/city-building.js'
import {buildingMeasures,geometry,makeFeatures,polygonArea,swatch} from '../../site/render-geometry.js'
import {planBauniaLongFacade,bauniaLongWalls} from '../../site/architecture-baunia-long.js'

const data=JSON.parse(readFileSync(new URL('../../site/data/world.json',import.meta.url)))
const id='w1127330897',roadId='w498147126:4896302819:4896302776',mode='style-estimate'
const model=makeFeatures(data,cityProfile),o=model.registry.get(id),raw=o.f,route=model.registry.get(roadId).f
const opts={context:true,priorParts:0}, plan=planBauniaLongFacade(model,o,opts)
assert(plan&&plan.road===roadId)
assert.deepEqual(emitCityFacades(model,o,{context:true,detailed:true},()=>assert.fail()),{parts:0,estimateParts:0})
assert.equal(prepareCityInset(model,o),undefined)
assert.deepEqual([plan.min,plan.h],[0,9.3])
assert.equal(plan.mode,mode)
for(const bad of [{...opts,context:false},{...opts,priorParts:1},{...opts,shops:[{}]}])assert(!planBauniaLongFacade(model,o,bad))
const fixture=(f=raw,r=route,buildings=[],water=[])=>makeFeatures({buildings:[f,...buildings],roads:[r],water},cityProfile)
for(const f of [{...raw,id:'w3'},{...raw,name:'invented'},{...raw,amenity:'school'},
  {...raw,shop:'convenience'},{...raw,heightSource:'height'},{...raw,height:9.4},
  {...raw,minHeight:.2},{...raw,levels:2},{...raw,holes:[[[290,-535],[291,-534],[290,-534]]]},
  {...raw,pts:raw.pts.map(([x,z])=>[x+.01,z])},{...raw,pts:[raw.pts[0],raw.pts[1],raw.pts[3],raw.pts[2]]}]){
 const m=fixture(f);assert(!planBauniaLongFacade(m,m.registry.get(f.id),opts))
}
for(const r of [{...route,id:roadId+'a'},{...route,layer:1},{...route,bridge:true},{...route,access:'private'},
  {...route,pts:[[241.3,-596.4],[250.5,-520.8]]},{...route,width:6}]){
 const m=fixture(raw,r);assert(!planBauniaLongFacade(m,m.registry.get(id),opts))
}
const blocker={id:'w1',osmId:'w1',type:'yes',height:3,pts:[[265,-530],[269,-531],[270,-527],[265,-527]]}
for(const [buildings,water] of [[[blocker],[]],[[],[{...blocker,type:'water'}]]]){
 const m=fixture(raw,route,buildings,water);assert(!planBauniaLongFacade(m,m.registry.get(id),opts))
}
const nobody=fixture(raw,route,[{...blocker,pts:blocker.pts.map(([x,z])=>[x,z+30])}])
assert(planBauniaLongFacade(nobody,nobody.registry.get(id),opts))
const render=(o,decorate)=>geometry({features:[o]},[],new Map,undefined,undefined,decorate)
const base=render(o),receipts=[]
const result=render(o,m=>bauniaLongWalls(m,plan,r=>receipts.push(r)))
const [{triangles}]=receipts
assert.deepEqual(receipts,[{id,mode,panels:8,openings:0,triangles:226}])
const points=(m,i)=>m.v.slice(i*11,i*11+11)
function trianglesOf(m){
 const out=[]
 for(let i=0;i<m.i.length;i+=3)out.push(m.i.slice(i,i+3).map(j=>points(m,j)))
 return out
}
assert.deepEqual(base.shadows,result.shadows)
assert.deepEqual(base.props,result.props)
const selected=trianglesOf(result.main)
assert.deepEqual(trianglesOf(base.main).slice(2),selected.slice(triangles))
const projected=[];let sum=0,deep=0
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const pos=([x,y,z])=>{
 const dx=x-plan.a[0],dz=-z-plan.a[1]
 return [dx*plan.ux+dz*plan.uz,y,-dx*plan.nx-dz*plan.nz]
}
function area(r){return Math.abs(polygonArea(r))}
function clip(p,q){
 let r=p
 for(let i=0;i<q.length;i++){
  const a=q[i],b=q[(i+1)%q.length],result=[]
  for(let j=0;j<r.length;j++){
   const x=r[j],y=r[(j+1)%r.length],u=cross(a,b,x),v=cross(a,b,y),here=u>=-1e-10,next=v>=-1e-10
   if(here)result.push(x)
   if(here!==next){const t=u/(u-v);result.push(x.map((n,k)=>n+t*(y[k]-n)))}
  }
  r=result
 }
 return r
}
for(const tri of selected.slice(0,triangles)){
 assert(tri.flat().every(Number.isFinite));assert(tri.every(q=>q[6]===tri[0][6]&&q[9]===0))
 const allowed=['concrete','plaster','stone','brick','terracotta'].map(swatch)
 assert(allowed.includes(tri[0][6]))
 const r=tri.map(pos)
 for(const [u,y,d] of r){
  assert(u>=-1e-8&&u<=plan.width+1e-8&&y>=0&&y<=plan.h)
  assert(d>=-1e-8&&d<=plan.maxDepth+1e-8)
  deep=Math.max(deep,d)
 }
 const p=r.map(([u,y])=>[u,y]);if(polygonArea(p)<0)p.reverse()
 const a=area(p);assert(a>1e-6)
 for(const q of projected)assert(area(clip(p,q))<1e-7,'facade triangles overlap in plan projection')
 projected.push(p);sum+=a
}
assert(Math.abs(sum-plan.width*plan.h)<1e-8,'wall projection has gaps')
assert(deep>0.16&&deep<=.16500001)
for(const ring of [raw.pts,[...raw.pts].reverse()])for(let i=0;i<ring.length;i++){
 const m=fixture({...raw,pts:ring.slice(i).concat(ring.slice(0,i))}),o=m.registry.get(id),p=planBauniaLongFacade(m,o,opts)
 const r=[];assert(p);render(o,w=>bauniaLongWalls(w,p,x=>r.push(x)));assert.deepEqual(r,receipts)
 assert.deepEqual(buildingMeasures(o),buildingMeasures(model.registry.get(id)))
}
const sha=createHash('sha256').update(Buffer.from(new Float32Array(result.main.v).buffer)).update(Buffer.from(new Uint16Array(result.main.i).buffer)).digest('hex')
console.log(JSON.stringify({id,panels:8,openings:0,triangles,projectedWallArea:sum,maxInset:deep,unchangedOtherTriangles:selected.length-triangles,sha}))
