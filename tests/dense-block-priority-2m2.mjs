import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {denseBlockPriority2M2} from '../site/data/dense-block-priority-2m2.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {walkRoadSections} from '../site/road-junctions.js'
import earcut from '../site/vendor/earcut.js'

const read=f=>readFileSync(new URL('../site/data/'+f,import.meta.url))
const sourcePins={
 'data/world.json':'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc',
 'data/block-audit.json':'86fca86f6faabc43bb10a5bd7ddd7b919b162a3e2db320215951b88b66cea2a9',
 'data/street-evidence.json':'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c',
 'textures/base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
 'textures/emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
 'textures/attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa',
}
for(const [file,sha] of Object.entries(sourcePins))assert.equal(createHash('sha256').update(readFileSync(new URL('../site/'+file,import.meta.url))).digest('hex'),sha,file)
const w=JSON.parse(read('world.json')),audit=JSON.parse(read('block-audit.json'))
const m=makeFeatures(w,cityProfile),e=indexStreetEvidence(JSON.parse(read('street-evidence.json')),w)
const pins=new Map(denseBlockPriority2M2.map(p=>[p[0],p])),opts=o=>({
 context:true,priorParts:0,shops:e.byBuilding.get(o.id),
 neighborParts:(q,emit,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:e.byBuilding.get(q.id)},emit)
})
assert.equal(pins.size,50);assert.equal(denseBlockPriority2M2.length,pins.size)
const holds=new Map([
 ["w1082057953",[["w496413694:4881229139:4881226375",17.53112]]],
 ["w502280971",[["w34151797:391694071:4928049349",0.19494]]],
 ["w502280972",[["w34151797:391694071:4928049349",8.16561]]],
 ["w502280973",[["w34151797:391694071:4928049349",0.36312]]],
 ["w502280974",[["w34151797:391694071:4928049349",3.03037]]],
 ["w502280975",[["w34151797:391694071:4928049349",1.79659]]],
 ["w502280978",[["w34151797:391694071:4928049349",7.50849]]],
 ["w502280983",[["w34151797:391694071:4928049349",4.54611]]],
 ["w502280986",[["w34151797:391694071:4928049349",8.58897]]],
 ["w502281000",[["w34151797:391694071:4928049349",27.64299]]],
 ["w502281001",[["w34151797:391694071:4928049349",35.63713]]],
 ["w502281009",[["w34151797:391694071:4928049349",1.57143]]],
 ["w502281010",[["w34151797:391694071:4928049349",18.54877]]],
 ["w502283502",[["w34151797:391694071:4928049349",8.38288]]],
 ["w502283529",[["w496413603:4881228057:4881227857",1.43652]]],
 ["w502283566",[["w496413368:4881226373:4881226375",2.69187]]],
 ["w502283568",[["w496413368:4881226373:4881226375",1.60116]]],
 ["w502283569",[["w496413368:4881226373:4881226375",0.07503]]],
 ["w502283582",[["w496413368:4881226373:4881226375",34.37593]]],
])
for(const id of holds.keys())assert.ok(!pins.has(id))
const deltas=JSON.parse(readFileSync(new URL('./dense-block-priority-2m2-deltas.json',import.meta.url)))
const rows=new Map(deltas.map(d=>[d[0],d]))
assert.equal(rows.size,2);assert.equal(deltas.filter(x=>x[3]).length,0)
const bounds=new Map(audit.tiles.map(t=>[t.tile.join(','),t.bounds])),get=id=>m.registry.get('buildings:'+id)
const legs=p=>p.map((v,i)=>[v,p[(i+1)%p.length]])
const X=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const area=p=>Math.abs(polygonArea(p))
const at=(s,u,d)=>[s.x+u*s.ux+d*s.nx,s.z+u*s.uz+d*s.nz]
function clip(p,q){
 const sign=Math.sign(polygonArea(q))
 for(const [a,b] of legs(q)){
  const out=[]
  for(const [v,w] of legs(p)){
   const x=sign*X(a,b,v),y=sign*X(a,b,w)
   if((x<0)!==(y<0))out.push(v.map((n,i)=>n+(w[i]-n)*x/(x-y)))
   if(y>=0)out.push(w)
  }
  p=out
 }
 return area(p)
}
const receipt=[],draw=(o,patch)=>geometry({features:[o]},null,new Map(),null,null,patch)
const before=cityInsetWalls(m,e.byBuilding,true,undefined,id=>!pins.has(id))
const after=cityInsetWalls(m,e.byBuilding,true,r=>receipt.push(r))
const expectedIds=(...x)=>x.flatMap(r=>[...r.keys()]).sort()
const expectedMissing=expectedIds(pins,holds)
const missing=(rs,cell)=>{
 const [x,z,u,v]=bounds.get(cell)
 const tile=[[x,z],[u,z],[u,v],[x,v]]
 const occupants=source.filter(q=>q.layer==='buildings'&&q.b[0]<u&&q.b[2]>x&&q.b[1]<v&&q.b[3]>z&&groundTriangles(q).reduce((a,g)=>a+clip(g,tile),0)>1e-7)
 assert.equal(occupants.length,109)
 return occupants.filter(o=>!o.art.photoPlaced&&!opts(o).neighborParts(o,()=>{},true).parts&&draw(o,rs).main.i.length===draw(o).main.i.length).map(o=>o.id).sort()
}
const roof=o=>o.v.filter((_,i,v)=>v[i-i%11+9]===6)
const source=m.groups.filter(g=>['roads','water','channels','buildings'].includes(g.layer)).flatMap(g=>g.features)
const triCache=new Map()
function groundTriangles(o){
 if(triCache.has(o))return triCache.get(o)
 const r=[]
 if(o.layer==='buildings'){
  const p=o.rr.flat(),holes=[];let off=0
  for(const ring of o.rr.slice(0,-1)){off+=ring.length;holes.push(off)}
  const t=earcut(p.flat(),holes)
  for(let i=0;i<t.length;i+=3)r.push(t.slice(i,i+3).map(j=>p[j]))
 }else{
  const mesh=draw(o).main
  for(let i=0;i<mesh.i.length;i+=3){
   const q=mesh.i.slice(i,i+3).map(j=>[mesh.v[11*j],-mesh.v[11*j+2]])
   if(area(q)>1e-8)r.push(q)
  }
 }
 triCache.set(o,r);return r
}
assert.deepEqual(missing(before,'2,-2'),expectedMissing)
assert.deepEqual(missing(after,'2,-2'),expectedIds(holds))
const overlap=(a,b)=>groundTriangles(a).reduce((s,u)=>s+groundTriangles(b).reduce((r,t)=>r+clip(t,u),0),0)
const addrs=()=>{
 const affected=new Map()
 for(const [id] of pins){
  const o=get(id),x0=Math.floor(o.b[0]/256),z0=Math.floor(o.b[1]/256)
  for(let x=x0;x<=Math.floor(o.b[2]/256);x++)for(let z=z0;z<=Math.floor(o.b[3]/256);z++){
   const k=x+','+z,b=bounds.get(k)
   if(!b)continue
   const [l,d,u,v]=b
   const a=groundTriangles(o).reduce((s,t)=>s+clip(t,[[l,d],[u,d],[u,v],[l,v]]),0)
   if(a<=1e-7)continue
   const touched=affected.get(k)??[];touched.push([id,+a.toFixed(5)]);affected.set(k,touched)
  }
 }
 return affected
}
const affected=addrs()
assert.equal(affected.size,2)
for(const [k,overlap] of affected)assert.equal(overlap.length,rows.get(k)[1][0],k)
function weld(s){
 const edges=new Map(),xyz=i=>s.v.slice(11*i,11*i+3)
 for(let i=0;i<s.i.length;i+=3){
  const t=s.i.slice(i,i+3).map(xyz),[a,b,c]=t,A=b.map((x,j)=>x-a[j]),B=c.map((x,j)=>x-a[j])
  assert.ok(Math.hypot(A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0])>1e-8)
  for(const [a,b] of legs(t.map(v=>v.map(x=>Math.round(x*1e7)).join(',')))){
   const k=a<b?a+'|'+b:b+'|'+a,n=edges.get(k)??[0,0];n[0]++;n[1]+=a<b?1:-1;edges.set(k,n)
  }
 }
 return edges
}
const touch=(p,q)=>p[0]<=q[2]&&p[2]>=q[0]&&p[1]<=q[3]&&p[3]>=q[1]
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
function paddedClear(o,s){
 const half=s.half+.28,at=(u,d)=>[s.x+s.ux*u+s.nx*d,s.z+s.uz*u+s.nz*d]
 const box=[at(-half,-.205),at(half,-.205),at(half,2.18),at(-half,2.18)],B=bbox(box)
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
    const rendered=rawPoly(draw(a).main)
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

const neighborParts=opts({}).neighborParts
for(const [id,pin] of pins){
 const o=get(id),q=opts(o),r=o.rr[0],index=receipt.length,b=draw(o,before),a=draw(o,after),p=denseBlockPlan(m,o,q)
 assert.equal(receipt.length,index+1)
 { const s=p,street=e,data=w
 assert.ok(paddedClear(o,s),id)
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
 }
 const panels=p.half>1.02?2:1
 assert.deepEqual(receipt[index],{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels,openings:0,triangles:panels*16+2})
 assert.deepEqual([p.edge,p.t,r.length,!!p.window],[pin[1],pin[2],4,false])
 assert.equal(pin[4],r.flat().join(','));assert.equal(a.main.i.length-b.main.i.length,48*panels)
 assert.deepEqual(roof(a.main),roof(b.main));assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
 const B=weld(b.main),A=weld(a.main)
 for(const [k,v] of B)if(A.has(k)||v[0]===1)assert.deepEqual(A.get(k),v,id+' '+k)
 for(const [k,v] of A)if(!B.has(k))assert.deepEqual(v,[2,0],id+' '+k)
 const [x,z,u,v]=o.b
 for(const t of source)if(t!==o&&t.b[0]<u+30&&t.b[2]>x-30&&t.b[1]<v+30&&t.b[3]>z-30)assert.ok(overlap(o,t)<1e-7,id+' '+t.id)
 const h=p.half+.10,d=p.depth+.045,I=[at(p,-h,0),at(p,h,0),at(p,h,-d),at(p,-h,-d)],O=[at(p,-h,0),at(p,h,0),at(p,h,2),at(p,-h,2)]
 assert.ok(Math.abs(groundTriangles(o).reduce((s,t)=>s+clip(t,I),0)-area(I))<1e-7)
 assert.ok(groundTriangles(o).reduce((s,t)=>s+clip(t,O),0)<1e-7)
}
const pointDistance=(p,a,b)=>{
 const [x,z]=b.map((v,i)=>v-a[i]),u=Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z||1)))
 return Math.hypot(p[0]-a[0]-u*x,p[1]-a[1]-u*z)
}
const inside=(p,r)=>legs(r).filter(([a,b])=>(a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1])).length%2===1
const pavement=[]
for(const [id,roads] of holds){
 const o=get(id),k=receipt.length
 assert.deepEqual(draw(o,after),draw(o,before));assert.equal(receipt.length,k)
 const [x,z,u,v]=o.b
 const conflicts=source.filter(t=>['roads','channels','water'].includes(t.layer)&&t.b[0]<u+30&&t.b[2]>x-30&&t.b[1]<v+30&&t.b[3]>z-30).flatMap(t=>{
  const area=overlap(o,t)
  return area>1e-7?[[t.id,+area.toFixed(5)]]:[]
 })
 assert.deepEqual(conflicts.sort(),roads.sort())
 const centerline=roads.map(([id,a])=>{
  const road=m.registry.get('roads:'+id)
  assert(road&&road.width===5.5&&road.f.widthSource==='class-estimate',id)
  const line=road.rr[0],wall=o.rr[0]
  const crosses=legs(wall).some(([a,b])=>line.slice(1).some((d,i)=>{
   const c=line[i]
   return X(a,b,c)*X(a,b,d)<0&&X(c,d,a)*X(c,d,b)<0
  }))
  const enters=crosses||line.some(v=>inside(v,wall))

  const distance=enters?0:Math.min(...line.slice(1).flatMap((b,i)=>{
   const c=line[i]
   return [...wall.map(p=>pointDistance(p,c,b)), ...legs(wall).flatMap(([x,y])=>[pointDistance(c,x,y),pointDistance(b,x,y)])]
  }))

  return [id,a,road.width,road.f.widthSource,enters,+distance.toFixed(5)]
 })
 pavement.push([id,centerline])
}
console.log(JSON.stringify({facades:50,panels:100,triangles:1600,rows:2,ready:deltas.filter(x=>x[3]).map(x=>x[0]),overlaps:[...affected],unchangedHolds:pavement}))
if(process.argv.length===4){
 const [a,b]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f)))
 const sha=f=>createHash('sha256').update(read(f)).digest('hex')
 for(const [k,f] of [['worldSha256','world.json'],['blockAuditSha256','block-audit.json'],['streetEvidenceSha256','street-evidence.json']]){
  assert.equal(a[k],b[k]);assert.equal(a[k],sha(f))
 }
 assert.equal(a.cells.length,1008);assert.equal(b.cells.length,1008)
 const changed=[],K=['modeledFacade','modeledParapetOnly','plainMass']
 for(const [i,c] of a.cells.entries()){
  const key=c.tile.join(','),expected=structuredClone(c),d=rows.get(key)
  if(d){
   for(const [k,v] of K.entries()){expected.intersects[v]+=d[1][k];expected.anchored[v]+=d[2][k]}
   expected.examples=d[4]
   if(d[3])expected.style='READY'
   changed.push(key)
  }
  assert.deepEqual(b.cells[i],expected,key)
 }
 assert.deepEqual(changed,[...rows.keys()])
 const s=structuredClone(a.summary)
 s.withFacade+=50; s.withEstimatedFacade+=50; s.insetBuildings+=50; s.insetPanels+=100; s.mainTriangles+=1600;
 s.classes.modeledFacade+=50; s.classes.modeledParapetOnly+=-48; s.classes.plainMass+=-2;
 assert.deepEqual(b.summary,s)
}
