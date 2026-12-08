import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {denseBlockSwLowgaps} from '../site/data/dense-block-sw-lowgaps.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const w=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json'))
const m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),w)
const pins=new Map(denseBlockSwLowgaps.map(p=>[p[0],p])),opts=o=>({
 context:true,priorParts:0,shops:e.byBuilding.get(o.id),
 neighborParts:(q,emit,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:e.byBuilding.get(q.id)},emit)
})
assert.equal(pins.size,38);assert.equal(denseBlockSwLowgaps.length,pins.size)
const notches=new Set(['w593597488','w1443465044','w593589350','w593590553'])
const kept=['w1443463367','w593587325','w593589543','w592311084','w592310878','w593587260']
for(const id of kept)assert.ok(!pins.has(id))
const deltas=JSON.parse(readFileSync(new URL('./dense-block-sw-lowgaps-deltas.json',import.meta.url)))
const rows=new Map(deltas.map(d=>[d[0],d]))
assert.equal(rows.size,22);assert.equal(deltas.filter(x=>x[3]).length,14)
const bounds=new Map(audit.tiles.map(t=>[t.tile.join(','),t.bounds])),get=id=>m.registry.get('buildings:'+id)
const legs=p=>p.map((v,i)=>[v,p[(i+1)%p.length]])
const X=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const area=p=>Math.abs(polygonArea(p))
const at=(s,u,d)=>[s.x+u*s.ux+d*s.nx,s.z+u*s.uz+d*s.nz]
function clip(p,q){
 const sign=Math.sign(polygonArea(q))
 for(const [a,b] of legs(q)){
  const out=[]
  for(const [v,w] of legs(p)){
   const x=sign*X(a,b,v),y=sign*X(a,b,w)
   if((x<0)!==(y<0))out.push(v.map((n,i)=>n+(w[i]-n)*x/(x-y)))
   if(y>=0)out.push(w)
  }
  p=out
 }
 return area(p)
}
const addrs=()=>{
 const affected=new Map()
 for(const [id] of pins){
  const o=get(id),p=o.rr[0],x0=Math.floor(o.b[0]/256),z0=Math.floor(o.b[1]/256)
  for(let x=x0;x<=Math.floor(o.b[2]/256);x++)for(let z=z0;z<=Math.floor(o.b[3]/256);z++){
   const k=x+','+z,b=bounds.get(k)
   if(!b)continue
   const [l,d,u,v]=b
   if(clip(p,[[l,d],[u,d],[u,v],[l,v]])<=1e-7)continue
   affected.set(k,(affected.get(k)??0)+1)
  }
 }
 return affected
}
const affected=addrs()
assert.equal(affected.size,22)
for(const [k,overlap] of affected)assert.equal(overlap,rows.get(k)[1][0],k)
const receipt=[],draw=(o,patch)=>geometry({features:[o]},null,new Map(),null,null,patch)
const before=cityInsetWalls(m,e.byBuilding,true,undefined,id=>!pins.has(id))
const after=cityInsetWalls(m,e.byBuilding,true,r=>receipt.push(r))
const roof=o=>o.v.filter((_,i,v)=>v[i-i%11+9]===6)
const source=m.groups.filter(g=>['roads','water','channels','buildings'].includes(g.layer)).flatMap(g=>g.features)
const triCache=new Map()
function groundTriangles(o){
 if(triCache.has(o))return triCache.get(o)
 const r=[]
 if(o.layer==='buildings'){
  const p=o.rr.flat(),holes=[];let off=0
  for(const ring of o.rr.slice(0,-1)){off+=ring.length;holes.push(off)}
  const t=earcut(p.flat(),holes)
  for(let i=0;i<t.length;i+=3)r.push(t.slice(i,i+3).map(j=>p[j]))
 }else{
  const mesh=draw(o).main
  for(let i=0;i<mesh.i.length;i+=3){
   const q=mesh.i.slice(i,i+3).map(j=>[mesh.v[11*j],-mesh.v[11*j+2]])
   if(area(q)>1e-8)r.push(q)
  }
 }
 triCache.set(o,r);return r
}
const overlap=(a,b)=>groundTriangles(a).reduce((s,u)=>s+groundTriangles(b).reduce((r,t)=>r+clip(t,u),0),0)
function weld(s){
 const edges=new Map(),xyz=i=>s.v.slice(11*i,11*i+3)
 for(let i=0;i<s.i.length;i+=3){
  const t=s.i.slice(i,i+3).map(xyz),[a,b,c]=t,A=b.map((x,j)=>x-a[j]),B=c.map((x,j)=>x-a[j])
  assert.ok(Math.hypot(A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0])>1e-8)
  for(const [a,b] of legs(t.map(v=>v.map(x=>Math.round(x*1e7)).join(',')))){
   const k=a<b?a+'|'+b:b+'|'+a,n=edges.get(k)??[0,0];n[0]++;n[1]+=a<b?1:-1;edges.set(k,n)
  }
 }
 return edges
}
const special=[]
for(const [id,pin] of pins){
 const o=get(id),q=opts(o),r=o.rr[0],index=receipt.length,b=draw(o,before),a=draw(o,after),p=denseBlockPlan(m,o,q)
 assert.equal(receipt.length,index+1)
 assert.deepEqual(receipt[index],{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:2,openings:0,triangles:34})
 assert.deepEqual([p.edge,p.t,r.length,!!p.window],[pin[1],pin[2],notches.has(id)?6:4,false])
 assert.equal(pin[4],r.flat().join(','));assert.equal(a.main.i.length-b.main.i.length,96)
 assert.deepEqual(roof(a.main),roof(b.main));assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
 const B=weld(b.main),A=weld(a.main)
 for(const [k,v] of B)if(A.has(k)||v[0]===1)assert.deepEqual(A.get(k),v,id+' '+k)
 for(const [k,v] of A)if(!B.has(k))assert.deepEqual(v,[2,0],id+' '+k)
 const [x,z,u,v]=o.b
 for(const t of source)if(t!==o&&t.b[0]<u+30&&t.b[2]>x-30&&t.b[1]<v+30&&t.b[3]>z-30)assert.ok(overlap(o,t)<1e-7,id+' '+t.id)
 const h=p.half+.10,d=p.depth+.045,I=[at(p,-h,0),at(p,h,0),at(p,h,-d),at(p,-h,-d)],O=[at(p,-h,0),at(p,h,0),at(p,h,2),at(p,-h,2)]
 assert.ok(Math.abs(groundTriangles(o).reduce((s,t)=>s+clip(t,I),0)-area(I))<1e-7)
 assert.ok(groundTriangles(o).reduce((s,t)=>s+clip(t,O),0)<1e-7)
 if(notches.has(id)){
  const margin=Math.min(...I.slice(2).flatMap(v=>legs(r).map(([a,b])=>Math.sign(polygonArea(r))*X(a,b,v))))
  assert.ok(margin>.018)
  assert.equal(inspectDenseWall(m,o,q,p.edge,p.t+.001),null)
  special.push([id,p.edge,p.t,+margin.toFixed(4)])
 }
}
const roadHold=get('w593587260'),road=m.registry.get('roads:w593590549:5662585710:5662585704')
assert.equal(overlap(roadHold,road).toFixed(5),'7.11844')
for(const id of ['w592311084','w592310878']){
 const o=get(id)
 for(const [a,b] of legs(o.rr[0])){
  const length=Math.hypot(a[0]-b[0],a[1]-b[1])
  assert.ok(Math.min(1.48,.24*length,.5*length-.38)<.58||2*o.area/length<.205)
 }
}
for(const id of kept){
 const o=get(id),k=receipt.length
 assert.deepEqual(draw(o,after),draw(o,before));assert.equal(receipt.length,k)
}
assert.equal(special.length,4)
console.log(JSON.stringify({facades:38,panels:76,triangles:1216,rows:22,ready:deltas.filter(x=>x[3]).map(x=>x[0]),unchangedHolds:kept,special}))
if(process.argv.length===4){
 const [a,b]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f)))
 const sha=f=>createHash('sha256').update(read(f)).digest('hex')
 for(const [k,f] of [['worldSha256','world.json'],['blockAuditSha256','block-audit.json'],['streetEvidenceSha256','street-evidence.json']]){
  assert.equal(a[k],b[k]);assert.equal(a[k],sha(f))
 }
 assert.equal(a.cells.length,1008);assert.equal(b.cells.length,1008)
 const changed=[],K=['modeledFacade','modeledParapetOnly','plainMass']
 for(const [i,c] of a.cells.entries()){
  const key=c.tile.join(','),expected=structuredClone(c),d=rows.get(key)
  if(d){
   for(const [k,v] of K.entries()){expected.intersects[v]+=d[1][k];expected.anchored[v]+=d[2][k]}
   expected.examples=d[4]
   if(d[3])expected.style='READY'
   changed.push(key)
  }
  assert.deepEqual(b.cells[i],expected,key)
 }
 assert.deepEqual(changed,[...rows.keys()])
 const s=structuredClone(a.summary)
 s.styleReadyCells+=14;s.anyFacadeCells+=11;s.withFacade+=38;s.withEstimatedFacade+=38;s.insetBuildings+=38;s.insetPanels+=76;s.mainTriangles+=1216
 s.classes.modeledFacade+=38;s.classes.modeledParapetOnly-=32;s.classes.plainMass-=6
 assert.deepEqual(b.summary,s)
}
