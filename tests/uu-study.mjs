import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {atlas,featuredViews,makeUniversity,matchesUniversity,sourceId,toMapPoint} from '../site/uu-study/model.js'

const file=p=>readFileSync(new URL('../'+p,import.meta.url))
const w=JSON.parse(file('site/data/world.json')),f=w.buildings.find(b=>b.id===sourceId)
assert.deepEqual(w.buildings.filter(matchesUniversity).map(f=>f.id),[sourceId])
for(const pts of [f.pts.toReversed(),[...f.pts.slice(4),...f.pts.slice(0,4)]])assert.ok(matchesUniversity({...f,pts}))
for(const b of [{...f,id:'w369726567'},{...f,name:'Annex'},{...f,pts:f.pts.map(([x,z],i)=>[x+(i===0?.22:0),z])}])assert.equal(matchesUniversity(b),false)
const parts=makeUniversity(),other=makeUniversity(),seen=new Set(),materials=new Set(Object.values(atlas).map(p=>p.join(',')))
assert.deepEqual(parts,other);assert.equal(parts.length,6)
for(const [j,{id,vertices:v}] of parts.entries()){
 assert.equal(v.length%30,0,id);assert.ok(v.length>500,id)
 for(let i=0;i<v.length;i+=30){
  const points=[]
  for(let d=0;d<30;d+=10){
   const k=i+d,a=v.slice(k,k+10);assert.ok(a.every(Number.isFinite),id)
   assert.ok(Math.abs(Math.hypot(...a.slice(3,6))-1)<1e-7,id)
   assert.ok(materials.has(a.slice(6,8).map(t=>t*128-.5).join(',')),id)
   const [x,y,z]=a;const [east,north]=toMapPoint([x,z]);assert.ok(east>-1837&&east<-1766&&north>2280&&north<2345,id)
   assert.ok(y>=0&&y<=27,id);points.push(a.slice(0,3).map(v=>v.toFixed(5)).join(','))
  }
  const key=points.sort().join('|');assert.ok(!seen.has(key),id+' repeated triangle');seen.add(key)
 }
}
assert.deepEqual(Object.keys(featuredViews),['court','cheek'])
const digest=p=>createHash('sha256').update(file(p)).digest('hex')
assert.deepEqual(['base','emission','attributes'].map(n=>digest('site/textures/'+n+'.png')),['9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca','ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda','0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'])
console.log('PASS',parts.length,'static components,',seen.size,'nonduplicated triangles, one valid campus record, unchanged PixPal maps.')
