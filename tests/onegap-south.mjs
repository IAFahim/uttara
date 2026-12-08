import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {onegapSouth} from '../site/data/onegap-south.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const w=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json'))
const m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),w)
const pins=new Map(onegapSouth.map(p=>[p[0],p])),opts=o=>({
 context:true,priorParts:0,shops:e.byBuilding.get(o.id),
 neighborParts:(q,emit,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:e.byBuilding.get(q.id)},emit)
})
assert.equal(pins.size,5);assert.equal(onegapSouth.length,pins.size)
const cells={
 '-17,-14':['w1044403369',1],'-16,-14':['w1044403369',1],'-17,-12':['w610766388',1],
 '-14,-13':['w593587325',1],'-13,-8':['w593589543',1],
 '-13,1':['w587803032',1],'-13,3':['w587803034',1],'-12,-1':['w502028508',3]
}
const holds={
 w593587325:['w918354865',48.03],
 w593589543:['w1021034084',270.25]
}
const at=(s,u,d)=>[s.x+u*s.ux+d*s.nx,s.z+u*s.uz+d*s.nz]
const legs=p=>p.map((v,i)=>[v,p[(i+1)%p.length]])
const area=p=>Math.abs(polygonArea(p))
const X=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function clip(p,q){
 const sign=Math.sign(polygonArea(q))
 for(const [a,b] of legs(q)){
  const r=[]
  for(const [v,w] of legs(p)){
   const d=sign*X(a,b,v),h=sign*X(a,b,w)
   if((d<0)!==(h<0))r.push(v.map((n,i)=>n+(w[i]-n)*d/(d-h)))
   if(h>=0)r.push(w)
  }
  p=r
 }
 return area(p)
}
const bounds=new Map(audit.tiles.map(t=>[t.tile.join(','),t.bounds])),get=id=>m.registry.get('buildings:'+id)
const inBlock=(o,key)=>{
 const [x,z,u,v]=bounds.get(key)
 return o.b[0]<u&&o.b[2]>x&&o.b[1]<v&&o.b[3]>z?o.rr.reduce((n,p,i)=>n+(i?-1:1)*clip(p,[[x,z],[u,z],[u,v],[x,v]]),0):0
}
const I=[],J=[],draw=(o,patch)=>geometry({features:[o]},null,new Map(),null,null,patch)
const before=cityInsetWalls(m,e.byBuilding,true,r=>I.push(r),id=>!pins.has(id))
const after=cityInsetWalls(m,e.byBuilding,true,r=>J.push(r))
const roof=o=>o.v.filter((_,i,v)=>v[i-i%11+9]===6)
const drawn=m.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features)
const distinct=new Map([...Object.values(cells)].map(([id])=>[id,get(id)]))
for(const [cell,[id,n]] of Object.entries(cells)){
 const subject=drawn.filter(o=>inBlock(o,cell)>1e-7),prior=[]
 assert.equal(subject.length,n,cell)
 for(const o of subject){
  const i=I.length
  draw(o,before)
  if(I.length===i&&!o.art.photoPlaced&&!emitCityFacades(m,o,{...opts(o),detailed:true},()=>{}).parts)prior.push(o.id)
 }
 assert.deepEqual(prior,[id],cell)
}
const waterAndRoads=m.groups.filter(g=>['roads','water','channels'].includes(g.layer)).flatMap(g=>g.features)
function drawnOverlap(o,r){
 const mesh=draw(o).main;let n=0
 for(let k=0;k<mesh.i.length;k+=3)n+=clip(mesh.i.slice(k,k+3).map(i=>[mesh.v[11*i],-mesh.v[11*i+2]]),r)
 return n
}
function weld(s){
 const sides=new Map(),xyz=i=>s.v.slice(11*i,11*i+3)
 for(let i=0;i<s.i.length;i+=3){
  const t=s.i.slice(i,i+3).map(xyz),[a,b,c]=t,A=b.map((x,j)=>x-a[j]),B=c.map((x,j)=>x-a[j])
  assert.ok(Math.hypot(A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0])>1e-8)
  for(const [a,b] of legs(t.map(v=>v.map(x=>Math.round(x*1e7)).join(',')))){
   const k=a<b?a+'|'+b:b+'|'+a,n=sides.get(k)??[0,0];n[0]++;n[1]+=a<b?1:-1;sides.set(k,n)
  }
 }
 return sides
}
for(const [id,o] of distinct){
 const r=o.rr[0],q=opts(o),k=J.length,A=draw(o,before),B=draw(o,after)
 if(!pins.has(id)){
  const [water,extent]=holds[id],n=m.registry.get('water:'+water)
  assert.equal(J.length,k);assert.deepEqual(B,A);assert.equal(denseBlockPlan(m,o,q),null)
  assert.equal(+drawnOverlap(n,r).toFixed(5),extent);assert.equal(+o.area.toFixed(5),extent)
  for(const [i,[a,b]] of legs(r).entries()){
   const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz),s=Math.sign(polygonArea(r)),u=dx/d,v=dz/d
   const trial={x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,ux:u,uz:v,nx:s*v,nz:-s*u}
   const h=Math.min(1.48,d*.24,d*.5-.38)+.10
   const band=[at(trial,-h,0),at(trial,h,0),at(trial,h,2),at(trial,-h,2)]
   assert.equal(+drawnOverlap(n,band).toFixed(5),6.32)
   for(let offset=100;offset<=900;offset++)assert.equal(inspectDenseWall(m,o,q,i,offset/1000),null)
  }
  continue
 }
 assert.equal(J.length,k+1)
 assert.deepEqual(J[k],{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:2,openings:0,triangles:34})
 const p=denseBlockPlan(m,o,q),pin=pins.get(id)
 assert.deepEqual([p.edge,p.t,p.half,r.length,!!p.window],[pin[1],.5,1.48,4,false])
 assert.equal(pin[4],r.flat().join(','))
 assert.equal(B.main.i.length-A.main.i.length,96);assert.deepEqual(roof(B.main),roof(A.main))
 assert.deepEqual(B.shadows,A.shadows);assert.deepEqual(B.props,A.props)
 const a=weld(A.main),b=weld(B.main)
 for(const [k,v] of a)if(b.has(k)||v[0]===1)assert.deepEqual(b.get(k),v,k)
 for(const [k,v] of b)if(!a.has(k))assert.deepEqual(v,[2,0],k)
 const [l,d,u,h]=o.b
 for(const a of waterAndRoads)if(a.b[0]<u+25&&a.b[2]>l-25&&a.b[1]<h+25&&a.b[3]>d-25)assert.ok(drawnOverlap(a,r)<1e-7,a.id+' intersects '+id)
 const H=p.half+.10,D=p.depth+.045,inner=[at(p,-H,0),at(p,H,0),at(p,H,-D),at(p,-H,-D)]
 assert.ok(Math.abs(clip(r,inner)-area(inner))<1e-7)
 if(id==='w610766388')assert.ok(inner.every(([x])=>x<-4096))
}
assert.equal(J.length,5)
console.log(JSON.stringify({ready:Object.entries(cells).filter(([,v])=>pins.has(v[0])).map(([id])=>id),holds,panels:10,triangles:160}))
if(process.argv.length===4){
 const [a,b]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f)))
 const sha=f=>createHash('sha256').update(read(f)).digest('hex')
 for(const [k,f] of [['worldSha256','world.json'],['blockAuditSha256','block-audit.json'],['streetEvidenceSha256','street-evidence.json']]){
  assert.equal(a[k],b[k]);assert.equal(a[k],sha(f))
 }
 assert.equal(a.cells.length,1008);assert.equal(b.cells.length,1008)
 const changed=[],border='-16,-12'
 for(const [i,c] of a.cells.entries()){
  const key=c.tile.join(','),t=structuredClone(c),id=cells[key]?.[0]
  if(id&&pins.has(id)){
   t.intersects.modeledFacade++;t.intersects.modeledParapetOnly--
   if(key!=='-17,-12'&&key!=='-16,-14'){t.anchored.modeledFacade++;t.anchored.modeledParapetOnly--}
   delete t.examples.modeledParapetOnly
   if(!t.examples.modeledFacade||id<t.examples.modeledFacade)t.examples.modeledFacade=id
   t.style='READY';changed.push(key)
  }
  if(key===border){
   for(const k of ['anchored','intersects']){t[k].modeledFacade++;t[k].modeledParapetOnly--}
   changed.push(key)
  }
  assert.deepEqual(b.cells[i],t,key)
 }
 assert.deepEqual(changed,['-17,-14','-17,-12','-16,-14','-16,-12','-13,1','-13,3','-12,-1'])
 const s=structuredClone(a.summary)
 s.styleReadyCells+=6;s.anyFacadeCells+=5;s.withFacade+=5;s.withEstimatedFacade+=5;s.insetBuildings+=5;s.insetPanels+=10;s.mainTriangles+=160
 s.classes.modeledFacade+=5;s.classes.modeledParapetOnly-=5
 assert.deepEqual(b.summary,s)
}
