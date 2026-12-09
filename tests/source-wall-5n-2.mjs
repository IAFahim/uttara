import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {sourceWallBasis,sourceWallPlan} from '../site/architecture-source-walls.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const load=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const w=load('world'),s=indexStreetEvidence(load('street-evidence'),w),m=makeFeatures(w,cityProfile),g=makeFeatures(w,cityProfile,gameFootprintFor)
for(const [id,edge,t,panels] of [["w1127330910", 0, 0.5, 2], ["w1127330911", 0, 0.7, 2], ["w1127330912", 0, 0.5, 2], ["w1127330913", 0, 0.5, 2], ["w501601002", 1, 0.5, 1], ["w501601003", 0, 0.4, 2], ["w501601004", 0, 0.5, 1], ["w501601020", 0, 0.5, 2], ["w502047557", 1, 0.5, 1], ["w502047558", 0, 0.5, 2], ["w502047559", 0, 0.5, 2], ["w988105407", 0, 0.5, 2], ["w988162993", 0, 0.5, 2], ["w988162994", 0, 0.5, 2], ["w988162995", 0, 0.5, 2], ["w988162996", 0, 0.5, 2], ["w988162997", 0, 0.5, 2], ["w988162998", 0, 0.5, 2], ["w988162999", 0, 0.5, 2], ["w988163000", 0, 0.5, 2], ["w988163001", 1, 0.5, 1], ["w988163002", 0, 0.5, 2], ["w988163003", 0, 0.5, 2], ["w988163004", 0, 0.5, 2], ["w988163005", 0, 0.5, 2], ["w988163009", 0, 0.5, 2], ["w988163011", 0, 0.5, 2], ["w988163012", 2, 0.5, 2]]){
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
const pair=['city','game'].map(kind=>load(kind+'-building-coverage').cells.find(x=>x.tile.join(',')==='-5,-2'))
assert(pair.every(x=>x.overlaps===37&&x.intersects.modeledFacade===37&&x.style==='READY'&&x.individualFidelity!=='READY'))
