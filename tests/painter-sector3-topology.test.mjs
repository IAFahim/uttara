import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {buildSector3Topology,SECTOR3_ROAD_FRAME} from '../site/painter-sector3-topology.js'

const read=readFileSync(process.env.UTTARA_TEST_WORLD??new URL('../site/data/world.json',import.meta.url))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const world=JSON.parse(read)
assert.equal(sha(read),SECTOR3_ROAD_FRAME.worldSha256)
assert.equal(createHash('sha1').update(`blob ${read.length}\0`).update(read).digest('hex'),SECTOR3_ROAD_FRAME.worldBlob)
const s=world.sectors.find(s=>s.id==='sector-3')
assert.equal(s.labelOsmId,'n391707225')
assert.equal(s.confidence,'label only')
assert.equal(s.polygons,undefined)
const topology=buildSector3Topology(world)
assert.ok(topology)
assert.equal(topology.id,'sector3-road-frame')
assert.equal(topology.roadIds.length,117)
assert.equal(topology.perimeterRoadIds.length,22)
assert.equal(topology.boundary.length,37)
assert.deepEqual(topology.bounds,[1520.1,-252.2,2162.9,528.8])
assert.equal(topology.faces.length,38)
assert.equal(sha(JSON.stringify(topology.perimeterRoadIds.slice().reverse())),'b41820f36e76447c00f5a9c9123aedbd51a398feab90b41e45d4b8abfc0e5b00')
const roads=new Map(world.roads.map(r=>[r.id,r]))
assert.equal(sha(JSON.stringify(topology.roadIds.map(id=>[id,roads.get(id).pts]))),SECTOR3_ROAD_FRAME.sourceLinesSha256)
const area=r=>r.reduce((a,p,i)=>a+p[0]*r[(i+1)%r.length][1]-p[1]*r[(i+1)%r.length][0],0)/2
assert.ok(topology.faces.every(f=>area(f.boundary)>0))
assert.ok(Math.abs(topology.faces.reduce((a,f)=>a+area(f.boundary),0)-428047.005)<1e-5)
const keys=topology.faces.map(f=>f.roadIds.slice().sort()).sort((a,b)=>a.join(' ')<b.join(' ')?-1:1)
assert.equal(sha(JSON.stringify(keys)),SECTOR3_ROAD_FRAME.faceSetSha256)
assert.deepEqual(topology.faces.filter(f=>f.id.startsWith('sector3:')).map(f=>f.id),[
 'sector3:266683337:266683338:266683485:266683486','sector3:3570919436:266683337:266683486:3789469388'
])
assert.deepEqual(topology.reservations.map(r=>[r.kind,r.id]),[['water','w502051081']])
assert.deepEqual(topology.faces.filter(f=>f.wet).map(f=>f.reservations.map(r=>r.id)),[['w502051081']])
assert.deepEqual(buildSector3Topology({...world,roads:world.roads.slice().reverse()}),topology)

const witness='w24545831:266683337:266683486',bend=topology.roadIds.map(id=>roads.get(id)).find(r=>r.pts.length>2)
const revise=(id,patch)=>({...world,roads:world.roads.map(r=>r.id===id?{...r,...patch}:r)})
assert.equal(buildSector3Topology({...world,roads:world.roads.filter(r=>r.id!==witness)}),null)
assert.equal(buildSector3Topology(revise(witness,{bridge:true})),null)
assert.equal(buildSector3Topology(revise(witness,{startNode:7})),null)
assert.equal(buildSector3Topology(revise(bend.id,{pts:bend.pts.map((p,i)=>i===1?[p[0]+.1,p[1]]:p)})),null)
assert.equal(buildSector3Topology({...world,roads:[...world.roads,roads.get(witness)]}),null)
assert.equal(buildSector3Topology({...world,roads:[...world.roads,{
 id:'w1:1:2',osmId:'w1',layer:0,startNode:1,endNode:2,pts:[[1845,120],[1847,122]]
}]}),null)
console.log('Sector 3 road frame: 38 source-backed faces, 2 preserved starter IDs, 1 mapped pond, no guessed joins')
