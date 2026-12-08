import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Mesh,polygonArea,palette,swatch} from '../../site/render-geometry.js'
import {appendSmuct,appendSmuctStudyContext,smuctMesh,matchesSmuct,smuctPoint,smuctId,smuctEvidence} from '../../site/landmarks/smuct.js'

const world=JSON.parse(readFileSync(new URL('../../site/data/world.json',import.meta.url))),match=world.buildings.filter(matchesSmuct)
assert.equal(match.length,1);const [f]=match
assert.equal(f.id,smuctId);assert.equal(f.heightSource,'type-estimate');assert.equal(smuctEvidence.measuredHeight,null)
assert.equal(smuctEvidence.campusReportedStoreys,10)
const ring=f.pts
for(const v of [ring,ring.toReversed()])for(let j=0;j<v.length;j++){
  const p=v.slice(j).concat(v.slice(0,j))
  assert(matchesSmuct({...f,pts:p}));assert(matchesSmuct({...f,pts:[...p,p[0]]}))
}
for(const bad of [null,{}, {...f,id:'w875683195'},{...f,pts:[...ring].reverse().slice(1)}, {...f,pts:ring.map(([x,n])=>[x+1,n])},{...f,pts:ring.map((v,i)=>i===2?ring[3]:i===3?ring[2]:v)}]){
  assert(!matchesSmuct(bad));const m=new Mesh();assert.equal(appendSmuct(m,bad),false);assert.deepEqual([m.v,m.i],[[],[]])
}
const hash=m=>createHash('sha256').update(Buffer.from(new Float32Array(m.v).buffer)).update(Buffer.from(new Uint16Array(m.i).buffer)).digest('hex')
const mesh=smuctMesh(f),verts=mesh.v.length/11,tri=mesh.i.length/3
assert(verts<65536&&tri>1200);assert.equal(hash(mesh),hash(smuctMesh({...f,pts:ring.toReversed()})))
assert(mesh.v.every(Number.isFinite));assert(mesh.i.every(i=>Number.isInteger(i)&&i>=0&&i<verts))
const mats=new Set
for(let i=0;i<mesh.v.length;i+=11){
  const [x,y,z]=mesh.v.slice(i,i+3),m=mesh.v[i+6];assert(y>=0&&y<=17)
  assert(Number.isInteger(m)&&m>=0&&m<Object.keys(palette).length)
  mats.add(m)
  for(let j=0;j<ring.length;j++){const a=ring[j],b=ring[(j+1)%ring.length],dx=b[0]-a[0],dn=b[1]-a[1];assert((dx*(-z-a[1])-dn*(x-a[0]))*Math.sign(polygonArea(ring))>=-.34*Math.hypot(dx,dn))}
}
for(let i=0;i<mesh.i.length;i+=3){const ms=mesh.i.slice(i,i+3).map(j=>mesh.v[j*11+6]);assert(ms.every(x=>x===ms[0]),'UV interpolation crosses palette swatches')}
for(const name of ['white','cream','glass','leaf','metal'])assert(mats.has(swatch(name)))
const p=smuctPoint(60.2,0)
const road=world.roads.find(x=>x.id==='w1022891945:9769610118:9433754696')
assert(road&&road.pts.some(q=>q[0]>p[0]));assert.equal(smuctMesh({id:'n1'}),null)
const ctx=new Mesh();appendSmuctStudyContext(ctx);assert(ctx.i.length>0)
console.log(JSON.stringify({matched:match.length,vertices:verts,triangles:tri,sha256:hash(mesh),contextTriangles:ctx.i.length/3}))
