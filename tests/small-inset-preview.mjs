import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry} from '../site/render-geometry.js'
import {cityProfile,cityInsetWalls} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {appendSmuct} from '../site/landmarks/smuct.js'
import {makeSmallInsetPreview} from '../site/small-inset-preview.js'

const load=name=>JSON.parse(readFileSync(new URL('../site/data/'+name,import.meta.url)))
const world=load('world.json'),evidence=indexStreetEvidence(load('street-evidence.json'),world)
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const base=cityInsetWalls(model,evidence.byBuilding,true,undefined,true,true,evidence)
const receipts=[]
const preview=makeSmallInsetPreview(model,evidence.byBuilding,base,r=>receipts.push(r))
const mesh=(id,walls)=>geometry({features:[model.registry.get('buildings:'+id)]},null,new Map(),null,appendSmuct,walls).main
const openings=['w501312203','w1323966887','w502540118']
for(const id of openings){
 const before=mesh(id,base),after=mesh(id,preview)
 const applied=receipts.at(-1)
 assert.equal(applied.id,id)
 assert.equal(applied.openings,3)
 assert.equal(applied.mode,'style-estimate')
 assert.ok(after.i.length>before.i.length)
 assert.ok(applied.triangles*3>after.i.length-before.i.length)
 const bounds=m=>{
  const v=m.v,lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity)
  for(let i=0;i<v.length;i+=11)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],v[i+a]);hi[a]=Math.max(hi[a],v[i+a])}
  return [...lo,...hi]
 }
 assert.ok(bounds(after).every((v,i)=>Math.abs(v-bounds(before)[i])<1e-8),id+' added a protrusion')
 assert.deepEqual(mesh(id,preview),after,id+' rebuilt differently')
}
for(const id of ['w490287434','w875683196','w587809868','w499025852','w502283581']){
 const n=receipts.length
 assert.deepEqual(mesh(id,preview),mesh(id,base),id+' changed authored or existing geometry')
 assert.equal(receipts.length,n)
}
console.log('PASS: 3 real recessed-wall witnesses and 5 unchanged existing buildings')
