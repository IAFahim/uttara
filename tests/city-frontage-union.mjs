import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures} from '../site/render-geometry.js'
import {cityProfile,emitCityFacades} from '../site/city-building.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const w=JSON.parse(readFileSync('site/data/world.json'))
const evidence=indexStreetEvidence(JSON.parse(readFileSync('site/data/street-evidence.json')),w)
const map=makeFeatures(w,cityProfile)
assert.ok(evidence)
const counts={original:0,added:0,alternate:0,shallow:0,photo:0}
for(const g of map.groups)if(g.layer==='buildings')for(const f of g.features){
  const opts={context:true,shops:evidence.byBuilding.get(f.id),detailed:true}
  const old=[],now=[]
  const base=emitCityFacades(map,f,{...opts,alternate:false,shallow:false},x=>old.push(x))
  const merged=emitCityFacades(map,f,opts,x=>now.push(x))
  if(f.art.photoPlaced){counts.photo++;assert.deepEqual(now,[])}
  else if(base.parts){
    counts.original++
    assert.deepEqual(now,old,f.id+' lost or moved prior pieces')
  }else if(merged.parts){
    counts.added++
    const alternate=emitCityFacades(map,f,{...opts,shallow:false},()=>{})
    counts[alternate.parts?'alternate':'shallow']++
    assert.equal(merged.estimateParts,merged.parts)
    assert.ok(!now.some(x=>x.part.startsWith('entry-')))
  }
}
assert.equal(counts.original,28621)
assert.equal(counts.photo,2)
assert.equal(counts.alternate,804)
assert.equal(counts.added,counts.alternate+counts.shallow)
assert.ok(counts.shallow>1500&&counts.shallow<=1937)
console.log(JSON.stringify(counts))
