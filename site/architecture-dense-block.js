import {game7N4Pin,hasGame7N4Pin} from './architecture-game-7-n4.js'
import {game6N3Id,game6N3Pin,game6N3Basis,game6N3UtilitiesClear} from './architecture-game-6-n3.js'
import {gameCutWall,gameFacadePins} from './game-footprints.js'
import {denseBlockPriority11_12Recovery} from './data/dense-block-priority-11-12-recovery.js'
import {priorityRecoveryPin,isPriorityRecoveryOutline,priorityRecoveryFits} from './architecture-priority-11-12-recovery.js'
import {denseBlockCentralNotch,centralNotchId,matchingNotchOutline,centralNotchFits,localNotchStripAreas} from './architecture-central-11-notch.js'
import {buildingMeasures,findRoad,geometry,polygonArea,swatch} from './render-geometry.js'
import {insetFront,writeInsetWall} from './architecture-inset-bd.js'
import {walkRoadSections} from './road-junctions.js'
import {denseBlock15_6} from './data/dense-block-15-6.js'
import {denseBlock15_5} from './data/dense-block-15-5.js'
import {denseBlock15_4} from './data/dense-block-15-4.js'
import {denseBlock16_4} from './data/dense-block-16-4.js'
import {denseBlock16_5} from './data/dense-block-16-5.js'
import {denseBlock5_9} from './data/dense-block-5-9.js'
import {denseBlock6_9} from './data/dense-block-6-9.js'
import {denseBlock4_9} from './data/dense-block-4-9.js'
import {denseBlock17_5} from './data/dense-block-17-5.js'
import {denseBlock5_8} from './data/dense-block-5-8.js'
import {denseBlock16_6} from './data/dense-block-16-6.js'
import {onegapSouth} from './data/onegap-south.js'
import {denseBlockWestOne} from './data/dense-block-west-one.js'
import {denseBlock6_8} from './data/dense-block-6-8.js'
import {denseBlockTwinSpans} from './data/dense-block-twin-spans.js'
import {denseBlock18_5} from './data/dense-block-18-5.js'
import {denseBlockCentralGaps} from './data/dense-block-central-gaps.js'
import {denseBlockNorthwestGaps} from './data/dense-block-northwest-gaps.js'
import {denseBlockNorthwestConnect} from './data/dense-block-northwest-connect.js'
import {denseBlockSwLowgaps} from './data/dense-block-sw-lowgaps.js'
import {denseBlockEastAffordable} from './data/dense-block-east-affordable.js'
import {denseBlockNorthwestClosure} from './data/dense-block-northwest-closure.js'
import {denseBlockEastExtended} from './data/dense-block-east-extended.js'
import {denseBlockSwCourtyards} from './data/dense-block-sw-courtyards.js'
import {denseBlockCentralStrip} from './data/dense-block-central-strip.js'
import {denseBlockNorthwestKernel} from './data/dense-block-northwest-kernel.js'
import {denseBlockFarEast} from './data/dense-block-far-east.js'
import {denseBlockSwPair} from './data/dense-block-sw-pair.js'
import {denseBlockCentralTwo} from './data/dense-block-central-two.js'
import {denseBlockSwCorners,southwestNotchPin,southwestNotchFits} from './data/dense-block-sw-corners.js'
import {denseBlock17_7} from './data/dense-block-17-7.js'
import {denseBlockLargestSouth} from './data/dense-block-largest-south.js'
import {denseBlock2N1} from './data/dense-block-2-n1.js'
import {denseBlock18_7} from './data/dense-block-18-7.js'
import {denseBlockPriority11_12West} from './data/dense-block-priority-11-12-west.js'
import {denseBlockM17M7} from './data/dense-block-m17-m7.js'
import {denseBlockPriority10_12} from './data/dense-block-priority-10-12.js'
import {denseBlockLargestSouthRest} from './data/dense-block-largest-south-rest.js'
import {denseBlockLargestSouthTail} from './data/dense-block-largest-south-tail.js'
import {denseBlockLargestSouthOdd,largestSouthOddPin,largestSouthOddFits} from './data/dense-block-largest-south-odd.js'
import {denseBlockPriority2M2} from './data/dense-block-priority-2m2.js'
import {denseBlock17_6} from './data/dense-block-17-6.js'
import {denseBlockLargestSouthPrecise} from './data/dense-block-largest-south-precise.js'
import {denseBlock4N1,block4N1OddPin,block4N1OddFits} from './data/dense-block-4-n1.js'
import {denseBlockPriority4_12Exact} from './data/dense-block-priority-4-12-exact.js'
import {priority4ExactPin,isPriority4ExactOutline,priority4ExactFits} from './architecture-priority-4-12-exact.js'
import {denseBlockPriority4_12} from './data/dense-block-priority-4-12.js'
import {denseBlock3N1} from './data/dense-block-3-n1.js'
import {denseBlockPriority11_12East} from './data/dense-block-priority-11-12-east.js'
import {denseBlockM11M13Followup} from './data/dense-block-m11-m13-followup.js'
import {denseBlockM11M13} from './data/dense-block-m11-m13.js'

const pins=new Map([...gameFacadePins,...denseBlockCentralNotch,...denseBlock15_6,...denseBlock15_5,...denseBlock15_4,...denseBlock16_4,...denseBlock16_5,...denseBlock5_9,...denseBlock6_9,...denseBlock4_9,...denseBlock17_5,...denseBlock5_8,...denseBlock16_6,...denseBlock18_5,...onegapSouth,...denseBlockWestOne,...denseBlock6_8,...denseBlockTwinSpans,...denseBlockCentralGaps,...denseBlockNorthwestGaps,...denseBlockNorthwestConnect,...denseBlockSwLowgaps,...denseBlockEastAffordable,...denseBlockNorthwestClosure,...denseBlockEastExtended,...denseBlockSwCourtyards,...denseBlockCentralStrip,...denseBlockNorthwestKernel,...denseBlockFarEast,...denseBlockSwPair,...denseBlockCentralTwo,...denseBlockSwCorners,...denseBlock17_7,...denseBlockLargestSouth,...denseBlock2N1,...denseBlock18_7,...denseBlockPriority11_12West,...denseBlockM17M7,...denseBlockPriority10_12,...denseBlockLargestSouthRest,...denseBlockLargestSouthTail,...denseBlockLargestSouthOdd,...denseBlockPriority2M2,...denseBlock17_6,...denseBlockLargestSouthPrecise,...denseBlock3N1,...denseBlock4N1,...denseBlockPriority4_12,...denseBlockPriority4_12Exact,...denseBlockPriority11_12East,...denseBlockM11M13,...denseBlockM11M13Followup,...denseBlockPriority11_12Recovery].map(r=>[r[0],r])),roadCache=new WeakMap(),partCaches=new WeakMap()
const concaveIds=new Set(['w593266850','w587696323','w587696333','w587696354','w593597488','w1443465044','w593589350','w593590553','w593328375','w593326851','w593327262'])
function exactConcavePin(o,opt){
 const id=o?.id,r=pins.get(id),count=id===centralNotchId?11:id==='w502043005'?10:concaveIds.has(id)?6:0
 return r&&(gameCutWall(o)||count&&matchingNotchOutline(o.rr,count,r[4]))?r:southwestNotchPin(o)||largestSouthOddPin(o)||priorityRecoveryPin(o)||block4N1OddPin(o)||priority4ExactPin(o)||game6N3Pin(o,opt)||game7N4Pin(o,opt)
}
export const hasDenseBlockEstimate=(id,gameOnly=false)=>pins.has(id)||gameOnly===true&&(id===game6N3Id||hasGame7N4Pin(id))
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
function overlap(r,rect){
 for(let k=0;k<4&&r.length;k++){
  const a=rect[k],b=rect[(k+1)%4],out=[]
  for(let i=0,j=r.length-1;i<r.length;j=i++){
   const v=r[j],w=r[i],f=cross(a,b,v),g=cross(a,b,w)
   if((f<0)!==(g<0)){const t=f/(f-g);out.push([v[0]+(w[0]-v[0])*t,v[1]+(w[1]-v[1])*t])}
   if(g>=0)out.push(w)
  }
  r=out
 }
 return r.length>=3&&Math.abs(polygonArea(r))>1e-7
}
function roads(q){
 let tris=roadCache.get(q);if(tris)return tris
 const m=geometry({features:[q]},null,new Map()).main;tris=[]
 for(let i=0;i<m.i.length;i+=3)tris.push(m.i.slice(i,i+3).map(j=>[m.v[j*11],-m.v[j*11+2]]))
 if(q.layer==='roads'&&!(q.f.tunnel&&q.f.tunnel!=='no')&&!(+q.f.layer<0)){
  for(const p of new Set([q.rr[0],q.profile?.points||q.streetPath||q.rr[0]])){
   let prev
   walkRoadSections(p,q.width+.36,(_,a,b)=>{if(prev)tris.push([prev[0],prev[1],b],[prev[0],b,a]);prev=[a,b]})
  }
 }
 roadCache.set(q,tris);return tris
}
function box(q){
 const c=Math.cos(q.yaw||0),s=Math.sin(q.yaw||0)
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[q.x+a*q.w*c/2+b*q.d*s/2,q.z-a*q.w*s/2+b*q.d*c/2])
}
const touches=(a,b,pad)=>a[0]<=b[2]+pad&&a[2]>=b[0]-pad&&a[1]<=b[3]+pad&&a[3]>=b[1]-pad
function parts(o,emit){
 let cache=partCaches.get(emit);if(!cache)partCaches.set(emit,cache=new WeakMap())
 if(!cache.has(o)){
  const p=[],collect=q=>p.push(q&&[q.x,q.z,q.y,q.w,q.h,q.d,q.yaw??0].every(Number.isFinite)&&q.w>0&&q.h>0&&q.d>0?box(q):null)
  emit(o,collect,true);emit(o,collect,false);cache.set(o,p)
 }
 return cache.get(o)
}
export {clear as denseWallCorridorClear}
function clear(model,o,rect,neighborParts){
 if(polygonArea(rect)<0)rect.reverse()
 const xs=rect.map(p=>p[0]),zs=rect.map(p=>p[1]),bb=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
 for(const g of model.groups){
  if(!['buildings','roads','water','channels'].includes(g.layer)||!touches(g.b,bb,75))continue
  for(const q of g.features){
   if(q===o||!touches(q.b,bb,q.layer==='roads'?70:q.layer==='channels'?16:q.layer==='buildings'?10:0))continue
   if(q.layer==='roads'||q.layer==='channels'){if(roads(q).some(r=>overlap(r,rect)))return false;continue}
   if(overlap(q.rr[0],rect))return false
   if(q.layer==='buildings'){
    if(parts(q,neighborParts).some(r=>!r||overlap(r,rect)))return false
   }
  }
 }
 return true
}
function eligible(o,opt){
 const f=o?.f,rr=o?.rr
 if(!Array.isArray(rr)||rr.length!==1||!Array.isArray(rr[0]))return false
 const p=rr[0]
 if(!opt||!opt.context||opt.priorParts!==0||typeof opt.neighborParts!=='function'||!f||f.id!==o.id||f.osmId!==o.id||f.type!=='yes'&&!game7N4Pin(o,opt)||f.height!==9.3||f.levels!=null||f.heightSource!=='type-estimate'||(p.length!==4&&!exactConcavePin(o,opt))||!p.every(v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite))||!Object.keys(f).every(k=>['id','osmId','type','height','heightSource','levels','pts'].includes(k))||opt.shops?.length||o.art?.reference||o.art?.photoPlaced||o.art?.retailBuilding)return false
 const s=Math.sign(polygonArea(p))
 return !!s&&(exactConcavePin(o,opt)||p.every((v,i)=>s*cross(v,p[(i+1)%4],p[(i+2)%4])>.03))
}
export function inspectDenseWall(model,o,opt,edge,t,window=null){
 const notch=exactConcavePin(o,opt)
 if(!model?.grid||!Array.isArray(model.groups)||!eligible(o,opt)||!Number.isInteger(edge)||edge<0||edge>=o.rr[0].length||(notch&&(edge!==notch[1]||t!==notch[2]||window!==null))||!Number.isFinite(t)||t<.1||t>.9)return null
 const p=o.rr[0],a=p[edge],b=p[(edge+1)%p.length],width=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/width,uz=(b[1]-a[1])/width,sign=Math.sign(polygonArea(p)),nx=uz*sign,nz=-ux*sign
 const u=width*t,x=a[0]+u*ux,z=a[1]+u*uz
 const half=window?.half??Math.min(1.48,width*.24,u-.38,width-u-.38),depth=window?.depth??.16
 if(!Number.isFinite(half+u+width)||half<.58||window&&(window.a!==a||window.b!==b||t!==.5))return null
 const point=(i,d)=>[x+i*ux+d*nx,z+i*uz+d*nz]
 const inner=[point(-half-.10,-depth-.045),point(half+.10,-depth-.045)]
 const cut=gameCutWall(o),wholeGame=game6N3Pin(o,opt)||game7N4Pin(o,opt)
 if(cut||wholeGame){
  const h=half+.28,d=depth+.045
  if(wholeGame&&!game6N3UtilitiesClear(opt.streetEvidence,[point(-h-.37,-.65),point(h+.37,-.65),point(h+.37,2.65),point(-h-.37,2.65)]))return null
  if(!localNotchStripAreas(p,edge,t,h,d,2.18)?.safe||
    !clear(model,o,[point(-h,-d),point(h,-d),point(h,2.18),point(-h,2.18)],opt.neighborParts))return null
 }
 else if(o.id===centralNotchId){if(!centralNotchFits(o,edge,t,half,depth))return null}
 else if(southwestNotchPin(o)){if(!southwestNotchFits(o,edge,t,half,depth))return null}
 else if(largestSouthOddPin(o)){if(!largestSouthOddFits(o,edge,t,half,depth))return null}
 else if(block4N1OddPin(o)){if(!block4N1OddFits(o,edge,t,half,depth))return null}
 else if(!inner.every(c=>p.every((v,i)=>sign*cross(v,p[(i+1)%p.length],c)>.018)))return null
 if(isPriority4ExactOutline(o.id)&&!priority4ExactFits(o,edge,t,half,depth))return null
 if(isPriorityRecoveryOutline(o.id)&&!priorityRecoveryFits(o,edge,t,half,depth))return null
 const rect=[...inner,point(half+.10,2),point(-half-.10,2)]
 if(!clear(model,o,rect,opt.neighborParts))return null
 if(window){
  const r=findRoad(model,x,z,{radius:38,paved:true,elevation:0}),f=r?.road?.f
  if(!r||r.road.id!==window.road||f.access==='no'||f.bridge&&f.bridge!=='no'||f.tunnel&&f.tunnel!=='no'||Number(f.layer)!==0)return null
  const s=1-(r.width/2+.55)/r.dist
  if(!(s>0))return null
  const d=[s*(r.x-x),s*(r.z-z)],l=point(-half-.10,.025),h=point(half+.10,.025)
  if(!clear(model,o,[l,h,[h[0]+d[0],h[1]+d[1]],[l[0]+d[0],l[1]+d[1]]],opt.neighborParts))return null
 }
 return {id:o.id,a,b,min:0,h:buildingMeasures(o).h,x,z,ux,uz,nx,nz,width,u,half,depth,edge,t,window,mode:'style-estimate',...(wholeGame?{basis:game6N3Basis}:{})}
}
export function denseBlockPlan(model,o,opt={}){
 const r=game6N3Pin(o,opt)||game7N4Pin(o,opt)||pins.get(o?.id)
 if(!r||!eligible(o,opt)||r[4]!==o.rr[0].flat().join(','))return null
 const win=r[3]?insetFront(model,o,opt):null
 if(r[3]&&!win)return null
 return inspectDenseWall(model,o,opt,r[1],r[2],win)
}
function masonry(mesh,s,material,kind,misc){
 const {a,b,u,width,nx,nz,ux,uz,x,z,half,depth,h}=s,band=half>1.02?2:1
 const l=-half,r=half,[lo,hi]=s.panel??[1.12,2.67],full=[[-u,0,0],[width-u,0,0],[width-u,h,0],[-u,h,0]]
 const hole=[[l,lo,0],[r,lo,0],[r,hi,0],[l,hi,0]]
 function face(p,want,mat,tag=0,extra=0){
  const v=p.map(([k,y,d])=>{const e=k===-u?a:k===width-u?b:null;return [(e?e[0]:x+k*ux)-d*nx,y,(e?e[1]:z+k*uz)-d*nz]})
  const A=v[1].map((k,i)=>k-v[0][i]),B=v[2].map((k,i)=>k-v[0][i])
  let n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]]
  if(n.reduce((v,k,i)=>v+k*want[i],0)<0){v.reverse();p.reverse();n=n.map(k=>-k)}
  const len=Math.hypot(...n);const ix=v.map((q,i)=>mesh.vert(...q,...n.map(n=>n/len),mat,p[i][0]+u,q[1],tag,extra))
  if(ix.length===4)mesh.quad(...ix);else mesh.i.push(...ix)
 }
 const of=[nx,0,nz],trim=swatch('concrete'),brick=swatch('brick')
 if(band===1)for(let j=0;j<4;j++)face([full[j],full[(j+1)%4],hole[(j+1)%4],hole[j]],of,material,kind,misc)
 else{
  for(const j of [1,3])face([full[j],full[(j+1)%4],hole[(j+1)%4],hole[j]],of,material,kind,misc)
  for(const [i,j,ye] of [[0,1,lo],[2,3,hi]]){
   const v=i===0?[-half,-.12,.12,half]:[half,.12,-.12,-half]
   face([full[i],full[j],hole[j]],of,material,kind,misc)
   for(let k=v.length-1;k>0;k--)face([full[i],[v[k],ye,0],[v[k-1],ye,0]],of,material,kind,misc)
  }
  face([[-.12,lo,0],[.12,lo,0],[.12,hi,0],[-.12,hi,0]],of,trim)
 }
 const aims=[[0,1,0],[-ux,0,-uz],[0,-1,0],[ux,0,uz]]
 for(const [a,b] of band===1?[[l,r]]:[[l,-.12],[.12,r]]){
  const F=[[a,lo,0],[b,lo,0],[b,hi,0],[a,hi,0]],B=F.map(([k,y],i)=>[k+(i===0||i===3?.05:-.05),y+(i<2?.042:-.042),depth])
  for(let i=0;i<4;i++){const j=(i+1)%4;face([F[i],F[j],B[j],B[i]],aims[i],i%2?swatch('plaster'):trim)}
  face(B,of,brick)
 }
 return band
}
export function denseBlockWalls(mesh,model,o,opt,onApplied){
 return denseBlockWallWithPlan(mesh,denseBlockPlan(model,o,opt),onApplied)
}
export function denseBlockWallWithPlan(mesh,s,onApplied){
 if(!s)return mesh
 const proxy=Object.create(mesh);let done=false
 proxy.wall=(a,b,lo,hi,mat,...rest)=>{
  if(done||s.a!==a||s.b!==b||lo!==s.min||hi!==s.h)return mesh.wall(a,b,lo,hi,mat,...rest)
  const begin=mesh.i.length,v0=mesh.v.length;done=true
  const openings=s.window?writeInsetWall(mesh,s.window,mat):0
  const panels=s.window?0:masonry(mesh,s,mat,rest[0]??0,rest[1]??0)
  if(s.window||s.uz*s.nx-s.ux*s.nz>0){
   const point=(i,p)=>Math.abs(mesh.v[i*11]-p[0])<1e-8&&Math.abs(mesh.v[i*11+1]-lo)<1e-8&&Math.abs(mesh.v[i*11+2]+p[1])<1e-8
   let direction=0,matches=0
   for(let i=begin;i<mesh.i.length;i+=3)for(let j=0;j<3;j++){
    const l=mesh.i[i+j],r=mesh.i[i+(j+1)%3]
    if(point(l,a)&&point(r,b)){direction++;matches++}
    if(point(l,b)&&point(r,a)){direction--;matches++}
   }
   if(matches!==1||Math.abs(direction)!==1){mesh.i.length=begin;mesh.v.length=v0;return mesh.wall(a,b,lo,hi,mat,...rest)}
   if(direction<0)for(let i=begin;i<mesh.i.length;i+=3)[mesh.i[i+1],mesh.i[i+2]]=[mesh.i[i+2],mesh.i[i+1]]
  }
  onApplied?.({id:s.id,mode:'style-estimate',basis:s.basis??'mapped-envelope-estimate',...(panels?{panels}:{}),openings,triangles:(mesh.i.length-begin)/3})
 }
 return proxy
}
