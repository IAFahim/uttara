import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {denseBlock15_4} from '../site/data/dense-block-15-4.js'
import {denseBlock15_5} from '../site/data/dense-block-15-5.js'
import {denseBlock15_6} from '../site/data/dense-block-15-6.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const w=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json'))
const m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),w)
const pins=new Map(denseBlock15_4.map(p=>[p[0],p])),notches=new Set(['w587696323','w587696333'])
assert.equal(pins.size,10);assert.equal(denseBlock15_4.length,pins.size)
for(const [id] of [...denseBlock15_5,...denseBlock15_6])assert.ok(!pins.has(id))
const otherParts=(o,emit,detailed)=>emitCityFacades(m,o,{context:true,detailed,shops:e.byBuilding.get(o.id)},emit)
const opts=o=>({context:true,detailed:true,priorParts:0,shops:e.byBuilding.get(o.id),neighborParts:otherParts})
const legs=p=>p.map((v,i)=>[v,p[(i+1)%p.length]])
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const area=p=>Math.abs(polygonArea(p))
const cut=(p,get)=>{
 const r=[]
 for(const [a,b] of legs(p)){
  const x=get(a),y=get(b)
  if((x<0)!==(y<0))r.push(a.map((v,i)=>v+(b[i]-v)*x/(x-y)))
  if(y>=0)r.push(b)
 }
 return r
}
const clip=(p,q)=>legs(q).reduce((out,[a,b])=>cut(out,v=>Math.sign(polygonArea(q))*cross(a,b,v)),p)
const rect=([l,d,r,u])=>[[l,d],[r,d],[r,u],[l,u]]
const byCell=new Map(audit.tiles.map(c=>[c.tile.join(','),c.bounds]))
const footprint=(o,b)=>o.rr.reduce((n,p,i)=>n+(i?-1:1)*area(clip(p,rect(b))),0)
const overlap=(key)=>{
 const b=byCell.get(key)
 return m.groups.flatMap(g=>g.layer==='buildings'?g.features:[]).filter(o=>o.b[2]>b[0]&&o.b[0]<b[2]&&o.b[3]>b[1]&&o.b[1]<b[3]&&footprint(o,b)>1e-7)
}
const hull=overlap('-15,4'),border=overlap('-16,4'),receipt=[],beforeReceipt=[]
const draw=(o,plan)=>geometry({features:[o]},null,new Map(),null,null,plan)
const old=cityInsetWalls(m,e.byBuilding,true,r=>beforeReceipt.push(r),id=>!pins.has(id))
const now=cityInsetWalls(m,e.byBuilding,true,r=>receipt.push(r))
const roof=o=>o.v.filter((_,i,v)=>v[i-i%11+9]===6)
function topology(o){
 const seen=new Set(),edges=new Map(),xyz=j=>o.v.slice(11*j,11*j+3)
 const k=v=>v.map(x=>Math.round(1e7*x)).join(',')
 for(let i=0;i<o.i.length;i+=3){
  const [a,b,c]=o.i.slice(i,i+3).map(xyz),p=b.map((x,i)=>x-a[i]),q=c.map((x,i)=>x-a[i])
  assert.ok(Math.hypot(p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0])>1e-8)
  const v=[a,b,c].map(k),token=v.toSorted().join('|')
  assert.ok(!seen.has(token));seen.add(token)
  for(const [a,b] of legs(v)){
   const k=a<b?a+'|'+b:b+'|'+a,n=edges.get(k)??[0,0];n[0]++;n[1]+=a<b?1:-1;edges.set(k,n)
  }
 }
 return edges
}
const priorMissing=[],currentMissing=[],bounds=[]
assert.equal(hull.length,34);assert.equal(border.length,10)
assert.deepEqual(border.filter(o=>pins.has(o.id)).map(o=>o.id),['w587696343'])
for(const o of hull){
 const L=beforeReceipt.length,R=receipt.length,A=draw(o,old),B=draw(o,now),q=opts(o)
 const exterior=emitCityFacades(m,o,q,()=>{}).parts||o.art.photoPlaced
 if(!exterior&&beforeReceipt.length===L)priorMissing.push(o.id)
 if(!exterior&&receipt.length===R)currentMissing.push(o.id)
 if(!pins.has(o.id)){assert.deepEqual(B,A,o.id+' existing façade');assert.deepEqual(receipt.slice(R),beforeReceipt.slice(L));continue}
 const p=denseBlockPlan(m,o,q),pin=pins.get(o.id),r=o.rr[0]
 assert.equal(pin[4],r.flat().join(','));assert.deepEqual([p.edge,p.t,!!p.window,p.depth],[pin[1],pin[2],false,.16])
 assert.equal(receipt.length,R+1);assert.deepEqual(receipt[R],{id:o.id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:2,openings:0,triangles:34})
 assert.equal(B.main.i.length-A.main.i.length,96);assert.equal(B.main.v.length-A.main.v.length,792)
 assert.deepEqual(roof(B.main),roof(A.main));assert.deepEqual(B.props,A.props);assert.deepEqual(B.shadows,A.shadows)
 const a=topology(A.main),b=topology(B.main)
 for(const [k,v] of a)if(b.has(k)||v[0]===1)assert.deepEqual(b.get(k),v,o.id+' existing '+k)
 for(const [k,v] of b)if(!a.has(k))assert.deepEqual(v,[2,0],o.id+' new '+k)
 assert.equal(denseBlockPlan(m,o,{...q,context:false}),null)
 assert.equal(denseBlockPlan(m,{...o,rr:[r.map(([x,z],i)=>[x+(i===0?.01:0),z])]},q),null)
 const at=(u,d)=>[p.x+p.ux*u+p.nx*d,p.z+p.uz*u+p.nz*d]
 const half=p.half+.10,back=p.depth+.045,inside=[at(-half,0),at(half,0),at(half,-back),at(-half,-back)]
 const visible=[at(-half,0),at(half,0),at(half,2),at(-half,2)]
 const t=earcut(r.flat()),tris=[]
 for(let i=0;i<t.length;i+=3)tris.push(t.slice(i,i+3).map(j=>r[j]))
 assert.ok(Math.abs(tris.reduce((s,q)=>s+area(clip(q,inside)),0)-area(inside))<1e-7)
 assert.ok(tris.reduce((s,q)=>s+area(clip(q,visible)),0)<1e-7)
 if(notches.has(o.id)){
  assert.equal(r.length,6)
  const sign=Math.sign(polygonArea(r))
  assert.ok(r.some((v,i)=>sign*cross(v,r[(i+1)%6],r[(i+2)%6])<-.03))
  const margin=Math.min(...inside.slice(2).flatMap(v=>legs(r).map(([a,b])=>sign*cross(a,b,v))))
  assert.ok(margin>.018)
  assert.equal(inspectDenseWall(m,o,q,p.edge,p.t+.001),null)
  const ring=[at(-.04,.75),at(.04,.75),at(.04,.82),at(-.04,.82)],xs=ring.map(v=>v[0]),zs=ring.map(v=>v[1])
  const b=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],layer='buildings'
  const hidden={layer,rr:[ring],id:'independent-opaque-control',b,f:{}}
  assert.equal(denseBlockPlan({...m,groups:[...m.groups,{layer,b,features:[hidden]}]},o,q),null)
  bounds.push([o.id,p.edge,p.t,+p.half.toFixed(3),+margin.toFixed(4)])
 }
}
assert.deepEqual(new Set(priorMissing),new Set(pins.keys()))
assert.deepEqual(currentMissing,[])
assert.equal(receipt.filter(r=>pins.has(r.id)).length,10)
const crossArea=footprint(m.registry.get('buildings:w587696343'),byCell.get('-16,4'))
assert.ok(crossArea>2.5&&crossArea<4)
console.log(JSON.stringify({target:'-15,4',modeled:'34/34',adjacent:'-16,4 4/10',crossArea,bounds,panels:20,triangles:320}))
if(process.argv.length===4){
 const [before,after]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p)))
 const digest=f=>createHash('sha256').update(read(f)).digest('hex')
 for(const [k,f] of [['worldSha256','world.json'],['blockAuditSha256','block-audit.json'],['streetEvidenceSha256','street-evidence.json']]){
  assert.equal(before[k],after[k]);assert.equal(before[k],digest(f))
 }
 assert.equal(before.cells.length,1008);assert.equal(after.cells.length,1008)
 const changed=[]
 for(const [i,base] of before.cells.entries()){
  const key=base.tile.join(','),expected=structuredClone(base)
  if(key==='-15,4'){
   for(const name of ['anchored','intersects']){
    expected[name].modeledFacade+=10;expected[name].modeledParapetOnly-=6;expected[name].plainMass-=4
   }
   expected.examples={modeledFacade:'w587696299'};expected.style='READY';changed.push(key)
  }
  if(key==='-16,4'){
   expected.intersects.modeledFacade++;expected.intersects.modeledParapetOnly--
   expected.examples.modeledParapetOnly='w587696345';changed.push(key)
  }
  assert.deepEqual(after.cells[i],expected,key)
 }
 assert.deepEqual(changed,['-16,4','-15,4'])
 const s=structuredClone(before.summary)
 s.styleReadyCells++;s.withFacade+=10;s.withEstimatedFacade+=10;s.insetBuildings+=10;s.insetPanels+=20;s.mainTriangles+=320
 s.classes.modeledFacade+=10;s.classes.modeledParapetOnly-=6;s.classes.plainMass-=4
 assert.deepEqual(after.summary,s)
}
