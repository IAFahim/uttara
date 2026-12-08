import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {Mesh,geometry,makeFeatures,polygonArea,swatch} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {sector18FlatBasis,sector18FlatPlan,sector18FlatWall,writeSector18Flat} from '../site/architecture-sector18-flat.js'
import {appendSmuct} from '../site/landmarks/smuct.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=f=>readFileSync(new URL('../site/'+f,import.meta.url)),json=f=>JSON.parse(read(f))
const world=json('data/world.json'),m=makeFeatures(world,cityProfile),e=indexStreetEvidence(json('data/street-evidence.json'),world)
const id='w988076683',o=m.registry.get('buildings:'+id),shops=e.byBuilding.get(id)
assert.equal(createHash('sha256').update(read('landmarks/sector18-community.js')).digest('hex'),'da13b42212b243ea56a9bf32f873ceaeb45f9723687ee2562c1e569e07cd7fe1')
assert.ok(!o.f.name&&!shops?.length)
const opts={context:true,shops,detailed:true,priorParts:emitCityFacades(m,o,{context:true,shops,detailed:true},()=>assert.fail('projection')).parts}
const p=sector18FlatPlan(m,o,opts)
assert.ok(p);assert.equal(p.basis,sector18FlatBasis);assert.equal(p.h,9.3);assert.equal(p.min,0)
assert.equal(p.road,'w1387959664:12848432164:12848432163')
assert.ok(p.streetClearance>4.8&&p.streetClearance<4.85)
assert.ok(p.frontageBand>13&&p.frontageBand<13.1)
assert.equal(p.depth,.24)
for(const n of [{context:false},{priorParts:1},{shops:[{}]}])assert.equal(sector18FlatPlan(m,o,{...opts,...n}),undefined)
assert.equal(sector18FlatPlan(m,{...o,f:{...o.f,name:'Unpermitted placement'}},opts),undefined)
assert.equal(sector18FlatPlan(m,{...o,rr:[o.rr[0].map((v,i)=>i===3?[v[0]+.2,v[1]]:v)]},opts),undefined)
const worldAt=(u,d)=>[p.a[0]+u*p.ux+d*p.nx,p.a[1]+u*p.uz+d*p.nz]
const inject=n=>{
 const q=new Map(m.grid),a=worldAt(9,2),k=a.map(v=>Math.floor(v/512)).join(',')
 q.set(k,[...(q.get(k)||[]),n])
 return {...m,grid:q}
}
assert.equal(sector18FlatPlan(inject({layer:'buildings',rr:[[worldAt(9,2),worldAt(11,2),worldAt(11,4),worldAt(9,4)]]}),o,opts),undefined)
assert.equal(sector18FlatPlan(inject({layer:'roads',width:1.2,f:{},rr:[[worldAt(9,-2),worldAt(10,3)]]}),o,opts),undefined)

const skin=new Mesh()
assert.deepEqual(writeSector18Flat(skin,p),{openings:7,recessedPanels:14})
assert.equal(skin.i.length/3,426);assert.equal(skin.v.length/11,552)
const local=([x,y,Z])=>[(x-p.a[0])*p.ux+(-Z-p.a[1])*p.uz,y,(x-p.a[0])*p.nx+(-Z-p.a[1])*p.nz]
const xyz=(m,i)=>m.v.slice(i*11,i*11+3),key=v=>v.map(x=>Math.round(x*1e6)).join(',')
const edge=(a,b)=>[key(a),key(b)].sort().join('|')
const triangles=m=>Array.from({length:m.i.length/3},(_,i)=>m.i.slice(i*3,i*3+3).map(k=>xyz(m,k)))
const distinct=new Set(),seams=new Map(),faceKey=t=>t.map(key).sort().join('|')
for(const t of triangles(skin)){
 const k=faceKey(t);assert.ok(!distinct.has(k));distinct.add(k)
 const A=t[1].map((x,j)=>x-t[0][j]),B=t[2].map((x,j)=>x-t[0][j])
 assert.ok(Math.hypot(A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0])>1e-9)
 for(let i=0;i<3;i++){
  const a=t[i],b=t[(i+1)%3],k=edge(a,b),j=seams.get(k)??[0,0]
  seams.set(k,[j[0]+1,j[1]+(key(a)<key(b)?1:-1)])
 }
}
function pointIn(q,r){
 let inside=false
 for(let j=r.length-1,i=0;i<r.length;j=i++){
  const [a,b]=r[j],[c,d]=r[i],dx=c-a,dz=d-b,px=q[0]-a,pz=q[1]-b
  if(Math.abs(px*dz-pz*dx)<1e-7&&px*dx+pz*dz>=-1e-7&&px*dx+pz*dz<=dx*dx+dz*dz+1e-7)return true
  if((b>q[1])!==(d>q[1])&&q[0]<a+(q[1]-b)*dx/dz)inside=!inside
 }
 return inside
}
for(let i=0;i<skin.v.length/11;i++){
 const v=xyz(skin,i),[u,y,d]=local(v)
 assert.ok(u>=-1e-8&&u<=p.width+1e-8&&y>=p.min&&y<=p.h&&d>=-p.depth-1e-8&&d<=1e-8)
 assert.ok(pointIn([v[0],-v[2]],o.rr[0]))
}
const [[a,z],[b,Z]]=[p.a,p.b],outside=[[a,p.min,-z],[b,p.min,-Z],[b,p.h,-Z],[a,p.h,-z]]
const border=new Set(outside.map((v,i)=>edge(v,outside[(i+1)%4])))
for(const [k,[q,r]] of seams)if(border.delete(k))assert.equal(q,1)
else assert.deepEqual([q,r],[2,0],k)
assert.equal(border.size,0)

const meshLoc=triangles(skin).map(r=>r.map(local))
function depthOf(u,y){
 const hits=[]
 for(let i=0;i<meshLoc.length;i++){
  const [A,B,C]=meshLoc[i],x=B[0]-A[0],z=B[1]-A[1],a=C[0]-A[0],b=C[1]-A[1],det=x*b-a*z
  if(Math.abs(det)<1e-9)continue
  const s=((u-A[0])*b-(y-A[1])*a)/det,t=(x*(y-A[1])-z*(u-A[0]))/det
  if(s>=-1e-8&&t>=-1e-8&&s+t<=1+1e-8)hits.push([A[2]+s*(B[2]-A[2])+t*(C[2]-A[2]),skin.v[skin.i[i*3]*11+6]])
 }
 assert.ok(hits.length);return hits.sort((a,b)=>b[0]-a[0])[0]
}
for(let x=0;x<7;x++)for(let y=0;y<3;y++){
 const [d,mat]=depthOf(1.5+(x+.47)*(p.width-3)/7,.52+(y+.45)*(p.h-.94)/3)
 assert.ok(Math.abs(d+.24)<1e-9);assert.equal(mat===swatch('glass'),y===0)
}
assert.ok(Math.abs(depthOf(1,5)[0])<1e-9)

const draw=(g,d)=>geometry(g,null,new Map(),null,appendSmuct,d)
const receipt=[],apply=(mesh,b)=>sector18FlatWall(mesh,b===o?p:null,r=>receipt.push(r))
const byFeature={features:[o]},old=draw(byFeature),replacement=draw(byFeature,apply)
const expected={id,mode:'style-estimate',basis:'mapped-envelope-estimate',openings:7,recessedPanels:14,triangles:426}
assert.deepEqual(receipt,[expected])
const leftovers=new Set(triangles(replacement.main).map(faceKey))
const removed=triangles(old.main).map(faceKey).filter(t=>!leftovers.has(t)).sort()
assert.deepEqual(removed,[faceKey(outside.slice(0,3)),faceKey([outside[0],outside[2],outside[3]])].sort())
assert.deepEqual(replacement.shadows,old.shadows);assert.deepEqual(replacement.props,old.props)
const roof=m=>m.v.filter((_,i,v)=>v[i-i%11+9]===6)
assert.deepEqual(roof(replacement.main),roof(old.main))
const outsideWrap=new Mesh(),wrapped=sector18FlatWall(outsideWrap,p,()=>assert.fail('reverse wall replaced'))
wrapped.wall(p.b,p.a,0,9.3,0);assert.equal(outsideWrap.i.length,6)
if(process.argv.includes('--installed')){
 const applied=[],walls=cityInsetWalls(m,e.byBuilding,true,r=>applied.push(r))
 assert.deepEqual(draw(byFeature,walls),replacement);assert.deepEqual(applied,[expected])
 assert.deepEqual(draw(byFeature,cityInsetWalls(m,e.byBuilding,false,()=>assert.fail('disabled mode'))),old)
}
const g=m.groups.find(g=>g.features.includes(o)),existing=cityInsetWalls(m,e.byBuilding,true)
const baseWalls=(mesh,b)=>b!==o?existing(mesh,b):mesh
const a0=draw(g,baseWalls),b0=draw(g,(mesh,b)=>b===o?apply(mesh,b):existing(mesh,b))
const packed=m=>m.v.length/11*28+m.i.length*2
assert.ok(b0.main.v.length/11<=65535)
assert.equal(packed(b0.main)-packed(a0.main),17888)
assert.deepEqual(a0.shadows,b0.shadows);assert.deepEqual(a0.props,b0.props)

const insideU=r=>{
 for(const [limit,k] of [[0,1],[p.width,-1]]){
  const out=[]
  for(let i=0;i<r.length;i++){
   const a=r[i],b=r[(i+1)%r.length],aV=(a[0]-limit)*k,bV=(b[0]-limit)*k
   if(aV>=0)out.push(a)
   if((aV<0)!==(bV<0)){const t=aV/(aV-bV);out.push(a.map((x,j)=>x+(b[j]-x)*t))}
  }
  r=out
 }
 return r
}
const roadGroup=m.groups.filter(g=>g.layer==='roads'&&g.b[0]<-2250&&g.b[2]>-2360&&g.b[1]<-890&&g.b[3]>-950)
let first=Infinity
for(const group of roadGroup)for(const f of triangles(draw(group).main)){
 if(!f.every(v=>v[1]>=-.1&&v[1]<=.6))continue
 const q=insideU(f.map(local)),d=q.map(t=>t[2])
 if(q.length<3||Math.abs(polygonArea(q.map(t=>[t[0],t[2]])))<1e-8||Math.max(...d)<-.4||Math.min(...d)>18)continue
 first=Math.min(first,...d)
}
assert.ok(first>4.95&&first<5.02,first)
const overlapsRectangle=(r,l,d,u,v)=>{
 const box=[[l,d],[u,d],[u,v],[l,v]]
 for(const sides of [r,box])for(let i=0;i<sides.length;i++){
  const a=sides[i],b=sides[(i+1)%sides.length],dx=b[0]-a[0],dy=b[1]-a[1]
  const project=([x,y])=>x*dy-y*dx,a0=r.map(project),b0=box.map(project)
  if(Math.max(...a0)<=Math.min(...b0)+1e-8||Math.max(...b0)<=Math.min(...a0)+1e-8)return false
 }
 return true
}
let neighboringDetails=0
for(const group of m.groups)if(group.layer==='buildings'&&group.b[0]<-2260&&group.b[2]>-2350&&group.b[1]<-885&&group.b[3]>-949)
 for(const q of group.features)if(q!==o&&q.b[0]<-2260&&q.b[2]>-2350&&q.b[1]<-885&&q.b[3]>-949){
  emitCityFacades(m,q,{context:true,shops:e.byBuilding.get(q.id),detailed:true},shape=>{
   const co=Math.cos(shape.yaw??0),sn=Math.sin(shape.yaw??0)
   const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
    const u=a*shape.w/2,v=b*shape.d/2
    const [x,,z]=local([shape.x+u*co+v*sn,0,-(shape.z-u*sn+v*co)])
    return [x,z]
   })
   assert.ok(!overlapsRectangle(ring,0,-p.depth,p.width,p.frontageBand),q.id+' collides with routed frontage')
   neighboringDetails++
  })
 }
assert.ok(neighboringDetails>0)
const ledgerArg=process.argv.indexOf('--ledger')
if(process.argv.includes('--verify-ledger')||ledgerArg>=0){
 const fixture=JSON.parse(readFileSync(new URL('./sector18-flat-v15.json',import.meta.url)))
 const report=ledgerArg>=0?JSON.parse(readFileSync(process.argv[ledgerArg+1])):json('data/city-building-coverage.json')
 const before=structuredClone(fixture.tiles),after=structuredClone(fixture.tiles)
 for(const r of after){
  r.intersects.plainMass--;r.intersects.modeledFacade++
  if(r.tile[0]===-10){r.anchored.plainMass--;r.anchored.modeledFacade++;delete r.examples.plainMass;r.style='READY'}
 }
 for(const row of after)assert.deepEqual(report.cells.find(c=>c.tile.join(',')===row.tile.join(',')),row)
 const restored=report.cells.map(r=>before.find(f=>f.tile.join(',')===r.tile.join(','))??r)
 assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),fixture.cellsSha256)
 const summary=structuredClone(fixture.summary)
 for(const [k,d] of [['styleReadyCells',1],['insetBuildings',1],['insetOpenings',7],['withFacade',1],['withEstimatedFacade',1],['mainTriangles',424]])summary[k]+=d
 summary.classes.modeledFacade++;summary.classes.plainMass--
 assert.deepEqual(report.summary,summary)
}
console.log(JSON.stringify({id,receipt:expected,basis:sector18FlatBasis,minMainRoadMeshDistance:first,guardClearance:p.streetClearance,sightBand:p.frontageBand,neighboringDetails,triangles:424,vertices:548,packedBytes:17888}))
