import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {riversEdgeId,riversEdgeBasis,riversEdgePlan} from '../site/architecture-rivers-edge-estimate.js'
import {inspectDenseWall} from '../site/architecture-dense-block.js'
import {cityProfile,cityInsetWalls,emitCityFacades} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=p=>JSON.parse(readFileSync(p)),j=f=>read(new URL('../site/data/'+f,import.meta.url))
const world=j('world.json'),S=indexStreetEvidence(j('street-evidence.json'),world),m=makeFeatures(world,cityProfile),g=makeFeatures(world,cityProfile,gameFootprintFor)
const o=m.registry.get(riversEdgeId),shops=S.byBuilding.get(o.id),q=(model)=>({context:true,priorParts:0,shops,streetEvidence:S,
 neighborParts:(q,put,detailed)=>emitCityFacades(model,q,{context:true,detailed,shops:S.byBuilding.get(q.id)},put)})
const draws=[],render=(o,wall)=>geometry({features:[o]},null,new Map(),null,null,wall)
const a=cityInsetWalls(m,S.byBuilding,true,r=>draws.push(r),true,false,S)
const b=cityInsetWalls(m,S.byBuilding,true,r=>assert.fail(r.id),id=>id!==riversEdgeId,false,S)
const p=riversEdgePlan(m,o,q(m))
assert(p&&p.basis===riversEdgeBasis&&p.depth===.16&&p.edge===3&&p.t===.5&&!p.window)
assert.deepEqual(p.panel,[3.65,5.2])
assert.deepEqual(riversEdgePlan(g,g.registry.get(riversEdgeId),q(g)),p)
assert.equal(inspectDenseWall(m,o,q(m),3,.5),null)
assert.strictEqual(o.f,world.buildings.find(f=>f.id===o.id))
assert.deepEqual(shops,[{id:'n13245692212',kind:'restaurant',center:[-3952.8,-1239.5],name:'The Rivers Edge (Cafe Riverfront), Restaurant',buildingId:o.id,attachment:'unique-cover'}])
for(const opt of [{...q(m),shops:[]},{...q(m),shops:[...shops,...shops]},{...q(m),shops:[{...shops[0],attachment:'nearby'}]},
 {...q(m),shops:[{...shops[0],id:'n5'}]},{...q(m),shops:[{...shops[0],center:[-3952.8,-1239.4]}]},{...q(m),priorParts:1},
 {...q(m),streetEvidence:undefined},{...q(m),context:false}])assert.equal(riversEdgePlan(m,o,opt),null)
for(const rr of [undefined,null,[],[null],Array(1),[o.rr[0].toReversed()],[[o.rr[0][0].map(String),...o.rr[0].slice(1)]]])
 assert.equal(riversEdgePlan(m,{...o,rr},q(m)),null)
assert.equal(riversEdgePlan(m,{...o,id:'w99999999999'},q(m)),null)
assert.equal(riversEdgePlan(m,{...o,f:{...o.f,name:'new name'}},q(m)),null)
const center=(i,d)=>[p.x+i*p.ux+d*p.nx,p.z+i*p.uz+d*p.nz],pts=[[-.4,-.9],[.4,-.9],[.4,.8],[-.4,.8]].map(([i,d])=>center(i,d))
for(const layer of ['water','buildings']){
 const f={id:'new-veto',osmId:'new-veto',pts,type:'yes',height:12}
 const copy=makeFeatures({buildings:[o.f,...(layer==='buildings'?[f]:[])],water:layer==='water'?[f]:[]},cityProfile)
 assert.equal(riversEdgePlan(copy,copy.registry.get(o.id),q(copy)),null)
}
const area=p=>Math.abs(polygonArea(p)),X=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
function clip(p,r){
 const sign=Math.sign(polygonArea(r))
 for(let i=0;i<r.length&&p.length;i++){
  const a=r[i],b=r[(i+1)%r.length],next=[]
  for(let j=0;j<p.length;j++){
   const x=p[j],y=p[(j+1)%p.length],s=sign*X(a,b,x),t=sign*X(a,b,y)
   if(s>=0)next.push(x)
   if((s<0)!==(t<0))next.push(x.map((k,z)=>k+s/(s-t)*(y[z]-k)))
  }
  p=next
 }
 return area(p)
}
const before=render(o,b),after=render(o,a),old=before.main,m1=after.main
assert.deepEqual(before.shadows,after.shadows);assert.deepEqual(before.props,after.props)
assert.equal((m1.i.length-old.i.length)/3,32)
assert.deepEqual(draws,[{id:o.id,mode:'style-estimate',basis:riversEdgeBasis,panels:2,openings:0,triangles:34}])
const tri=m=>Array.from({length:m.i.length/3},(_,i)=>m.i.slice(i*3,i*3+3).map(j=>m.v.slice(j*11,j*11+11)))
const u=tri(old),v=tri(m1),start=u.findIndex((r,i)=>JSON.stringify(r)!==JSON.stringify(v[i]))
assert(start>=0);assert.deepEqual(u.slice(start+2),v.slice(start+34))
const project=([x,y,z])=>{const A=x-p.x,B=-z-p.z;return [p.u+A*p.ux+B*p.uz,y,-A*p.nx-B*p.nz]}
const seen=[],[lo,hi]=p.panel,material=u[start][0][6]
let lower=0,total=0
for(const t of v.slice(start,start+34)){
 const moved=t.map(project),r=moved.map(q=>q.slice(0,2))
 for(const earlier of seen)assert(clip(r,earlier)<1e-7)
 seen.push(r);total+=area(r)
 for(const [x,y,d] of moved){
  assert(x>=-1e-8&&x<=p.width+1e-8&&y>=0&&y<=p.h&&d>=-1e-8&&d<=p.depth+1e-8)
  assert(d<1e-8||y>lo&&y<hi)
 }
 const f=clip(r,[[0,0],[p.width,0],[p.width,lo],[0,lo]])
 if(f>1e-8)assert(t.every(x=>x[6]===material))
 lower+=f
}
assert(Math.abs(total-p.width*p.h)<1e-7)
assert(Math.abs(lower-p.width*lo)<1e-7)
const submerged=m.registry.get('buildings:w593589543'),water=m.registry.get('water:w1021034084')
assert.equal(riversEdgePlan(m,submerged,q(m)),null)
assert.deepEqual(render(submerged,b),render(submerged,a))
let flooded=0
for(const t of tri(render(water).main)){
 const r=t.map(([x,y,z])=>[x,-z]);if(area(r)<1e-8)continue
 flooded+=clip(submerged.rr[0],r)
}
assert(Math.abs(flooded-submerged.area)<1e-7)
const initial=j('city-building-coverage.json')
if(process.argv[2]){
 const next=read(process.argv[2]),row=initial.cells.findIndex(c=>c.tile.join(',')==='-16,-5'),expected=structuredClone(initial.cells)
 const c=expected[row]
 for(const group of ['intersects','anchored']){c[group].modeledFacade++;c[group].modeledParapetOnly--}
 c.examples={modeledFacade:o.id}
 c.style='READY'
 assert.deepEqual(next.cells,expected)
 const s=structuredClone(initial.summary)
 for(const name of ['styleReadyCells','anyFacadeCells','withFacade','withEstimatedFacade','insetBuildings'])s[name]++
 s.classes.modeledFacade++;s.classes.modeledParapetOnly--;s.insetPanels+=2;s.mainTriangles+=32
 assert.deepEqual(next.summary,s)
 for(const hash of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(initial[hash],next[hash])
}
console.log(JSON.stringify({styleReady:[-16,-5],id:o.id,panels:2,addedTriangles:32,retainedAnnotation:shops[0].id,
 sourceFootprintArea:o.area,unchangedLowWallArea:lower,requiredNotSurveyed:true,noSpillRows:1007,waterHold:{tile:[-13,-8],id:submerged.id,actualOverlapM2:flooded,totalM2:submerged.area}}))
