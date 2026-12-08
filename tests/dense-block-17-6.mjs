import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {denseBlock17_6} from '../site/data/dense-block-17-6.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const w=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json'))
const m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),w)
const pins=new Map(denseBlock17_6.map(p=>[p[0],p])),opts=o=>({
 context:true,priorParts:0,shops:e.byBuilding.get(o.id),
 neighborParts:(q,emit,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:e.byBuilding.get(q.id)},emit)
})
assert.equal(pins.size,54);assert.equal(denseBlock17_6.length,pins.size)
const exactNotch="w593327262"
const previous=["w593327050","w593327051","w593327058","w593327256","w593327257","w593327258","w593328138"]
const holds=new Map([
 ["w593326958", [["w1102458276:10088074188:5660572714", 2.02771]]],
 ["w593327042", [["w593328755:5660572674:5660572431", 7.76982]]],
 ["w593327279", [["w1102458276:10088074188:5660572714", 1.023]]],
 ["w593327280", [["w1102458276:10088074188:5660572714", 1.01418]]],
 ["w593327716", [["w1102458277:10088074188:5614590334", 3.55825]]],
 ["w593327723", [["w1102458277:10088074188:5614590334", 8.873]]],
 ["w593327725", [["w1102458277:10088074188:5614590334", 4.541]]],
 ["w593327791", [["w593328738:5660572676:5660572260", 2.56824]]],
 ["w593327793", [["w593328764:5660572672:10088074188", 2.87233]]],
 ["w593327794", [["w593328764:5660572672:10088074188", 6.30327]]],
 ["w593327801", [["w593328764:5660572672:10088074188", 6.55958]]],
 ["w593327803", [["w593328764:5660572672:10088074188", 8.42603]]],
 ["w593327805", [["w593328764:5660572672:10088074188", 9.195]]],
 ["w593327808", [["w593328764:5660572674:5660572672", 0.08943]]],
 ["w593327836", [["w593328769:5660572437:5660572672", 10.58189]]],
 ["w593328120", [["w593328755:5660572674:5660572431", 0.47432]]],
 ["w593328122", [["w593328755:5660572674:5660572431", 0.2197]]],
])
for(const id of holds.keys())assert.ok(!pins.has(id))
const deltas=JSON.parse(readFileSync(new URL('./dense-block-17-6-deltas.json',import.meta.url)))
const rows=new Map(deltas.map(d=>[d[0],d]))
assert.equal(rows.size,1);assert.equal(deltas.filter(x=>x[3]).length,0)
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
assert.equal(affected.size,1)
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
 const panels=p.half>1.02?2:1
 assert.deepEqual(receipt[index],{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels,openings:0,triangles:panels*16+2})
 assert.deepEqual([p.edge,p.t,r.length,!!p.window],[pin[1],pin[2],id===exactNotch?6:4,false])
 assert.equal(pin[4],r.flat().join(','));assert.equal(a.main.i.length-b.main.i.length,48*panels)
 assert.deepEqual(roof(a.main),roof(b.main));assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
 const B=weld(b.main),A=weld(a.main)
 for(const [k,v] of B)if(A.has(k)||v[0]===1)assert.deepEqual(A.get(k),v,id+' '+k)
 for(const [k,v] of A)if(!B.has(k))assert.deepEqual(v,[2,0],id+' '+k)
 const [x,z,u,v]=o.b
 for(const t of source)if(t!==o&&t.b[0]<u+30&&t.b[2]>x-30&&t.b[1]<v+30&&t.b[3]>z-30)assert.ok(overlap(o,t)<1e-7,id+' '+t.id)
 const h=p.half+.10,d=p.depth+.045,I=[at(p,-h,0),at(p,h,0),at(p,h,-d),at(p,-h,-d)],O=[at(p,-h,0),at(p,h,0),at(p,h,2),at(p,-h,2)]
 assert.ok(Math.abs(groundTriangles(o).reduce((s,t)=>s+clip(t,I),0)-area(I))<1e-7)
 assert.ok(groundTriangles(o).reduce((s,t)=>s+clip(t,O),0)<1e-7)
 if(id===exactNotch){
  const min=Math.min(...I.slice(2).flatMap(v=>legs(r).map(([a,b])=>Math.sign(polygonArea(r))*X(a,b,v))))
  assert.equal(min.toFixed(5),'2.31650')
  assert.equal(inspectDenseWall(m,o,q,5,.872),null)
  assert.equal(inspectDenseWall(m,o,q,0,.871),null)
  const shifted=r.map((v,i)=>i===0?[v[0]+.01,v[1]]:v)
  for(const rr of [undefined,null,[],[null],Array(1),[shifted],[r.toReversed()],[r.slice(0,-1)],[r,r]])assert.equal(denseBlockPlan(m,{...o,rr},q),null)
 }
}
for(const id of previous){
 assert(!pins.has(id))
 const o=get(id)
 assert.deepEqual(draw(o,before),draw(o,after))
}
const pointDistance=(p,a,b)=>{
 const [x,z]=b.map((v,i)=>v-a[i]),u=Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z||1)))
 return Math.hypot(p[0]-a[0]-u*x,p[1]-a[1]-u*z)
}
const inside=(p,r)=>legs(r).filter(([a,b])=>(a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1])).length%2===1
const pavement=[]
for(const [id,roads] of holds){
 const o=get(id),k=receipt.length
 assert.deepEqual(draw(o,after),draw(o,before));assert.equal(receipt.length,k)
 const [x,z,u,v]=o.b
 const conflicts=source.filter(t=>['roads','channels','water'].includes(t.layer)&&t.b[0]<u+30&&t.b[2]>x-30&&t.b[1]<v+30&&t.b[3]>z-30).flatMap(t=>{
  const area=overlap(o,t)
  return area>1e-7?[[t.id,+area.toFixed(5)]]:[]
 })
 assert.deepEqual(conflicts.sort(),roads.sort())
 const centerline=roads.map(([id,a])=>{
  const road=m.registry.get('roads:'+id)
  assert(road)
  const line=road.rr[0],wall=o.rr[0]
  const crosses=legs(wall).some(([a,b])=>line.slice(1).some((d,i)=>{
   const c=line[i]
   return X(a,b,c)*X(a,b,d)<0&&X(c,d,a)*X(c,d,b)<0
  }))
  const enters=crosses||line.some(v=>inside(v,wall))
  const distance=enters?0:Math.min(...line.slice(1).flatMap((b,i)=>{
   const c=line[i]
   return [...wall.map(p=>pointDistance(p,c,b)), ...legs(wall).flatMap(([x,y])=>[pointDistance(c,x,y),pointDistance(b,x,y)])]
  }))
  assert.ok(distance>=0)
  return [id,a,road.width,road.f.widthSource,enters,+distance.toFixed(5)]
 })
 pavement.push([id,centerline])
}
const gap=get('w593327266'),walls=gap.rr[0],q=opts(gap),only=(...k)=>({...m,groups:m.groups.filter(g=>k.includes(g.layer))})
assert(!pins.has(gap.id))
assert.deepEqual(draw(gap,before),draw(gap,after))
const infrastructure=only('roads','channels','water'),neighbors=only('buildings')
const blockers=[]
for(let edge=0;edge<walls.length;edge++){
 const p=inspectDenseWall(infrastructure,gap,q,edge,.5)
 assert(p)
 const h=p.half+.10,clipRect=[at(p,-h,-.205),at(p,h,-.205),at(p,h,2),at(p,-h,2)]
 const near=source.filter(n=>n!==gap&&n.layer==='buildings'&&n.b[0]<=gap.b[2]+10&&n.b[2]>=gap.b[0]-10&&n.b[1]<=gap.b[3]+10&&n.b[3]>=gap.b[1]-10)
 const clips=near.flatMap(n=>{
  const a=groundTriangles(n).reduce((v,t)=>v+clip(t,clipRect),0)
  return a>1e-7?[[n.id,+a.toFixed(5)]]:[]
 })
 assert(clips.length>0)
 blockers.push([edge,clips])
 for(let n=100;n<=900;n++)assert.equal(inspectDenseWall(neighbors,gap,q,edge,n/1000),null)
}
console.log(JSON.stringify({facades:54,panels:105,triangles:1680,rows:rows.size,ready:deltas.filter(x=>x[3]).map(x=>x[0]),overlaps:[...affected],unchangedHolds:pavement,localHold:{id:gap.id,blockers}}))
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
 s.withFacade+=54;s.withEstimatedFacade+=54;s.insetBuildings+=54;s.insetPanels+=105;s.mainTriangles+=1680
 s.classes.modeledFacade+=54;s.classes.modeledParapetOnly-=45;s.classes.plainMass-=9
 assert.deepEqual(b.summary,s)
}
