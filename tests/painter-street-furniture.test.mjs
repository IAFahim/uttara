import assert from 'node:assert/strict'
import test from 'node:test'
import {makeFeatures,Mesh,geometry} from '../site/render-geometry.js'
import {emitDetail} from '../site/modules.js'
import {painterGap} from '../site/painter-grid.js'
import {emitPainterStreetFurniture} from '../site/painter-street-furniture.js'

const road={id:'w24545831:266683337:266683486',startNode:266683337,endNode:266683486,name:'Road 6',highway:'residential',width:5.5,pts:[[1880.2,91.8],[1878.8,160.3]]}
const cells=[{corners:[[1860,105],[1872,105],[1872,146],[1860,146]]}]
const triangles=m=>Array.from({length:m.i.length/3},(_,i)=>m.i.slice(i*3,i*3+3).map(j=>m.v.slice(j*11,j*11+3)))

test('both sidewalks and their ground furniture clear the actual road triangles',()=>{
 const model=makeFeatures({roads:[road]}),mesh=new Mesh(),r=emitPainterStreetFurniture(mesh,model,cells,emitDetail)
 assert.deepEqual([r.sidewalks,r.trees,r.poles,r.lamps,r.wires],[2,6,4,3,9])
 const asphalt=triangles(geometry({features:[model.registry.get(road.id)]},null,new Map()).main).map(p=>p.map(([x,,z])=>[x,-z]))
 const low=triangles(mesh).filter(t=>t.every(p=>p[1]<.76))
 assert.ok(low.length>100)
 for(const tri of low)for(const r of asphalt)assert.ok(painterGap(tri.map(([x,,z])=>[x,-z]),r)>.025)
 const second=new Mesh()
 emitPainterStreetFurniture(second,model,cells,emitDetail)
 assert.deepEqual(second.i,mesh.i);assert.deepEqual(second.v,mesh.v)
})

test('a crossing road through the proposed pavement suppresses the pilot instead of paving asphalt',()=>{
 const cross={id:'crossing',name:'Crossing',highway:'residential',width:5.5,pts:[[1858,120],[1901,120]]}
 const model=makeFeatures({roads:[road,cross]}),mesh=new Mesh()
 assert.equal(emitPainterStreetFurniture(mesh,model,cells,emitDetail).bounds,null)
 assert.equal(mesh.i.length,0)
})
