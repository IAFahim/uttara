import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {denseBlock16_5} from '../site/data/dense-block-16-5.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const w=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json'))
const m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),w)
const pins=new Map(denseBlock16_5.map(p=>[p[0],p])),opts=o=>({
 context:true,priorParts:0,shops:e.byBuilding.get(o.id),
 neighborParts:(q,emit,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:e.byBuilding.get(q.id)},emit)
})
assert.equal(pins.size,55);assert.equal(denseBlock16_5.length,pins.size)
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
const bounds=new Map(audit.tiles.map(c=>[c.tile.join(','),c.bounds])),get=id=>m.registry.get('buildings:'+id)
const inBlock=(o,key)=>{
 const [x,z,u,v]=bounds.get(key)
 return o.b[0]<u&&o.b[2]>x&&o.b[1]<v&&o.b[3]>z?o.rr.reduce((a,p,i)=>a+(i?-1:1)*clip(p,[[x,z],[u,z],[u,v],[x,v]]),0):0
}
const all=m.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features)
const subject=all.filter(o=>inBlock(o,'-16,5')>1e-7)
assert.equal(subject.length,69)
const crosses={
 '-17,5':['w587809958','w587809959','w593327628','w593327649','w593327656','w593327641','w593327658','w593327660'],
 '-16,6':['w593266392','w593327703']
}
for(const [c,ids] of Object.entries(crosses))assert.deepEqual([...pins.keys()].filter(id=>inBlock(get(id),c)>1e-7),ids)
const I=[],J=[],draw=(o,patch)=>geometry({features:[o]},null,new Map(),null,null,patch)
const before=cityInsetWalls(m,e.byBuilding,true,r=>I.push(r),id=>!pins.has(id))
const after=cityInsetWalls(m,e.byBuilding,true,r=>J.push(r))
const roof=o=>o.v.filter((_,i,v)=>v[i-i%11+9]===6)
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
const pending=[],still=[],witness={}
let panels=0,triangles=0
for(const o of subject){
 const i=I.length,j=J.length,A=draw(o,before),B=draw(o,after),q=opts(o),detail=o.art.photoPlaced||emitCityFacades(m,o,{...q,detailed:true},()=>{}).parts
 if(!detail&&I.length===i)pending.push(o.id)
 if(!detail&&J.length===j)still.push(o.id)
 if(!pins.has(o.id)){assert.deepEqual(B,A);assert.deepEqual(J.slice(j),I.slice(i));continue}
 const r=o.rr[0],p=denseBlockPlan(m,o,q),pin=pins.get(o.id),receipt=J[j]
 assert.deepEqual([p.edge,p.t,!!p.window,p.depth,r.length],[pin[1],pin[2],false,.16,o.id==='w587696354'?6:4])
 assert.equal(pin[4],r.flat().join(','));assert.equal(J.length,j+1)
 const n=p.half>1.02?2:1,count=n===1?18:34
 assert.deepEqual(receipt,{id:o.id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:n,openings:0,triangles:count})
 assert.equal(B.main.i.length-A.main.i.length,3*(count-2));assert.deepEqual(roof(B.main),roof(A.main))
 assert.deepEqual(B.props,A.props);assert.deepEqual(B.shadows,A.shadows)
 const W=weld(A.main),Y=weld(B.main)
 for(const [k,v] of W)if(Y.has(k)||v[0]===1)assert.deepEqual(Y.get(k),v,k)
 for(const [k,v] of Y)if(!W.has(k))assert.deepEqual(v,[2,0],k)
 assert.equal(denseBlockPlan(m,o,{...q,context:false}),null)
 assert.equal(denseBlockPlan(m,{...o,rr:[r.map((p,i)=>i?p:[p[0]+.01,p[1]])]},q),null)
 const half=p.half+.10,back=p.depth+.045,inside=[at(p,-half,0),at(p,half,0),at(p,half,-back),at(p,-half,-back)]
 const outside=[at(p,-half,0),at(p,half,0),at(p,half,2),at(p,-half,2)]
 if(o.id==='w587696354'){
  assert.deepEqual([p.edge,p.t,p.half],[3,.68,1.48])
  const sign=Math.sign(polygonArea(r)),t=earcut(r.flat()),tris=[]
  for(let i=0;i<t.length;i+=3)tris.push(t.slice(i,i+3).map(j=>r[j]))
  assert.ok(r.some((v,i)=>sign*X(v,r[(i+1)%6],r[(i+2)%6])<-.03))
  assert.ok(Math.abs(tris.reduce((z,t)=>z+clip(t,inside),0)-area(inside))<1e-7)
  assert.ok(tris.reduce((z,t)=>z+clip(t,outside),0)<1e-7)
  const margin=Math.min(...inside.slice(2).flatMap(v=>legs(r).map(([a,b])=>sign*X(a,b,v))))
  assert.ok(margin>.018)
  assert.equal(inspectDenseWall(m,o,q,p.edge,.5),null)
  assert.equal(inspectDenseWall(m,o,q,p.edge,p.t+.001),null)
  witness.notched={edge:p.edge,t:p.t,kernelMargin:+margin.toFixed(4)}
 }else{
  assert.ok(Math.abs(clip(r,inside)-area(inside))<1e-7)
  assert.ok(clip(r,outside)<1e-7)
 }
 if(o.id==='w587696356'){
  assert.deepEqual([p.edge,p.t,+p.half.toFixed(3)],[1,.74,.868])
  const old={...p,z:(p.a[1]+p.b[1])*.5},v=Math.min(1.48,p.width*.24,p.width*.5-.38)+.10
  const mid=[at(old,-v,0),at(old,v,0),at(old,v,2),at(old,-v,2)],neighbor=get('w587696355')
  const blocked=clip(neighbor.rr[0],mid)
  assert.equal(blocked.toFixed(4),'1.7136')
  assert.ok(clip(neighbor.rr[0],outside)<1e-7)
  assert.equal(inspectDenseWall(m,o,q,1,.5),null)
  assert.ok(inspectDenseWall(m,o,q,1,.740))
  witness.offset={edge:p.edge,t:p.t,rejectedMidpointArea:+blocked.toFixed(4)}
 }
 if(o.id==='w587696354'||o.id==='w587696356'){
  const rr=[at(p,-.03,.8),at(p,.03,.8),at(p,.03,.88),at(p,-.03,.88)],xs=rr.map(v=>v[0]),zs=rr.map(v=>v[1]),layer='water',b=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
  const f={layer,rr:[rr],b,id:'independent-safety-control',f:{}}
  assert.equal(denseBlockPlan({...m,groups:[...m.groups,{layer,b,features:[f]}]},o,q),null)
 }
 panels+=n;triangles+=count-2
}
assert.deepEqual(new Set(pending),new Set(pins.keys()));assert.deepEqual(still,[])
assert.equal(panels,107);assert.equal(triangles,1712)
console.log(JSON.stringify({modeled:'[-16,5] 69/69',adjacent:['[-17,5] 19/39','[-16,6] 76/152'],crosses,witness,panels,triangles}))
if(process.argv.length===4){
 const [a,b]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f)))
 const sha=f=>createHash('sha256').update(read(f)).digest('hex')
 for(const [k,f] of [['worldSha256','world.json'],['blockAuditSha256','block-audit.json'],['streetEvidenceSha256','street-evidence.json']]){
  assert.equal(a[k],b[k]);assert.equal(a[k],sha(f))
 }
 assert.equal(a.cells.length,1008);assert.equal(b.cells.length,1008)
 const changed=[],moves={
 '-17,5':[[3,-3,0],[8,-7,-1]],
 '-16,5':[[51,-42,-9],[55,-46,-9]],
 '-16,6':[[1,-1,0],[2,-2,0]]
 }
 for(const [i,c] of a.cells.entries()){
  const key=c.tile.join(','),t=structuredClone(c)
  if(Object.hasOwn(moves,key)){
   for(const [j,k] of ['anchored','intersects'].entries()){
    for(const [n,klass] of ['modeledFacade','modeledParapetOnly','plainMass'].entries())t[k][klass]+=moves[key][j][n]
   }
   if(key==='-16,5'){t.examples={modeledFacade:'w587696304'};t.style='READY'}
   changed.push(key)
  }
  assert.deepEqual(b.cells[i],t,key)
 }
 assert.deepEqual(changed,['-17,5','-16,5','-16,6'])
 const s=structuredClone(a.summary)
 s.styleReadyCells++;s.withFacade+=55;s.withEstimatedFacade+=55;s.insetBuildings+=55;s.insetPanels+=107;s.mainTriangles+=1712
 s.classes.modeledFacade+=55;s.classes.modeledParapetOnly-=46;s.classes.plainMass-=9
 assert.deepEqual(b.summary,s)
}
