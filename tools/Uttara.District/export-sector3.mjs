import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {makeFeatures,geometry} from '../../site/render-geometry.js'
import {cityProfile} from '../../site/city-building.js'
import {indexStreetEvidence} from '../../site/street-evidence.js'
import {gameFootprintFor} from '../../site/game-footprints.js'
import {buildPainterGrid} from '../../site/painter-grid.js'
import {buildSector3Topology,SECTOR3_ROAD_FRAME} from '../../site/painter-sector3-topology.js'
import {alignSector3Footprints,buildSector3Cells} from '../../site/painter-sector3-cells.js'
import {planSector3MapSeed} from '../../site/painter-sector3-seed.js'
const load=(path,hash)=>{
 const bytes=read(new URL('../../site/data/'+path,import.meta.url))
 if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error(path+' checksum changed; review the district migration')
 return JSON.parse(bytes)
}
const world=load('world.json',SECTOR3_ROAD_FRAME.worldSha256)
const evidence=load('street-evidence.json','8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c')
const t=buildSector3Topology(world),m=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const starter=buildPainterGrid(world,m),wide=buildSector3Cells(m,t,starter),shops=indexStreetEvidence(evidence,world)?.byBuilding
if(!t||!shops||wide.rejected.invalid||wide.rejected.limit)throw Error('incomplete source frame')
const ordinary=[...starter,...wide.cells],cells=alignSector3Footprints(m,t,ordinary,shops),plan=planSector3MapSeed(m,cells,shops)
if(plan.coverage.capExceeded)throw Error('truncated source fit')
const fits=new Map(plan.sources.flatMap(s=>s.cellIds.map(id=>[id,s])))
const swatches=new Map(plan.entries.filter(e=>e.level===0).map(e=>[e.cellId,e.swatch]))
const rows=cells.map(c=>({handle:c.id,face:c.blockId,corners:c.cornerIds,points:c.corners,blocked:plan.blockedCellIds.has(c.id),...(fits.has(c.id)?{building:fits.get(c.id).buildingId,levels:fits.get(c.id).levels,heightSource:fits.get(c.id).heightSource,swatch:swatches.get(c.id)}:{})}))
const [x,z,X,Z]=t.bounds
const nearby=(b,pad)=>b[0]<=X+pad&&b[1]<=Z+pad&&b[2]>=x-pad&&b[3]>=z-pad
const masks=[]
for(const group of m.groups)if(['roads','water','channels'].includes(group.layer)&&nearby(group.b,96))
 for(const feature of group.features)if(nearby(feature.b,96)){
  const mesh=geometry({features:[feature]},null,new Map()).main
  for(let i=0;i<mesh.i.length;i+=3){
   const ps=mesh.i.slice(i,i+3).map(k=>[Math.fround(mesh.v[k*11]),-Math.fround(mesh.v[k*11+2])])
   const [a,b,c]=ps,area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
   const xs=ps.map(p=>p[0]),zs=ps.map(p=>p[1])
   if(Math.abs(area)>1e-8&&nearby([Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],2))
    masks.push({id:feature.id,kind:group.layer==='roads'?'road':'water',points:ps})
  }
 }
const provenance=read(new URL('../lot-compiler/fixtures/reservations-mapped.json',import.meta.url))
if(createHash('sha256').update(provenance).digest('hex')!=='282d1435fe1fd3ce67e657e38197b81027573a3f06be94d440e6a7a667590348')throw Error('mapped reservation snapshot changed')
for(const r of JSON.parse(provenance).reservations){
 if(r.geometry.type!=='Polygon'||r.geometry.coordinates.length!==1)throw Error('unexpected reservation ring')
 masks.push({id:r.id,kind:r.id==='w32561594'?'rail':r.kind==='airport'?'airport':'metro',points:r.geometry.coordinates[0].slice(0,-1)})
}
const data={masks,version:1,frame:t.id,outline:t.boundary,bounds:t.bounds,worldSha256:SECTOR3_ROAD_FRAME.worldSha256,perimeter:t.perimeterRoadIds,roads:t.roadIds,faces:t.faces.map(f=>({id:f.id,boundary:f.boundary,wet:f.wet,roads:f.roadIds,reservations:f.reservations.map(r=>r.id)})),starter:starter.length,candidates:wide.candidates,rejected:wide.rejected,ordinary:ordinary.length,aligned:cells.filter(c=>c.mappedId).length,coverage:plan.coverage,cells:rows}
process.stdout.write(JSON.stringify(data)+'\n')
