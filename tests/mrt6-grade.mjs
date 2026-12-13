import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=resolve(process.argv[2]??'.')
const {geometry,makeFeatures,nearestFeature}=await import(pathToFileURL(resolve(root,'site/render-geometry.js')))
const data=JSON.parse(readFileSync(resolve(root,'site/data/world.json')))
const ids=['w1014196019','w1014126002','w1014195292']
const stations=data.buildings.filter(b=>ids.includes(b.id))
const roads=['w1079361747:9983191562:12107137447','w501601043:12850190290:12850190293','w1428939530:13137299213:13137299211']
const points=[[-1180.48738,678.84779],[-1401.44506,-360.03156],[-1623.43716,-1909.64004]]
const model=makeFeatures({buildings:stations,roads:data.roads.filter(r=>roads.includes(r.id))})
for(let k=0;k<ids.length;k++){
 const [x,z]=points[k]
 assert.equal(nearestFeature(model,x,z,2,true)?.id,roads[k],'road selects under '+ids[k])
 assert.equal(nearestFeature(model,x,z,2)?.id,ids[k],'station still selects from orbit')
}
const answers=[]
for(const id of ids){
 const o=model.registry.get(id)
 const {v,i}=geometry({features:[o]},null,new Map()).main
 const vertices=Array.from({length:v.length/11},(_,k)=>v.slice(k*11,k*11+11))
 const underside=vertices.filter(p=>p[1]===6.2&&p[4]===-1)
 const ground=vertices.filter(p=>Math.abs(p[1])<1e-9)
 const lx=points=>[...new Set(points.map(p=>p[0]))]
 assert.ok(underside.length>=4,'real soffit polygons for '+id)
 assert.ok(ground.length>=24&&ground.length<280,'ground vertices belong to piers only for '+id)
 assert.ok(lx(ground).length>=6)
 assert.ok(vertices.every(p=>p.every(Number.isFinite)))
 assert.ok(i.every(v=>Number.isSafeInteger(v)&&v>=0&&v<vertices.length))
 answers.push({id,underside:underside.length,ground:ground.length,triangles:i.length/3})
}
console.log(JSON.stringify(answers))
