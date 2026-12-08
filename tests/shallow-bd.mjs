import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {cityProfile,emitCityFacades} from '../site/city-building.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {makeFeatures,Mesh,palette} from '../site/render-geometry.js'
import {emitInferredShallowFrontage,emitShallowRelief,shallowStreetFront} from '../site/architecture-shallow-bd.js'

const rect=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]
const fixture={id:'w1',type:'yes',pts:rect(-1.6,0,3.2,6),height:9.3,levels:3}
const road={id:'w2',highway:'service',pts:[[-30,-3],[30,-3]],width:3.8}
const make=(f=fixture,r=road,neighbours=[])=>{const world={roads:Array.isArray(r)?r:[r],buildings:[f,...neighbours]},model=makeFeatures(world,(f,c)=>cityProfile(f,c,true));return {model,o:model.registry.get('buildings:w1')}}
const {model,o}=make(),base={context:true,detailed:true},s=shallowStreetFront(model,o,base),boxes=[]
assert.ok(s&&Math.abs(s.yaw)===Math.PI)
assert.ok(s.clearance>.1&&s.clearance<.30)
assert.equal(shallowStreetFront(model,o,{...base,context:false}),null)
assert.equal(shallowStreetFront(model,o,{...base,shops:[{id:1}]}),null)
const p=make({...fixture,pts:fixture.pts.toReversed()})
assert.deepEqual(shallowStreetFront(p.model,p.o,base),s)
function abstains(f,r,n){const {model,o}=make(f,r,n);assert.equal(shallowStreetFront(model,o,base),null)}
abstains(fixture,{...road,bridge:'yes',layer:1})
abstains(fixture,{...road,highway:'footway',surface:'dirt'})
abstains(fixture,{...road,access:'private'})
abstains(fixture,[road,{id:'w29',highway:'footway',surface:'gravel',width:1.5,pts:[[1.35,-.55],[1.35,-1.0]]}])
abstains({...fixture,name:'Mapped named building'})
abstains({...fixture,shop:'supermarket'})
abstains({...fixture,amenity:'clinic'})
abstains({...fixture,type:'shed'})
abstains(fixture,road,[{id:'w13',type:'yes',pts:rect(-1.55,-1,3.1,1)}])
abstains(fixture,{...road,pts:[[-10,-4.3],[10,-1.7]]})
const farRoad={...road,pts:[[-10,-7],[10,-7]]}
abstains({...fixture,pts:rect(-2.5,0,5,8)},farRoad)
assert.ok(emitInferredShallowFrontage(model,o,base,q=>boxes.push(q))>18)
assert.ok(boxes.some(q=>q.part.includes('grille-bar')))
assert.ok(boxes.some(q=>q.part.includes('lintel')&&q.solidBottom))
const lite=[];emitShallowRelief(s,{detailed:false},q=>lite.push(q))
assert.ok(boxes.length>lite.length&&lite.length>0)
for(const q of lite)assert.deepEqual(q,boxes.find(p=>q.part===p.part))
for(const invalid of [{clearance:.01},{width:2.2499},{width:14.0001},{height:2.5999},{height:37.0001},{height:Infinity},{width:4,clearance:.5901}])
 assert.equal(emitShallowRelief({...s,...invalid},base,()=>assert.fail()),0)
assert.equal(emitInferredShallowFrontage(model,o,{...base,existingParts:1},()=>assert.fail()),0)

function check(front,parts){
 const ss=Math.sin(front.yaw),cc=Math.cos(front.yaw),names=new Set(),m=new Mesh()
 for(const q of parts){
  assert.ok(q.estimate&&q.part.startsWith('bd-shallow-'))
  assert.ok(!q.part.match(/roof|balcony|veranda|sign|shop|water/))
  assert.ok(!names.has(q.part));names.add(q.part)
  assert.ok([q.x,q.y,q.z,q.w,q.h,q.d,q.yaw].every(Number.isFinite)&&q.w>0&&q.d>0&&q.h>0&&Object.hasOwn(palette,q.swatch))
  const u=(q.x-front.x)*cc-(q.z-front.z)*ss,d=(q.x-front.x)*ss+(q.z-front.z)*cc
  assert.ok(Math.abs(u)+q.w/2<front.width/2+.000001)
  assert.ok(d-q.d/2>=-.000001&&d+q.d/2<=Math.min(.37,front.clearance-.017)+.000001)
  assert.ok(q.y-q.h/2>=front.y-.000001&&q.y+q.h/2<=front.y+front.height+.000001)
  m.box(q)
 }
 assert.ok(m.i.length&&m.i.every(i=>i>=0&&i<m.v.length/11)&&m.v.every(Number.isFinite))
 return parts.length
}
check(s,boxes)

const read=p=>readFileSync(new URL('../site/data/'+p,import.meta.url))
const raw=read('world.json'),world=JSON.parse(raw),evidence=indexStreetEvidence(JSON.parse(read('street-evidence.json')),world)
const original=createHash('sha256').update(raw).digest('hex'),map=makeFeatures(world,(f,c)=>cityProfile(f,c,true)),blocks=new Map()
const recovered=new Set(),legacy=new Set()
const counts={v8FacadeOrPlaced:0,v8NoFacade:0,newPieces:0,tightClearance:0,narrowEdge:0,solidParts:0,maxParts:0}
const ordered=map.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
for(const o of ordered){
 const shops=evidence.byBuilding.get(o.id),opts={...base,shops}
 if(o.art.photoPlaced||emitCityFacades(map,o,{...opts,shallow:false,alternate:false},()=>{}).parts){counts.v8FacadeOrPlaced++;legacy.add(o.id);continue}
 counts.v8NoFacade++
 const f=shallowStreetFront(map,o,opts)
 if(!f)continue
 const parts=[];emitShallowRelief(f,opts,q=>parts.push(q));if(!parts.length)continue
 assert.ok(!recovered.has(o.id)&&!legacy.has(o.id));recovered.add(o.id)
 const verified=[];assert.equal(emitInferredShallowFrontage(map,o,opts,q=>verified.push(q)),parts.length);assert.deepEqual(parts,verified)
 const n=check(f,parts),key=[Math.floor(f.x/256),Math.floor(f.z/256)].join(',')
 const cell=blocks.get(key)??{count:0,example:o.id,road:f.roadId,width:+f.width.toFixed(3),clearance:+f.clearance.toFixed(3)}
 cell.count++;blocks.set(key,cell);counts.newPieces++;counts.tightClearance+=+(f.clearance<=.59);counts.narrowEdge+=+(f.width<4)
 counts.solidParts+=n;counts.maxParts=Math.max(counts.maxParts,n)
}
assert.ok([...recovered].every(id=>!legacy.has(id)))
assert.equal(legacy.size,28623)
assert.equal(counts.v8FacadeOrPlaced,28623)
assert.equal(counts.v8NoFacade,38444)
assert.equal(createHash('sha256').update(read('world.json')).digest('hex'),original)
assert.ok(counts.newPieces>=1700&&counts.newPieces<=counts.v8NoFacade)
assert.ok(counts.tightClearance>=350&&counts.narrowEdge>=1450&&counts.maxParts<=280)
assert.ok(blocks.size>=300)
console.log(JSON.stringify({...counts,frontageBlocks:blocks.size,remainNoFacade:counts.v8NoFacade-counts.newPieces,worldSha256:original}))
const rows=[...blocks.entries()].sort((a,b)=>a[0].localeCompare(b[0],'en',{numeric:true}))
const selection=process.argv.includes('--by-block')?rows:rows.slice().sort((a,b)=>b[1].count-a[1].count||a[0].localeCompare(b[0])).slice(0,8)
for(const [block,record] of selection)console.log(block,JSON.stringify(record))
