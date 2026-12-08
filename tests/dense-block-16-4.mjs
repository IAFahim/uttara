import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {denseBlock16_4} from '../site/data/dense-block-16-4.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const w=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json'))
const m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),w)
const pins=new Map(denseBlock16_4.map(p=>[p[0],p])),opts=o=>({
 context:true,priorParts:0,shops:e.byBuilding.get(o.id),
 neighborParts:(q,emit,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:e.byBuilding.get(q.id)},emit)
})
assert.equal(pins.size,6);assert.equal(denseBlock16_4.length,pins.size)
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
const subject=m.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features).filter(o=>inBlock(o,'-16,4')>1e-7)
assert.equal(subject.length,10)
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
const pending=[],still=[],blockedEdges=[]
let panels=0,triangles=0
for(const o of subject){
 const i=I.length,j=J.length,A=draw(o,before),B=draw(o,after),q=opts(o),detail=o.art.photoPlaced||emitCityFacades(m,o,{...q,detailed:true},()=>{}).parts
 if(!detail&&I.length===i)pending.push(o.id)
 if(!detail&&J.length===j)still.push(o.id)
 if(!pins.has(o.id)){assert.deepEqual(B,A);assert.deepEqual(J.slice(j),I.slice(i));continue}
 const r=o.rr[0],p=denseBlockPlan(m,o,q),pin=pins.get(o.id),receipt=J[j]
 assert.deepEqual([p.edge,p.t,!!p.window,p.depth,r.length],[pin[1],.5,false,.16,4])
 assert.equal(pins.get(o.id)[4],r.flat().join(','));assert.equal(J.length,j+1)
 const intended=o.id==='w587696344'?1:2,count=intended===1?18:34
 assert.deepEqual(receipt,{id:o.id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:intended,openings:0,triangles:count})
 assert.equal(B.main.i.length-A.main.i.length,3*(count-2));assert.deepEqual(roof(B.main),roof(A.main))
 assert.deepEqual(B.props,A.props);assert.deepEqual(B.shadows,A.shadows)
 const W=weld(A.main),Y=weld(B.main)
 for(const [k,v] of W)if(Y.has(k)||v[0]===1)assert.deepEqual(Y.get(k),v,k)
 for(const [k,v] of Y)if(!W.has(k))assert.deepEqual(v,[2,0],k)
 assert.equal(denseBlockPlan(m,o,{...q,context:false}),null)
 assert.equal(denseBlockPlan(m,{...o,rr:[r.map((p,i)=>i?p:[p[0]+.01,p[1]])]},q),null)
 const half=p.half+.10,inward=[at(p,-half,0),at(p,half,0),at(p,half,-.205),at(p,-half,-.205)]
 assert.ok(Math.abs(clip(r,inward)-area(inward))<1e-7)
 if(o.id==='w587696349')assert.ok(inward.every(([x,z])=>x>=-4096&&x<-3840&&z>=1024&&z<1280))
 const alternatives={w587696344:[0,'w587696345'],w587696345:[2,'w587696344'],w587696346:[0,'w587696347'],w587696347:[2,'w587696346']}
 if(Object.hasOwn(alternatives,o.id)){
  const [i,blocker]=alternatives[o.id],[a,b]=legs(r)[i],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz),sign=Math.sign(polygonArea(r))
  const trial={x:(a[0]+b[0])*.5,z:(a[1]+b[1])*.5,ux:dx/d,uz:dz/d,nx:sign*dz/d,nz:-sign*dx/d},u=Math.min(1.48,d*.24,d*.5-.38)+.10
  const blocked=[at(trial,-u,0),at(trial,u,0),at(trial,u,2),at(trial,-u,2)],overlap=clip(get(blocker).rr[0],blocked)
  assert.ok(overlap>.15);assert.equal(inspectDenseWall(m,o,q,i,.5),null)
  blockedEdges.push([o.id,i,blocker,+overlap.toFixed(4)])
 }
 panels+=intended;triangles+=count-2
}
assert.deepEqual(new Set(pending),new Set(pins.keys()));assert.deepEqual(still,[])
assert.equal(panels,11);assert.equal(triangles,176)
assert.deepEqual([...pins.keys()].filter(id=>inBlock(get(id),'-16,5')>1e-7),['w587696349'])
const crossArea=inBlock(get('w587696349'),'-16,4')
assert.ok(crossArea>5.44&&crossArea<5.46)
console.log(JSON.stringify({modeled:'[-16,4] 10/10',adjacent:'[-16,5] 14/69',crossArea,blockedEdges,panels,triangles}))
if(process.argv.length===4){
 const [a,b]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f)))
 const sha=f=>createHash('sha256').update(read(f)).digest('hex')
 for(const [k,f] of [['worldSha256','world.json'],['blockAuditSha256','block-audit.json'],['streetEvidenceSha256','street-evidence.json']]){
  assert.equal(a[k],b[k]);assert.equal(a[k],sha(f))
 }
 assert.equal(a.cells.length,1008);assert.equal(b.cells.length,1008)
 const changed=[]
 for(const [i,c] of a.cells.entries()){
  const key=c.tile.join(','),t=structuredClone(c)
  if(key==='-16,4'){
   t.anchored.modeledFacade+=5;t.anchored.modeledParapetOnly-=3;t.anchored.plainMass-=2
   t.intersects.modeledFacade+=6;t.intersects.modeledParapetOnly-=4;t.intersects.plainMass-=2
   t.examples={modeledFacade:'w587696315'};t.style='READY';changed.push(key)
  }
  if(key==='-16,5'){
   for(const k of ['anchored','intersects']){t[k].modeledFacade++;t[k].modeledParapetOnly--}
   t.examples.modeledParapetOnly='w587696350';changed.push(key)
  }
  assert.deepEqual(b.cells[i],t,key)
 }
 assert.deepEqual(changed,['-16,4','-16,5'])
 const s=structuredClone(a.summary)
 s.styleReadyCells++;s.withFacade+=6;s.withEstimatedFacade+=6;s.insetBuildings+=6;s.insetPanels+=11;s.mainTriangles+=176
 s.classes.modeledFacade+=6;s.classes.modeledParapetOnly-=4;s.classes.plainMass-=2
 assert.deepEqual(b.summary,s)
}
