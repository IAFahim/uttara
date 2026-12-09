import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const site=process.argv[2]?pathToFileURL(resolve(process.argv[2])+'/'):new URL('../site/',import.meta.url)
const from=s=>import(new URL(s,site))
const [{makeFeatures,geometry,swatch},{gameFootprintFor},{cityProfile,cityInsetWalls},{appendSmuct},{indexStreetEvidence}]=await Promise.all([from('render-geometry.js'),from('game-footprints.js'),from('city-building.js'),from('landmarks/smuct.js'),from('street-evidence.js')])
const worldBytes=readFileSync(new URL('data/world.json',site)),world=JSON.parse(worldBytes)
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const evidence=indexStreetEvidence(JSON.parse(readFileSync(new URL('data/street-evidence.json',site))),world)
const walls=cityInsetWalls(model,evidence.byBuilding,true,undefined,true,true,evidence),buildings=new Map()
for(const group of model.groups.filter(g=>g.layer==='buildings'))for(const o of group.features){
 const mesh=geometry({...group,features:[o]},null,new Map(),null,appendSmuct,walls).main
 let present=false
 for(let k=0;k<mesh.i.length&&!present;k+=3){
  const [a,b,c]=mesh.i.slice(k,k+3).map(i=>[Math.fround(mesh.v[11*i]),Math.fround(mesh.v[11*i+1]),-Math.fround(mesh.v[11*i+2])])
  if(Math.min(a[1],b[1],c[1])+.02>=Math.max(a[1],b[1],c[1]))continue
  const nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  present=Math.hypot(nx,nz)>1e-5&&[a,b,c].every(([x,y,z])=>x>=o.b[0]-.15&&x<=o.b[2]+.15&&z>=o.b[1]-.15&&z<=o.b[3]+.15)
 }
 assert.ok(present,'missing drawn wall at '+o.id);buildings.set(o.id,mesh.i.length/3)
}
const emit=async row=>{if(!process.stdout.write(JSON.stringify(row)+'\n'))await once(process.stdout,'drain')}
const rings=f=>Array.isArray(f.pts?.[0]?.[0])?f.pts:[f.pts,...f.holes||[]]
const fp=ring=>ring.map(p=>p.slice(0,2).map(Math.fround))
const digest=()=>createHash('sha256')
function vertices(mesh,h){
 const data=Buffer.allocUnsafe(16*mesh.i.length)
 mesh.i.forEach((i,j)=>{assert.ok(Number.isInteger(i)&&i>=0&&i<mesh.v.length/11);const k=11*i;for(let d=0;d<3;d++){assert.ok(Number.isFinite(mesh.v[k+d]));data.writeFloatLE(mesh.v[k+d],16*j+4*d)}data.writeUInt16LE(mesh.v[k+6],16*j+12);data.writeUInt16LE(mesh.v[k+9],16*j+14)})
 h.update(data)
}
await emit(['inventory',world.roads.length,world.buildings.length,createHash('sha256').update(worldBytes).digest('hex'),buildings.size,[...buildings.values()].reduce((n,v)=>n+v,0)])
for(const f of world.buildings){
 const o=model.registry.get('buildings:'+f.id);assert.ok(o,'missing rendered footprint '+f.id)
 const original=rings(f),rendered=o.rr.map(fp)
 await emit(['b',f.id,original,rendered])
}
for(const g of model.groups.filter(g=>g.layer==='roads')){
 const aggregate=geometry(g,null,new Map()).main,want=digest(),got=digest();vertices(aggregate,want)
 for(const o of g.features){
  const m=geometry({...g,features:[o]},null,new Map()).main,tri=[]
  vertices(m,got)
  for(let j=0;j<m.i.length;j+=3){
   const ids=m.i.slice(j,j+3).map(i=>11*i),k=ids[0],coords=ids.flatMap(i=>[Math.fround(m.v[i]),-Math.fround(m.v[i+2])])
   const key=m.v[k+6]===swatch('asphalt')?'asphalt':m.v[k+10]!==0?'road-other':m.v[k+4]===1&&!o.flyover?'corner-other':'structure'
   tri.push([key,...coords])
  }
  const ends=[o.f.startNode,o.f.endNode].map((n,i)=>[n,Math.fround(o.profile?.y?.at(i?-1:0)??((Number(o.f.layer)>0?Number(o.f.layer)*5:o.f.bridge&&o.f.bridge!=='no'?5:0)+.11))])
  await emit(['r',o.id,o.f.pts,o.f.highway,o.width,ends,!!((o.f.tunnel&&o.f.tunnel!=='no')||Number(o.f.layer)<0),!!o.flyover,tri])
 }
 assert.equal(got.digest('hex'),want.digest('hex'),'single-road ownership differs from production draw at '+g.tx+','+g.tz)
}
