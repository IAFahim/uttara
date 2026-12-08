import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {denseBlockNorthwestKernel as rows} from '../site/data/dense-block-northwest-kernel.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {geometry,makeFeatures,polygonArea,swatch} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'
import {walkRoadSections} from '../site/road-junctions.js'

const buf=p=>readFileSync(new URL('../site/'+p,import.meta.url)),read=p=>JSON.parse(buf('data/'+p+'.json'))
for(const [p,h] of Object.entries({'data/world.json':'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc','data/block-audit.json':'86fca86f6faabc43bb10a5bd7ddd7b919b162a3e2db320215951b88b66cea2a9','data/street-evidence.json':'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c','textures/base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca','textures/emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda','textures/attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'}))
 assert.equal(createHash('sha256').update(buf(p)).digest('hex'),h,p)
const world=read('world'),audit=read('block-audit'),m=makeFeatures(world,cityProfile),e=indexStreetEvidence(read('street-evidence'),world)
assert(e)
const pins=new Map(rows.map(r=>[r[0],r])),targets=new Map([['-18,8',[29,19]]])
assert.equal(pins.size,19);assert.equal(rows.length,pins.size)
const neighborParts=(o,emit,detailed)=>emitCityFacades(m,o,{context:true,shops:e.byBuilding.get(o.id),detailed},emit)
const opt=o=>({neighborParts,context:true,priorParts:0,shops:e.byBuilding.get(o.id)})
const area=r=>Math.abs(polygonArea(r))
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const clip=(p,r)=>r.reduce((a,v,i)=>{
 const s=Math.sign(polygonArea(r)),w=r[(i+1)%r.length]
 return a.flatMap((b,i)=>{const c=a[(i+a.length-1)%a.length],f=s*cross(v,w,c),g=s*cross(v,w,b),q=(f<0)!==(g<0)?[c.map((p,k)=>p+(b[k]-p)*f/(f-g))]:[];if(g>=0)q.push(b);return q})
},p)
const bbox=p=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))]
const hit=(a,b,pad=0)=>a[0]<=b[2]+pad&&a[2]>=b[0]-pad&&a[1]<=b[3]+pad&&a[3]>=b[1]-pad
const rect=([l,b,r,t])=>[[l,b],[r,b],[r,t],[l,t]]
const occupied=(poly,o)=>o.rr.reduce((s,r,i)=>s+(i?-1:1)*area(clip(r,poly)),0)>1e-7
const incident=new Map(),seen=new Set(),stats={panels:0,triangles:0,vertices:0,waterOrRoadContact:[]}
for(const o of m.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features)){
 if(!pins.has(o.id)&&!audit.tiles.some(t=>targets.has(t.tile.join())&&hit(o.b,t.bounds)&&occupied(rect(t.bounds),o)))continue
 const pos=audit.tiles.filter(t=>hit(o.b,t.bounds)&&occupied(rect(t.bounds),o)).map(t=>t.tile.join())
 for(const key of pos){const r=incident.get(key)??[0,0,0];r[0]++;incident.set(key,r)}
 const prior=[],next=[],make=(o,fn)=>geometry({features:[o]},null,new Map(),null,null,fn)
 const baseline=make(o,cityInsetWalls(m,e.byBuilding,true,r=>prior.push(r),id=>!pins.has(id)))
 const candidate=make(o,cityInsetWalls(m,e.byBuilding,true,r=>next.push(r)))
 const beforeParts=neighborParts(o,()=>{},true).parts
 const missing=!prior.length&&!beforeParts&&!o.art.photoPlaced
 for(const key of pos){const r=incident.get(key);r[1]+=Number(missing);r[2]+=Number(!next.length&&!beforeParts&&!o.art.photoPlaced)}
 if(!pins.has(o.id)){assert.deepEqual(candidate,baseline,o.id);continue}
 seen.add(o.id);const [id,edge,t,mode,coords]=pins.get(o.id)
 assert(missing&&mode===0&&next.length===1&&o.rr[0].flat().join(',')===coords&&pos.some(p=>targets.has(p)),id)
 const p=denseBlockPlan(m,o,opt(o));assert(p,id);assert.deepEqual(p,inspectDenseWall(m,o,opt(o),edge,t))
 assert.deepEqual(candidate.shadows,baseline.shadows);assert.deepEqual(candidate.props,baseline.props)
 assert.deepEqual(make(o,cityInsetWalls(m,e.byBuilding,false,()=>assert.fail())),make(o,undefined))
 for(const r of [{context:false},{shops:[{}]},{priorParts:1}])assert.equal(denseBlockPlan(m,o,{...opt(o),...r}),null)
 const O=o.rr[0],shifted=O.map(([x,z],i)=>i?[x,z]:[x+.01,z]);assert.equal(denseBlockPlan(m,{...o,rr:[shifted]},opt(o)),null)
 const outer=o.rr[0],index=earcut(outer.flat()),shell=[]
 for(let j=0;j<index.length;j+=3)shell.push(index.slice(j,j+3).map(i=>outer[i]))
 assert(Math.abs(shell.reduce((s,r)=>s+area(r),0)-area(outer))<1e-7)
 const isConcave=outer.length!==4
 if(isConcave){
  assert.equal(id,'w593328375')
  assert.deepEqual([outer.length,edge,t,p.half],[6,4,.54,1.48])
  assert.equal(inspectDenseWall(m,o,opt(o),4,.55),null)
  assert.equal(inspectDenseWall(m,o,opt(o),0,.54),null)
 }
 const at=(u,d)=>[p.x+p.ux*u+p.nx*d,p.z+p.uz*u+p.nz*d]
 const side=p.half+.10,wide=[at(-side,-p.depth-.045),at(side,-p.depth-.045),at(side,2),at(-side,2)],b=bbox(wide),sign=Math.sign(polygonArea(O))
 const field=bbox([at(-p.half-.65,-.65),at(p.half+.65,-.65),at(p.half+.65,2.65),at(-p.half-.65,2.65)]),has=q=>hit(bbox([q]),field)
 for(const q of e.poles)assert(!has(q.pt),q.id)
 for(const q of e.lines)for(let i=1;i<q.pts.length;i++)assert(!hit(bbox(q.pts.slice(i-1,i+1)),field),q.id)
 for(const q of [...world.landmarks,...(world.props??[]),...(world.trees??[])])if(q.pt||Number.isFinite(q.x+q.z))assert(!has(q.pt??[q.x,q.z]),q.id)
 for(const g of m.groups)if(['roads','channels','water','buildings'].includes(g.layer)&&hit(g.b,b,75))for(const n of g.features)if(n!==o&&hit(n.b,b,70)){
  if(n.layer==='buildings'){
   assert(!occupied(wide,n),o.id+' neighboring footprint '+n.id);continue
  }
  const mesh=make(n).main
  let sourceHit=0
  for(let i=0;i<mesh.i.length;i+=3){const r=mesh.i.slice(i,i+3).map(k=>[mesh.v[k*11],-mesh.v[k*11+2]])
   assert(area(clip(r,wide))<1e-7,o.id+' rendered '+n.layer+' '+n.id)
   sourceHit+=shell.reduce((s,q)=>s+area(clip(r,q)),0)
  }
  if(sourceHit>1e-7)stats.waterOrRoadContact.push([id,n.id,+sourceHit.toFixed(6),n.layer])
  if(n.layer==='roads'&&(!n.f.tunnel||n.f.tunnel==='no')&&!(Number(n.f.layer)<0))for(const data of new Set([n.rr[0],n.profile?.points||n.streetPath||n.rr[0]])){
   let prev
   walkRoadSections(data,n.width+.36,(_,l,r)=>{if(prev)assert(area(clip([prev[0],prev[1],r,l],wide))<1e-7,o.id+' padded road '+n.id);prev=[l,r]})
  }
 }
 const count=p.half>1.02?2:1,N=count===2?34:18
 assert.deepEqual(next,[{id,mode:'style-estimate',basis:'mapped-envelope-estimate',openings:0,panels:count,triangles:N}])
 const tris=q=>Array.from({length:q.i.length/3},(_,i)=>q.i.slice(i*3,i*3+3).map(j=>q.v.slice(j*11,j*11+11)))
 const a=tris(baseline.main),c=tris(candidate.main),start=a.findIndex((f,i)=>JSON.stringify(f)!==JSON.stringify(c[i]))
 assert(start>=0);assert.deepEqual(c.slice(start+N),a.slice(start+2))
 const seams=tris=>{
  const map=new Map(),xyz=p=>p.slice(0,3).map(v=>Math.round(v*1e6)).join()
  for(const f of tris)for(let i=0;i<3;i++){
   const a=xyz(f[i]),b=xyz(f[(i+1)%3]),k=a<b?a+'|'+b:b+'|'+a,r=map.get(k)??[0,0]
   assert.notEqual(a,b);r[0]++;r[1]+=a<b?1:-1;map.set(k,r)
  }
  return map
 }
 const old=seams(a),updated=seams(c)
 for(const [k,ab]of updated)assert.deepEqual(ab,old.get(k)??[2,0],id+' winding')
 for(const [k,ab]of old)if(!updated.has(k))assert.deepEqual(ab,[2,0],id+' missing perimeter')
 const strip=(x,z)=>[x*p.ux+z*p.uz,-x*p.nx-z*p.nz],face=c.slice(start,start+N),parts=[]
 let covered=0,backs=0
 for(const q of face){
  const a=q.map(([x,y,z])=>{const [u,d]=strip(x-p.x,-z-p.z);assert(d>=-1e-8&&d<=.16+1e-8);assert(y>=0&&y<=p.h);if(d>1e-8)assert(O.every((a,i)=>sign*cross(a,O[(i+1)%O.length],[x,-z])>=-1e-7));return [u,y,d]})
  const v=a.map(q=>q.slice(0,2)),A=area(v);assert(A>1e-8&&q.flat().every(Number.isFinite))
  for(const w of parts)assert(area(clip(v,w))<1e-7,id)
  if(q.every(t=>t[6]===swatch('brick'))&&a.every(t=>Math.abs(t[2]-.16)<1e-8))backs++
  covered+=A;parts.push(v)
 }
 assert.equal(backs,count*2);assert(Math.abs(covered-p.width*p.h)<1e-7)
 stats.panels+=count;stats.triangles+=c.length-a.length;stats.vertices+=(candidate.main.v.length-baseline.main.v.length)/11
}
assert.deepEqual(seen,new Set(pins.keys()))
const contacts=[['w593326762','w593328736:5660572286:5660572233',11.639118,'roads'],['w593326751','w593328736:5660572286:5660572233',.741439,'roads']]
assert.deepEqual(stats,{panels:38,triangles:608,vertices:1368,waterOrRoadContact:contacts})
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]]
function distance(p,a,b){const d=sub(b,a),u=sub(p,a),t=Math.min(1,Math.max(0,dot(u,d)/dot(d,d)));return Math.hypot(u[0]-t*d[0],u[1]-t*d[1])}
for(const [k,[id,road]] of contacts.entries()){
 const o=m.registry.get(id),r=m.registry.get(road),p=o.rr[0]
 assert.equal(r.f.widthSource,'class-estimate');assert.equal(r.width,5.5)
 let min=Infinity
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length]
  for(let j=1;j<r.rr[0].length;j++){
   const c=r.rr[0][j-1],d=r.rr[0][j]
   assert(!(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0))
   min=Math.min(min,distance(c,a,b),distance(d,a,b),distance(a,c,d),distance(b,c,d))
  }
 }
 assert.equal(+min.toFixed(6),k===0?1.484601:2.451430)
}
for(const [key,[total,gaps]]of targets)assert.deepEqual(incident.get(key),[total,gaps,0])
console.log(JSON.stringify({ok:seen.size,stats}))
