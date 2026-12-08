import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {makeFeatures,findRoad,polygonArea,facadeClearance} from '../site/render-geometry.js'
import {cityProfile} from '../site/city-building.js'
import {walkRoadSections} from '../site/road-junctions.js'

const raw=readFileSync(new URL('../site/data/world.json',import.meta.url))
assert.equal(createHash('sha256').update(raw).digest('hex'),'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc')
const model=makeFeatures(JSON.parse(raw),cityProfile),sources=model.groups.flatMap(g=>g.features),eps=1e-8
const roadId='w1387959664:12848432164:12848432163'
const round=(n,d=3)=>+n.toFixed(d)
function area(p){
 if(!p.length)return 0
 return Math.abs(polygonArea(p.map(q=>[q[0]-p[0][0],q[1]-p[0][1]])))
}
function cut(p,signed){
 const out=[]
 for(let j=0,j0=p.length-1;j<p.length;j0=j++){
  const a=p[j0],b=p[j],u=signed(a),v=signed(b)
  if((u<0)!==(v<0)){
   const t=u/(u-v)
   out.push(a.map((x,i)=>x+(b[i]-x)*t))
  }
  if(v>=0)out.push(b)
 }return out
}
function clipBox(r,a,b,c,d){
 return area(cut(cut(cut(cut(r,p=>p[0]-a),p=>p[1]-b),p=>c-p[0]),p=>d-p[1]))
}
function net(r,fn){return fn(r[0])-r.slice(1).reduce((sum,p)=>sum+fn(p),0)}
function againstTriangle(p,a,b,c){
 const sign=Math.sign(polygonArea([a,b,c]))
 if(!sign)return 0
 for(const [q,r] of [[a,b],[b,c],[c,a]])p=cut(p,n=>sign*((r[0]-q[0])*(n[1]-q[1])-(r[1]-q[1])*(n[0]-q[0])))
 return area(p)
}
function roadRibbons(road,pad,visit){
 for(const path of new Set([road.rr[0],road.profile?.points||road.streetPath||road.rr[0]])){
  let prev
  walkRoadSections(path,road.width+pad,(_,a,b)=>{
   if(prev){visit([prev[0],prev[1],b]);visit([prev[0],b,a])}
   prev=[a,b]
  })
 }
 for(const p of road.streetCorners??[])for(let j=1;j+1<p.length;j++)visit([p[0],p[j],p[j+1]])
}
function overlapsCells(o){
 const [x,z,u,v]=o.b,out=[]
 for(let i=Math.floor(x/256);i<=Math.floor(u/256);i++)for(let j=Math.floor(z/256);j<=Math.floor(v/256);j++){
  const s=net(o.rr,p=>clipBox(p,i*256,j*256,(i+1)*256,(j+1)*256))
  if(s>eps)out.push([i,j,round(s)])
 }return out
}
function band(id,edge,t,width,depth){
 const o=model.registry.get('buildings:'+id)
 assert.equal(o.f.type,'yes');assert.equal(o.f.name,undefined);assert.equal(o.f.heightSource,'type-estimate')
 const p=o.rr[0],a=p[edge],b=p[(edge+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),sign=Math.sign(polygonArea(p))
 const nx=sign*dz/len,nz=-sign*dx/len,x=a[0]+t*dx,z=a[1]+t*dz,side=width*.5+.08
 assert.ok(Math.min(t,1-t)*len>side)
 const local=([a,b])=>[(a-x)*nz-(b-z)*nx,(a-x)*nx+(b-z)*nz]
 const closest=[-width*.5,0,width*.5].map(u=>{
  const px=x+nz*u,pz=z-nx*u,r=findRoad(model,px,pz,{radius:26,elevation:0,paved:true})
  assert.equal(r.road.id,roadId);assert.equal(r.road.f.highway,'residential');assert.equal(r.road.f.surface,'asphalt')
  assert.equal(r.road.f.widthSource,'lanes-estimate');assert.equal(r.width,6.4);assert.ok(!r.road.f.layer&&!r.road.f.bridge)
  assert.ok((r.x-px)*nx+(r.z-pz)*nz>.75*r.dist)
  return r.dist
 })
 const frontSetback=closest[1]-3.2,safeDepth=depth+.03
 let minimumBandRoadGap=Infinity
 assert.ok(facadeClearance(model,o,x,z,nx,nz,width,depth)>=depth-.00001)
 for(const f of sources){
  const [a,b,c,d]=f.b
  if(f.layer==='buildings'||f.layer==='water'){
   const reach=side+frontSetback+1
   if(x+reach<a||x-reach>c||z+reach<b||z-reach>d)continue
   assert.ok(net(f.rr,p=>clipBox(p.map(local),-side,.0005,side,Math.max(safeDepth,frontSetback)))<=eps,id+': overlap '+f.id)
  }
  if(f.layer==='roads'&&!(f.f.tunnel&&f.f.tunnel!=='no')&&+f.f.layer>=0){
   const reach=(f.width+.36)*.5/.52+side+safeDepth+3
   if(x+reach<a||x-reach>c||z+reach<b||z-reach>d)continue
   roadRibbons(f,.36,p=>assert.ok(clipBox(p.map(local),-side,.0005,side,safeDepth)<=eps,id+': road ribbon overlap '+f.id))
   const pointLine=(u,v,a,b)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],n=dx*dx+dy*dy,t=n?Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dy)/n)):0
    return Math.hypot(u-a[0]-t*dx,v-a[1]-t*dy)
   }
   const pointBand=p=>Math.hypot(Math.max(Math.abs(p[0])-side,0),Math.max(-p[1],p[1]-safeDepth,0))
   const segmentBand=(a,b)=>{
    const p=[a,b]
    if(cut(cut(cut(cut(p,q=>q[0]+side),q=>side-q[0]),q=>q[1]),q=>safeDepth-q[1]).length)return 0
    return Math.min(pointBand(a),pointBand(b),...[-side,side].flatMap(x=>[0,safeDepth].map(y=>pointLine(x,y,a,b))))
   }
   for(const path of new Set([f.rr[0],f.profile?.points||f.streetPath||f.rr[0]]))
    for(let j=1;j<path.length;j++){
     const gap=segmentBand(local(path[j-1]),local(path[j]))-f.width*.5
     minimumBandRoadGap=Math.min(minimumBandRoadGap,gap)
     assert.ok(gap>.18,id+': nominal road band '+f.id+' margin '+gap)
    }
  }
 }
 return {id,edge,fraction:t,width,maximumProjection:depth,centre: [round(x),round(z)],roadId,threeCentrelineDistances:closest.map(d=>round(d)),minimumNominalRoadGap:round(Math.min(...closest)-3.2),minimumTestedBandGap:round(minimumBandRoadGap),passesOriginalRoadAllowance:Math.min(...closest)-3.2-.86>=depth,footprintCells:overlapsCells(o)}
}

const large=band('w988076683',0,.5,3.3,.37),tight=band('w988076685',3,.25,2.8,.09)
assert.ok(large.passesOriginalRoadAllowance);assert.ok(!tight.passesOriginalRoadAllowance)
assert.deepEqual(large.threeCentrelineDistances,[9.005,8.935,8.865])
assert.deepEqual(tight.threeCentrelineDistances,[3.54,3.557,3.573])
assert.deepEqual([large.minimumTestedBandGap,tight.minimumTestedBandGap],[5.262,.219])
assert.deepEqual(large.footprintCells,[[-10,-4,1508.969],[-9,-4,643.541]])
assert.deepEqual(tight.footprintCells,[[-10,-4,95.4]])
const blank=model.registry.get('buildings:w1127331091'),conflict=model.registry.get('roads:w502023494:4926248362:2398679989')
assert.equal(conflict.f.widthSource,'class-estimate')
assert.equal(conflict.width,5.5)
const e=blank.rr[0],east=e[3].map((p,k)=>(p+e[0][k])*.5),near=findRoad(model,...east,{radius:24,elevation:0,paved:true})
assert.equal(near.road.id,conflict.id);assert.ok(near.dist<conflict.width*.5)
let pavementOverlap=0
const onlyRender={...conflict,rr:[conflict.profile?.points||conflict.streetPath||conflict.rr[0]]}
roadRibbons(onlyRender,0,p=>pavementOverlap+=net(blank.rr,r=>againstTriangle(r,...p)))
assert.equal(round(pavementOverlap),122.414)
assert.deepEqual(overlapsCells(blank),[[-8,4,828.696],[-8,5,1463.4],[-7,4,493.639],[-7,5,1356.726]])
console.log(JSON.stringify({cell:[-10,-4],status:'BLOCKED: second witness does not pass existing set-back',buildingCandidates:[large,tight]},null,2))
console.log(JSON.stringify({cell:[-8,4],status:'BLOCKED: mapped road/footprint disagreement and no verified as-built identity',building:blank.id,footprintCells:overlapsCells(blank),road:conflict.id,roadWidthSource:conflict.f.widthSource,eastWallCentrelineDistance:round(near.dist),overlappingRibbonTriangleArea:round(pavementOverlap)},null,2))
