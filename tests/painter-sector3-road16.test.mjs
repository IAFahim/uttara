import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
const m=s=>import(`../site/${s}.js`)
const {makeFeatures,findRoad}=await m('render-geometry')
const {cityProfile}=await m('city-building')
const {gameFootprintFor}=await m('game-footprints')
const {buildPainterGrid}=await m('painter-grid')
const {buildSector3Topology}=await m('painter-sector3-topology')
const {buildSector3Cells,alignSector3Footprints}=await m('painter-sector3-cells')
const {planSector3MapSeed}=await m('painter-sector3-seed')
const {indexStreetEvidence}=await m('street-evidence')
const read=k=>JSON.parse(readFileSync(new URL(`../site/data/${k}.json`,import.meta.url)))
const world=read('world'),model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const prior=indexStreetEvidence(read('street-evidence'),world).byBuilding
const grid=buildPainterGrid(world,model), frame=buildSector3Topology(world)
const cells=alignSector3Footprints(model,frame,[...grid,...buildSector3Cells(model,frame,grid).cells],prior)
const seed=planSector3MapSeed(model,cells,prior)
const entrance=[1588.65,71]
const road=findRoad(model,...entrance,{paved:true,radius:30}).road
assert.equal(road.id,'w24565793:4349579112:1683090843')
const ids=['w167772873','w167772861','w167772865','w167772904']
const targets=ids.map(id=>seed.sources.find(v=>v.buildingId===id))
assert.ok(targets.every(Boolean))
assert.equal(seed.coverage.replaced,102)
const {Mesh,geometry,swatch}=await m('render-geometry')
const {painterGap}=await m('painter-grid')
const {emitPainterVoxels}=await m('painter-voxel-mesh')
const actualCells=cells.filter(c=>!seed.blockedCellIds.has(c.id)&&(c.mappedId==null||seed.replacedIds.has(c.mappedId)))
const selected=new Set(targets.slice(0,3).flatMap(i=>i.cellIds))
const roadTris=[]
const close=b=>b[0]<1700&&b[2]>1480&&b[1]<170&&b[3]>-75
const asphalt=swatch('asphalt')
for(const g of model.groups.filter(g=>g.layer==='roads'&&close(g.b)))for(const o of g.features.filter(o=>close(o.b))){
 const m=geometry({features:[o]},null,new Map()).main
 for(let i=0;i<m.i.length;i+=3){const v=m.i.slice(i,i+3);if(v.every(x=>m.v[x*11+6]===asphalt))
  roadTris.push({id:o.id,p:v.map(j=>[Math.fround(m.v[j*11]),-Math.fround(m.v[j*11+2])])})
 }
}
function bounds(p){return p.reduce(([x,z,a,b],[u,v])=>[Math.min(x,u),Math.min(z,v),Math.max(a,u),Math.max(b,v)],[Infinity,Infinity,-Infinity,-Infinity])}
for(const r of roadTris)r.b=bounds(r.p)
function near(points,rs=roadTris){
 const [x,z,a,b]=bounds(points);let gap=Infinity
 for(const r of rs){
  const [i,j,k,l]=r.b,dx=Math.max(i-a,x-k,0),dz=Math.max(j-b,z-l,0)
  if(dx*dx+dz*dz>=gap*gap)continue
  gap=Math.min(gap,painterGap(points,r.p))
  if(!gap)return gap
 }
 return gap
}
assert.equal(near([entrance],roadTris.filter(r=>r.id===road.id)),0)
function render(detailCells) {
 const mesh=new Mesh()
 const {parts,occluders}=emitPainterVoxels(mesh,actualCells,seed.entries,{detail:false,detailCells,widePalette:true,facadeStreet:true})
 const coord=j=>[Math.fround(mesh.v[j*11]),-Math.fround(mesh.v[j*11+2])]
 let clearance=Infinity
 const sums=new Map(),add=new Map(),unselected=createHash('sha256')
 for(const p of [...parts,...occluders]){
  if(!selected.has(p.cellId)){
   unselected.update(JSON.stringify([p.cellId,p.level,p.face,p.edge,p.accessory]))
   for(let i=p.start;i<p.end;i++){
    const j=mesh.i[i]*11
    unselected.update(Buffer.from(Float64Array.from(mesh.v.slice(j,j+11)).buffer))
   }
  }else{
   sums.set(p.cellId,(sums.get(p.cellId)??0)+(p.end-p.start)/3)
   if(p.accessory) add.set(p.cellId,(add.get(p.cellId)??0)+(p.end-p.start)/3)
   for(let i=p.start;i<p.end;i+=3) clearance=Math.min(clearance,near(mesh.i.slice(i,i+3).map(coord)))
  }
 }
 return {total:mesh.i.length/3,unselected:unselected.digest('hex'),sums:Object.fromEntries(sums),extra:Object.fromEntries(add),clearance}
}
test('Road 16 details change only three mapped cells and clear actual asphalt',()=>{
 const baseline=render(undefined),candidate=render(selected)
 assert.equal(baseline.unselected,candidate.unselected)
 assert.equal(Object.keys(candidate.extra).length,3,'all three mapped frontages must emit accessories')
 assert.ok(candidate.total>baseline.total)
 assert.ok(candidate.clearance>0.02)
})
