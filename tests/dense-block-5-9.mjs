import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {denseBlock5_9} from '../site/data/dense-block-5-9.js'
import {denseBlockPlan,hasDenseBlockEstimate,inspectDenseWall} from '../site/architecture-dense-block.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const assets=f=>readFileSync(new URL('../site/'+f,import.meta.url)),json=f=>JSON.parse(assets(f)),sha=b=>createHash('sha256').update(b).digest('hex')
const data=json('data/world.json'),street=indexStreetEvidence(json('data/street-evidence.json'),data),audit=json('data/block-audit.json')
const m=makeFeatures(data,cityProfile),cell=audit.tiles.find(x=>x.tile.join(',')==='-5,9'),pins=new Map(denseBlock5_9.map(r=>[r[0],r]))
const installed=process.argv.includes('--installed'),excluded='w991188545'
assert.equal(pins.size,56)
assert.equal(denseBlock5_9.length,pins.size)
assert.ok(!pins.has(excluded))
assert.equal(sha(JSON.stringify(denseBlock5_9)), '83c841e93da2fcdb2fb29f954488659a9f5c7324a917814684617602b7a6fffe')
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
const tileBuildings=m.groups.filter(g=>g.layer==='buildings'&&touch(g.b,cell.bounds)).flatMap(g=>g.features).filter(o=>touch(o.b,cell.bounds)&&area(o,cell.bounds)>1e-7)
assert.equal(tileBuildings.length,110)
const neighborParts=(n,put,detailed)=>emitCityFacades(m,n,{context:true,detailed,shops:street.byBuilding.get(n.id)},put)
const opt=o=>({context:true,priorParts:0,shops:street.byBuilding.get(o.id),neighborParts})
let oldRs=[],newRs=[]
const before=cityInsetWalls(m,street.byBuilding,true,r=>oldRs.push(r),id=>!pins.has(id)&&id!==excluded)
const after=cityInsetWalls(m,street.byBuilding,true,r=>newRs.push(r),id=>id!==excluded)
const draw=(g,w)=>geometry(g,null,new Map(),null,null,w)
const packed=q=>28*q.v.length/11+q.i.length*2
const str=v=>v.map(p=>Math.round(p*1e6)).join(',')
const tris=(q,n=11)=>Array.from({length:q.i.length/3},(_,j)=>q.i.slice(j*3,j*3+3).map(i=>q.v.slice(i*11,i*11+n)))
const key=t=>t.map(str).sort().join('|')
const roof=q=>tris(q).filter(t=>t.every(p=>p[9]===6))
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
 const first=[.5,.32,.68,.2,.8].flatMap(t=>[0,1,2,3].map(j=>[j,t])).find(([j,t])=>!!inspectDenseWall(m,o,opt0,j,t))
 assert.deepEqual(first,[edge,t],id+' deterministic first legal view')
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
 for(const t0 of shape.filter(t=>!previous.has(key(t))))for(const v of t0){
  const U=(v[0]-s.x)*s.ux+(-v[2]-s.z)*s.uz,D=(v[0]-s.x)*s.nx+(-v[2]-s.z)*s.nz
  assert.ok(U>=-s.u-1e-7&&U<=s.width-s.u+1e-7&&D>=-.160001&&D<=1e-7&&v[1]>=0&&v[1]<=s.h,id)
 }
 panels+=pans;triangles+=b.main.i.length/3-a.main.i.length/3;vertices+=(b.main.v.length-a.main.v.length)/11
 shapes.push(a.main.v.length)
}
assert.deepEqual(new Set(missOld),new Set([...pins.keys(),excluded]))
const remain=m.registry.get('buildings:'+excluded)
assert.equal(remain.rr[0].length,8)
const rr=remain.rr[0],sg=Math.sign(polygonArea(rr))
assert.ok(rr.some((a,i)=>{const b=rr[(i+1)%8],c=rr[(i+2)%8];return sg*((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<-.03}))
if(installed){
 assert.deepEqual(missNew,[excluded]);assert.equal(shapes.length,56);assert.equal(panels,109)
 assert.equal(triangles,1744)
 const groups=m.groups.filter(g=>g.layer==='buildings'&&g.features.some(n=>pins.has(n.id)))
 let bytes=0
 for(const g of groups){
  const a=draw(g,before),b=draw(g,after)
  assert.deepEqual(a.shadows,b.shadows);assert.deepEqual(a.props,b.props)
  assert.ok(b.main.v.length/11<=65535)
  bytes+=packed(b.main)-packed(a.main)
 }
 assert.equal(bytes,vertices*28+triangles*6)
 assert.deepEqual([groups.length,vertices,bytes],[1,3912,120000])
 console.log(JSON.stringify({before:53,after:109,total:110,unmodeled:missNew,panels,triangles,vertices,bytes,groups:groups.length}))
}else console.log('Exact 56 mapped opaque candidates; final concave outline requires an independent gate.')
