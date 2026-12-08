import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeFeatures,geometry,buildingMeasures,findRoad,facadeClearance,palette} from '../site/render-geometry.js';
const [path,architecturePath]=process.argv.slice(2);
const base={roads:[{id:'path',highway:'path',width:2,pts:[[-30,0],[40,0]]},{id:'residential',highway:'residential',width:7,pts:[[-35,-4],[41,-4]]},{id:'flyover',layer:1,bridge:true,highway:'primary',width:8,pts:[[-20,-4],[24,-4]]},{id:'underground',layer:-1,tunnel:true,highway:'primary',width:8,pts:[[-10,-5],[10,-5]]}],buildings:[{id:'front',height:10,pts:[[5,10],[15,10],[15,20],[5,20]]},{id:'neighbor',pts:[[15.35,10],[24,10],[24,20],[15.35,20]]}]};
let m=makeFeatures(base);
assert.equal(findRoad(m,0,0,{radius:20,paved:false}).road.id,'path');
assert.equal(findRoad(m,0,0,{radius:20,paved:true}).road.id,'residential');
assert.equal(findRoad(m,0,-4,{radius:20,paved:true,elevation:5.1}).road.id,'flyover');
assert.equal(findRoad(m,0,-4,{radius:20,paved:true,elevation:0}).road.id,'residential');
assert.equal(findRoad(m,352,250),null);
assert.ok(facadeClearance(m,m.registry.get('buildings:front'),15,15,1,0,10,1.2)<.2,'balcony intersects adjacent building');
assert.ok(facadeClearance(m,m.registry.get('buildings:front'),5,15,-1,0,10,1.2)>1,'false obstruction');
if(path){
 const d=JSON.parse(readFileSync(path)),arch=architecturePath?await import(architecturePath):await import('../site/modules.js'),model=makeFeatures(d,arch.architectureProfile),profileCounts={},sectorChecks=[];
 const roads=new Map;
 for(const g of model.groups)if(g.layer==='roads')for(const o of g.features)roads.set(o.id,o);
 let tested=0,maxShift=0,prof=0;
 for(const f of d.roads){
  const o=roads.get(String(f.id));if(!o||f.tunnel||+f.layer<0)continue;
  const p=o.rr[0];for(let i=1;i<p.length;i+=Math.max(1,Math.floor(p.length/4))){
   const a=p[i-1],b=p[i],x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5,r=findRoad(model,x,z,{radius:35,paved:true});
   assert.ok(r&&[r.x,r.z,r.y,r.heading,r.width].every(Number.isFinite),f.id);
   assert.ok(!r.road.f.tunnel&&r.road.f.layer>=0, r.road.id);maxShift=Math.max(maxShift,r.dist);tested++;
  }
 }
 for(const s of d.sectors){const p=s.center,road=findRoad(model,...p,{radius:260,paved:true});assert.ok(road,'no mapped road near '+s.name);sectorChecks.push([s.number,Math.round(road.dist)]);}
 for(const g of model.groups)if(g.layer==='buildings'){
  for(const o of g.features){const {h,min,floor}=buildingMeasures(o);assert.ok(Number.isFinite(h+min+floor)&&h>min&&floor>0);if(!o.art)continue;assert.ok(o.art.wall in palette&&o.art.roof in palette);profileCounts[o.art.kind]=(profileCounts[o.art.kind]??0)+1;prof++;}
  const {main}=geometry(g,null,new Map(),null);assert.ok(main.v.every(Number.isFinite));assert.ok(main.i.length);
 }
 for(const f of ['base','emission','attributes'])assert.equal(readFileSync(new URL(`../site/textures/${f}.png`,import.meta.url)).toString('hex',0,8),'89504e470d0a1a0a');
 console.log(JSON.stringify({sampledRoadLocations:tested,maximumRepresentativeSpawnShiftMetres:maxShift,sectorChecks,classifiedVisualFootprints:prof,typologies:profileCounts},null,2));
}
console.log('PASS: layer-aware street selection, safe facade setback, known sectors, and original texture envelope.');
