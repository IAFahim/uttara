import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {denseBlock17_5} from '../site/data/dense-block-17-5.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {geometry,makeFeatures,polygonArea,swatch} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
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
const b=read('data/block-audit.json').tiles.find(c=>c.tile.join(',')==='-17,5').bounds
const pins=new Map(denseBlock17_5.map(r=>[r[0],r])),held=['w593327716','w593327923']
assert.equal(denseBlock17_5.length,18);assert.equal(pins.size,18)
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
const cell=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]],strict=([x,z])=>x>b[0]&&z>b[1]&&x<b[2]&&z<b[3]
const group=m.groups.filter(g=>g.layer==='buildings'&&hit(g.b,b)).flatMap(g=>g.features)
 .filter(o=>hit(o.b,b)&&o.rr.reduce((s,p,i)=>s+(i?-1:1)*area(clip(p,cell)),0)>1e-7)
assert.equal(group.length,39)
const detail=(q,s,detailed)=>emitCityFacades(m,q,{context:true,shops:e.byBuilding.get(q.id),detailed},s)
const opts=o=>({context:true,shops:e.byBuilding.get(o.id),priorParts:0,neighborParts:detail})
let received=[]
const before=cityInsetWalls(m,e.byBuilding,true,r=>received.push(r),id=>!pins.has(id)&&id!==held[1])
const after=cityInsetWalls(m,e.byBuilding,true,r=>received.push(r),id=>id!==held[1])
const evidenceOnly=cityInsetWalls(m,e.byBuilding,false,()=>assert.fail('evidence-only emitted a facade'))
const render=(g,wr)=>geometry(g,null,new Map(),null,null,wr)
const tri=q=>Array.from({length:q.i.length/3},(_,i)=>q.i.slice(i*3,i*3+3).map(j=>q.v.slice(j*11,j*11+11)))
const oldMissing=[],newMissing=[]
let panels=0,netTriangles=0,vertices=0
for(const o of group){
 const g={features:[o]},emitted=detail(o,()=>{},true).parts
 received=[]
 const a=render(g,before),prior=received
 received=[]
 const c=render(g,after),now=received
 if(!emitted&&!prior.length&&!o.art.photoPlaced)oldMissing.push(o.id)
 if(!emitted&&!now.length&&!o.art.photoPlaced)newMissing.push(o.id)
 const row=pins.get(o.id)
 if(!row){assert.deepEqual(c,a,o.id);continue}
 const [id,edge,t,kind,source]=row,opt=opts(o),s=inspectDenseWall(m,o,opt,edge,t)
 assert.ok(s&&kind===0&&!prior.length&&!emitted&&!opt.shops?.length)
 assert.equal(o.rr[0].flat().join(','),source)
 assert.deepEqual(denseBlockPlan(m,o,opt),s)
 assert.equal(denseBlockPlan(m,o,{...opt,context:false}),null)
 assert.equal(denseBlockPlan(m,o,{...opt,shops:[{id:'n1'}]}),null)
 assert.equal(denseBlockPlan(m,o,{...opt,priorParts:1}),null)
 const shifted=o.rr[0].map(([x,z],i)=>i?[x,z]:[x+.02,z])
 assert.equal(denseBlockPlan(m,{...o,rr:[shifted]},opt),null)
 const pos=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 for(const u of [-s.half,s.half])for(const d of [-.16,0])assert(strict(pos(u,d)),id)
 const field=bbox([pos(-s.half-.65,-.65),pos(s.half+.65,-.65),pos(s.half+.65,2.65),pos(-s.half-.65,2.65)])
 const has=x=>hit([x[0],x[1],x[0],x[1]],field)
 for(const p of e.poles)assert(!has(p.pt),p.id)
 for(const p of e.lines)for(let i=1;i<p.pts.length;i++)assert(!hit(bbox(p.pts.slice(i-1,i+1)),field),p.id)
 for(const p of [...w.landmarks,...(w.props??[]),...(w.trees??[])])if(p.pt||Number.isFinite(p.x+p.z))assert(!has(p.pt??[p.x,p.z]),p.id)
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
assert.deepEqual(oldMissing.sort(),[...pins.keys(),...held].sort())
assert.deepEqual(newMissing.sort(),held)
assert.deepEqual([panels,netTriangles],[34,544])
const complex=m.registry.get(held[0]).rr[0],ccw=Math.sign(polygonArea(complex))
assert.equal(complex.length,10)
const turns=complex.map((v,i)=>ccw*cross(v,complex[(i+1)%10],complex[(i+2)%10]))
assert(turns.filter(x=>x<-.03).length>1)
const border=m.registry.get(held[1])
assert(Math.abs(area(clip(border.rr[0],cell))-6.175)<1e-7)
let clear=0,contained=0
for(let edge=0;edge<4;edge++)for(let t=10;t<=90;t++){
 const p=inspectDenseWall(m,border,opts(border),edge,t/100)
 if(!p)continue
 clear++
 if([-p.half,p.half].every(u=>[-p.depth,0].every(d=>strict([p.x+p.ux*u+d*p.nx,p.z+p.uz*u+d*p.nz]))))contained++
}
assert.deepEqual([clear,contained],[178,0])
console.log(JSON.stringify({before:19,after:37,footprints:39,unmodeled:newMissing,panels,netTriangles,vertices,borderTrials:324,borderClear:clear,borderInside:contained}))
