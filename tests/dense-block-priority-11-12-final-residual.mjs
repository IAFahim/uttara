import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import earcut from '../site/vendor/earcut.js'
import {denseBlockPriority11_12FinalResidual} from '../site/data/dense-block-priority-11-12-final-residual.js'
import {priorityFinalResidualPin,priorityFinalResidualFits,isPriorityFinalResidualOutline} from '../site/architecture-priority-11-12-final-residual.js'
import {localNotchStripAreas} from '../site/architecture-central-11-notch.js'
import {denseBlockPlan,hasDenseBlockEstimate,inspectDenseWall} from '../site/architecture-dense-block.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {geometry,makeFeatures,polygonArea,swatch} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {walkRoadSections} from '../site/road-junctions.js'
const file=name=>readFileSync(new URL('../site/'+name,import.meta.url)),read=name=>JSON.parse(file(name))
for(const [f,h] of Object.entries({
 'data/world.json':'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc',
 'data/block-audit.json':'86fca86f6faabc43bb10a5bd7ddd7b919b162a3e2db320215951b88b66cea2a9',
 'data/street-evidence.json':'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c',
 'textures/base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
 'textures/emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
 'textures/attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'
}))assert.equal(createHash('sha256').update(file(f)).digest('hex'),h,f)
const w=read('data/world.json'),e=indexStreetEvidence(read('data/street-evidence.json'),w),m=makeFeatures(w,cityProfile)
const installed=process.argv.includes('--installed')
const census=JSON.parse(readFileSync(new URL('./dense-block-priority-11-12-final-residual-census.json',import.meta.url))).walk
assert.equal(new Set(census.map(r=>r[0])).size,83)
const reasons=Object.fromEntries(Object.entries(Object.groupBy(census,r=>r[1])).map(([k,v])=>[k,v.length]))
assert.deepEqual(reasons,{'exact-local':2,'original-rendered-road-contact':30,'exact-source-neighbor-cover':45,'no-in-cell-own-kernel':1,'no-local-strip-and-exterior-witness':5})
const handoff=new Set(census.filter(v=>v[1]==='exact-local').map(v=>v[0]))
const cells=new Map(read('data/block-audit.json').tiles.map(c=>[c.tile.join(','),c.bounds]))
const pins=new Map(denseBlockPriority11_12FinalResidual.map(r=>[r[0],r]))
assert.equal(pins.size,2)
assert.deepEqual(new Set(pins.keys()),handoff)
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const clip=(p,r,s=1)=>r.reduce((p,a,i)=>{
 const b=r[(i+1)%r.length],out=[]
 for(let j=0;j<p.length;j++){const q=p[j],v=p[(j+1)%p.length],x=s*cross(a,b,q),y=s*cross(a,b,v)
  if(x>=0)out.push(q)
  if((x<0)!==(y<0)){const t=x/(x-y);out.push([q[0]+(v[0]-q[0])*t,q[1]+(v[1]-q[1])*t])}}
 return out
},p)
const bbox=(r)=>[Math.min(...r.map(p=>p[0])),Math.min(...r.map(p=>p[1])),Math.max(...r.map(p=>p[0])),Math.max(...r.map(p=>p[1]))]
const area=r=>Math.abs(polygonArea(r)),hit=(p,q)=>p[0]<=q[2]&&p[2]>=q[0]&&p[1]<=q[3]&&p[3]>=q[1]
const cell=b=>[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]
const strict=([x,z],b)=>x>b[0]&&z>b[1]&&x<b[2]&&z<b[3]
const b=cells.get('-11,-12'),group=m.groups.filter(g=>g.layer==='buildings'&&hit(g.b,b)).flatMap(g=>g.features)
 .filter(o=>hit(o.b,b)&&o.rr.reduce((s,p,i)=>s+(i?-1:1)*area(clip(p,cell(b))),0)>1e-7)
assert.equal(group.length,388)
const detail=(q,s,detailed)=>emitCityFacades(m,q,{context:true,shops:e.byBuilding.get(q.id),detailed},s)
const opts=o=>({context:true,shops:e.byBuilding.get(o.id),priorParts:0,neighborParts:detail})
let received=[]
const before=cityInsetWalls(m,e.byBuilding,true,r=>received.push(r),id=>!pins.has(id))
const after=cityInsetWalls(m,e.byBuilding,true,r=>received.push(r))
const evidenceOnly=cityInsetWalls(m,e.byBuilding,false,()=>assert.fail('evidence-only emitted a facade'))
const render=(g,wr)=>geometry(g,null,new Map(),null,null,wr)
const tri=q=>Array.from({length:q.i.length/3},(_,i)=>q.i.slice(i*3,i*3+3).map(j=>q.v.slice(j*11,j*11+11)))
const oldMissing=new Set(),newMissing=new Set(),roadOverlap=[],waterOverlap=[]
let panels=0,netTriangles=0,vertices=0
for(const o of group){
 const g={features:[o]},emitted=detail(o,()=>{},true).parts
 received=[]
 const a=render(g,before),prior=received
 received=[]
 const c=render(g,after),now=received
 if(!emitted&&!prior.length&&!o.art.photoPlaced)oldMissing.add(o.id)
 if(!emitted&&!now.length&&!o.art.photoPlaced)newMissing.add(o.id)
 const row=pins.get(o.id)
 if(!row){assert.deepEqual(c,a,o.id);continue}
 const [id,edge,t,kind,source,vertexCount,half]=row,opt=opts(o),s=inspectDenseWall(m,o,opt,edge,t)
 if(!installed&&vertexCount!==4){
  assert(!hasDenseBlockEstimate(id)&&priorityFinalResidualFits(o,edge,t,half,.16))
  assert.equal(s,null,id+' unregistered old runtime does not admit this shape')
  assert.deepEqual(c,a,id)
  continue
 }
 assert.ok(s&&kind===0&&!prior.length&&!emitted&&!opt.shops?.length)
 assert.equal(o.rr[0].length,vertexCount)
 assert.equal(o.rr[0].flat().join(','),source)
 assert.equal(o.f.pts.flat().join(','),source)
 assert(Math.abs(half-s.half)<1e-10,id)
 const r=o.rr[0],p0=localNotchStripAreas(r,edge,t,half+.1,.205)
 assert(p0?.safe&&Math.abs(p0.footprint-o.area)<1e-7&&p0.outside<1e-10,id)
 const t0=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 const sign0=Math.sign(polygonArea(r))
 assert(![-half-.1,half+.1].every(u=>r.every((a,i)=>sign0*cross(a,r[(i+1)%r.length],t0(u,-.205))>.018)),id+' local-only proof must remain necessary')
 const protectOwn=earcut(r.flat(),[],2),footprint=[]
 for(let i=0;i<protectOwn.length;i+=3){
  const t=protectOwn.slice(i,i+3).map(j=>r[j]);footprint.push([t,Math.sign(polygonArea(t))])
 }
 assert(Math.abs(footprint.reduce((n,[t])=>n+area(t),0)-o.area)<1e-7,id)
 const on=(q,a,b)=>Math.abs(cross(a,b,q))<1e-9&&q.every((v,k)=>v>=Math.min(a[k],b[k])-1e-9&&v<=Math.max(a[k],b[k])+1e-9)
 for(let i=0;i<r.length;i++)for(let j=i+2;j<r.length;j++){
  if(i===0&&j===r.length-1)continue
  const a=r[i],b=r[(i+1)%r.length],c=r[j],d=r[(j+1)%r.length]
  assert(!on(a,c,d)&&!on(b,c,d)&&!on(c,a,b)&&!on(d,a,b)&&!(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0),id)
 }
 if(vertexCount!==4){
  assert(isPriorityFinalResidualOutline(id)&&priorityFinalResidualPin(o),id)
  assert(priorityFinalResidualFits(o,edge,t,half,.16))
  assert(!priorityFinalResidualFits(o,edge,t+.000001,half,.16))
  assert(!priorityFinalResidualFits(o,(edge+1)%vertexCount,t,half,.16))
  assert(!priorityFinalResidualFits(o,edge,t,half+.001,.16))
  assert(!priorityFinalResidualFits(o,edge,t,half,.161))
  const {rr,...missing}=o
  const trap={length:1,get 0(){assert.fail('must reject fake array before indexing')}}
  for(const fake of [missing,...[undefined,null,[],Array(1),{0:r,length:1},trap,[null],[r,r],[r.toReversed()],[r.map(([x,z])=>[-5300-x,z])],[[...r.slice(0,-1),[NaN,r.at(-1)[1]]]]].map(rr=>({...o,rr})),
   {...o,f:{...o.f,pts:r.toReversed()}},{...o,f:{...o.f,osmId:'w1'}}]){
   assert.equal(priorityFinalResidualPin(fake),null)
   assert.equal(priorityFinalResidualFits(fake,edge,t,half,.16),false)
   assert.equal(denseBlockPlan(m,fake,opt),null)
   assert.equal(inspectDenseWall(m,fake,opt,edge,t),null)
  }
 }else{
  assert(!isPriorityFinalResidualOutline(id)&&priorityFinalResidualPin(o)===null)
  for(const k of [-1,1])assert(inspectDenseWall(m,o,opt,edge,t+k*.005/s.width),id+' >5 mm each direction')
 }
 const pos=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 for(const u of [-s.half,s.half])for(const d of [-.16,0])assert(strict(pos(u,d),b),id)
 const field=bbox([pos(-s.half-.65,-.65),pos(s.half+.65,-.65),pos(s.half+.65,2.65),pos(-s.half-.65,2.65)])
 const has=x=>hit([x[0],x[1],x[0],x[1]],field)
 for(const p of e.poles)assert(!has(p.pt),p.id)
 for(const p of e.lines)for(let i=1;i<p.pts.length;i++)assert(!hit(bbox(p.pts.slice(i-1,i+1)),field),p.id)
 for(const p of [...w.landmarks,...(w.props??[]),...(w.trees??[])])if(p.pt||Number.isFinite(p.x+p.z))assert(!has(p.pt??[p.x,p.z]),p.id)
 assert(strict(pos(0,1.64),b))
 const protect=[pos(-s.half-.1,-s.depth-.045),pos(s.half+.1,-s.depth-.045),pos(s.half+.1,2),pos(-s.half-.1,2)]
 const insetSign=Math.sign(polygonArea(protect)),bounds=bbox(protect)
 const within=(a,b,pad)=>hit(a,[b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad])
 let bandOverlap=0
 for(const g of m.groups.filter(g=>['water','roads','channels'].includes(g.layer)&&within(g.b,bounds,75)))for(const q of g.features.filter(q=>within(q.b,o.b,70))){
  const rendered=tri(render({features:[q]},undefined).main).map(t=>t.map(v=>[v[0],-v[2]]))
  const existing=rendered.reduce((v,t)=>v+footprint.reduce((n,[ring,sign])=>n+area(clip(t,ring,sign)),0),0)
  if(existing>1e-7)(q.layer==='roads'?roadOverlap:waterOverlap).push([id,q.id,existing,q.f.widthSource,q.width])
  if(q.layer==='roads'&&!(q.f.tunnel&&q.f.tunnel!=='no')&&!(Number(q.f.layer)<0))
   for(const line of new Set([q.rr[0],q.profile?.points||q.streetPath||q.rr[0]])){
    let old
    walkRoadSections(line,q.width+.36,(_,a,b)=>{if(old)rendered.push([old[0],old[1],b,a]);old=[a,b]})
   }
  bandOverlap+=rendered.reduce((sum,p)=>sum+area(clip(p,protect,insetSign)),0)
 }
 assert(bandOverlap<1e-9,id+' panel/backing or 2m guard occupies road/water')
 if(!installed){assert(!hasDenseBlockEstimate(id));assert.deepEqual(c,a,id);continue}
 assert.deepEqual(denseBlockPlan(m,o,opt),s)
 assert.equal(denseBlockPlan(m,o,{...opt,context:false}),null)
 assert.equal(denseBlockPlan(m,o,{...opt,shops:[{id:'n1'}]}),null)
 assert.equal(denseBlockPlan(m,o,{...opt,priorParts:1}),null)
 const shifted=o.rr[0].map(([x,z],i)=>i?[x,z]:[x+.02,z])
 assert.equal(denseBlockPlan(m,{...o,rr:[shifted]},opt),null)
 const count=s.half>1.02?2:1,N=count===2?34:18
 assert.deepEqual(now,[{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:count,openings:0,triangles:N}])
 assert.deepEqual(render(g,evidenceOnly),render(g,undefined))
 assert.deepEqual([a.shadows,a.props],[c.shadows,c.props])
 const old=tri(a.main),next=tri(c.main),start=old.findIndex((p,i)=>JSON.stringify(p)!==JSON.stringify(next[i]))
 assert(start>=0)
 assert.deepEqual(old.slice(start+2),next.slice(start+N))
 const proj=([x,y,z])=>{const dx=x-s.x,dz=-z-s.z;return [dx*s.ux+dz*s.uz,y,-dx*s.nx-dz*s.nz]}
 const strata=[];let panelFaces=0,wallArea=0
 for(const f of next.slice(start,start+N)){
  const sample=f.map(proj),p=sample.map(u=>u.slice(0,2)),ap=area(p)
  assert(ap>1e-8&&f.flat().every(Number.isFinite))
  for(const [u,y,d] of sample)assert(u>=-s.u-1e-8&&u<=s.width-s.u+1e-8&&y>=0&&y<=s.h&&d>=-1e-8&&d<=.16+1e-8)
  if(f.every(v=>v[6]===swatch('brick'))&&sample.every(v=>Math.abs(v[2]-.16)<1e-8))panelFaces++
  if(polygonArea(p)<0)p.reverse()
  for(const q of strata)assert(area(clip(p,q))<1e-7)
  strata.push(p);wallArea+=ap
 }
 assert.equal(panelFaces,2*count)
 assert(Math.abs(wallArea-s.width*s.h)<1e-7)
 panels+=now[0].panels;netTriangles+=next.length-old.length;vertices+=(c.main.v.length-a.main.v.length)/11
}
for(const [id,category,receipt] of census)if(!pins.has(id)){
 const o=m.registry.get('buildings:'+id)
 assert(!isPriorityFinalResidualOutline(id)&&priorityFinalResidualPin(o)===null,id)
 if(o.rr[0].length!==4)assert.equal(inspectDenseWall(m,o,opts(o),0,.5),null,id+' original unlisted vertex guard')
 if(category==='original-rendered-road-contact'){
  assert(!hasDenseBlockEstimate(id),id)
  const r=o.rr[0],ix=earcut(r.flat(),[],2),owner=[]
  for(let k=0;k<ix.length;k+=3){
   const a=ix.slice(k,k+3).map(j=>r[j]);owner.push([a,Math.sign(polygonArea(a))])
  }
  for(const [layer,key,before] of receipt){
   assert.equal(layer,'roads');const q=m.registry.get(key);assert.equal(q.layer,layer)
   const actual=tri(render({features:[q]},undefined).main).reduce((n,t)=>n+owner.reduce((s,[p,sign])=>s+area(clip(t.map(v=>[v[0],-v[2]]),p,sign)),0),0)
   assert(actual>0&&Math.abs(actual-before)<1e-7,id+' original mapped pavement overlap')
  }
 }
}
assert.deepEqual(oldMissing,new Set(census.map(r=>r[0])))
assert.deepEqual(newMissing,new Set(census.filter(r=>!installed||!pins.has(r[0])).map(r=>r[0])))
assert.deepEqual([panels,netTriangles,vertices],installed?[3,48,104]:[0,0,0])
assert.deepEqual(roadOverlap,[])
assert.deepEqual(waterOverlap,[])
console.log(JSON.stringify({placed:installed?pins.size:0,remaining:newMissing.size,panels,openings:0,netTriangles,vertices}))
