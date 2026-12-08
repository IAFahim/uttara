import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {hasInlandEstimate,inlandWallMesh,inlandWallPlan,writeInlandWall} from '../site/architecture-inland-bd.js'
import {Mesh,geometry,makeFeatures,polygonArea,swatch} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=f=>readFileSync(new URL('../site/'+f,import.meta.url))
const json=f=>JSON.parse(read(f)),sha=b=>createHash('sha256').update(b).digest('hex')
const world=json('data/world.json'),baseline=json('data/city-building-coverage.json')
const e=indexStreetEvidence(json('data/street-evidence.json'),world),m=makeFeatures(world,cityProfile),terrain=m.groups.filter(g=>g.layer==='water')
const target=new Map([['w593598873',[9.48,14.87]],['w507890230',[24.45,48.52]],['w502253561',[32.63,32.63]]])
const activeWalls=cityInsetWalls(m,e.byBuilding,true)
function projected(n,emit){for(const detailed of [false,true])emitCityFacades(m,n,{context:true,shops:e.byBuilding.get(n.id),detailed},emit)}
const opts={context:true,priorParts:0,projected}
const draw=(group,walls)=>geometry(group,null,new Map(),null,null,walls)
const mm=x=>Math.round(x*1e6)
const k=p=>p.map(mm).join(',')
const edge=(a,b)=>[k(a),k(b)].sort().join('|')
const tri=(q,size=3)=>Array.from({length:q.i.length/3},(_,j)=>q.i.slice(j*3,j*3+3).map(i=>q.v.slice(i*11,i*11+size)))
const tkey=t=>t.map(k).sort().join('|')
const packed=q=>q.v.length/11*28+q.i.length*2
const scope=[]
assert.equal(sha(read('data/world.json')),'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc')
assert.equal(sha(read('data/street-evidence.json')),'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c')
assert.equal(sha(read('textures/base.png')),'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca')
assert.equal(sha(read('textures/emission.png')),'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda')
assert.equal(sha(read('textures/attributes.png')),'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa')
assert.ok(!hasInlandEstimate('w593598872'))
for(const [id,[visibility,road]] of target){
 const o=m.registry.get('buildings:'+id),receipt=[],plan=inlandWallPlan(m,o,opts),one={features:[o]}
 assert.ok(plan&&hasInlandEstimate(id),id)
 assert.ok(plan.visibility>visibility&&plan.clearance>road&&plan.waterClearance>50)
 assert.equal(plan.depth,.18)
 assert.equal(plan.air,14)
 projected(o,()=>assert.fail('prior protruding facade'))
 const pos=(u,d)=>[plan.a[0]+u*plan.ux+d*plan.nx,plan.a[1]+u*plan.uz+d*plan.nz]
 const local=([x,y,Z])=>[(x-plan.a[0])*plan.ux+(-Z-plan.a[1])*plan.uz,y,(x-plan.a[0])*plan.nx+(-Z-plan.a[1])*plan.nz]
 const project=p=>local([p[0],0,-p[1]])
 const inView=pt=>{const [u,,d]=project(pt);return u>=plan.l-.7&&u<=plan.r+.7&&d>=-.7&&d<=14.7}
 assert.ok(!e.byBuilding.get(id)?.length)
 for(const q of e.poles)assert.ok(!inView(q.pt),q.id)
 for(const q of e.lines)for(let i=1;i<q.pts.length;i++){
  const [a,,b]=project(q.pts[i-1]),[c,,d]=project(q.pts[i])
  assert.ok(Math.max(a,c)<plan.l-.7||Math.min(a,c)>plan.r+.7||Math.max(b,d)<-.7||Math.min(b,d)>14.7,q.id)
 }
 for(const f of [...world.landmarks,...(world.trees??[]),...(world.props??[])])if(Array.isArray(f.pt))assert.ok(!inView(f.pt),f.id)
 for(const bad of [{context:false},{priorParts:1},{shops:[{}]},{projected:undefined}])assert.equal(inlandWallPlan(m,o,{...opts,...bad}),undefined)
 for(const bad of [{name:'unknown'},{heightSource:'levels-estimate'},{office:'unknown'},{pts:[...o.f.pts.slice(1),pos(0,.1)]}])assert.equal(inlandWallPlan(m,{...o,f:{...o.f,...bad}},opts),undefined)
 const s=pos(plan.width/2,4),center=plan.width/2
 const inject={layer:'buildings',f:{height:2.5},rr:[[pos(center-.2,3.8),pos(center+.2,3.8),pos(center+.2,4.2),pos(center-.2,4.2)]],b:[s[0]-.3,s[1]-.3,s[0]+.3,s[1]+.3],area:.16}
 const grid=new Map(m.grid),cell=s.map(d=>Math.floor(d/512)).join(',')
 grid.set(cell,[...grid.get(cell),inject])
 assert.equal(inlandWallPlan({...m,grid},o,{...opts,projected(n,emit){if(n!==inject)projected(n,emit)}}),undefined)
 assert.equal(inlandWallPlan(m,o,{...opts,projected(n,emit){emit({x:s[0],z:s[1],y:2.5,w:1,d:1,h:1})}}),undefined)
 assert.equal(inlandWallPlan(m,o,{...opts,projected(n,emit){emit({x:s[0],z:s[1],y:2.5,w:NaN,d:1,h:1})}}),undefined)
 assert.ok(inlandWallPlan(m,o,{...opts,projected(n,emit){projected(n,emit);emit({x:s[0],z:s[1],y:30,w:1,d:1,h:1})}}))
 const flood={layer:'water',b:[s[0]-.3,s[1]-.3,s[0]+.3,s[1]+.3],features:[inject]}
 assert.equal(inlandWallPlan({...m,groups:[...m.groups,flood]},o,opts),undefined)
 assert.ok(terrain.length)

 const mesh=new Mesh()
 writeInlandWall(mesh,plan,swatch('concrete'),13,3.1)
 assert.equal(mesh.i.length/3,50);assert.equal(mesh.v.length/11,112)
 const P=(v,y)=>[v[0],y,-v[1]],outer=[P(plan.a,0),P(plan.b,0),P(plan.b,9.3),P(plan.a,9.3)]
 const seen=new Set(),seams=new Map(),patch=tri(mesh)
 for(const t of patch){
  const key=tkey(t);assert.ok(!seen.has(key));seen.add(key)
  const [A,B,C]=t.map(local)
  const area=Math.hypot((B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),(B[0]-A[0])*(C[2]-A[2])-(B[2]-A[2])*(C[0]-A[0]),(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))
  assert.ok(area>1e-8)
  for(let i=0;i<3;i++){
   const a=t[i],b=t[(i+1)%3],key=edge(a,b),[n,d]=seams.get(key)??[0,0]
   seams.set(key,[n+1,d+(k(a)<k(b)?1:-1)])
  }
 }
 const outline=new Set(outer.map((p,i)=>edge(p,outer[(i+1)%4])))
 for(const [key,[n,d]] of seams)if(outline.delete(key))assert.equal(n,1)
 else assert.deepEqual([n,d],[2,0],id+' '+key)
 assert.equal(outline.size,0)
 for(const t of patch.flat()) {
  const [u,y,d]=local(t)
  assert.ok(u>=-1e-8&&u<=plan.width+1e-8&&y>=0&&y<=9.3&&d>=-.18000001&&d<=1e-8)
  const v=[t[0],-t[2]],ring=o.rr[0]
  for(let i=0;i<4;i++){
   const [x,z]=ring[i],[X,Z]=ring[(i+1)%4]
   assert.ok((Math.sign(polygonArea(ring))*((X-x)*(v[1]-z)-(Z-z)*(v[0]-x)))>=-1e-8)
  }
 }
 const along=patch.map(t=>t.map(local)),tol=1e-8
 function depthsAt(u,y){
  const found=[]
  for(const t of along){
   const [A,B,C]=t,dx=B[0]-A[0],dy=B[1]-A[1],ex=C[0]-A[0],ey=C[1]-A[1],det=dx*ey-dy*ex
   if(Math.abs(det)<tol)continue
   const b=((u-A[0])*ey-(y-A[1])*ex)/det,c=(dx*(y-A[1])-dy*(u-A[0]))/det
   if(b>-tol&&c>-tol&&b+c<1+tol)found.push(A[2]+b*(B[2]-A[2])+c*(C[2]-A[2]))
  }
  return found
 }
 for(const y of [1.95,5.05,8.15])for(const f of [.16,.50,.84]){
  const depths=depthsAt(plan.l+(plan.r-plan.l)*f,y)
  assert.ok(depths.length>0&&depths.every(v=>Math.abs(v+.18)<tol),[id,y,f,depths])
 }
 assert.ok(depthsAt(plan.l*.50,4).every(d=>Math.abs(d)<tol))
 assert.ok(!mesh.v.filter((_,i)=>i%11===6).includes(swatch('glass')))
 const base=draw(one),withWall=(mm,n)=>n===o?inlandWallMesh(mm,plan,r=>receipt.push(r)):activeWalls(mm,n)
 const next=draw(one,withWall)
 assert.deepEqual(receipt,[{id,mode:'style-estimate',basis:'mapped-opaque-side-estimate',openings:0,recessedPanels:3,triangles:50}])
 const origWith=tri(base.main,11),newWith=tri(next.main,11),actual=new Set(newWith.map(tkey)),removed=origWith.filter(t=>!actual.has(tkey(t))).map(t=>tkey(t.map(p=>p.slice(0,3)))).sort()
 assert.deepEqual(removed,[tkey(outer.slice(0,3)),tkey([outer[0],outer[2],outer[3]])].sort())
 assert.deepEqual(base.shadows,next.shadows);assert.deepEqual(base.props,next.props)
 assert.equal(packed(next.main)-packed(base.main),3312)
 const g=m.groups.find(g=>g.layer==='buildings'&&g.features.includes(o))
 const before=draw(g,(mesh,n)=>n===o?mesh:activeWalls(mesh,n)),after=draw(g,withWall)
 assert.equal(packed(after.main)-packed(before.main),3312)
 assert.ok(after.main.v.length/11<65536)
 assert.deepEqual(before.shadows,after.shadows);assert.deepEqual(before.props,after.props)
 const baseActual=draw(one,activeWalls)
 if(process.argv.includes('--installed'))assert.deepEqual(baseActual,next)
 else assert.deepEqual(baseActual,base)
 scope.push({id,mainPackedBytes:3312,originalTrianglesRemoved:2,addedTriangles:48,footprintArea:o.area,visibility:plan.visibility,clearance:plan.clearance,waterClearance:plan.waterClearance})
}
console.log(JSON.stringify(scope))

const ledger=process.argv.indexOf('--ledger')
if(ledger>=0){
 const before=process.argv.indexOf('--before')
 const full=JSON.parse(readFileSync(process.argv[ledger+1]))
 const prior=before<0?baseline:JSON.parse(readFileSync(process.argv[before+1]))
 if(before<0)assert.equal(sha(read('data/city-building-coverage.json')),'151b9a57b7483eaad5955a1c44e01bf7939cd3c2762364456c4c9e760fc97a5d')
 for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(prior[k],full[k])
 assert.equal(prior.cells.length,1008);assert.equal(full.cells.length,1008)
 const cells=new Map([
  ['-15,-13',{anchor:true,id:'w593598873',ready:true}],['-5,9',{anchor:false,id:'w507890230',ready:false}],['-5,10',{anchor:true,id:'w507890230',ready:true}],
  ['-4,-6',{anchor:false,id:'w502253561',ready:false}],['-4,-5',{anchor:true,id:'w502253561',ready:true}],
  ['-3,-6',{anchor:false,id:'w502253561',ready:true}],['-3,-5',{anchor:false,id:'w502253561',ready:true}]
 ])
 const sourceOrder=new Map(world.buildings.map((f,i)=>[f.id,i])),statusDiff=[]
 for(const [j,c] of full.cells.entries()){
  const old=prior.cells[j],next=structuredClone(old),code=c.tile.join(','),change=cells.get(code)
  assert.deepEqual(c.tile,old.tile)
  if(change){
   next.intersects.modeledFacade++
   next.intersects.modeledParapetOnly--
   if(change.anchor){next.anchored.modeledFacade++;next.anchored.modeledParapetOnly--}
   if(!next.intersects.modeledParapetOnly)delete next.examples.modeledParapetOnly
   if(!next.examples.modeledFacade||sourceOrder.get(change.id)<sourceOrder.get(next.examples.modeledFacade))next.examples.modeledFacade=change.id
   if(change.ready)next.style='READY'
   assert.equal(c.individualFidelity,'BLOCKED: not individually verified from all sides')
   assert.equal(c.style,change.ready?'READY':'BLOCKED: modeled facade missing')
   statusDiff.push([c.tile,c.style,c.intersects.modeledFacade,c.overlaps])
  }
  assert.deepEqual(c,next,code)
 }
 const expected=structuredClone(prior.summary)
 for(const [k,d] of [['styleReadyCells',5],['anyFacadeCells',2],['insetBuildings',3],['insetPanels',9],['withFacade',3],['withEstimatedFacade',3],['mainTriangles',144]])expected[k]+=d
 expected.classes.modeledFacade+=3
 expected.classes.modeledParapetOnly-=3
 assert.deepEqual(full.summary,expected)
 console.log(JSON.stringify(statusDiff))
}
