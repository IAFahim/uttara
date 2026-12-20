import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,findRoad,buildingMeasures,swatch} from '../site/render-geometry.js'
import {cityProfile,cityInsetWalls} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {appendSmuct} from '../site/landmarks/smuct.js'
import {commercialUpperPlan} from '../site/commercial-upper-preview.js'
import {frontageSeparated,makeSmallInsetPreview} from '../site/small-inset-preview.js'

const load=name=>JSON.parse(readFileSync(new URL('../site/data/'+name,import.meta.url)))
const world=load('world.json'),evidence=indexStreetEvidence(load('street-evidence.json'),world)
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const baseline=cityInsetWalls(model,evidence.byBuilding,true,undefined,true,true,evidence)
const receipts=[]
const preview=makeSmallInsetPreview(model,evidence.byBuilding,baseline,r=>receipts.push(r))
const raw=(o,walls)=>geometry({features:[o]},null,new Map(),null,appendSmuct,walls).main
const road=(id,z,highway,other={})=>({id,layer:'roads',f:{highway,name:'Test road',...other},rr:[[[-30,z],[40,z]]],width:9})
const worldBuilding=id=>model.registry.get('buildings:'+id)
const positive=['w498821922','w988020629','w988020631','w988020632','w764860590']
const vertices=m=>Array.from({length:m.v.length/11},(_,i)=>m.v.slice(i*11,i*11+11))
const triangles=m=>Array.from({length:m.i.length/3},(_,i)=>m.i.slice(i*3,i*3+3).map(k=>m.v.slice(k*11,k*11+11)))
const bounds=m=>Array.from({length:3},(_,k)=>{const a=vertices(m).map(v=>v[k]);return [Math.min(...a),Math.max(...a)]})
const roof=m=>triangles(m).filter(t=>t.every(v=>v[9]===6&&v[1]===t[0][1]&&v[4]>.95))
for(const id of positive){
 const o=worldBuilding(id),n=receipts.length,prior=raw(o,baseline),exact=raw(o,preview)
 assert.equal(receipts.length,n+1,id+' must receive a modeled upper commercial façade')
 const hit=receipts.at(-1)
 assert.deepEqual([hit.id,hit.mode,hit.openings],[id,'commercial-upper-estimate',2])
 assert.ok(exact.i.length>prior.i.length)
 assert.ok(bounds(exact).flat().every((v,i)=>Math.abs(v-bounds(prior).flat()[i])<1e-8));assert.deepEqual(roof(exact),roof(prior))
 const {min,h,levels}=buildingMeasures(o)
 const glass=swatch('glass'),oldBelow=vertices(prior).filter(v=>v[1]<min+(h-min)/levels&&v[6]===glass)
 const newBelow=vertices(exact).filter(v=>v[1]<min+(h-min)/levels&&v[6]===glass)
 assert.deepEqual(newBelow,oldBelow,id+' must not invent ground glazing/entrances')
 assert.deepEqual(raw(o,preview),exact)
 const p=commercialUpperPlan(model,o,evidence.byBuilding.get(o.id),0,frontageSeparated)
 const {x,z,half,ux,uz,nx,nz,depth}=p
 const q=findRoad(model,x,z,{radius:25,paved:true,elevation:0,accept:r=>r.id===p.road})
 assert.ok(q&&(q.x-x)*nx+(q.z-z)*nz-q.width*.5>=2.5&&p.depth>=.13&&p.depth<=.22)
 const dx=(q.x-x)*(1-q.width*.5/q.dist),dz=(q.z-z)*(1-q.width*.5/q.dist)
 const a=[x-(half+.09)*ux+.02*nx,z-(half+.09)*uz+.02*nz]
 const b=[x+(half+.09)*ux+.02*nx,z+(half+.09)*uz+.02*nz]
 const approach=[a,b,[b[0]+dx,b[1]+dz],[a[0]+dx,a[1]+dz]]
 const xs=approach.map(v=>v[0]),zs=approach.map(v=>v[1])
 for(const peer of model.registry.values())if(peer.layer==='buildings'&&peer.b[2]>=Math.min(...xs)-.005&&peer.b[0]<=Math.max(...xs)+.005&&peer.b[3]>=Math.min(...zs)-.005&&peer.b[1]<=Math.max(...zs)+.005){
  assert.ok(frontageSeparated(approach,peer.rr[0]),id+' approach obstructed by '+peer.id)
 }
 assert.ok(roof(prior).length)
 assert.ok(vertices(exact).some(v=>v[6]===glass&&v[1]>min+(h-min)/levels&&Math.abs((v[0]-x)*nx+(-v[2]-z)*nz+depth)<.0001))
}
for(const id of ['w369724710','w501373987','w501387594','w764860591','w404010339','w504693412']){
 const o=worldBuilding(id),n=receipts.length
 assert.deepEqual(raw(o,preview),raw(o,baseline),id+' rejected commercial must stay unchanged')
 assert.equal(receipts.length,n)
}

const r=[[0,0],[12,0],[12,10],[0,10]]
const synthetic={id:'w801',f:{type:'commercial',levels:3},art:{kind:'utility'},rr:[r],area:120,layer:'buildings',b:[0,0,12,10]}
const blocked={id:'w802',f:{type:'yes'},rr:[[[3,-8],[9,-8],[9,-6],[3,-6]]],layer:'buildings',b:[3,-8,9,-6]}
function compare(o,street,opts={}){
 const list=[o,street,...(opts.wall?[blocked]:[])]
 const grid=new Map(['0,0','-1,0','0,-1','-1,-1'].map(k=>[k,list]))
 const result=[],base=m=>m
 const hook=makeSmallInsetPreview({grid},opts.shops?new Map([[o.id,[{name:'verified'}]]]):new Map(),base,x=>result.push(x))
 return {preview:raw(o,hook),stock:raw(o,base),result}
}
const eligible=road('arterial',-14,'secondary')
const ok=compare(synthetic,eligible)
assert.equal(ok.result[0]?.mode,'commercial-upper-estimate')
for(const [o,q,opts] of [
 [synthetic,eligible,{wall:true}],[synthetic,eligible,{shops:true}],
 [synthetic,road('residential',-14,'residential')],[synthetic,road('private',-14,'secondary',{access:'private'})],
 [synthetic,road('customer-only',-14,'secondary',{access:'customers'})],[synthetic,road('overhead',-14,'secondary',{bridge:true,layer:1})],[synthetic,road('near',-6,'secondary')],
 [synthetic,road('unnamed',-14,'secondary',{name:''})],[{...synthetic,f:{...synthetic.f,name:'Protected service'}},eligible],
 [{...synthetic,art:{kind:'utility',reference:'survey'}},eligible],[{...synthetic,gameFootprintEstimate:true},eligible]
]){
 const rr=compare(o,q,opts)
 assert.deepEqual(rr.result,[])
 assert.deepEqual(rr.preview,rr.stock)
}
console.log('PASS 5 OSM commercial witnesses and 17 protected / unavailable frontage controls')
