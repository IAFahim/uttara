import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {atlas,evidence,featuredViews,makeTropical,matchesTropical,sourceId} from '../../site/tropical-study/model.js'
import {camera} from '../../site/tropical-study/scene.js'
const data=JSON.parse(readFileSync(new URL('../../site/data/world.json',import.meta.url))),matches=data.buildings.filter(matchesTropical)
assert.equal(matches.length,1);const [f]=matches;assert.equal(f.id,sourceId);assert.equal(f.heightSource,'type-estimate')
assert.equal(evidence.measuredHeight,null);assert.equal(evidence.modelledRoof,false)
for(const p of [f.pts,f.pts.slice().reverse()])for(let j=0;j<4;j++){const ring=p.slice(j).concat(p.slice(0,j));assert(matchesTropical({...f,pts:ring}));assert(matchesTropical({...f,pts:[...ring,ring[0]]}))}
for(const bad of [null,{}, {...f,name:'Tropical'}, {...f,id:'n351318148'},{...f,osmId:null},{...f,pts:[]},{...f,pts:[f.pts[0],f.pts[2],f.pts[1],f.pts[3]]},{...f,pts:f.pts.map(([x,n])=>[x+.2,n])},{...f,pts:[[NaN,0],...f.pts.slice(1)]}])assert(!matchesTropical(bad))
const parts=makeTropical(),raw=parts.flatMap(p=>p.vertices),tri=raw.length/30
assert(tri>700&&Number.isInteger(tri));assert.deepEqual(raw,makeTropical().flatMap(p=>p.vertices));assert.equal(new Set(parts.map(x=>x.id)).size,parts.length)
const mats=new Set(Object.values(atlas).map(t=>t.join(',')))
for(const p of parts){assert(p.vertices.length>0);assert(p.vertices.every(Number.isFinite))
 for(let i=0;i<p.vertices.length;i+=30){const v=p.vertices.slice(i,i+30)
  assert(Math.abs(Math.hypot(...v.slice(3,6))-1)<1e-6)
  const [tx,ty]=[v[6]*128-.5,v[7]*128-.5];assert(mats.has([tx,ty].join(',')))
  for(const j of [10,20])assert.deepEqual(v.slice(j+3,j+10),v.slice(3,10))
  const u=v.slice(10,13).map((n,j)=>n-v[j]),w=v.slice(20,23).map((n,j)=>n-v[j])
  const normal=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]
  assert(normal.reduce((sum,n,k)=>sum+n*v[3+k],0)>1e-8)
 }
}
for(const pose of Object.values(featuredViews)){const cam=camera(pose,900,640);assert(cam.near>0&&cam.far>cam.near)}
const core=parts.find(p=>p.id==='twin-shutter-recess-and-shared-lintel')
assert(core.vertices.some((z,i)=>i%10===2&&z<-.70));assert(core.vertices.some((z,i)=>i%10===2&&z>-.1))
console.log(JSON.stringify({matched:sourceId,parts:parts.length,triangles:tri,sha256:createHash('sha256').update(Buffer.from(new Float32Array(raw).buffer)).digest('hex'),mappedPlacement:false}))
