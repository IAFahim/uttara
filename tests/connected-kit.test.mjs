import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Mesh} from '../site/render-geometry.js'
import {connectedKitFor,emitConnectedBuilding} from '../site/connected-kit.js'

const source='2364513b2d9f5ed33619e19666d1b5d0c11191a649ad945b8d420009ccc31df0'
const f={id:'w351315313',osmId:'w351315313',height:9.3,heightSource:'type-estimate',pts:[[1883.2,135.6],[1906.4,135.4],[1907.5,125.8],[1883,126.5]]}
const before=JSON.stringify(f),record=connectedKitFor(f,source)
assert.equal(record.typology,'plaster-residence')
assert.equal(record.mode,'connected-kit-estimate')
assert.ok(Object.isFrozen(record.shell[0]))
for(const [bad,key] of [[{...f,id:'w0'},source],[{...f,osmId:'w0'},source],[{...f,pts:f.pts.map(([x,z],i)=>[x+(i===2?.001:0),z])},source],[{...f,pts:[...f.pts].reverse()},source],[{...f,holes:[f.pts]},source],[{...f,height:12},source],[{...f,heightSource:'height'},source],[f,'unrecognised-source']]){
 const mesh=new Mesh()
 assert.equal(connectedKitFor(bad,key),null)
 assert.equal(emitConnectedBuilding(mesh,bad,key),false)
 assert.deepEqual([mesh.v,mesh.i],[[],[]])
}

const draw=()=>{const mesh=new Mesh();assert.equal(emitConnectedBuilding(mesh,f,source),true);return mesh}
const first=draw(),again=draw()
assert.equal(JSON.stringify(f),before)
assert.deepEqual([first.v,first.i],[again.v,again.i])
assert.ok(first.v.length>0&&first.v.length%11===0&&first.i.length%3===0)
assert.ok(first.v.every(Number.isFinite))
const pts=Array.from({length:first.v.length/11},(_,i)=>first.v.slice(i*11,i*11+3))
assert.ok(first.i.every(i=>Number.isInteger(i)&&i>=0&&i<pts.length))
assert.equal(Math.max(...pts.map(p=>p[1])),f.height)

const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((p,x,i)=>p+x*b[i],0)
const cross2=(a,b)=>a[0]*b[1]-a[1]*b[0]
const inside=([x,y,z])=>y>=0&&y<=f.height&&f.pts.every((a,i)=>cross2(sub(f.pts[(i+1)%f.pts.length],a),sub([x,-z],a))<=1e-7)
assert.ok(pts.every(inside))
assert.equal(inside([1886,5,-140]),false)

const area=(points)=>Math.abs(points.slice(1,-1).reduce((p,x,i)=>p+cross2(sub(x,points[0]),sub(points[i+2],points[0])),0))*.5
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const triangles=Array.from({length:first.i.length/3},(_,i)=>first.i.slice(3*i,3*i+3).map(j=>pts[j]))
const span=(t,i)=>[Math.min(...t.map(p=>p[i])),Math.max(...t.map(p=>p[i]))]
const hasOverlap=(a,b,ra,rb)=>{
 if(ra.some(([lo,hi],i)=>hi<rb[i][0]-1e-8||lo>rb[i][1]+1e-8))return false
 const d=cross3(sub(a[1],a[0]),sub(a[2],a[0])),l=Math.hypot(...d)
 if(b.some(p=>Math.abs(dot(d,sub(p,a[0])))>l*1e-7))return false
 const drop=d.map(Math.abs).indexOf(Math.max(...d.map(Math.abs))),proj=t=>t.map(p=>p.filter((_,i)=>i!==drop))
 const q=proj(b),sign=Math.sign(cross2(sub(q[1],q[0]),sub(q[2],q[0])))
 let p=proj(a)
 for(let i=0;i<3&&p.length;i++){
  const s=q[i],edge=sub(q[(i+1)%3],s),distance=x=>sign*cross2(edge,sub(x,s)),next=[]
  for(let j=0;j<p.length;j++){
   const x=p[j],y=p[(j+1)%p.length],dx=distance(x),dy=distance(y)
   if(dx>=0)next.push(x)
   if((dx>=0)!==(dy>=0))next.push(x.map((v,k)=>v+(y[k]-v)*dx/(dx-dy)))
  }
  p=next
 }
 return p.length>=3&&area(p)>1e-7
}
const ranges=triangles.map(t=>[0,1,2].map(i=>span(t,i)))
assert.ok(triangles.every(t=>Math.hypot(...cross3(sub(t[1],t[0]),sub(t[2],t[0])))>1e-9),'degenerate kit triangle')
assert.ok(hasOverlap(triangles[0],triangles[0],ranges[0],ranges[0]),'planted duplicate did not fail')
for(let i=0;i<triangles.length;i++)for(let j=i+1;j<triangles.length;j++)assert.equal(hasOverlap(triangles[i],triangles[j],ranges[i],ranges[j]),false,'coplanar overlap '+i+'/'+j)

console.log('connected kit: '+triangles.length+' triangles, original ring and height retained, zero positive-area coplanar overlaps and stable '+createHash('sha256').update(JSON.stringify([first.v,first.i])).digest('hex'))
