import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {denseBlockSwCorners,southwestNotchPin,southwestNotchFits} from '../site/data/dense-block-sw-corners.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'
import {localNotchStripAreas} from '../site/architecture-central-11-notch.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const w=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json'))
const m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),w)
const pins=new Map(denseBlockSwCorners.map(p=>[p[0],p])),opts=o=>({
 context:true,priorParts:0,shops:e.byBuilding.get(o.id),
 neighborParts:(q,emit,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:e.byBuilding.get(q.id)},emit)
})
assert.equal(pins.size,22);assert.equal(denseBlockSwCorners.length,pins.size)
const corners=new Map([['w1342841851',15],['w988088325',12]])
const holds=new Map([
 ['w1443461655',[['w592299339:2428929909:12865215439',1.85160]]],
 ['w502043066',[['w1389892124:12865215439:4926389949',.31983],['w592299339:12865215439:2428929904',.30254],['w592299339:2428929909:12865215439',.96891]]],
])
for(const id of holds.keys())assert.ok(!pins.has(id))
const deltas=JSON.parse(readFileSync(new URL('./dense-block-sw-corners-deltas.json',import.meta.url)))
const rows=new Map(deltas.map(d=>[d[0],d]))
assert.equal(rows.size,3);assert.equal(deltas.filter(x=>x[3]).length,2)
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
const addrs=()=>{
 const affected=new Map()
 for(const [id] of pins){
  const o=get(id),x0=Math.floor(o.b[0]/256),z0=Math.floor(o.b[1]/256)
  for(let x=x0;x<=Math.floor(o.b[2]/256);x++)for(let z=z0;z<=Math.floor(o.b[3]/256);z++){
   const k=x+','+z,b=bounds.get(k)
   if(!b)continue
   const [l,d,u,v]=b
   const a=groundTriangles(o).reduce((s,t)=>s+clip(t,[[l,d],[u,d],[u,v],[l,v]]),0)
   if(a<=1e-7)continue
   const touched=affected.get(k)??[];touched.push([id,+a.toFixed(5)]);affected.set(k,touched)
  }
 }
 return affected
}
const affected=addrs()
assert.equal(affected.size,3)
for(const [k,overlap] of affected)assert.equal(overlap.length,rows.get(k)[1][0],k)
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
for(const [id,pin] of pins){
 const o=get(id),q=opts(o),r=o.rr[0],index=receipt.length,b=draw(o,before),a=draw(o,after),p=denseBlockPlan(m,o,q)
 assert.equal(receipt.length,index+1)
 assert.deepEqual(receipt[index],{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:2,openings:0,triangles:34})
 assert.deepEqual([p.edge,p.t,r.length,!!p.window],[pin[1],pin[2],corners.get(id)??4,false])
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
 if(corners.has(id)){
  assert.equal(southwestNotchPin(o),pin)
  assert(southwestNotchFits(o,0,.5,1.48,.16))
  const strip=localNotchStripAreas(r,0,.5,1.58,.205)
  assert(strip.safe&&Math.abs(strip.inside-.6478)<1e-8&&strip.outside<1e-8)
  assert(!localNotchStripAreas(r,0,.5,50,.205)?.safe)
  const trap={length:1,get 0(){assert.fail('must validate rr array before indexing')}}
  for(const v of [undefined,null,[],[r,r],[null],Array(1),trap,{length:1,0:r},'x',new Uint8Array(1),
   [[null,...r.slice(1)]],[r.toReversed()],[[r[0].map(String),...r.slice(1)]],[r.map((a,j)=>j===1?[a[0]+.01,a[1]]:a)],
   [[[r[0][0],{toString(){assert.fail('must reject non-numeric coordinate')}}],...r.slice(1)]]
  ]){
   const altered={...o,rr:v}
   assert.equal(southwestNotchPin(altered),null)
   assert.equal(southwestNotchFits(altered,0,.5,1.48,.16),false)
   assert.equal(denseBlockPlan(m,altered,q),null)
   assert.equal(inspectDenseWall(m,altered,q,0,.5),null)
  }
  for(const [edge,t,h,d] of [[1,.5,1.48,.16],[0,.500001,1.48,.16],[0,.5,1.49,.16],[0,.5,1.48,.17]])assert(!southwestNotchFits(o,edge,t,h,d))
  assert.equal(inspectDenseWall(m,o,q,1,.5),null)
  assert.equal(inspectDenseWall(m,o,q,0,.500001),null)
  assert.equal(inspectDenseWall(m,o,q,0,.5,{half:1.48,depth:.16,a:r[0],b:r[1]}),null)
  const other='w999999999999'
  assert.equal(denseBlockPlan(m,{...o,id:other,f:{...o.f,id:other,osmId:other}},q),null)
  for(const opt of [{...q,priorParts:1},{...q,context:false},{...q,shops:[{id:'n999999999999'}]}])assert.equal(denseBlockPlan(m,o,opt),null)
 }
}
for(const [id,roads] of holds){
 const o=get(id),k=receipt.length
 assert.deepEqual(draw(o,after),draw(o,before));assert.equal(receipt.length,k)
 const [x,z,u,v]=o.b
 const conflicts=source.filter(t=>['roads','channels','water'].includes(t.layer)&&t.b[0]<u+30&&t.b[2]>x-30&&t.b[1]<v+30&&t.b[3]>z-30).flatMap(t=>{
  const area=overlap(o,t)
  return area>1e-7?[[t.id,+area.toFixed(5)]]:[]
 })
 assert.deepEqual(conflicts.sort(),roads.sort())
}
console.log(JSON.stringify({facades:22,panels:44,triangles:704,rows:3,ready:deltas.filter(x=>x[3]).map(x=>x[0]),overlaps:[...affected],unchangedHolds:[...holds]}))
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
 s.styleReadyCells+=2;s.withFacade+=22;s.withEstimatedFacade+=22;s.insetBuildings+=22;s.insetPanels+=44;s.mainTriangles+=704
 s.classes.modeledFacade+=22;s.classes.modeledParapetOnly-=20;s.classes.plainMass-=2
 assert.deepEqual(b.summary,s)
}
