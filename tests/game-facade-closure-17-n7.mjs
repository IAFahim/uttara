import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile} from '../site/city-building.js'
import {gameCutWall,gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const read=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const w=read('world'),e=indexStreetEvidence(read('street-evidence'),w)
const m=makeFeatures(w,cityProfile,gameFootprintFor),canonical=makeFeatures(w,cityProfile)
const id='w592311043',r=m.registry.get('buildings:'+id),s=canonical.registry.get('buildings:'+id),row=r.gameFootprintEstimate
assert.equal(r.source,s.f)
assert.equal(gameCutWall(r),row.wall)
assert.equal(gameFootprintFor({...s.f,pts:s.f.pts.toReversed()}),null)
assert.equal(row.retained>0.98,true)
const draw=(model,o,game,notify)=>geometry({features:[o]},null,new Map(),null,null,cityInsetWalls(model,e.byBuilding,true,notify,true,game,e))
draw(canonical,s,false,()=>assert.fail('Canonical outline emitted a game cut wall'))
const receipts=[]
const a=draw(m,r,true,w=>receipts.push(w))
assert.equal(receipts.length,1)
assert.equal(receipts[0].id,id)
assert.equal(receipts[0].triangles,34)
assert.equal(receipts[0].openings,0)
assert.equal(receipts[0].panels,2)
assert(a.main.i.length>0)
const audited=(name,tile)=>read(name).cells.find(x=>x.tile.join(',')===tile)
const source=audited('city-building-coverage','-17,-7'),game=audited('game-building-coverage','-17,-7')
assert.deepEqual([source.overlaps,source.intersects.modeledFacade,game.overlaps,game.intersects.modeledFacade,game.style],[68,67,68,68,'READY'])
