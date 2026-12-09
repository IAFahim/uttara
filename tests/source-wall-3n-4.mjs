import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {sourceWallBasis,sourceWallPlan} from '../site/architecture-source-walls.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const load=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const w=load('world'),s=indexStreetEvidence(load('street-evidence'),w),m=makeFeatures(w,cityProfile),g=makeFeatures(w,cityProfile,gameFootprintFor)
for(const [id,edge,t,panels] of [["w1127330905", 0, 0.5, 2], ["w1127330907", 0, 0.5, 2], ["w1127330908", 0, 0.5, 2], ["w502063951", 0, 0.5, 2], ["w502063952", 0, 0.5, 2], ["w502063953", 0, 0.5, 2], ["w502253524", 0, 0.5, 2], ["w502253525", 0, 0.5, 2], ["w502253526", 0, 0.5, 2], ["w502253527", 1, 0.5, 2], ["w502253528", 0, 0.5, 2], ["w502253529", 0, 0.4, 2], ["w502253530", 0, 0.5, 2], ["w502253531", 0, 0.5, 2], ["w502253532", 0, 0.5, 2], ["w502253533", 0, 0.5, 2], ["w502253534", 0, 0.5, 2], ["w502253535", 0, 0.5, 2], ["w502253536", 0, 0.5, 2], ["w502253537", 0, 0.5, 2], ["w502253538", 0, 0.5, 2], ["w502253539", 0, 0.5, 2], ["w502253540", 0, 0.5, 2], ["w502253541", 0, 0.5, 2], ["w502253542", 0, 0.5, 2], ["w502253543", 0, 0.5, 2], ["w988378914", 0, 0.5, 2], ["w988378915", 0, 0.5, 2]]){
const o=m.registry.get('buildings:'+id),view=g.registry.get('buildings:'+id),ctx={context:true,priorParts:0,streetEvidence:s,neighborParts:(q,put,detailed)=>emitCityFacades(m,q,{context:true,detailed,shops:s.byBuilding.get(q.id)},put)}
assert.equal(o.f,view.f)
assert.deepEqual(o.rr,view.rr)
assert.equal(gameFootprintFor(o.f),null)
const p=sourceWallPlan(m,o,ctx)
assert.ok(p)
assert.deepEqual([p.edge,p.t,p.depth,p.basis],[edge,t,.16,sourceWallBasis])
assert.equal(sourceWallPlan(m,{...o,rr:[o.rr[0].toReversed()]},ctx),null)
assert.equal(sourceWallPlan(m,{...o,f:{...o.f,pts:o.f.pts.toReversed()}},ctx),null)
assert.equal(sourceWallPlan(m,o,{...ctx,shops:[{}]}),null)
assert.equal(sourceWallPlan(m,o,{...ctx,streetEvidence:null}),null)
assert.equal(sourceWallPlan(m,o,{...ctx,streetEvidence:{...s,poles:[{pt:[p.x,p.z]}]}}),null)
const raw=geometry({features:[o]},null,new Map()),receipts=[]
const draw=geometry({features:[o]},null,new Map(),null,null,cityInsetWalls(m,s.byBuilding,true,v=>receipts.push(v),true,false,s))
assert.equal(draw.main.i.length-raw.main.i.length,48*panels)
assert.deepEqual(raw.shadows,draw.shadows)
assert.deepEqual(receipts,[{id,mode:'style-estimate',basis:sourceWallBasis,panels,openings:0,triangles:16*panels+2}])
}
const pair=['city','game'].map(kind=>load(kind+'-building-coverage').cells.find(x=>x.tile.join(',')==='-3,-4'))
assert(pair.every(x=>x.overlaps===30&&x.intersects.modeledFacade===30&&x.style==='READY'&&x.individualFidelity!=='READY'))
