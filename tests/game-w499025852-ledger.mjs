import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const [ga,gb,ca,cb]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8')))
assert(ga&&gb&&ca&&cb)
assert.equal(ga.cells.length,1008)
assert.equal(gb.cells.length,1008)
const changes=[]
for(let i=0;i<ga.cells.length;i++){
 const a=ga.cells[i],b=gb.cells[i]
 if(JSON.stringify(a)!==JSON.stringify(b))changes.push([a.tile,a.intersects.modeledFacade,b.intersects.modeledFacade,a.overlaps,b.overlaps,b.style])
}
assert.deepEqual(changes,[[[-7,-10],0,1,1,1,'READY']])
assert.deepEqual(ca.cells,cb.cells)
assert.deepEqual(ca.summary,cb.summary)
console.log('One game cell becomes READY; all 1,008 canonical rows are unchanged')
