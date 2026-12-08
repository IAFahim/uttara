import assert from 'node:assert/strict'
import {indexStreetEvidence,describeMappedHeight} from '../site/street-evidence.js'
const hash='a'.repeat(64), world={metadata:{regionalInputSha256:hash},bounds:[0,0,100,100],buildings:[{id:'w6'}]}
const one={id:'n1',kind:'bakery',center:[5,6],buildingId:'w6',attachment:'unique-cover',name:'রুটি'}
const two={id:'n2',kind:'grocery',center:[8,8],buildingId:null,attachment:'ambiguous-cover'}
const data={schema:'uttara-street-evidence-v1',regionalInputSha256:hash,shops:[one,two],poles:[{id:'n3',pt:[5,9],type:'pole'}],
  lines:[{id:'w7:0',pts:[[5,9],[10,9]],type:'minor_line'}],junctions:[]}
const ready=indexStreetEvidence(data,world)
assert.deepEqual(ready.byBuilding.get('w6'),[one])
assert.equal(ready.shops.length,2)
assert.equal(ready.lines.length,1)
assert.equal(indexStreetEvidence({...data,shops:[{...two,attachment:'non-ground-or-unknown-level'}]},world).byBuilding.size,0)
for(const bad of [null,{...data,schema:'other'},{...data,regionalInputSha256:'b'.repeat(64)},
  {...data,shops:[{...one,buildingId:'w999'}]},{...data,shops:[one,one]},
  {...data,shops:[{...two,buildingId:'w6'}]},
  {...data,poles:[{...data.poles[0],pt:[1,101]}]},
  {...data,lines:[{...data.lines[0],pts:[[5,9]]}]}]) assert.equal(indexStreetEvidence(bad,world),null)
assert.match(describeMappedHeight({height:24.8,heightReview:{}}),/24.8 m.*conflicting/)
assert.match(describeMappedHeight({height:18,heightSource:'height'}),/tagged.*not surveyed/)
assert.match(describeMappedHeight({height:9.3,heightSource:'type-estimate'}),/estimate.*no measured/)
assert.equal(describeMappedHeight({height:NaN}),null)
console.log('PASS street evidence provenance, contained attachment, bad ID/range controls and visible height estimates.')
