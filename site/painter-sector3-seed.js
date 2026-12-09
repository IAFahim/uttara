import {buildingMeasures} from './render-geometry.js'
import {painterGap} from './painter-grid.js'
import {VOXEL_HEIGHT,VOXEL_MAX_LEVEL} from './painter-voxels.js'

const EPS=1e-7,CLEARANCE=.20,MIN_SOURCE=.998,MIN_CELL=.90,MAX_FIT_CELLS=4096
const cmp=(a,b)=>a<b?-1:a>b?1:0
const side=([x,z],[u,v],[a,b])=>(u-x)*(b-z)-(v-z)*(a-x)
const bounds=r=>r.reduce(([x,z,u,v],[a,b])=>[Math.min(x,a),Math.min(z,b),Math.max(u,a),Math.max(v,b)],[Infinity,Infinity,-Infinity,-Infinity])
const near=(a,b,d=0)=>a[0]<=b[2]+d&&a[1]<=b[3]+d&&b[0]<=a[2]+d&&b[1]<=a[3]+d
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const area=r=>{let x=0;for(let i=1;i+1<r.length;i++)x+=side(r[0],r[i],r[i+1]);return x/2}
function ring(p){
 if(!Array.isArray(p))return null
 const r=Array.isArray(p[0]?.[0])?p[0]:p
 if(r.length<3||!r.every(validPoint))return null
 const a=r[0],b=r.at(-1)
 return a[0]===b[0]&&a[1]===b[1]?r.slice(0,-1):r
}
function convex(r){
 if(!r||r.length<3||Math.abs(area(r))<EPS)return false
 const sign=Math.sign(area(r))
 for(let i=0;i<r.length;i++)for(const v of r)
  if(side(r[i],r[(i+1)%r.length],v)*sign<-EPS)return false
 return true
}
function overlap(subject,clip){
 const sign=Math.sign(area(clip))
 let p=subject
 for(let i=0;i<clip.length&&p.length;i++){
  const a=clip[i],b=clip[(i+1)%clip.length],q=[]
  let prev=p.at(-1),last=sign*side(a,b,prev)
  for(const point of p){
   const next=sign*side(a,b,point)
   if((last>=0)!==(next>=0)){
    const t=last/(last-next)
    q.push([prev[0]+t*(point[0]-prev[0]),prev[1]+t*(point[1]-prev[1])])
   }
   if(next>=0)q.push(point)
   prev=point;last=next
  }
  p=q
 }
 return Math.abs(area(p))
}
function classify(o,aligned){
 const f=o.source??o.f
 if(!/^[wr][1-9][0-9]*$/.test(f.osmId)||o.gameFootprintEstimate||o.art?.photoPlaced||f.name||f['name:en']||f['name:bn']||f.landmark||
  f.historic||f.amenity||f.minHeight||f.holes?.length||Array.isArray(f.pts?.[0]?.[0])&&f.pts.length!==1)return null
 const type=f.type
 if(!['residential','house','apartments','retail','shop','mall'].includes(type))return null
 const exactLevels=f.levels
 let levels,heightSource
 if(f.heightSource==='height'&&typeof f.height==='number'&&Number.isFinite(f.height)&&f.height>0){
  levels=Math.round(f.height/VOXEL_HEIGHT);heightSource='height'
  if(Math.abs(f.height-levels*VOXEL_HEIGHT)>.65)return null
  if(exactLevels!=null&&exactLevels!==levels)return null
 }else if(f.heightSource==='levels-estimate'&&Number.isInteger(exactLevels)&&exactLevels>0){
  levels=exactLevels;heightSource='levels'
 }else if(aligned&&f.heightSource==='type-estimate'){
  const current=buildingMeasures(o).h
  levels=Math.round(current/VOXEL_HEIGHT);heightSource='type-estimate'
  if(Math.abs(current-levels*VOXEL_HEIGHT)>.65)return null
 }else return null
 if(levels<1||levels>VOXEL_MAX_LEVEL+1)return null
 const swatch=type==='apartments'?'apartment':type==='mall'?'mall':type==='retail'||type==='shop'?'shop':'residence'
 return {levels,swatch,heightSource}
}
function across(p,row,d=CLEARANCE){
 return row.shapes.some(s=>near(p.b,s.b,d)&&painterGap(p.r,s.r)<=d)
}

export function planSector3MapSeed(model,cells,protectedBuildings=new Set()){
 const entries=[],replacedIds=new Set(),blockedCellIds=new Set(),sources=[]
 const coverage={mapped:0,eligible:0,replaced:0,retained:0,seedCells:0,blockedCells:0,capExceeded:false}
 if(!Array.isArray(cells)||!cells.length)return {entries,replacedIds,blockedCellIds,sources,coverage}
 if(cells.length>MAX_FIT_CELLS){
  for(const c of cells)if(typeof c?.id==='string')blockedCellIds.add(c.id)
  coverage.blockedCells=blockedCellIds.size;coverage.capExceeded=true
  return {entries,replacedIds,blockedCellIds,sources,coverage}
 }
 const safeCells=cells.flatMap(c=>Array.isArray(c?.corners)&&c.corners.length===4&&c.corners.every(validPoint)&&convex(c.corners)&&typeof c.id==='string'?[{id:c.id,mappedId:c.mappedId,r:c.corners,b:bounds(c.corners),area:Math.abs(area(c.corners))}]:[])
 if(!Array.isArray(model?.groups)||safeCells.length!==cells.length||new Set(safeCells.map(c=>c.id)).size!==cells.length){
  for(const c of cells)if(typeof c?.id==='string')blockedCellIds.add(c.id)
  coverage.blockedCells=blockedCellIds.size
  return {entries,replacedIds,blockedCellIds,sources,coverage}
 }
 safeCells.sort((a,b)=>cmp(a.id,b.id))
 const zone=bounds(safeCells.flatMap(c=>c.r)),rows=[],seen=new Set()
 for(const g of model?.groups??[]){
  if(g.layer!=='buildings'||!near(g.b,zone,30))continue
  for(const o of g.features){
   if(!near(o.b,zone,30))continue
   const source=ring((o.source??o.f).pts)
   const rings=[source,o.rr?.[0]].filter(Boolean),shapes=rings.map(r=>({r,b:bounds(r)}))
   if(!shapes.length||!shapes.some(s=>near(s.b,zone,CLEARANCE)))continue
   const hit=safeCells.filter(c=>across(c,{shapes}))
   if(!hit.length)continue
   if(seen.has(o.id)){
    for(const c of safeCells)blockedCellIds.add(c.id)
    coverage.blockedCells=blockedCellIds.size
    return {entries,replacedIds,blockedCellIds,sources,coverage}
   }
   seen.add(o.id)
   rows.push({id:o.id,source,shapes,hit,fit:protectedBuildings.has(o.id)?null:classify(o,hit.some(c=>c.mappedId===o.id)),o})
  }
 }
 rows.sort((a,b)=>cmp(a.id,b.id))
 coverage.mapped=rows.length
 const proposals=[]
 for(const row of rows){
  if(!row.fit||!convex(row.source))continue
  coverage.eligible++
  const a=Math.abs(area(row.source)), sourceBounds=bounds(row.source),tiles=[]
  let covered=0
  for(const c of row.hit){
   if(c.mappedId!=null&&c.mappedId!==row.id||!near(c.b,sourceBounds))continue
   const share=overlap(row.source,c.r)
   if(share/c.area<MIN_CELL)continue
   tiles.push(c);covered+=share
  }
  if(!tiles.length||covered/a<MIN_SOURCE||covered/a>1+1e-6)continue
  if(tiles.some((c,i)=>tiles.slice(0,i).some(t=>near(t.b,c.b)&&overlap(t.r,c.r)>EPS)))continue
  const rendered=row.o.rr?.[0]
  if(!convex(rendered))continue
  const renderArea=Math.abs(area(rendered))
  const renderCover=tiles.reduce((sum,c)=>sum+overlap(rendered,c.r),0)/renderArea
  if(renderCover<MIN_SOURCE||renderCover>1+1e-6)continue
  proposals.push({row,tiles,sourceCoverage:covered/a})
  replacedIds.add(row.id)
 }
 const colliding=new Set()
 for(let i=0;i<proposals.length;i++)for(let j=0;j<i;j++){
  const a=proposals[i],b=proposals[j]
  if(a.tiles.some(c=>b.tiles.some(t=>near(t.b,c.b)&&overlap(t.r,c.r)>EPS))){
   colliding.add(a.row.id);colliding.add(b.row.id)
  }
 }
 for(const id of colliding)replacedIds.delete(id)
 let changed=true
 while(changed){
  changed=false
  const retained=rows.filter(r=>!replacedIds.has(r.id))
  for(const p of proposals)if(replacedIds.has(p.row.id)&&p.tiles.some(c=>retained.some(r=>across(c,r)))){
   replacedIds.delete(p.row.id);changed=true
  }
 }
 for(const row of rows)if(!replacedIds.has(row.id))for(const c of row.hit)blockedCellIds.add(c.id)
 for(const {row,tiles,sourceCoverage} of proposals){
  if(!replacedIds.has(row.id))continue
  const {levels,swatch,heightSource}=row.fit,cellIds=tiles.map(c=>c.id)
  sources.push({buildingId:row.id,levels,heightSource,sourceCoverage,cellIds})
  for(const cellId of cellIds)for(let level=0;level<levels;level++)entries.push({cellId,level,swatch})
  coverage.seedCells+=cellIds.length
 }
 entries.sort((a,b)=>cmp(a.cellId,b.cellId)||a.level-b.level)
 coverage.replaced=replacedIds.size
 coverage.retained=coverage.mapped-coverage.replaced
 coverage.blockedCells=blockedCellIds.size
 return {entries,replacedIds,blockedCellIds,sources,coverage}
}
