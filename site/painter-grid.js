import {cityProfile} from './city-building.js'
import {gameFootprintFor} from './game-footprints.js'
import {geometry,hash,makeFeatures} from './render-geometry.js'

export const PAINTER_BLOCK_ID='sector3:3570919436:266683337:266683486:3789469388'
export const PAINTER_CENTER=Object.freeze([1844.85,125.275])
export const PAINTER_ROAD_ANCHOR=Object.freeze([1879.5,126.05])
export const PAINTER_AERIAL_CENTER=Object.freeze([1878.2625,126.025])
export const PAINTER_SETBACK=1.5
const westCorners=[[1811.2,89.9],[1880.2,91.8],[1878.8,160.3],[1809.2,159.1]]
const westEdges=[
 ['w24565796:3570919436:266683337','3570919436','266683337','Road 5'],
 ['w24545831:266683337:266683486','266683337','266683486','Road 6'],
 ['w24565732:266683486:3789469388','266683486','3789469388','Road 7'],
 ['w24545234:9969606135:3789469388','3789469388','9969606135','Road 8'],
 ['w24545234:3570919436:9969606135','9969606135','3570919436','Road 8']
]
const eastBlock={
 id:'sector3:266683337:266683338:266683485:266683486',
 junctions:[[1880.2,91.8],[1944.8,93.6],[1943.3,161.4],[1878.8,160.3]],
 edges:[
  ['w24565796:266683337:266683338','266683337','266683338','Road 5'],
  ['w24545849:266683338:266683485','266683338','266683485','Road 4'],
  ['w24565732:266683485:9969606123','266683485','9969606123','Road 7'],
  ['w24565732:9969606123:266683486','9969606123','266683486','Road 7'],
  ['w24545831:266683337:266683486','266683486','266683337','Road 6']
 ],
 cornerIndices:[0,1,2,4]
}
const blocks=[{id:PAINTER_BLOCK_ID,junctions:westCorners,edges:westEdges,cornerIndices:[0,1,2,3]},eastBlock]
const side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const ext=r=>[Math.min(...r.map(a=>a[0])),Math.min(...r.map(a=>a[1])),Math.max(...r.map(a=>a[0])),Math.max(...r.map(a=>a[1]))]
const nearby=(a,b,d=0)=>a[0]<=b[2]+d&&a[2]>=b[0]-d&&a[1]<=b[3]+d&&a[3]>=b[1]-d
const equal=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1]
function roadLoop(byId,{junctions,edges,cornerIndices}){
 const loop=[],order=[]
 for(const [id,start,end,name] of edges){
  const r=byId.get(id)
  if(!r||r.name!==name||Number(r.layer??0)!==0||(r.bridge&&r.bridge!=='no')||(r.tunnel&&r.tunnel!=='no')||!Array.isArray(r.pts)||r.pts.length<2||!r.pts.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return null
  const a=String(r.startNode),b=String(r.endNode),p=a===start&&b===end?r.pts:a===end&&b===start?[...r.pts].reverse():null
  if(!p||(loop.length&&!equal(loop.at(-1),p[0])))return null
  order.push(p[0])
  loop.push(...(loop.length?p.slice(1):p))
 }
 return equal(loop[0],loop.at(-1))&&junctions.every((p,i)=>equal(p,order[cornerIndices[i]]))?loop.slice(0,-1):null
}
const edgesOf=r=>r.map((a,i)=>[a,r[(i+1)%r.length]])
function contains(r,p){
 let yes=false
 for(const [a,b] of edgesOf(r))if((a[1]>p[1])!==(b[1]>p[1])&&a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])>p[0])yes=!yes
 return yes
}
function pointGap(p,a,b){
 const x=b[0]-a[0],z=b[1]-a[1],l=x*x+z*z
 const t=l?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/l)):0
 return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z)
}
export function painterGap(a,b){
 if(a.some(p=>contains(b,p))||b.some(p=>contains(a,p)))return 0
 let best=Infinity
 for(const [p,q] of edgesOf(a))for(const [r,s] of edgesOf(b)){
  if(side(p,q,r)*side(p,q,s)<0&&side(r,s,p)*side(r,s,q)<0)return 0
  best=Math.min(best,pointGap(p,r,s),pointGap(q,r,s),pointGap(r,p,q),pointGap(s,p,q))
 }
 return best
}
function protection(model,zone){
 const result=[]
 for(const g of model.groups){
  if(!['roads','water','channels'].includes(g.layer)||!nearby(g.b,zone,100))continue
  for(const o of g.features){
   if(!nearby(o.b,zone,100))continue
   const mesh=geometry({features:[o]},null,new Map()).main
   for(let i=0;i<mesh.i.length;i+=3){
    const p=mesh.i.slice(i,i+3).map(j=>[Math.fround(mesh.v[j*11]),-Math.fround(mesh.v[j*11+2])]),b=ext(p)
    if(Math.abs(side(...p))>1e-8&&nearby(b,zone,PAINTER_SETBACK+.01))result.push({p,b,id:o.id})
   }
  }
 }
 return result
}
function patchCentre(q){
 const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 const split=length(q[0],q[2])<=length(q[1],q[3])?[[0,1,2],[0,2,3]]:[[1,2,3],[1,3,0]]
 const triangles=split.map(t=>t.map(i=>q[i])),areas=triangles.map(t=>Math.abs(side(...t)))
 return [0,1].map(k=>triangles.reduce((sum,t,i)=>sum+areas[i]*(t[0][k]+t[1][k]+t[2][k]),0)/(3*(areas[0]+areas[1])))
}
function lattice(id,junctions){
 const point=(u,v)=>mix(mix(junctions[0],junctions[1],u),mix(junctions[3],junctions[2],u),v)
 const jitter=(x,z,k)=>((hash(id+':'+x+':'+z+':'+k)%2001)/1000-1)*1.3
 const grid=Array.from({length:4},(_,z)=>Array.from({length:4},(_,x)=>{
  const p=point(.094+.812*x/3,.094+.812*z/3)
  return x&&z&&x<3&&z<3?p.map((v,k)=>v+jitter(x,z,k)):p
 }))
 const smooth=grid.map((row,z)=>row.map((p,x)=>x&&z&&x<3&&z<3?p.map((a,k)=>.78*a+.055*(grid[z-1][x][k]+grid[z+1][x][k]+row[x-1][k]+row[x+1][k])):p))
 return Array.from({length:7},(_,row)=>Array.from({length:7},(_,col)=>{
  const z=Math.min(2,row>>1),x=Math.min(2,col>>1),v=(row-2*z)*.5,u=(col-2*x)*.5
  return Object.freeze(u===.5&&v===.5?patchCentre([smooth[z][x],smooth[z][x+1],smooth[z+1][x+1],smooth[z+1][x]]):mix(mix(smooth[z][x],smooth[z][x+1],u),mix(smooth[z+1][x],smooth[z+1][x+1],u),v))
 }))
}
export function buildPainterGrid(world,model){
 if(!Array.isArray(world?.roads))return []
 const byId=new Map(world.roads.map(f=>[f.id,f])),loops=blocks.flatMap(p=>{const loop=roadLoop(byId,p);return loop?[{...p,loop}]:[]})
 if(!loops.length)return []
 model??=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
 const guards=protection(model,ext(loops.flatMap(p=>p.loop))),cells=[]
 for(const {id:blockId,junctions,edges,loop} of loops){
  if(edges.some(([id])=>!guards.some(t=>t.id===id)))continue
  const points=lattice(blockId,junctions)
  for(let row=0;row<6;row++)for(let col=0;col<6;col++){
   const vertices=[[col,row],[col+1,row],[col+1,row+1],[col,row+1]]
   const corners=vertices.map(([x,z])=>points[z][x]),box=ext(corners)
   if(!corners.every(p=>contains(loop,p)))continue
   if(guards.some(({p,b})=>nearby(box,b,PAINTER_SETBACK+.001)&&painterGap(corners,p)<=PAINTER_SETBACK+.001))continue
   const centroid=corners.reduce(([x,z],p)=>[x+p[0]*.25,z+p[1]*.25],[0,0])
   const frontEdges=Object.freeze([row===0,col===5,row===5,col===0].flatMap((front,i)=>front?[i]:[]))
   cells.push(Object.freeze({id:blockId+':'+row+':'+col,blockId,row,col,frontEdges,corners:Object.freeze(corners),cornerIds:Object.freeze(vertices.map(([x,z])=>blockId+':corner:'+z+':'+x)),centroid:Object.freeze(centroid)}))
  }
 }
 return cells
}
