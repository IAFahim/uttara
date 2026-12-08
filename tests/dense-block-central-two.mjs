import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {denseBlockCentralTwo} from '../site/data/dense-block-central-two.js'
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
const scope=JSON.parse(readFileSync(new URL('./dense-block-central-two-scope.json',import.meta.url)))
const cells=new Map(read('data/block-audit.json').tiles.map(c=>[c.tile.join(','),c.bounds]))
const handoff=new Map(Object.entries(scope).flatMap(([tile,ids])=>ids.map(id=>[id,tile])))
const pins=new Map(denseBlockCentralTwo.map(r=>[r[0],r]))
assert.equal(denseBlockCentralTwo.length,14);assert.equal(pins.size,14);assert.equal(handoff.size,14)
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
assert.deepEqual(Object.values(groups).map(q=>q.length),[27,15])
const group=[...new Set(Object.values(groups).flat())]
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
assert.deepEqual(oldMissing,new Set(pins.keys()))
assert.deepEqual(newMissing,installed?new Set():new Set(pins.keys()))
assert.deepEqual([panels,netTriangles,vertices],installed?[28,448,1008]:[0,0,0])
assert.deepEqual(waterOverlap,[])
const contacts=[
 ['w1019072409','w445343674:4439373552:4439373591',1.9035491785034537,2.1947087141951953,7.994708754683649],
 ['w1019072410','w1099777208:10068005064:4439373591',2.1495145270600915,1.2572876031270255,18.8351661527578],
 ['w1019072410','w445343674:4439373552:4439373591',3.9536264683119953,2.3126903229901568,4.282399726137661],
 ['w1019072417','w445343674:4439373552:4439373591',2.3760729525238276,2.1675466810570505,7.997303478878003],
 ['w1019072418','w445343674:4439373552:4439373591',2.6089999498799443,2.1755746317276836,16.904281124918786],
 ['w876031214','w915547020:8504476278:4439373590',8.568167686462402e-7,2.749900529614241,8.219573027016033]
]
assert.equal(roadOverlap.length,contacts.length)
const edges=r=>r.map((a,i)=>[a,r[(i+1)%r.length]])
function segmentsHit(a,b,r){
 let lo=0,hi=1
 const sign=Math.sign(polygonArea(r))
 for(const [u,v] of edges(r)){
  const x=cross(u,v,a)*sign,y=cross(u,v,b)*sign
  if(x<0&&y<0)return false
  if(x<0)lo=Math.max(lo,x/(x-y))
  if(y<0)hi=Math.min(hi,x/(x-y))
  if(hi<lo)return false
 }
 return true
}
function lineDistance([x,z],[a,b],[c,d]){
 const u=c-a,v=d-b,q=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)))
 return Math.hypot(x-a-q*u,z-b-q*v)
}
for(const [id,way,area,wholeGap,bandGap] of contacts){
 const overlap=roadOverlap.find(r=>r[0]===id&&r[1]===way)
 assert.deepEqual(overlap?.slice(3),['class-estimate',5.5])
 assert(Math.abs(overlap[2]-area)<1e-8)
 const o=m.registry.get(id),q=m.registry.get(way),sel=pins.get(id),s=inspectDenseWall(m,o,opts(o),sel[1],sel[2])
 const at=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d],h=s.half+.1
 const band=[at(-h,-.205),at(h,-.205),at(h,2),at(-h,2)]
 const distances=[Infinity,Infinity]
 for(const line of new Set([q.rr[0],q.profile?.points,q.streetPath].filter(Boolean)))for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i]
  for(const [k,shape] of [o.rr[0],band].entries()){
   assert(!segmentsHit(a,b,shape),id+' '+way+' road centerline contact')
   for(const [u,v] of edges(shape))distances[k]=Math.min(distances[k],lineDistance(a,u,v),lineDistance(b,u,v),lineDistance(u,a,b),lineDistance(v,a,b))
  }
 }
 assert(Math.abs(distances[0]-wholeGap)<1e-7&&Math.abs(distances[1]-bandGap)<1e-7)
 assert(distances[1]-(q.width+.36)/2>1.35)
}
console.log(JSON.stringify({rows:Object.keys(scope),panels,openings:0,netTriangles,vertices,roadOverlap,waterOverlap}))
