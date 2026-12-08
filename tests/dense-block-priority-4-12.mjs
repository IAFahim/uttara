import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {denseBlockPriority4_12} from '../site/data/dense-block-priority-4-12.js'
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
const census=JSON.parse(readFileSync(new URL('./dense-block-priority-4-12-census.json',import.meta.url)))
const scope={'-4,-12':census.missing.filter(v=>v[1]==='placed').map(v=>v[0])}
const rationale=Object.fromEntries(Object.entries(Object.groupBy(census.missing,r=>r[1])).map(([k,v])=>[k,v.length]))
assert.deepEqual(rationale,{'whole-envelope-contact':12,'placed':91,'named-or-tagged':2,'exact-nonquad-under-separate-review':2,'nonquad-no-band':1,'off-cell-only':2,'below-min-width':20,'corridor-collision':4})
assert.equal(new Set(census.missing.map(r=>r[0])).size,134)
for(const [id,reason,v] of census.missing)
 if(reason==='whole-envelope-contact')assert(v.length&&v.every(q=>['roads','water','channels'].includes(q[0])&&q[2]>1e-7),id)
const cells=new Map(read('data/block-audit.json').tiles.map(c=>[c.tile.join(','),c.bounds]))
const handoff=new Map(Object.entries(scope).flatMap(([tile,ids])=>ids.map(id=>[id,tile])))
const pins=new Map(denseBlockPriority4_12.map(r=>[r[0],r]))
assert.equal(denseBlockPriority4_12.length,91);assert.equal(pins.size,91);assert.equal(handoff.size,91)
assert.deepEqual(new Set(handoff.keys()),new Set(pins.keys()))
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
const groups=Object.fromEntries(Object.keys(scope).map(key=>{
 const b=cells.get(key)
 return [key,m.groups.filter(g=>g.layer==='buildings'&&hit(g.b,b)).flatMap(g=>g.features)
  .filter(o=>hit(o.b,b)&&o.rr.reduce((s,p,i)=>s+(i?-1:1)*area(clip(p,cell(b))),0)>1e-7)]
}))
assert.deepEqual(Object.values(groups).map(q=>q.length),[231])
const group=[...new Set(Object.values(groups).flat())]
const detail=(q,s,detailed)=>emitCityFacades(m,q,{context:true,shops:e.byBuilding.get(q.id),detailed},s)
const opts=o=>({context:true,shops:e.byBuilding.get(o.id),priorParts:0,neighborParts:detail})
let received=[]
const later=new Set(census.missing.filter(r=>r[1]==='exact-nonquad-under-separate-review').map(r=>r[0]))
const before=cityInsetWalls(m,e.byBuilding,true,r=>received.push(r),id=>!pins.has(id)&&!later.has(id))
const after=cityInsetWalls(m,e.byBuilding,true,r=>received.push(r),id=>!later.has(id))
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
 const [id,edge,t,kind,source]=row,opt=opts(o),s=inspectDenseWall(m,o,opt,edge,t),b=cells.get(handoff.get(id))
 assert.ok(s&&kind===0&&!prior.length&&!emitted&&!opt.shops?.length)
 assert.equal(o.rr[0].flat().join(','),source)
 const pos=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 for(const u of [-s.half,s.half])for(const d of [-.16,0])assert(strict(pos(u,d),b),id)
 const field=bbox([pos(-s.half-.65,-.65),pos(s.half+.65,-.65),pos(s.half+.65,2.65),pos(-s.half-.65,2.65)])
 const has=x=>hit([x[0],x[1],x[0],x[1]],field)
 for(const p of e.poles)assert(!has(p.pt),p.id)
 for(const p of e.lines)for(let i=1;i<p.pts.length;i++)assert(!hit(bbox(p.pts.slice(i-1,i+1)),field),p.id)
 for(const p of [...w.landmarks,...(w.props??[]),...(w.trees??[])])if(p.pt||Number.isFinite(p.x+p.z))assert(!has(p.pt??[p.x,p.z]),p.id)
 assert(strict(pos(0,1.64),b))
 const protect=[pos(-s.half-.1,-s.depth-.045),pos(s.half+.1,-s.depth-.045),pos(s.half+.1,2),pos(-s.half-.1,2)]
 const own=o.rr[0],insetSign=Math.sign(polygonArea(protect)),ownSign=Math.sign(polygonArea(own)),bounds=bbox(protect)
 const within=(a,b,pad)=>hit(a,[b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad])
 let bandOverlap=0
 for(const g of m.groups.filter(g=>['water','roads','channels'].includes(g.layer)&&within(g.b,bounds,75)))for(const q of g.features.filter(q=>within(q.b,o.b,70))){
  const rendered=tri(render({features:[q]},undefined).main).map(t=>t.map(v=>[v[0],-v[2]]))
  const existing=rendered.reduce((v,t)=>v+area(clip(t,own,ownSign)),0)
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
const bound=cells.get('-4,-12')
for(const [id,deny,value] of census.missing){
 const o=m.registry.get('buildings:'+id)
 if(deny==='named-or-tagged'){assert(o.f.name);assert.equal(o.f.type,value,id)}
 if(deny==='below-min-width'){
  const p=o.rr[0]
  for(let j=0;j<p.length;j++){
   const a=p[j],q=p[(j+1)%p.length],l=Math.hypot(q[0]-a[0],q[1]-a[1])
   assert(Math.min(1.48,.24*l,.5*l-.38)<.58,id)
  }
 }
 if(deny==='whole-envelope-contact'){
  const own=o.rr[0],sign=Math.sign(polygonArea(own))
  for(const [layer,id0,ref] of value){
   const f=m.registry.get(id0),ts=tri(render({features:[f]},undefined).main)
   assert.equal(f.layer,layer)
   const contact=ts.reduce((v,t)=>v+area(clip(t.map(p=>[p[0],-p[2]]),own,sign)),0)
   assert(Math.abs(contact-ref)<1e-7,id+' exact unaltered contact')
  }
 }
 if(deny==='off-cell-only'||deny==='corridor-collision'){
  let permitted=0
  for(let edge=0;edge<4;edge++)for(let i=50;i<=450;i++){
   const p=inspectDenseWall(m,o,opts(o),edge,i/500)
   if(!p)continue
   const at=(u,d)=>[p.x+p.ux*u+p.nx*d,p.z+p.uz*u+p.nz*d]
   const points=[at(0,1.64),at(-p.half,0),at(p.half,0),at(-p.half,-.16),at(p.half,-.16)]
   if(deny==='off-cell-only')assert(!points.every(q=>strict(q,bound)),id)
   permitted++
  }
  if(deny==='corridor-collision')assert.equal(permitted,0,id)
  else assert(permitted>0,id)
 }
}
assert.deepEqual(oldMissing,new Set(census.missing.map(r=>r[0])))
assert.deepEqual(newMissing,new Set(census.missing.filter(r=>!installed||r[1]!=='placed').map(r=>r[0])))
assert.deepEqual([panels,netTriangles,vertices],installed?[117,1872,3952]:[0,0,0])
assert.deepEqual(roadOverlap,[])
assert.deepEqual(waterOverlap,[])
console.log(JSON.stringify({placed:installed?pins.size:0,remaining:newMissing.size,panels,openings:0,netTriangles,vertices}))
