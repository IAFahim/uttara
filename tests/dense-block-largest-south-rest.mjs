import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const tail=process.argv.includes('--tail'),precise=process.argv.includes('--precise'),cohort=precise?'Precise':tail?'Tail':'Rest'
const leaf=await import('../site/data/dense-block-largest-south-'+cohort.toLowerCase()+'.js')
const currentPins=leaf['denseBlockLargestSouth'+cohort]
import {denseBlockPlan,hasDenseBlockEstimate,inspectDenseWall} from '../site/architecture-dense-block.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {walkRoadSections} from '../site/road-junctions.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const assets=f=>readFileSync(new URL('../site/'+f,import.meta.url)),json=f=>JSON.parse(assets(f)),sha=b=>createHash('sha256').update(b).digest('hex')
const data=json('data/world.json'),street=indexStreetEvidence(json('data/street-evidence.json'),data),audit=json('data/block-audit.json')
const m=makeFeatures(data,cityProfile),pins=new Map(currentPins.map(r=>[r[0],r]))
const scope=new Map([['-4,-13',[[...pins.keys()],573]]])
const installed=process.argv.includes('--installed')
assert.equal(pins.size,currentPins.length)
assert.equal(sha(JSON.stringify(currentPins)), precise?'059624e7b316224084bb3015479ef6e30645ef95403df440079bb3bfdfc402ef':tail?'5f0b421870e99c7dd85c1ce2e7ace7425adb87514ac73eaae7d07b549fed1ac2':'c547c23367f09611f8620fda395f9e91612d86349d66b04f04679e95529bc9bf')
for(const [f,h] of Object.entries({
 'data/world.json':'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc',
 'data/block-audit.json':'86fca86f6faabc43bb10a5bd7ddd7b919b162a3e2db320215951b88b66cea2a9',
 'data/street-evidence.json':'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c',
 'textures/base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
 'textures/emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
 'textures/attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'
}))assert.equal(sha(assets(f)),h,f)
function clip(r,d,v,s){
 const a=[]
 for(let j=0,i=r.length-1;j<r.length;i=j++){
  const p=r[i],q=r[j],x=(p[d]-v)*s,y=(q[d]-v)*s
  if((x<0)!==(y<0)){const t=x/(x-y),u=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];u[d]=v;a.push(u)}
  if(y>=0)a.push(q)
 }
 return a
}
function area(o,[x,z,X,Z]){
 return o.rr.reduce((v,p,i)=>v+(i?-1:1)*Math.abs(polygonArea(clip(clip(clip(clip(p,0,x,1),0,X,-1),1,z,1),1,Z,-1))),0)
}
const touch=(p,q)=>p[0]<=q[2]&&p[2]>=q[0]&&p[1]<=q[3]&&p[3]>=q[1]
const byScope=new Map(),all=new Map()
for(const [cell,[ids,total]] of scope){
 const bound=audit.tiles.find(x=>x.tile.join(',')===cell).bounds
 const features=m.groups.filter(g=>g.layer==='buildings'&&touch(g.b,bound)).flatMap(g=>g.features).filter(o=>touch(o.b,bound)&&area(o,bound)>1e-7)
 assert.equal(features.length,total,cell)
 assert.ok(ids.every(id=>features.some(f=>f.id===id)),cell)
 byScope.set(cell,features.map(f=>f.id))
 for(const f of features)all.set(f.id,f)
}
const tileBuildings=[...all.values()].filter(o=>pins.has(o.id))
const neighborParts=(n,put,detailed)=>emitCityFacades(m,n,{context:true,detailed,shops:street.byBuilding.get(n.id)},put)
const opt=o=>({context:true,priorParts:0,shops:street.byBuilding.get(o.id),neighborParts})
let oldRs=[],newRs=[]
const before=cityInsetWalls(m,street.byBuilding,true,r=>oldRs.push(r),id=>!pins.has(id))
const after=cityInsetWalls(m,street.byBuilding,true,r=>newRs.push(r))
const draw=(g,w)=>geometry(g,null,new Map(),null,null,w)
const packed=q=>28*q.v.length/11+q.i.length*2
const str=v=>v.map(p=>Math.round(p*1e6)).join(',')
const tris=(q,n=11)=>Array.from({length:q.i.length/3},(_,j)=>q.i.slice(j*3,j*3+3).map(i=>q.v.slice(i*11,i*11+n)))
const key=t=>t.map(str).sort().join('|')
const roof=q=>tris(q).filter(t=>t.every(p=>p[9]===6))
const rawPoly=(q)=>Array.from({length:q.i.length/3},(_,i)=>q.i.slice(i*3,i*3+3).map(j=>[q.v[j*11],-q.v[j*11+2]]))
const bbox=p=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))]
function separated(a,b){
 for(const r of [a,b])for(let i=0;i<r.length;i++){
  const p=r[i],q=r[(i+1)%r.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz)
  if(len<1e-9)continue
  const F=([x,z])=>((z-p[1])*dx-(x-p[0])*dz)/len,A=a.map(F),B=b.map(F)
  if(Math.min(...A)>Math.max(...B)+1e-8||Math.min(...B)>Math.max(...A)+1e-8)return true
 }
 return false
}
function positiveOverlap(p,outline){
 const sign=Math.sign(polygonArea(outline))
 for(let j=0;j<outline.length;j++){
  const [ax,az]=outline[j],[bx,bz]=outline[(j+1)%outline.length],cross=([x,z])=>sign*((bx-ax)*(z-az)-(bz-az)*(x-ax)),out=[]
  for(let i=0;i<p.length;i++){
   const A=p[i],B=p[(i+1)%p.length],x=cross(A),y=cross(B)
   if((x<0)!==(y<0)){const t=x/(x-y);out.push([A[0]+t*(B[0]-A[0]),A[1]+t*(B[1]-A[1])])}
   if(y>=0)out.push(B)
  }
  p=out
 }
 return Math.abs(polygonArea(p))>1e-7
}
function paddedClear(o,s,pad=0){
 const half=s.half+.28+pad,at=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 const box=[at(-half,-.205-pad),at(half,-.205-pad),at(half,2.18+pad),at(-half,2.18+pad)],B=bbox(box)
 const limit=[B[0]-70,B[1]-70,B[2]+70,B[3]+70]
 for(const g of m.groups){
  if(!['buildings','roads','water','channels'].includes(g.layer)||!touch(g.b,limit))continue
  for(const a of g.features){
   if(a===o||!touch(a.b,limit))continue
   if(a.layer==='buildings'){
    if(!separated(box,a.rr[0]))return false
    for(const detailed of [false,true]){
     let failed=false
     neighborParts(a,q=>{
      const c=Math.cos(q.yaw??0),s=Math.sin(q.yaw??0)
      const footprint=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[q.x+i*q.w*c/2+j*q.d*s/2,q.z-i*q.w*s/2+j*q.d*c/2])
      if(!separated(box,footprint))failed=true
     },detailed)
     if(failed)return false
    }
   }else{
    const rendered=rawPoly(draw({features:[a]}).main)
    if(rendered.some(p=>!separated(box,p)))return false
    if(rendered.some(p=>positiveOverlap(p,o.rr[0])))return false
    if(a.layer==='roads'&&!(a.f.tunnel&&a.f.tunnel!=='no')&&!(Number(a.f.layer)<0)){
     for(const path of new Set([a.rr[0],a.profile?.points||a.streetPath||a.rr[0]])){
      let prev,failed=false
      walkRoadSections(path,a.width+.36,(_,l,r)=>{if(prev&&!separated(box,[prev[0],prev[1],r,l]))failed=true;prev=[l,r]})
      if(failed)return false
     }
    }
   }
  }
 }
 return true
}
const shapes=[],missOld=[],missNew=[]
let triangles=0,vertices=0,panels=0
for(const o of tileBuildings){
 oldRs=[];newRs=[]
 const g={features:[o]},pin=pins.get(o.id),opt0=opt(o),a=draw(g,before),b=draw(g,after)
 const modeled=neighborParts(o,()=>{},true).parts
 if(!modeled&&!oldRs.length&&!o.art.photoPlaced)missOld.push(o.id)
 if(!modeled&&!newRs.length&&!o.art.photoPlaced)missNew.push(o.id)
 if(!pin){assert.deepEqual(a,b,o.id);continue}
 assert.equal(oldRs.length,0)
 assert.equal(modeled,0)
 const [id,edge,t,kind,r]=pin,s=inspectDenseWall(m,o,opt0,edge,t)
 assert.equal(r,o.rr[0].flat().join(','))
 assert.ok(s&&kind===0&&!opt0.shops?.length)
 assert.ok(paddedClear(o,s),id+' additional 0.18 m view-band clearance')
 if(precise)for(const d of [-.0001,0,.0001]){
  const v=inspectDenseWall(m,o,opt0,edge,t+d)
  assert.ok(v&&v.half>=.5825&&paddedClear(o,v,.002),id+' width and 2 mm enlarged strip under offset drift')
  const rounded={...o,rr:o.rr.map(r=>r.map(p=>p.map(Math.fround)))},probe={...m,groups:m.groups.map(g=>g.features.includes(o)?{...g,features:g.features.map(a=>a===o?rounded:a)}:g)},test=inspectDenseWall(probe,rounded,opt0,edge,t+d)
  assert.ok(test&&test.half>=.5825&&paddedClear(o,{...test,x:Math.fround(test.x),z:Math.fround(test.z)},.002),id+' float32 mapped-coordinate sensitivity')
 }

 assert.ok(Number.isInteger(edge)&&t>=.1&&t<=.9)
 const Pos=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 const L=s.half+.65,px=Pos(-L,-.65),py=Pos(L,-.65),q=Pos(-L,2.65),u=Pos(L,2.65)
 const field=[Math.min(px[0],py[0],q[0],u[0]),Math.min(px[1],py[1],q[1],u[1]),Math.max(px[0],py[0],q[0],u[0]),Math.max(px[1],py[1],q[1],u[1])]
 const hasP=p=>touch([p[0],p[1],p[0],p[1]],field)
 for(const a of street.poles)assert.ok(!hasP(a.pt),a.id)
 for(const a of street.lines)for(let j=1;j<a.pts.length;j++){
  const p=a.pts[j-1],q=a.pts[j]
  assert.ok(!touch([Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1])],field),a.id)
 }
 for(const a of [...data.landmarks,...(data.props??[]),...(data.trees??[])])if(a.pt||Number.isFinite(a.x+a.z))assert.ok(!hasP(a.pt??[a.x,a.z]),a.id)
 if(!installed){assert.equal(hasDenseBlockEstimate(id),false);continue}
 assert.deepEqual(denseBlockPlan(m,o,opt0),s)
 assert.equal(denseBlockPlan(m,o,{...opt0,priorParts:1}),null)
 assert.equal(denseBlockPlan(m,o,{...opt0,shops:[{id:'protected'}]}),null)
 assert.equal(denseBlockPlan(m,{...o,f:{...o.f,height:9.31}},opt0),null)
 assert.equal(denseBlockPlan(m,{...o,f:{...o.f,name:'authored'}},opt0),null)
 const drift=o.rr[0].map(([x,z],i)=>i===0?[x+.02,z]:[x,z])
 assert.equal(denseBlockPlan(m,{...o,rr:[drift]},opt0),null)
 const w=newRs[0],pans=s.half>1.02?2:1
 assert.deepEqual(newRs,[{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:pans,openings:0,triangles:pans===2?34:18}])
 assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props);assert.deepEqual(roof(a.main),roof(b.main))
 const start=[s.a[0],s.min,-s.a[1]],end=[s.b[0],s.min,-s.b[1]]
 const A=[s.a[0],s.h,-s.a[1]],B=[s.b[0],s.h,-s.b[1]]
 const shape=tris(b.main),has=new Set(shape.map(key))
 const removed=tris(a.main).filter(t=>!has.has(key(t))).map(t=>key(t.map(v=>v.slice(0,3)))).sort()
 assert.deepEqual(removed,[key([start,end,B]),key([start,B,A])].sort(),id)
 const previous=new Set(tris(a.main).map(key))
 const edgeKey=(a,b)=>[str(a.slice(0,3)),str(b.slice(0,3))].sort().join('|')
 const seams=new Set([[start,end],[end,B],[B,A],[A,start]].map(p=>edgeKey(...p))),edges=new Map()
 let sheet=0
 for(const t0 of shape.filter(t=>!previous.has(key(t)))){
  const plane=[]
  for(let j=0;j<3;j++){
   const v=t0[j],w=t0[(j+1)%3],k=edgeKey(v,w),a=str(v.slice(0,3)),b=str(w.slice(0,3)),receipt=edges.get(k)??[0,0]
   assert.notEqual(a,b)
   receipt[0]++;receipt[1]+=a<b?1:-1
   edges.set(k,receipt)
   const U=(v[0]-s.x)*s.ux+(-v[2]-s.z)*s.uz,D=(v[0]-s.x)*s.nx+(-v[2]-s.z)*s.nz
   assert.ok(U>=-s.u-1e-7&&U<=s.width-s.u+1e-7&&D>=-.160001&&D<=1e-7&&v[1]>=0&&v[1]<=s.h,id)
   plane.push([U,v[1]])
  }
  sheet+=Math.abs(polygonArea(plane))
 }
 for(const [k,[n,d]] of edges){
  if(!seams.delete(k)){assert.equal(n,2,id+' unpaired interior seam');assert.equal(d,0,id+' incoherent seam')}
  else assert.equal(n,1,id+' original corner seam')
 }
 assert.equal(seams.size,0,id+' missing original corner seam')
 assert.ok(Math.abs(sheet-s.width*s.h)<1e-7,id+' changed projected wall area')
 panels+=pans;triangles+=b.main.i.length/3-a.main.i.length/3;vertices+=(b.main.v.length-a.main.v.length)/11
 shapes.push(a.main.v.length)
}
assert.deepEqual(new Set(missOld),new Set(pins.keys()))
for(const [cell,[ids]] of scope)assert.deepEqual(byScope.get(cell).filter(id=>missOld.includes(id)).sort(),[...ids].sort())
if(installed){
 assert.deepEqual(missNew,[]);assert.equal(shapes.length,pins.size)
 assert.equal(triangles,panels*16)
 const groups=m.groups.filter(g=>g.layer==='buildings'&&g.features.some(n=>pins.has(n.id)))
 let bytes=0
 for(const g of groups){
  const a=draw(g,before),b=draw(g,after)
  assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
  assert.ok(b.main.v.length/11<=65535)
  bytes+=packed(b.main)-packed(a.main)
 }
 assert.equal(bytes,vertices*28+triangles*6)
 console.log(JSON.stringify({placed:pins.size,panels,triangles,vertices,bytes,groups:groups.length}))
}else console.log(pins.size+' exact, clearance-checked original wall pins in [-4,-13]')
