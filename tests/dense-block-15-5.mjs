import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {denseBlock15_5} from '../site/data/dense-block-15-5.js'
import {denseBlock15_6} from '../site/data/dense-block-15-6.js'
import {findRoad,geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const map=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json')),m=makeFeatures(map,cityProfile)
const evidence=indexStreetEvidence(JSON.parse(read('street-evidence.json')),map)
const distant=new Set(denseBlock15_6.map(([id])=>id)),added=new Set(denseBlock15_5.map(([id])=>id))
const local='-15,5',beside='-15,4',last='w593266860',notched='w593266850'
const neighborParts=(q,emit,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:evidence.byBuilding.get(q.id)},emit)
const opts=o=>({context:true,priorParts:0,shops:evidence.byBuilding.get(o.id),neighborParts})
assert.equal(added.size,27);assert.equal(denseBlock15_5.length,added.size)
assert.ok([...added].every(id=>!distant.has(id)))
const legs=p=>p.map((v,i)=>[v,p[(i+1)%p.length]])
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function cut(p,get){
 const result=[]
 for(const [a,b] of legs(p)){
  const x=get(a),y=get(b)
  if((x<0)!==(y<0))result.push(a.map((v,i)=>v+(b[i]-v)*x/(x-y)))
  if(y>=0)result.push(b)
 }
 return result
}
const area=p=>Math.abs(polygonArea(p))
const clipRect=(p,[x,z,u,v])=>[p=>p[0]-x,p=>u-p[0],p=>p[1]-z,p=>v-p[1]].reduce(cut,p)
const footprint=(o,key)=>{
 const b=audit.tiles.find(t=>t.tile.join(',')===key).bounds
 return o.rr.reduce((s,p,i)=>s+(i?-1:1)*area(clipRect(p,b)),0)
}
const main=[...m.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features)].filter(o=>footprint(o,local)>1e-7)
assert.equal(main.length,51)
const missing=[],currentMissing=[],r=[]
const old=cityInsetWalls(m,evidence.byBuilding,true,undefined,id=>!added.has(id))
const update=cityInsetWalls(m,evidence.byBuilding,true,x=>r.push(x))
const draw=(o,plan)=>geometry({features:[o]},null,new Map(),null,null,plan)
const roof=o=>o.v.filter((_,i,v)=>v[i-i%11+9]===6)
const stamp=(x,y,z)=>[x,y,z].map(v=>Math.round(v*1e7)).join(',')
function weld(mesh){
 const side=new Map()
 for(let i=0;i<mesh.i.length;i+=3){
  const tri=mesh.i.slice(i,i+3).map(j=>mesh.v.slice(11*j,11*j+3))
  const [a,b,c]=tri,X=b.map((v,i)=>v-a[i]),Y=c.map((v,i)=>v-a[i])
  assert.ok(Math.hypot(X[1]*Y[2]-X[2]*Y[1],X[2]*Y[0]-X[0]*Y[2],X[0]*Y[1]-X[1]*Y[0])>1e-8)
  for(const [a,b] of legs(tri.map(v=>stamp(...v)))){
   const id=a<b?a+'|'+b:b+'|'+a,p=side.get(id)||[0,0];p[0]++;p[1]+=a<b?1:-1;side.set(id,p)
  }
 }
 return side
}
let panels=0,triangles=0
for(const o of main){
 const options=opts(o),n=r.length,oldResult=draw(o,old),newResult=draw(o,update),s=denseBlockPlan(m,o,options)
 const projected=emitCityFacades(m,o,{...options,detailed:true},()=>{}).parts
 let previousReceipt=false
 draw(o,cityInsetWalls(m,evidence.byBuilding,true,()=>{previousReceipt=true},id=>!added.has(id)))
 if(!o.art.photoPlaced&&!projected&&!previousReceipt)missing.push(o.id)
 if(!o.art.photoPlaced&&!projected&&r.length===n)currentMissing.push(o.id)
 if(!added.has(o.id)){assert.deepEqual(newResult,oldResult,o.id+' prior shape');continue}
 const pin=denseBlock15_5.find(v=>v[0]===o.id),p=o.rr[0],w=r.at(-1)
 assert.deepEqual(pin.slice(0,4),[o.id,s.edge,s.t,0])
 assert.equal(pin[4],p.flat().join(','));assert.notEqual(s,null)
 assert.deepEqual([w.id,w.mode,w.basis,w.openings,w.triangles],[o.id,'style-estimate','mapped-envelope-estimate',0,w.panels===2?34:18])
 assert.equal(r.length,n+1);assert.equal(newResult.main.i.length-oldResult.main.i.length,(w.triangles-2)*3)
 assert.deepEqual(roof(newResult.main),roof(oldResult.main))
 assert.deepEqual(newResult.shadows,oldResult.shadows);assert.deepEqual(newResult.props,oldResult.props)
 assert.equal(denseBlockPlan(m,o,{...options,priorParts:1}),null)
 const corrupt=p.map((v,i)=>i?v:[v[0]+.01,v[1]])
 assert.equal(denseBlockPlan(m,{...o,rr:[corrupt]},options),null)
 const a=weld(oldResult.main),b=weld(newResult.main)
 for(const [k,v] of a)if(b.has(k)||v[0]===1)assert.deepEqual(b.get(k),v,o.id+' existing weld '+k)
 for(const [k,v] of b)if(!a.has(k))assert.deepEqual(v,[2,0],o.id+' new weld '+k)
 panels+=w.panels;triangles+=w.triangles-2
 if(o.id===notched){
  assert.deepEqual([s.edge,s.t,s.half.toFixed(3),s.depth],[4,.8,'0.880',.16])
  assert.equal(inspectDenseWall(m,o,options,1,.5),null)
  const SG=Math.sign(polygonArea(p)),y=(u,d)=>[s.x+u*s.ux-d*s.nx,s.z+u*s.uz-d*s.nz]
  assert.ok(p.some((v,i)=>SG*cross(v,p[(i+1)%p.length],p[(i+2)%p.length])<-.03))
  const half=s.half+.10,lo=s.depth+.045,inward=[y(-half,0),y(half,0),y(half,lo),y(-half,lo)],winding=Math.sign(polygonArea(inward))
  assert.ok(inward.slice(2).every(v=>legs(p).every(([a,b])=>SG*cross(a,b,v)>.018)))
  const tris=earcut(p.flat());let covered=0
  for(let i=0;i<tris.length;i+=3)covered+=area(legs(inward).reduce((t,[a,b])=>cut(t,v=>winding*cross(a,b,v)),tris.slice(i,i+3).map(j=>p[j])))
  assert.ok(Math.abs(covered-area(inward))<1e-7)
  const nearest=findRoad(m,s.x,s.z,{radius:38,paved:true,elevation:0})
  assert.ok(nearest&&nearest.dist>35&&((nearest.x-s.x)*s.nx+(nearest.z-s.z)*s.nz)/nearest.dist<-.30)
 }
}
assert.deepEqual(new Set(missing),new Set([...added,last]))
assert.deepEqual(currentMissing,[last]);assert.equal(panels,50);assert.equal(triangles,800)
const disputed=m.registry.get('buildings:'+last),sourceRoad=m.registry.get('roads:w593266865:5660152708:5660152706')
assert.deepEqual([sourceRoad.width,sourceRoad.f.widthSource],[5.5,'class-estimate'])
const road=draw(sourceRoad).main,dr=disputed.rr[0],ds=Math.sign(polygonArea(dr)),overlaps=[]
for(let i=0;i<road.i.length;i+=3){
 const tri=road.i.slice(i,i+3).map(j=>[road.v[11*j],-road.v[11*j+2]])
 const n=area(legs(dr).reduce((p,[a,b])=>cut(p,v=>ds*cross(a,b,v)),tri))
 if(n>1e-8)overlaps.push(n)
}
assert.equal(overlaps.length,3)
assert.equal(overlaps.reduce((a,b)=>a+b).toFixed(5),'9.46353')
for(let j=0;j<4;j++)for(let k=100;k<=900;k++)assert.equal(inspectDenseWall(m,disputed,opts(disputed),j,k/1000),null)
const affectedBorder=[...added].filter(id=>footprint(m.registry.get('buildings:'+id),beside)>1e-7)
assert.equal(affectedBorder.length,1)
console.log('50/51 modeled in [-15,5]; w593266860 intentionally blocked. Border '+beside+': '+affectedBorder[0]+' also gains coverage.')
if(process.argv.length===4){
 const [base,next]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f)))
 for(const [f,k] of [['world.json','worldSha256'],['street-evidence.json','streetEvidenceSha256'],['block-audit.json','blockAuditSha256']]){
  assert.equal(base[k],next[k]);assert.equal(base[k],createHash('sha256').update(read(f)).digest('hex'))
 }
 const expectations=new Map([['-15,4',[34,23,24]],['-15,5',[51,23,50]]])
 assert.equal(base.cells.length,1008);assert.equal(next.cells.length,1008)
 for(const [i,b] of base.cells.entries()){
  const t=next.cells[i],key=b.tile.join(','),test=expectations.get(key)
  if(!test){assert.deepEqual(t,b,key);continue}
  assert.deepEqual([t.overlaps,b.intersects.modeledFacade,t.intersects.modeledFacade],test)
  for(const k of ['roads','overlaps','owned','sourceOwners','unnamedOwned','geometry','style','individualFidelity','heightSources'])assert.deepEqual(t[k],b[k])
  if(key===local)assert.equal(t.examples.plainMass,last)
 }
 const s=structuredClone(base.summary)
 for(const k of ['insetBuildings','withFacade','withEstimatedFacade'])s[k]+=27
 s.insetPanels+=50;s.mainTriangles+=800;s.classes.modeledFacade+=27;s.classes.plainMass-=8;s.classes.modeledParapetOnly-=19
 assert.deepEqual(next.summary,s)
}
