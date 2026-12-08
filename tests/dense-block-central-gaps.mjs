import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {denseBlockCentralGaps} from '../site/data/dense-block-central-gaps.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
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
const ids=new Map([['w1130591140','-11,-3'],['w493743834','-10,-5'],['w1450322927','-10,-2'],['w501890831','-9,8'],['w991162388','-9,11']])
const counts=[22,14,3,1,1],tiles=new Map(read('data/block-audit.json').tiles.filter(t=>new Set(ids.values()).has(t.tile.join(','))).map(t=>[t.tile.join(','),t.bounds]))
const pins=new Map(denseBlockCentralGaps.map(r=>[r[0],r])),held=['w493743834']
assert.equal(denseBlockCentralGaps.length,4);assert.equal(pins.size,4)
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
const terrain=[...new Set(ids.values())].map((key,i)=>{
 const b=tiles.get(key),poly=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]
 const g=m.groups.filter(g=>g.layer==='buildings'&&hit(g.b,b)).flatMap(g=>g.features)
  .filter(o=>hit(o.b,b)&&o.rr.reduce((s,p,i)=>s+(i?-1:1)*area(clip(p,poly)),0)>1e-7)
 assert.equal(g.length,counts[i])
 return g
})
const group=[...new Set(terrain.flat())]
const detail=(q,s,detailed)=>emitCityFacades(m,q,{context:true,shops:e.byBuilding.get(q.id),detailed},s)
const opts=o=>({context:true,shops:e.byBuilding.get(o.id),priorParts:0,neighborParts:detail})
let received=[]
const before=cityInsetWalls(m,e.byBuilding,true,r=>received.push(r),id=>!pins.has(id)&&!held.includes(id))
const after=cityInsetWalls(m,e.byBuilding,true,r=>received.push(r),id=>!held.includes(id))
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
 const b=tiles.get(ids.get(id)),strict=([x,z])=>x>b[0]&&z>b[1]&&x<b[2]&&z<b[3]
 assert(o.rr[0].every(strict),id)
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
assert.deepEqual([panels,netTriangles,vertices],[8,128,288])
const mappedRoad=m.registry.get('w502038787:9488610624:4926355690')
const roadOverlap=[]
for(const [id] of denseBlockCentralGaps){
 const o=m.registry.get(id),p=o.rr[0],sign=Math.sign(polygonArea(p))
 for(const g of m.groups.filter(g=>['water','roads','channels'].includes(g.layer)&&hit(g.b,[o.b[0]-35,o.b[1]-35,o.b[2]+35,o.b[3]+35])))
  for(const q of g.features.filter(q=>hit(q.b,[o.b[0]-35,o.b[1]-35,o.b[2]+35,o.b[3]+35]))){
   const r=render({features:[q]},undefined).main
   const cover=tri(r).reduce((sum,t)=>sum+area(clip(t.map(v=>[v[0],-v[2]]),p,sign)),0)
   if(cover>1e-7)roadOverlap.push([id,q.id,cover])
  }
}
assert.equal(roadOverlap.length,1)
assert.deepEqual(roadOverlap[0].slice(0,2),['w1450322927',mappedRoad.id])
assert(Math.abs(roadOverlap[0][2]-10.76236901798984)<1e-7)
assert.equal(mappedRoad.f.widthSource,'class-estimate')
assert.equal(mappedRoad.width,5.5)
const p=m.registry.get(roadOverlap[0][0]).rr[0],line=mappedRoad.rr[0]
assert(!p.some((a,i)=>line.slice(1).some((b,j)=>{
 const c=p[(i+1)%p.length],d=line[j];return cross(a,c,b)*cross(a,c,d)<0&&cross(d,b,a)*cross(d,b,c)<0
})))
const A=m.registry.get('w1450322927'),P=denseBlockPlan(m,A,opts(A)),h=P.half+.10
const spot=(u,d)=>[P.x+u*P.ux+d*P.nx,P.z+u*P.uz+d*P.nz]
const protect=[spot(-h,-P.depth-.045),spot(h,-P.depth-.045),spot(h,2),spot(-h,2)]
const sign=Math.sign(polygonArea(protect)),bb=bbox(protect),guardBox=[bb[0]-40,bb[1]-40,bb[2]+40,bb[3]+40]
let streetBandOverlap=0
for(const g of m.groups.filter(g=>g.layer==='roads'&&hit(g.b,guardBox)))for(const q of g.features.filter(q=>hit(q.b,guardBox))){
 const road=render({features:[q]},undefined).main
 for(const t of tri(road))streetBandOverlap+=area(clip(t.map(x=>[x[0],-x[2]]),protect,sign))
 if(q.f.tunnel&&q.f.tunnel!=='no'||Number(q.f.layer)<0)continue
 for(const line of new Set([q.rr[0],q.profile?.points||q.streetPath||q.rr[0]])){
  let old
  walkRoadSections(line,q.width+.36,(_,a,b)=>{
   if(old)streetBandOverlap+=area(clip([old[0],old[1],b,a],protect,sign))
   old=[a,b]
  })
 }
}
assert.equal(streetBandOverlap,0,'relief/backing and exterior 2m protected strip must miss all rendered and width-buffered pavement')
const notch=m.registry.get(held[0]).rr[0],ss=Math.sign(polygonArea(notch))
assert.equal(notch.length,11)
assert(Math.abs(area(notch)-189.11)<1e-6)
assert.equal(notch.filter((v,i)=>ss*cross(v,notch[(i+1)%11],notch[(i+2)%11])<-.03).length,3)
let tooNarrow=0,outsideKernel=0
for(let i=0;i<11;i++)for(let j=10;j<=90;j++){
 const a=notch[i],b=notch[(i+1)%11],x=b[0]-a[0],z=b[1]-a[1],length=Math.hypot(x,z)
 const u=length*(j/100),half=Math.min(1.48,length*.24,u-.38,length-u-.38)
 if(half<.58){tooNarrow++;continue}
 const dx=x/length,dz=z/length,nx=ss*dz,nz=-ss*dx
 const pts=[-half-.1,half+.1].map(w=>[a[0]+(u+w)*dx-.205*nx,a[1]+(u+w)*dz-.205*nz])
 if(!pts.every(p=>notch.every((v,k)=>ss*cross(v,notch[(k+1)%11],p)>.018)))outsideKernel++
}
assert.deepEqual([tooNarrow,outsideKernel],[299,592])
console.log(JSON.stringify({newlyReady:4,unmodeled:newMissing,panels,netTriangles,vertices,streetBandOverlap,tooNarrow,outsideKernel}))
