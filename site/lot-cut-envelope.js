import {innerParapet} from './roof-massing.js'
import {buildingMeasures,findRoad,hash,polygonArea,swatch} from './render-geometry.js'
import {cityInsetWalls,emitCityFacades} from './city-building.js'

const span=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const edge=(r,i)=>r[(i+r.length)%r.length]
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
function touches(a,b,c,d){
 return side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0&&
  [0,1].every(i=>Math.max(Math.min(a[i],b[i]),Math.min(c[i],d[i]))<=Math.min(Math.max(a[i],b[i]),Math.max(c[i],d[i])))
}
const simple=r=>r.every((a,i)=>r.every((b,j)=>j<=i+1||!i&&j===r.length-1||!touches(a,edge(r,i+1),b,edge(r,j+1))))
// Retain the existing 125 mm trim across small reflex turns introduced by the cut.
// Reject folded offsets instead of simplifying or growing the outer silhouette.
function cutDeck(r,sign){
 if(!sign||!simple(r))return
 const normals=r.map((p,i)=>{
  const q=edge(r,i+1),d=span(p,q)
  return d>.033?[sign*(p[1]-q[1])/d,sign*(q[0]-p[0])/d]:null
 })
 if(normals.includes(null))return
 const inner=r.map((p,i)=>{
  const a=edge(normals,i-1),b=normals[i],m=1+a[0]*b[0]+a[1]*b[1]
  return m>.55?[p[0]+.125*(a[0]+b[0])/m,p[1]+.125*(a[1]+b[1])/m]:null
 })
 if(inner.includes(null)||!simple(inner)||sign*polygonArea(inner)<12)return
 for(const [i,p] of inner.entries()){
  const q=edge(inner,i+1),a=r[i],b=edge(r,i+1)
  if((q[0]-p[0])*(b[0]-a[0])+(q[1]-p[1])*(b[1]-a[1])<.033*span(a,b))return
  if(r.some((v,j)=>touches(p,q,v,edge(r,j+1))||j!==i&&touches(a,p,v,inner[j])))return
 }
 return inner
}

// Test the recess and the clear path back to the lane in wall coordinates.
function clear(model,o,r,j,x,z,u,v,nx,nz,half,front){
 const local=([px,pz])=>[(px-x)*u+(pz-z)*v,(px-x)*nx+(pz-z)*nz]
 const reach=half+.12,box=[[-reach,-.26],[reach,-.26],[reach,front],[-reach,front]]
 const blocks=(p,q)=>Math.abs(p[0])<=reach&&p[1]>=-.26&&p[1]<=front||
  box.some((a,k)=>touches(a,edge(box,k+1),p,q))
 const own=r.map(local)
 if(own.some((p,k)=>j!==k&&blocks(p,edge(own,k+1))))return false
 const bound=front+reach+1
 for(let i=Math.floor((x-bound)/512);i<=Math.floor((x+bound)/512);i++)
  for(let k=Math.floor((z-bound)/512);k<=Math.floor((z+bound)/512);k++)
   for(const q of model.grid.get(i+','+k)??[]){
    if(q===o||q.layer!=='buildings'||q.b[0]>x+bound||q.b[2]<x-bound||q.b[1]>z+bound||q.b[3]<z-bound)continue
    const ring=q.rr[0].map(local)
    if(ring.some((p,l)=>blocks(p,edge(ring,l+1))))return false
    let inside=false
    for(const [l,a] of ring.entries()){
     const b=edge(ring,l+1)
     if((a[1]>0)!==(b[1]>0)&&a[0]-a[1]*(b[0]-a[0])/(b[1]-a[1])>0)inside=!inside
    }
    if(inside)return false
   }
 return true
}
function stair(model,o,r,sign){
 const src=o.rr[0]
 let best
 for(const [j,a] of r.entries()){
  const b=edge(r,j+1),length=span(a,b)
  if(length<2.15)continue
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
  if(src.some((p,i)=>Math.abs(side(p,edge(src,i+1),[x,z]))<.08*span(p,edge(src,i+1))))continue
  const u=(b[0]-a[0])/length,v=(b[1]-a[1])/length,nx=sign*v,nz=-sign*u
  const nearest=findRoad(model,x,z,{radius:16,paved:true,elevation:0,renderedPavement:true})
  if(!nearest||nearest.y>.2||nearest.road.f.access==='private'||!['residential','service','living_street','unclassified','tertiary','secondary','primary'].includes(nearest.road.f.highway))continue
  const front=(nearest.x-x)*nx+(nearest.z-z)*nz,half=Math.min(1.34,length*.36)
  if(front<nearest.width/2+.75||front<nearest.dist*.96||best&&length<=best.length||
     !clear(model,o,r,j,x,z,u,v,nx,nz,half,front))continue
  best={a,b,x,z,u,v,nx,nz,length,half,sign,road:nearest.road.id}
 }
 return best
}
function screen(mesh,s,mat,lo,hi,levels,id){
 const {a,b,x,z,u,v,nx,nz,length,half,sign}=s
 const at=(t,d=0)=>[x+t*u-d*nx,z+t*v-d*nz]
 const wall=(p,q,l,h,m)=>mesh.wall(p,q,l,h,m,0,0,sign)
 const brick=swatch(['brick','terracotta','rose','bluegray'][hash(id)%4]),trim=swatch('concrete'),shade=swatch('glass')
 const depth=.18,cols=half>1?3:2,step=2*half/cols,pitch=(hi-lo)/levels
 const slab=(p,q,t,direction)=>{
  const face=[at(p),at(q),at(q,depth),at(p,depth)]
  if(sign!==direction)face.reverse()
  mesh.quad(...face.map(([i,k])=>mesh.vert(i,t,k,0,direction,0,trim,i,k,0,0)))
 }
 const flank=(p,q)=>{
  const w=length/2-half
  if(w<1.1)return mesh.wall(p,q,lo,hi,mat,13,pitch,sign)
  // Fit complete shader bays to either side, never half a window across the reveal.
  const repeat=3.5*Math.max(1,Math.round(w/3.2))
  const post=([i,k],t,y)=>mesh.vert(i,y,k,nx,0,nz,mat,t,y,10,pitch)
  mesh.quad(post(p,0,lo),post(q,repeat,lo),post(q,repeat,hi),post(p,0,hi))
 }
 flank(a,at(-half));flank(at(half),b)
 // Share all masonry vertices around the openings. Long pier triangles beside
 // shorter jambs otherwise open subpixel seams at oblique street angles.
 const xs=[],ys=[]
 for(let c=0;c<cols;c++)xs.push(-half+step*(c+.18),-half+step*(c+.82))
 for(let i=0;i<levels;i++)ys.push(lo+(i+.27)*pitch,lo+(i+.75)*pitch)
 const point=(t,y)=>{
  const [px,pz]=at(t)
  return mesh.vert(px,y,pz,nx,0,nz,brick,t,y,0,0)
 }
 const grid=ys.map(y=>xs.map(t=>point(t,y)))
 const bl=point(-half,lo),br=point(half,lo),tl=point(-half,hi),tr=point(half,hi)
 const bottom=grid[0],top=grid.at(-1)
 mesh.i.push(bl,br,bottom.at(-1),br,tr,top.at(-1),tr,tl,top[0],tl,bl,bottom[0])
 for(let i=1;i<xs.length;i++)mesh.i.push(bl,bottom[i],bottom[i-1],tr,top[i-1],top[i])
 for(let j=1;j<ys.length;j++){
  const above=grid[j],below=grid[j-1]
  mesh.i.push(tl,below[0],above[0],br,above.at(-1),below.at(-1))
  for(let i=1;i<xs.length;i++){
   if(i%2===0||j%2===0){
    mesh.quad(below[i-1],below[i],above[i],above[i-1])
    continue
   }
   const l=xs[i-1],r=xs[i],sill=ys[j-1],lintel=ys[j]
   wall(at(l),at(l,depth),sill,lintel,trim)
   wall(at(r,depth),at(r),sill,lintel,trim)
   slab(l,r,sill,1);slab(l,r,lintel,-1)
   wall(at(l,depth),at(r,depth),sill,lintel,shade)
  }
 }
 return cols*levels
}

export function lotInsetWalls(model,shops,context=true,onApplied,targeted=true,gameOnly=false,evidence){
 const base=cityInsetWalls(model,shops,context,onApplied,targeted,gameOnly,evidence)
 return (mesh,o)=>{
  const prior=base(mesh,o),f=o.f,r=o.lotSetback?.rings[0]
  if(!r||!context||!targeted||typeof targeted==='function'&&!targeted(o.id)||prior!==mesh||o.lotSetback.fitFront||!o.art?.cityMassing||!o.art?.cityContext||
     o.source||o.art.reference||o.art.photoPlaced||f.type!=='yes'||f.heightSource!=='type-estimate'||f.heightReview||
     f.shop||f.name||f.amenity||f.office||f.leisure||f.tourism||f.landmark||f.part||shops.get(o.id)?.length||!innerParapet(o.rr[0])||innerParapet(r))return prior
  const {min,h,levels,floor}=buildingMeasures(o)
  if(min||levels<2||levels>6||!Number.isInteger(levels)||floor<2.6||floor>4)return prior
  const sign=Math.sign(polygonArea(r)),inner=cutDeck(r,sign)
  if(!inner||[true,false].some(detailed=>emitCityFacades(model,o,{context,detailed},()=>{}).parts))return prior
  const s=stair(model,o,r,sign),draw=Object.create(mesh)
  if(s)draw.wall=(a,b,lo,hi,mat,...rest)=>{
   if(a!==s.a||b!==s.b)return mesh.wall(a,b,lo,hi,mat,...rest)
   const start=mesh.i.length
   const openings=screen(mesh,s,mat,lo,hi,levels,o.id)
   onApplied?.({id:o.id,mode:'style-estimate',basis:'road-edge-stair-screen',openings,triangles:(mesh.i.length-start)/3,edge:r.indexOf(a),road:s.road})
  }
  draw.lotDeck=(hi,roof)=>{
   const deck=hi-Math.min(.64,Math.max(.28,(hi-min)*.054)),trim=swatch('concrete')
   mesh.face([inner],deck,roof,6)
   for(const [i,a] of r.entries()){
    const b=edge(r,i+1),p=inner[i],q=edge(inner,i+1)
    mesh.wall(p,q,deck,hi,trim,0,0,-sign)
    mesh.face([[a,b,q,p]],hi,trim,6)
   }
  }
  return draw
 }
}
