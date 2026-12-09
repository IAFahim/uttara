import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures,Mesh,swatch} from '../site/render-geometry.js'
import {cityProfile} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {emitConnectedBuilding} from '../site/connected-kit.js'

const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
const target=world.buildings.find(f=>f.id==='w351315313'),roadID='w24545831:266683337:266683486'
assert.ok(target&&world.roads.some(f=>f.id===roadID&&f.name==='Road 6'))
const kit=new Mesh()
assert.ok(emitConnectedBuilding(kit,target,world.metadata.regionalInputSha256))
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const asphalt=swatch('asphalt'),eps=1e-8
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const area=p=>Math.abs(p.slice(1,-1).reduce((s,a,i)=>s+cross(p[0],a,p[i+2]),0))*.5
const bounds=p=>[Math.min(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1])),Math.max(...p.map(a=>a[0])),Math.max(...p.map(a=>a[1]))]
const near=(a,b,r=0)=>a[0]<=b[2]+r&&a[2]>=b[0]-r&&a[1]<=b[3]+r&&a[3]>=b[1]-r
const zone=bounds(target.pts)
function triangles(mesh,paved=false){
 const result=[]
 for(let i=0;i<mesh.i.length;i+=3){
  const ids=mesh.i.slice(i,i+3)
  if(paved&&!ids.every(j=>mesh.v[j*11+6]===asphalt))continue
  const p=ids.map(j=>[Math.fround(mesh.v[j*11]),-Math.fround(mesh.v[j*11+2])])
  if(area(p)>eps)result.push({p,b:bounds(p)})
 }
 return result
}
const roads=[]
for(const g of model.groups){
 if(g.layer!=='roads'||!near(g.b,zone,140))continue
 for(const o of g.features){
  if(!near(o.b,zone,140))continue
  for(const t of triangles(geometry({features:[o]},null,new Map()).main,true)){
   if(near(t.b,zone,80))roads.push({...t,id:o.id})
  }
 }
}
assert.ok(roads.filter(t=>t.id===roadID).length>=2,'No measured Road 6 asphalt')
const building=triangles(kit)
assert.ok(building.length>100,'No projected kit geometry')
function overlap(a,b){
 let p=a.p
 const winding=Math.sign(cross(...b.p))
 for(let i=0;i<3&&p.length;i++){
  const u=b.p[i],v=b.p[(i+1)%3],next=[]
  for(let j=0;j<p.length;j++){
   const x=p[j],y=p[(j+1)%p.length],dx=winding*cross(u,v,x),dy=winding*cross(u,v,y)
   if(dx>=0)next.push(x)
   if((dx>=0)!==(dy>=0))next.push(x.map((n,k)=>n+(y[k]-n)*dx/(dx-dy)))
  }
  p=next
 }
 return p.length>=3?area(p):0
}
function pointGap(p,a,b){
 const x=b[0]-a[0],z=b[1]-a[1],s=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z)))
 return Math.hypot(p[0]-a[0]-s*x,p[1]-a[1]-s*z)
}
function gap(a,b){
 let best=Infinity
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  best=Math.min(best,pointGap(a.p[i],b.p[j],b.p[(j+1)%3]),pointGap(b.p[i],a.p[j],a.p[(j+1)%3]))
 }
 return best
}
function clear(parts){
 let best=Infinity,witness=null
 for(const b of roads)for(const a of parts){
  if(near(a.b,b.b)){
   const contact=overlap(a,b)
   assert.ok(contact<=eps,'Positive asphalt overlap on '+b.id+': '+contact+' m²')
  }
  if(!near(a.b,b.b,best))continue
  const distance=gap(a,b)
  if(distance<best){best=distance;witness=b}
 }
 return {best,witness}
}
const {best,witness}=clear(building)
assert.equal(witness?.id,roadID)
assert.ok(Number.isFinite(best)&&best>.1,'No real separation from asphalt')
const biggest=building.reduce((a,b)=>area(a.p)>=area(b.p)?a:b)
const centre=(p,k)=>p.reduce((a,t)=>a+t[k]/3,0)
const dx=centre(witness.p,0)-centre(biggest.p,0),dz=centre(witness.p,1)-centre(biggest.p,1)
const planted=building.map(({p})=>{const moved=p.map(([x,z])=>[x+dx,z+dz]);return {p:moved,b:bounds(moved)}})
assert.throws(()=>clear(planted),/Positive asphalt overlap on w24545831:/)
console.log('Connected kit / '+roads.length+' actual asphalt triangles: zero positive-area overlap, '+best.toFixed(6)+' m minimum projected clearance; planted moved shell rejected')
