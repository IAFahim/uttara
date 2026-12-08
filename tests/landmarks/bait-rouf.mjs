import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {makeBait,matchesBait,featuredViews,sourceWay,evidence,openings} from '../../site/bait-study/model.js'
import {camera,fragment} from '../../site/bait-study/scene.js'

const read=p=>readFileSync(new URL('../../site/'+p,import.meta.url))
const hash=b=>createHash('sha256').update(b).digest('hex')
const w=JSON.parse(read('data/world.json')),c=JSON.parse(read('data/city-building-coverage.json')),f=w.buildings.find(x=>x.id===sourceWay)
matchedSource(f)
function matchedSource(f){
 assert.deepEqual(w.buildings.filter(matchesBait).map(x=>x.id),[sourceWay])
 assert(matchesBait({...f,pts:[...f.pts.slice(1),f.pts[0]].reverse()}))
 assert(!matchesBait({...f,id:'w1'}))
 assert(!matchesBait({...f,osmId:'w1'}))
 assert(!matchesBait({...f,type:'yes'}))
 assert(!matchesBait({...f,name:'Different Mosque'}))
 assert(!matchesBait({...f,holes:[[f.pts[0],f.pts[1],f.pts[2]]]}))
 assert(!matchesBait({...f,pts:f.pts.map(([x,y])=>[x+1,y])}))
 assert.equal(f.heightSource,'type-estimate')
 assert.equal(f.height,evidence.mappedTypeEstimateMetres)
 assert.deepEqual(c.cells.find(t=>t.tile[0]===14&&t.tile[1]===7).intersects.photoPlaced,0)
 assert.equal(evidence.registeredGeometry,false)
 const lens=f.pts.map((p,i)=>Math.hypot(p[0]-f.pts[(i+1)%4][0],p[1]-f.pts[(i+1)%4][1]))
 assert(lens.every(x=>x>19.5&&x<20.2))
 assert(evidence.designSquareMetres>Math.max(...lens)+2.5)
 const marker=[(90.414576-w.origin.lon)*w.metersPerDegree.lon,(23.8811395-w.origin.lat)*w.metersPerDegree.lat]
 const centroid=[0,1].map(k=>f.pts.reduce((a,p)=>a+p[k],0)/4)
 assert(Math.abs(Math.hypot(marker[0]-centroid[0],marker[1]-centroid[1])-evidence.centreDiscrepancyMetres)<.15)
}
const digests={
 base:'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
 emission:'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
 attributes:'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'
}
for(const [k,v] of Object.entries(digests)){
 assert.equal(hash(read('textures/'+k+'.png')),v)
 assert(fragment.includes('texture2D(u'+k[0].toUpperCase()+k.slice(1)+','))
}
const parts=makeBait(),all=parts.flatMap(q=>q.vertices),byId=new Map(parts.map(p=>[p.id,p]))
assert.equal(byId.size,parts.length)
assert(parts.length>=40)
assert.equal(openings.length,6)
assert.equal(parts.filter(p=>p.id.startsWith('south-portal-reveal-')).length,6)
assert.equal(parts.filter(p=>p.id.startsWith('broad-tread-')).length,4)
assert.equal(parts.filter(p=>p.id.startsWith('rotated-visible-roof-upstand-')).length,4)
assert(byId.get('central-perforated-roof').vertices.length/30>1900)
assert.deepEqual(hash(JSON.stringify(parts)),hash(JSON.stringify(makeBait())))
for(const p of parts)assert(p.vertices.length>0&&p.vertices.length%30===0,p.id)
assert(all.every(Number.isFinite))
assert(all.length/30<60000)
for(let i=0;i<all.length;i+=10){
  const [x,y,z,nx,ny,nz,u,v]=all.slice(i,i+8)
  assert(x>=-14.28&&x<=11.44&&y>=0&&y<9.75&&z>=-11.56&&z<=14.37)
  assert(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-8&&u>0&&u<1&&v>0&&v<1)
}
function wallHit(x,y,min=11.1){
 for(let i=0;i<all.length;i+=30){
   const q=[0,10,20].map(j=>all.slice(i+j,i+j+3))
   if(q.some(a=>a[2]<min)||q.every(a=>a[2]>11.44))continue
   const [a,b,c]=q
   const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
   const d=cross(a,b,c)
   if(Math.abs(d)<1e-8)continue
   if([cross(a,b,[x,y]),cross(b,c,[x,y]),cross(c,a,[x,y])].every(v=>v*Math.sign(d)>1e-7))return true
 }
 return false
}
for(const x of openings)assert(!wallHit(x,2.19),'blocked portal '+x)
for(const x of [-6.62,-4.56,2.05,5.84])assert(wallHit(x,2.19),'missing solid pier '+x)
for(const [label,v] of Object.entries(featuredViews)){
 const cam=camera(v,1440,1080)
 assert(cam.near>0&&cam.far>cam.near&&cam.clip.every(Number.isFinite),label)
 for(let i=0;i<all.length;i+=10){
  const pt=all.slice(i,i+3).map((x,k)=>x-cam.eye[k])
  const dot=(p,q)=>p.reduce((s,x,i)=>s+x*q[i],0),d=dot(pt,cam.front)
  assert(d>cam.near&&d<cam.far&&Math.abs(dot(pt,cam.side))*cam.scale[0]<d&&Math.abs(dot(pt,cam.up))*cam.scale[1]<d,label+' clipped')
 }
}
console.log(JSON.stringify({sourceWay,registeredGeometry:evidence.registeredGeometry,parts:parts.length,triangles:all.length/30,openings:openings.length,meshSha:hash(JSON.stringify(parts))}))
