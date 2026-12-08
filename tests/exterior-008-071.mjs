import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {smallWallEstimate} from '../site/architecture-small-wall-bd.js'
import {findRoad,geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const ids=new Map([
 ['w988163008',{cell:'-5,-3',overlaps:17,road:'w501601060:4923642147:4923642153',witnessEdge:3}],
 ['w1127331071',{cell:'-5,1',overlaps:20,road:'w1116249839:9981992727:13147334984',witnessEdge:1}]
])
const json=(p)=>JSON.parse(readFileSync(p)),src=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const w=JSON.parse(src('world.json')),m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(src('street-evidence.json')),w)
const featureRenders=(o,planner)=>geometry({features:[o]},null,new Map(),null,null,planner)
const mask=cityInsetWalls(m,e.byBuilding,true,undefined,id=>!ids.has(id)),roof=mesh=>mesh.v.filter((_,i,v)=>v[i-i%11+9]===6)
const legs=p=>p.map((v,i)=>[v,p[(i+1)%p.length]])
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function overlap(p,q){
 for(const [l,r] of [...legs(p),...legs(q)]){
  if(Math.hypot(r[0]-l[0],r[1]-l[1])<1e-8)continue
  const a=p.map(v=>cross(l,r,v)),b=q.map(v=>cross(l,r,v))
  if(Math.max(...a)<=Math.min(...b)+1e-8||Math.max(...b)<=Math.min(...a)+1e-8)return false
 }
 return true
}
function segmentDistance(p,[a,b]){
 const d=b.map((v,i)=>v-a[i]),v=p.map((x,i)=>x-a[i]),k=d.reduce((s,x)=>s+x*x,0)
 const t=k?Math.max(0,Math.min(1,d.reduce((s,x,i)=>s+x*v[i],0)/k)):0
 return Math.hypot(...v.map((x,i)=>x-t*d[i]))
}
function distance(p,q){
 assert.equal(overlap(p,q),false)
 return Math.min(...p.flatMap(v=>legs(q).map(ab=>segmentDistance(v,ab))), ...q.flatMap(v=>legs(p).map(ab=>segmentDistance(v,ab))))
}
for(const [id,c] of ids){
 const o=m.registry.get('buildings:'+id),p=o.rr[0],opts={context:true,priorParts:0,shops:e.byBuilding.get(id)}
 assert.equal(emitCityFacades(m,o,{...opts,detailed:true},()=>assert.fail('street projection')).parts,0)
 assert.ok(!o.f.name&&!o.art.reference&&!o.art.photoPlaced&&!opts.shops?.length)
 assert.equal(o.f.heightSource,'type-estimate');assert.equal(o.f.levels,null)
 const s=smallWallEstimate(m,o,opts)
 assert.ok(s);assert.equal(s.a,p[0]);assert.equal(s.b,p[1])
 assert.deepEqual([s.road,s.depth,s.front,s.half,s.nx<-.98],[null,.12,2,.67,true])
 const l=([x,z])=>[(x-s.x)*s.ux+(z-s.z)*s.uz,(x-s.x)*s.nx+(z-s.z)*s.nz]
 const at=(u,v)=>[s.x+u*s.ux+v*s.nx,s.z+u*s.uz+v*s.nz]
 const band=[[-.77,-.15],[.77,-.15],[.77,2],[-.77,2]]
 const r=findRoad(m,s.x,s.z,{radius:38,paved:true,elevation:0})
 assert.equal(r.road.id,c.road);assert.ok(Math.abs(l([r.x,r.z])[1]/r.dist)<.12)
 const i=c.witnessEdge,a=p[i],b=p[(i+1)%p.length],mid=a.map((v,i)=>(v+b[i])/2)
 const blockedRoad=findRoad(m,...mid,{radius:38,paved:true,elevation:0})
 assert.equal(blockedRoad.road.id,c.road)
 if(i===1)assert.ok(blockedRoad.dist-blockedRoad.width*.5<-.15)
 if(i===3){
  const n=m.registry.get('buildings:w988163007'),vx=blockedRoad.x-mid[0],vz=blockedRoad.z-mid[1],width=Math.hypot(...a.map((v,i)=>v-b[i])),dx=(a[0]-b[0])/width,dz=(a[1]-b[1])/width,t=1-blockedRoad.width*.5/blockedRoad.dist
  const abandoned=[[-.70,0],[.70,0],[.70,t],[-.70,t]].map(([u,v])=>[mid[0]+u*dx+v*vx,mid[1]+u*dz+v*vz])
  assert.ok(overlap(abandoned,n.rr[0]))
 }
 const clear={roads:Infinity,buildings:Infinity,water:Infinity},checks={roads:0,buildings:0,water:0}
 for(const g of m.groups)if(Object.hasOwn(clear,g.layer))for(const q of g.features){
  if(q===o||q.b[0]>s.x+45||q.b[2]<s.x-45||q.b[1]>s.z+45||q.b[3]<s.z-45)continue
  const {main}=featureRenders(q)
  for(let j=0;j<main.i.length;j+=3){
   const tri=main.i.slice(j,j+3).map(k=>l([main.v[k*11],-main.v[k*11+2]]))
   if(Math.abs(polygonArea(tri))<1e-9)continue
   assert.ok(!overlap(tri,band),id+' isolated alternate edge crosses drawn '+q.id)
   clear[g.layer]=Math.min(clear[g.layer],distance(tri,band));checks[g.layer]++
  }
 }
 assert.ok(checks.roads>0&&checks.buildings>0)
 assert.ok(Object.values(clear).every(d=>d>.05),JSON.stringify(clear))
 const rs=[],old=featureRenders(o,mask),after=featureRenders(o,cityInsetWalls(m,e.byBuilding,true,x=>rs.push(x)))
 assert.deepEqual(rs,[{id,mode:'style-estimate',openings:0,panels:1,triangles:18}])
 assert.deepEqual(featureRenders(o,cityInsetWalls(m,e.byBuilding,false)),featureRenders(o))
 assert.deepEqual(roof(after.main),roof(old.main));assert.deepEqual(after.props,old.props);assert.deepEqual(after.shadows,old.shadows)
 assert.equal(after.main.i.length-old.main.i.length,48);assert.equal(after.main.v.length-old.main.v.length,352)
 const orientation=Math.sign(polygonArea(p)),newTris=after.main.i.slice(0,54)
 assert.equal(new Set(newTris).size,36)
 for(const j of new Set(newTris)){
  const [x,y,nz]=after.main.v.slice(j*11,j*11+3),z=-nz
  assert.ok(y>=0&&y<=9.3&&l([x,z])[1]<=1e-7)
  assert.ok(legs(p).every(([u,v])=>orientation*cross(u,v,[x,z])>=-1e-7))
 }
 const grid=new Map(m.grid),key=[Math.floor(s.x/512),Math.floor(s.z/512)].join(',')
 const reject=(layer,ring,f={},width)=>{
  const [xs,zs]=[ring.map(q=>q[0]),ring.map(q=>q[1])]
  grid.set(key,[...(m.grid.get(key)||[]),{id:'clearance-regression',layer,rr:[ring],b:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],f,width}])
  assert.equal(smallWallEstimate({...m,grid},o,opts),null)
 }
 reject('buildings',[at(-.02,.25),at(.02,.25),at(.02,.30),at(-.02,.30)])
 reject('roads',[at(-2,2.2),at(2,2.2)],{highway:'service',layer:0},1)
 assert.equal(smallWallEstimate(m,{...o,rr:[[...p.slice(1),p[0]]]},opts),null)
 console.log('READY modeled',c.cell,c.overlaps+'/'+c.overlaps,id,JSON.stringify({checks,clear,discardedRoadGap:blockedRoad.dist-blockedRoad.width*.5}))
}
if(process.argv.length===4){
 const [base,candidate]=process.argv.slice(2).map(json),cells=new Map([...ids].map(([id,c])=>[c.cell,id]))
 for(const [f,k] of [['world.json','worldSha256'],['street-evidence.json','streetEvidenceSha256'],['block-audit.json','blockAuditSha256']]){
  assert.equal(base[k],candidate[k]);assert.equal(base[k],createHash('sha256').update(src(f)).digest('hex'))
 }
 assert.equal(base.cells.length,1008);assert.equal(candidate.cells.length,base.cells.length)
 for(const [i,old] of base.cells.entries()){
  const expected=structuredClone(old),id=cells.get(old.tile.join(','))
  if(id){
   for(const key of ['intersects','anchored']){
    assert.equal(expected[key].modeledParapetOnly,1)
    expected[key].modeledParapetOnly--;expected[key].modeledFacade++
   }
   assert.equal(expected.examples.modeledParapetOnly,id);delete expected.examples.modeledParapetOnly
   if(id<expected.examples.modeledFacade)expected.examples.modeledFacade=id
   expected.style='READY'
  }
  assert.deepEqual(candidate.cells[i],expected)
 }
 const expected=structuredClone(base.summary)
 for(const k of ['styleReadyCells','withFacade','withEstimatedFacade','insetBuildings','insetPanels'])expected[k]+=2
 expected.classes.modeledParapetOnly-=2;expected.classes.modeledFacade+=2;expected.mainTriangles+=32
 assert.deepEqual(candidate.summary,expected)
 console.log('1,008 exact cell rows compared: only these two changed, no new verified building identity')
}
