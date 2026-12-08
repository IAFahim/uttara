import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {cityProfile,emitCityFacades,prepareCityInset} from '../site/city-building.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {hasSmallWallEstimate,smallWallEstimate,smallWallMesh} from '../site/architecture-small-wall-bd.js'

const data=new URL('../site/data/',import.meta.url),src=readFileSync(new URL('world.json',data))
assert.equal(createHash('sha256').update(src).digest('hex'),'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc')
const w=JSON.parse(src),m=makeFeatures(w,cityProfile),ev=indexStreetEvidence(JSON.parse(readFileSync(new URL('street-evidence.json',data))),w)
const footprints=[
 ['w1420796802',[-5,-12],164,11.305,'w456169099:4524438723:4524438722'],
 ['w587809874',[-16,1],5,58.565,null]
]
const settings=id=>({context:true,priorParts:0,shops:ev.byBuilding.get(id)})
function overlaps(a,b){
 for(const p of [a,b])for(let i=0;i<p.length;i++){
  const [x,z]=p[i],[xx,zz]=p[(i+1)%p.length],dx=xx-x,dz=zz-z
  if(dx*dx+dz*dz<1e-16)continue
  const proj=r=>r.map(([u,v])=>dx*(v-z)-dz*(u-x)),u=proj(a),v=proj(b)
  if(Math.min(...u)>=Math.max(...v)-1e-9||Math.max(...u)<=Math.min(...v)+1e-9)return false
 }
 return true
}
function welding(mesh,p,base){
 const k=i=>mesh.v.slice(i*11,i*11+3).map(x=>Math.round(x*1e7)).join(',')
 const pair=(a,b)=>[a,b].sort().join('|'),ground=new Set(p.map((a,i)=>pair([a[0],0,-a[1]].map(x=>Math.round(x*1e7)).join(','),[p[(i+1)%p.length][0],0,-p[(i+1)%p.length][1]].map(x=>Math.round(x*1e7)).join(','))))
 const counts=new Map(),origin=new Map()
 const add=(store,a,b)=>{const id=pair(a,b),v=store.get(id)??[0,0];v[0]++;v[1]+=a<b?1:-1;store.set(id,v)}
 const old=i=>base.v.slice(i*11,i*11+3).map(x=>Math.round(x*1e7)).join(',')
 for(let j=0;j<base.i.length;j+=3)for(let i=0;i<3;i++)add(origin,old(base.i[j+i]),old(base.i[j+(i+1)%3]))
 for(let j=0;j<mesh.i.length;j+=3){
  const idx=mesh.i.slice(j,j+3),xyz=idx.map(i=>mesh.v.slice(i*11,i*11+3)),a=xyz[1].map((x,k)=>x-xyz[0][k]),b=xyz[2].map((x,k)=>x-xyz[0][k])
  const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],N=Math.hypot(...n)
  assert.ok(N>1e-8)
  for(let j=0;j<3;j++)add(counts,k(idx[j]),k(idx[(j+1)%3]))
  if(idx.every(i=>i<36))for(const i of idx){
   const q=mesh.v.slice(i*11+3,i*11+6)
   assert.ok(n.reduce((s,x,k)=>s+x*q[k],0)/N<-.999)
  }
 }
 for(const [key,[n,orient]] of counts){
  if(ground.delete(key))assert.equal(n,1)
  else{
   assert.equal(n,2,'Nonmanifold seam '+key)
   if(origin.has(key))assert.deepEqual([n,orient],origin.get(key),'Existing seam orientation changed '+key)
   else assert.equal(orient,0,'New seam orientation mismatch '+key)
  }
 }
 assert.equal(ground.size,0)
}
function checkProjection(o,plan){
 const {x,z,ux,uz,nx,nz,depth,front,half}=plan
 const local=([px,pz])=>[(px-x)*ux+(pz-z)*uz,(px-x)*nx+(pz-z)*nz],side=half+.10
 const box=[[-side,-depth-.03],[side,-depth-.03],[side,front],[-side,front]]
 let testedRoadTriangles=0
 for(const g of m.groups)if(['roads','buildings','water'].includes(g.layer))for(const q of g.features){
  if(q===o||q.b[0]>x+50||q.b[2]<x-50||q.b[1]>z+50||q.b[3]<z-50)continue
  const {main}=geometry({features:[q]},null,new Map(),null)
  for(let i=0;i<main.i.length;i+=3){
   const tri=main.i.slice(i,i+3).map(k=>local([main.v[k*11],-main.v[k*11+2]]))
   if(Math.abs(polygonArea(tri))<1e-9)continue
   assert.ok(!overlaps(tri,box),o.id+' overlaps actual drawn '+q.id)
   if(g.layer==='roads')testedRoadTriangles++
  }
 }
 if(plan.road)assert.ok(testedRoadTriangles>0)
}
for(const [id,cell,total,area,road] of footprints){
 const o=m.registry.get('buildings:'+id),opts=settings(id)
 assert.equal(hasSmallWallEstimate(id),true)
 assert.equal(+o.area.toFixed(3),area);assert.equal(emitCityFacades(m,o,{...opts,detailed:true},()=>assert.fail('known prior façade')).parts,0);assert.equal(prepareCityInset(m,o,opts),undefined)
 assert.deepEqual([Math.floor(o.b[0]/256),Math.floor(o.b[1]/256),Math.floor(o.b[2]/256),Math.floor(o.b[3]/256)],[...cell,...cell])
 const plan=smallWallEstimate(m,o,opts)
 assert.ok(plan);assert.equal(plan.road,road)
 const baseArgs=[{features:[o]},null,new Map(),null,null],base=geometry(...baseArgs),receipts=[]
 const after=geometry(...baseArgs,mesh=>smallWallMesh(mesh,plan,v=>receipts.push(v)))
 assert.equal(after.main.i.length-base.main.i.length,48)
 assert.equal(after.main.v.length-base.main.v.length,32*11)
 assert.deepEqual(receipts,[{id,mode:'style-estimate',openings:0,panels:1,triangles:18}])
 const roof=v=>v.filter((_,i,b)=>b[i-i%11+9]===6)
 assert.deepEqual(roof(after.main.v),roof(base.main.v))
 assert.deepEqual(after.shadows,base.shadows);assert.deepEqual(after.props,base.props)
 assert.deepEqual(geometry(...baseArgs,mesh=>smallWallMesh(mesh,smallWallEstimate(m,o,{...opts,context:false}))),base)
 const [x,z]=[plan.x,plan.z],p=o.rr[0],sign=Math.sign(polygonArea(p))
 for(let i=0;i<after.main.v.length;i+=11){
  const X=after.main.v[i],Y=after.main.v[i+1],Z=-after.main.v[i+2]
  if(after.main.v[i+9]!==6)assert.ok(p.every(([a,b],i)=>{const [c,d]=p[(i+1)%p.length];return sign*((c-a)*(Z-b)-(d-b)*(X-a))>=-1e-7}))
  assert.ok(Y>=0&&Y<=9.3)
 }
 welding(after.main,o.rr[0],base.main);checkProjection(o,plan)
 for(const invalid of [{...opts,context:false},{...opts,shops:[{}]},{...opts,priorParts:1},{context:true}])assert.equal(smallWallEstimate(m,o,invalid),null)
 assert.equal(smallWallEstimate(m,{...o,f:{...o.f,name:'Withheld'}},opts),null)
 const at=(u,d)=>[x+u*plan.ux+d*plan.nx,z+u*plan.uz+d*plan.nz]
 const ring=[at(-.3,.15),at(.3,.15),at(.3,.31),at(-.3,.31)],grid=new Map(m.grid),key=[Math.floor(x/512),Math.floor(z/512)].join(',')
 assert.equal(smallWallEstimate(m,{id,f:o.f},opts),null)
 const injected={b:[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))],id:'obstruction',layer:'buildings',rr:[ring]}
 grid.set(key,[...grid.get(key),injected]);assert.equal(smallWallEstimate({...m,grid},o,opts),null)
 const crossing=[at(-3,.28),at(3,.28)]
 const declaredRoad={b:[Math.min(...crossing.map(p=>p[0])),Math.min(...crossing.map(p=>p[1])),Math.max(...crossing.map(p=>p[0])),Math.max(...crossing.map(p=>p[1]))],id:'crossing',f:{highway:'path',layer:0},layer:'roads',width:1.6,rr:[crossing]}
 grid.set(key,[...m.grid.get(key),declaredRoad]);assert.equal(smallWallEstimate({...m,grid},o,opts),null)
 console.log(cell.join(',')+' | '+id+' | '+total+' exact mapped overlaps | 1 blind masonry recess | +16 triangles and +32 vertices | estimate only')
}
if(process.argv.length===4){
 const [before,after]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f))),ids=footprints.map(p=>p[1].join(','))
 for(const field of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(after[field],before[field])
 assert.equal(after.summary.styleReadyCells-before.summary.styleReadyCells,2)
 assert.equal(after.summary.insetBuildings-before.summary.insetBuildings,2)
 assert.equal(after.summary.insetOpenings,before.summary.insetOpenings)
 assert.equal(after.summary.insetPanels-(before.summary.insetPanels??0),2)
 assert.equal(after.summary.mainTriangles-before.summary.mainTriangles,32)
 assert.equal(after.summary.exactReadyCells,before.summary.exactReadyCells)
 const changed=after.cells.filter((c,i)=>JSON.stringify(c)!==JSON.stringify(before.cells[i]))
 assert.deepEqual(changed.map(c=>c.tile.join(',')).sort(),ids.sort())
 assert.ok(changed.every(c=>c.style==='READY'&&c.individualFidelity.startsWith('BLOCKED')))
 console.log('Exact 1,008-cell comparison: two style completions and no other rows changed')
}
