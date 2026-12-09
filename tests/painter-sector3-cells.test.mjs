import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {geometry,makeFeatures} from '../site/render-geometry.js'
import {cityProfile} from '../site/city-building.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {buildPainterGrid,painterGap} from '../site/painter-grid.js'
import {buildSector3Topology} from '../site/painter-sector3-topology.js'
import {planSector3MapSeed} from '../site/painter-sector3-seed.js'
import {alignSector3Footprints,buildSector3Cells} from '../site/painter-sector3-cells.js'

test('ordinary Sector 3 cells preserve original paint and clear real Float32 asphalt and water',()=>{
 const w=JSON.parse(fs.readFileSync(process.env.UTTARA_WORLD||new URL('../site/data/world.json',import.meta.url),'utf8'))
 const t=buildSector3Topology(w)
 assert.equal(t?.faces.length,38)
 const m=makeFeatures(w,(f,c)=>cityProfile(f,c,true),gameFootprintFor),starter=buildPainterGrid(w,m),saved=JSON.stringify(starter)
 assert.equal(starter.length,72)
 const actual=buildSector3Cells(m,t,starter),{cells,rejected,blocks}=actual
 assert.deepEqual(buildSector3Cells(m,t,starter),actual,'exact same source yields exact same cells')
 assert.equal(JSON.stringify(starter),saved)
 assert.equal(rejected.pilot,2)
 assert.equal(rejected.limit+rejected.invalid,0)
 assert.equal(blocks.length,36)
 assert.ok(cells.length>3000)
 const [l,d,h,u]=t.bounds,guards=[]
 const guardBand=2
 for(const layer of ['roads','water','channels']){
  const features=m.groups.filter(g=>g.layer===layer).flatMap(g=>g.features.filter(o=>o.b[0]<=h+96&&o.b[2]>=l-96&&o.b[1]<=u+96&&o.b[3]>=d-96))
  const mesh=geometry({features},null,new Map()).main
  for(let i=0;i<mesh.i.length;i+=3){
   const p=mesh.i.slice(i,i+3).map(k=>[Math.fround(mesh.v[11*k]),-Math.fround(mesh.v[11*k+2])])
   const x=p.map(r=>r[0]),z=p.map(r=>r[1]),left=Math.min(...x),right=Math.max(...x),bottom=Math.min(...z),top=Math.max(...z)
   if(left>h+guardBand||right<l-guardBand||bottom>u+guardBand||top<d-guardBand)continue
   guards.push({p,left,right,bottom,top,layer})
  }
 }
 assert.ok(guards.some(g=>g.layer==='roads')&&guards.some(g=>g.layer==='water'))
 const corners=new Map(),ids=new Set(starter.map(c=>c.id)),pilot=new Set(starter.map(c=>c.blockId))
 let shared=0
 for(const c of cells){
  assert.ok(!ids.has(c.id)&&!pilot.has(c.blockId));ids.add(c.id)
  for(let i=0;i<4;i++){
   const key=c.cornerIds[i],val=c.corners[i]
   if(corners.has(key)){assert.deepEqual(corners.get(key),val);shared++}else corners.set(key,val)
  }
  const X=c.corners.map(p=>p[0]),Z=c.corners.map(p=>p[1]),left=Math.min(...X)-guardBand,right=Math.max(...X)+guardBand,bottom=Math.min(...Z)-guardBand,top=Math.max(...Z)+guardBand
  for(const g of guards)if(g.left<=right&&g.right>=left&&g.bottom<=top&&g.top>=bottom)
   assert.ok(painterGap(c.corners,g.p)>1.5,c.id+' crosses '+g.layer+' reserve')
 }
 assert.ok(shared>cells.length*2,'the grid must not isolate adjacent cells')
})

test('Map auto seeds the shipped map without painting over retained footprints or protected surfaces',()=>{
 const w=JSON.parse(fs.readFileSync(process.env.UTTARA_WORLD||new URL('../site/data/world.json',import.meta.url),'utf8'))
 const t=buildSector3Topology(w),m=makeFeatures(w,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
 const starter=buildPainterGrid(w,m),saved=JSON.stringify(starter),wide=buildSector3Cells(m,t,starter)
 const evidence=JSON.parse(fs.readFileSync(new URL('../site/data/street-evidence.json',import.meta.url),'utf8'))
 const shops=indexStreetEvidence(evidence,w)?.byBuilding??new Map()
 const cells=alignSector3Footprints(m,t,[...starter,...wide.cells],shops),p=planSector3MapSeed(m,cells,shops)
 assert.equal(JSON.stringify(starter),saved)
 assert.ok(!p.coverage.capExceeded&&p.coverage.replaced >=90&&p.coverage.retained>0)
 assert.ok(p.entries.length>p.coverage.replaced)
 const byId=new Map(cells.map(c=>[c.id,c]))
 for(const source of p.sources){
  assert.ok(!shops.has(source.buildingId))
  assert.ok(source.sourceCoverage>=.998)
  assert.ok(source.cellIds.every(id=>!p.blockedCellIds.has(id)&&byId.get(id)?.mappedId===source.buildingId))
 }
 assert.deepEqual(planSector3MapSeed(m,[...cells].reverse(),shops),p)
})
