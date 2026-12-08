import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeFeatures,geometry,roadLevelAt,nearestFeature} from '../site/render-geometry.js';
const way=(id,points,extra={})=>({id,pts:points,highway:'residential',width:6,...extra});
const yard={id:'courtyard',pts:[[0,0],[20,0],[20,20],[0,20]],holes:[[[4,4],[4,16],[16,16],[16,4]]],height:9};
const src={buildings:[yard],roads:[way('inner',[[4,10],[16,10]]),way('south',[[-10,40],[0,40]],{endNode:1}),way('span',[[0,40],[130,40]],{startNode:1,endNode:2,bridge:true,layer:1}),way('north',[[130,40],[145,40]],{startNode:2}),way('over',[[65,20],[65,80]],{startNode:3,endNode:4,layer:2,bridge:true})]};
const m=makeFeatures(src),road=m.registry.get('roads:span');
assert.equal(nearestFeature(m,10,10,4).id,'inner');assert.equal(nearestFeature(m,2,10,4).id,'courtyard');
assert.equal(roadLevelAt(road,0,40),.11);assert.equal(roadLevelAt(road,130,40),.11);assert.equal(roadLevelAt(road,65,40),5.11);assert.equal(roadLevelAt(m.registry.get('roads:over'),65,40),10.11);
for(const pts of [road.profile.points,m.registry.get('roads:over').profile.points])for(let i=1;i<pts.length;i++)assert.ok(Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])>.00001);
const sorted=makeFeatures({...src,roads:[...src.roads].reverse()});
for(const g of m.groups){const g2=sorted.groups.find(k=>k.tx===g.tx&&k.tz===g.tz&&k.layer===g.layer);assert.deepEqual(g.features.map(f=>f.id),g2.features.map(f=>f.id));}
if(process.argv[2]){const world=JSON.parse(readFileSync(process.argv[2],'utf8')),model=makeFeatures(world),ends=new Map,areas={},vertices={},bytes={},faceCount={},roofIds=new Set;
 for(const g of model.groups){const meshes=geometry(g,null,new Map,null);for(const [kind,buf] of Object.entries(meshes)){if(!buf.i.length)continue;const k=g.layer+':'+kind;assert.equal(buf.v.length%11,0);assert.equal(buf.i.length%3,0);assert.ok(buf.v.every(Number.isFinite),'nonfinite '+k);assert.ok(buf.i.every(i=>Number.isSafeInteger(i)&&i>=0&&i<buf.v.length/11),'index '+k);const n=buf.v.length/11;vertices[k]=(vertices[k]||0)+n;faceCount[k]=(faceCount[k]||0)+buf.i.length/3;bytes[k]=(bytes[k]||0)+n*(kind==='shadows'?12:28)+buf.i.length*(n>65535?4:2)}for(const o of g.features){if(g.layer==='buildings')roofIds.add(o.id);if(g.layer!=='roads'||o.f.tunnel||o.f.layer<0)continue;for(const [id,p] of [[o.f.startNode,o.rr[0][0]],[o.f.endNode,o.rr[0].at(-1)]])if(id!=null){const a=ends.get(id)||[];a.push(roadLevelAt(o,...p));ends.set(id,a)}}}
 assert.equal(roofIds.size,world.buildings.length);for(const [id,vals] of ends)assert.ok(Math.max(...vals)-Math.min(...vals)<.001,'discontinuous shared node '+id);
 const r=model.registry.get('roads:w1189099333:9132970253:11041770752'),q=model.registry.get('roads:w1003843438:9132970253:9132970254');assert.ok(r&&q);const junction=ends.get(6062712750);assert.ok(junction.length>1);console.log(JSON.stringify({roofFootprints:roofIds.size,roadPieces:world.roads.length,batches:model.groups.length,checkedRoadNodeIds:ends.size,ashulia:junction,triangles:faceCount,staticGpuBytes:Object.values(bytes).reduce((a,b)=>a+b,0)},null,2));
}
console.log('PASS: interior rings, graded bridge connectivity, independent stacked road, stable ownership across input orders, mesh indices and finiteness.');
