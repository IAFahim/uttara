import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const site=resolve(process.argv[2]||'site'),url=pathToFileURL(site+'/')
const commit=execFileSync('git',['-C',site,'rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.equal(commit,'c0b8c1097c548704ac3cfc1333cf5331a578364b')
const from=x=>import(new URL(x,url))
const [{makeFeatures,geometry,polygonArea},{walkRoadSections},{gameFootprintEstimates},{cityProfile}]=await Promise.all([from('render-geometry.js'),from('road-junctions.js'),from('data/game-footprint-estimates.js'),from('city-building.js')])
const world=JSON.parse(readFileSync(new URL('data/world.json',url))),model=makeFeatures(world,cityProfile)
const candidates=model.groups.filter(g=>['roads','water','channels'].includes(g.layer)).flatMap(g=>g.features)
const box=t=>[Math.min(...t.map(p=>p[0])),Math.min(...t.map(p=>p[1])),Math.max(...t.map(p=>p[0])),Math.max(...t.map(p=>p[1]))]
const touch=(a,b,d)=>a[0]<=b[2]+d&&a[2]>=b[0]-d&&a[1]<=b[3]+d&&a[3]>=b[1]-d
const frozen={},ids=new Set
for(const r of gameFootprintEstimates){
 const b=model.registry.get('buildings:'+r.id).b
 for(const o of candidates){
  if(!touch(b,o.b,8)||o.f.tunnel&&o.f.tunnel!=='no'||Number(o.f.layer)<0)continue
  const m=geometry({features:[o]},null,new Map()).main,tris=[]
  for(let i=0;i<m.i.length;i+=3)tris.push(m.i.slice(i,i+3).map(k=>[m.v[k*11],-m.v[k*11+2]]))
  if(r.method==='modeled-road clearance ribbon subtraction'&&o.layer==='roads'){
   for(const path of new Set([o.rr[0],o.profile?.points||o.streetPath||o.rr[0]])){
    let prev
    walkRoadSections(path,o.width+.36,(_,a,b)=>{if(prev)tris.push([prev[0],prev[1],b],[prev[0],b,a]);prev=[a,b]})
   }
  }
  for(const t of tris)if(Math.abs(polygonArea(t))>1e-8&&touch(b,box(t),.15)){
   (frozen[r.id]??=[]).push([o.id,t]);ids.add(o.id)
  }
 }
}
const road=[...ids].sort(),tris=Object.fromEntries(Object.entries(frozen).map(([k,v])=>[k,v.map(([id,t])=>[road.indexOf(id),...t.flat()])]))
console.log(JSON.stringify({commit,road,tris}))
