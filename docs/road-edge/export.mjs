import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const dir=process.argv[2]
const get=p=>import(pathToFileURL(join(dir,'site',p)).href)
const {makeFeatures,geometry,swatch,buildingMeasures}=await get('render-geometry.js')
const {cityProfile}=await get('city-building.js')
const {gameFootprintFor}=await get('game-footprints.js')
const world=JSON.parse(readFileSync(join(dir,'site/data/world.json')))
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const {groups}=model
if(process.argv.includes('--setbacks')){
 const {applyLotSetbacks,applyImageryPavement,applyInventoryRoadWidths}=await get('lot-setback-preview.js')
 const plan=JSON.parse(readFileSync(join(dir,'site/data/lot-setback-preview.json')))
 const n=applyLotSetbacks(model,world,plan)
 if(n!==plan.rows.length)throw Error('Missing expected lot applications: '+n+' vs '+plan.rows.length)
 if(process.argv.includes('--pavement')){
  if(process.argv.includes('--inventory')){
   const inv=JSON.parse(readFileSync(join(dir,'site/data/road-width-inventory.json')))
   if(applyInventoryRoadWidths(model,world,inv)!==inv.routes.reduce((sum,route)=>sum+route.rows.length,0))throw Error('Incomplete inventory pavement preview')
  }
  const p=JSON.parse(readFileSync(join(dir,'site/data/pavement-preview.json')))
  if(applyImageryPavement(model,world,p)!==p.rows.length)throw Error('Incomplete imagery pavement preview')
 }
}
const f=Math.fround, empty=new Map(), asphalt=swatch('asphalt'), roads=[], buildings=[]
for(const group of groups) for(const o of group.features) {
 if(group.layer==='buildings'){
   const {min,h}=buildingMeasures(o)
   buildings.push([o.id,(o.lotSetback?.rings??o.rr).map(r=>r.map(p=>p.map(f))),min,h,o.f.name??null,o.f.type??null,!!o.art?.photoPlaced])
 }
 if(group.layer!=='roads')continue
 const {v,i}=geometry({features:[o]},null,empty,null).main, triangles=[]
 for(let j=0;j<i.length;j+=3){
    const k=i.slice(j,j+3).map(a=>11*a)
    if(k.every(a=>v[a+6]===asphalt&&v[a+4]===1))triangles.push(k.map(a=>[f(v[a]),f(-v[a+2]),f(v[a+1])]))
 }
 if(triangles.length)roads.push([o.id,o.f.osmId??null,triangles,o.profile?.points??o.streetPath??o.rr[0],o.f.highway,o.f.width??null,o.f.layer??null])
}
if(buildings.length!==world.buildings.length) throw new Error('Some buildings escaped the census')
process.stdout.write(JSON.stringify({roads,buildings,expected:world.metadata.counts,asphalt}))
