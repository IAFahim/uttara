import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeFeatures, geometry, roadLevelAt, findRoad} from '../site/render-geometry.js';
import {bridgeStations, pierAllowed} from '../site/flyover.js';
const r=(id,pts,c={})=>({id,pts,name:id,highway:'primary',width:9,layer:0,...c});
const d={roads:[r('Dhaka Elevated Expressway',[[0,0],[0,240]],{bridge:true,layer:2}),r('feeder',[[-15,-20],[0,0]]),r('ground-crossing',[[-100,55],[100,55]]),r('unvalidated elevation',[[50,0],[50,240]],{bridge:false,layer:3}),r('inside airport',[[60,0],[60,240]],{bridge:true,layer:1,name:'Jet bridge'})],
  water:[{id:'canal',pts:[[-9,81],[9,81],[9,101],[-9,101]]}],buildings:[{id:'house',height:4,pts:[[-3,119],[3,119],[3,128],[-3,128]]}]};
const m=makeFeatures(d), o=m.registry.get('roads:Dhaka Elevated Expressway');
assert.equal(m.flyovers.views.length,1);
assert.equal(o.flyover.style,'precast-i');
assert.ok(o.flyover.piers.length>0&&o.flyover.piers.length<7);
for(const p of o.flyover.piers){assert.ok(pierAllowed(m.flyovers.index,o,p));assert.ok(Math.abs(p.z-55)>5&&!(p.z>=81&&p.z<=101)&&!(p.z>=119&&p.z<=128));assert.ok(p.top<roadLevelAt(o,p.x,p.z))}
const blocked={x:0,z:56,w:1.2,d:1.2,top:6,r:1.3,capR:2.4};
assert.equal(pierAllowed(m.flyovers.index,o,blocked),false);
assert.equal(pierAllowed(m.flyovers.index,o,{...blocked,z:91}),false);
assert.equal(pierAllowed(m.flyovers.index,o,{...blocked,z:122}),false);
assert.equal(findRoad(m,0,55,{elevation:.11,radius:10}).road.id,'ground-crossing');
assert.equal(findRoad(m,0,55,{elevation:10.11,radius:10}).road.id,'Dhaka Elevated Expressway');
assert.deepEqual(bridgeStations([[0,0],[0,0]],[3,3],8),[]);
assert.equal(bridgeStations([[0,0],[0,5],[5,5]],[3,3,3],8).length,3);
const worldFile=process.argv[2];
if(worldFile){
 const w=JSON.parse(readFileSync(worldFile)),m=makeFeatures(w),rev=makeFeatures({...w,roads:[...w.roads].reverse()}),structures=m.flyovers.views,details={};
 const old=JSON.stringify(w.roads);
 for(const o of structures){
  const key=o.f.name||o.f.highway, acc=details[key]??={decks:0,piers:0};
  assert.ok(o.f.bridge);
  assert.deepEqual(o.flyover,rev.registry.get('roads:'+o.id).flyover);
  acc.decks++;acc.piers+=o.flyover.piers.length;
  for(const p of o.flyover.piers){
   assert.ok(pierAllowed(m.flyovers.index,o,p));
   assert.ok(Number.isFinite(p.w+p.d+p.x+p.z+p.top+p.capR+p.capW));
   assert.ok(p.top>2.9&&p.top<roadLevelAt(o,p.x,p.z));
  }
  assert.deepEqual(o.flyover.deck.map(s=>[s.x,s.z]),o.profile.points);
 }
 assert.equal(JSON.stringify(w.roads),old);
 assert.equal(details['Dhaka Elevated Expressway'].decks,2);
 assert.equal(details['Kalshi Flyover'].decks,1);
 assert.ok(details['Dhaka Elevated Expressway'].piers>5);
 assert.ok(details['Kalshi Flyover'].piers>2);
 console.log(JSON.stringify({mappedBridgeMeshes:structures.length,illustrativeAllowedPiers:structures.reduce((a,o)=>a+o.flyover.piers.length,0),expressway:details['Dhaka Elevated Expressway'],kalshi:details['Kalshi Flyover']},null,2));
}
console.log('PASS: designated structure styles, finite continuous decks, exact profile/road identities, reported support exclusion, crossing grade separation.');
