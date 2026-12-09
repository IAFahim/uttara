import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cityProfile} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {geometry,makeFeatures,swatch} from '../site/render-geometry.js'
import {buildPainterGrid,PAINTER_CENTER,PAINTER_ROAD_ANCHOR,PAINTER_SETBACK,painterGap} from '../site/painter-grid.js'

const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const cells=buildPainterGrid(world,model)
assert.ok(cells.length>=60,'The mapped block did not produce a usable grid')
assert.deepEqual(cells,buildPainterGrid(world,model))
assert.equal(new Set(cells.map(c=>c.blockId)).size,2)
assert.ok(cells.filter(c=>c.centroid[0]>1880).length>=30,'No evidence-backed eastern block')
const cornerMap=new Map()
for(const c of cells){
 assert.equal(c.corners.length,4)
 for(let i=0;i<4;i++){
  const a=c.corners[i],b=c.corners[(i+1)%4],n=Math.hypot(a[0]-b[0],a[1]-b[1])
  assert.ok(n>=8&&n<=12,'A cell is not roughly 8–12 m')
  if(cornerMap.has(c.cornerIds[i]))assert.deepEqual(a,cornerMap.get(c.cornerIds[i]))
  cornerMap.set(c.cornerIds[i],a)
 }
}
assert.equal(buildPainterGrid({...world,roads:world.roads.filter(r=>r.id!=='w24545831:266683337:266683486')},model).length,0)
const asphalt=swatch('asphalt'),roadTriangles=[]
for(const g of model.groups){
 if(g.layer!=='roads'||g.b[0]>1980||g.b[1]>185||g.b[2]<1775||g.b[3]<60)continue
 for(const o of g.features){
  if(o.b[0]>1980||o.b[1]>185||o.b[2]<1775||o.b[3]<60)continue
  const m=geometry({features:[o]},null,new Map()).main
  for(let i=0;i<m.i.length;i+=3){
   const ids=m.i.slice(i,i+3)
   if(!ids.every(j=>m.v[j*11+6]===asphalt))continue
   const p=ids.map(j=>[Math.fround(m.v[j*11]),-Math.fround(m.v[j*11+2])]),[a,b,c]=p
   if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-8)roadTriangles.push({p,id:o.id})
  }
 }
}
const nearest=(r)=>roadTriangles.reduce((best,t)=>{const gap=painterGap(r,t.p);return gap<best.gap?{gap,t}:best},{gap:Infinity,t:null})
assert.ok(roadTriangles.length>=8)
let minimum=Infinity
for(const c of cells){
 const {gap,t}=nearest(c.corners)
 assert.ok(t&&gap>=PAINTER_SETBACK,`Cell ${c.id} reaches asphalt ${t?.id}: ${gap}`)
 minimum=Math.min(minimum,gap)
}
const t=roadTriangles.find(q=>q.id==='w24545831:266683337:266683486')
assert.ok(t,'No true Road 6 witness')
assert.equal(nearest([PAINTER_ROAD_ANCHOR]).gap,0,'Street camera anchor is not on mapped asphalt')
const centre=k=>t.p.reduce((sum,p)=>sum+p[k]/3,0)
const planted=cells[0].corners.map((p)=>p.map((v,k)=>v+centre(k)-cells[0].centroid[k]))
assert.equal(nearest(planted).gap,0,'Moving the cell onto real asphalt did not trigger the same checker')
console.log(`Sector 3 [${PAINTER_CENTER}]: ${cells.length} stable cells, ${roadTriangles.length} real asphalt triangles, minimum ${minimum.toFixed(3)} m, planted contact rejected`)
