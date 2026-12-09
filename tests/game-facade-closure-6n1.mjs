import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile} from '../site/city-building.js'
import {gameCutWall,gameFootprintFor} from '../site/game-footprints.js'
import {game6N3UtilitiesClear} from '../site/architecture-game-6-n3.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const read=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const w=read('world'),e=indexStreetEvidence(read('street-evidence'),w)
const m=makeFeatures(w,cityProfile,gameFootprintFor),canonical=makeFeatures(w,cityProfile)
for(const id of ['w1127330954','w988380700']){
const r=m.registry.get('buildings:'+id),s=canonical.registry.get('buildings:'+id),row=r.gameFootprintEstimate
assert.equal(r.source,s.f)
assert.equal(gameCutWall(r),row.wall)
assert.equal(gameFootprintFor({...s.f,pts:s.f.pts.toReversed()}),null)
assert.equal(row.retained>=.8,true)
const p=r.rr[0],edge=row.wall.edge,t=row.wall.t,a0=p[edge],b0=p[(edge+1)%p.length],dx=b0[0]-a0[0],dz=b0[1]-a0[1],L=Math.hypot(dx,dz),sign=Math.sign(polygonArea(p)),u=L*t,h=Math.min(1.48,L*.24,u-.38,L-u-.38)+.28
const at=(a,d)=>[a0[0]+t*dx+a*dx/L+d*sign*dz/L,a0[1]+t*dz+a*dz/L-d*sign*dx/L]
assert(game6N3UtilitiesClear(e,[at(-h-.37,-.65),at(h+.37,-.65),at(h+.37,2.65),at(-h-.37,2.65)]))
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
}
const audited=(name,tile)=>read(name).cells.find(x=>x.tile.join(',')===tile)
const source=audited('city-building-coverage','-6,1'),game=audited('game-building-coverage','-6,1')
assert.deepEqual([source.overlaps,source.intersects.modeledFacade,game.overlaps,game.intersects.modeledFacade,game.style],[18,16,18,18,'READY'])
assert.notEqual(source.style,'READY')
