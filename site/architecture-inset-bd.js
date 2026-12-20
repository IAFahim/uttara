import {buildingMeasures,findRoad,polygonArea,swatch} from './render-geometry.js'
import {insetStatic64} from './data/inset-static-64.js'
import {insetStatic192} from './data/inset-static-192.js'

const pilotIds=new Set(['w587809868','w593240078','w593250932','w593250933','w593266879','w445344789','w1450322932','w1127330969','w1127330973','w986663086','w989168128','w1039988272','w988076685'])
const staticIds=new Set(insetStatic64),extendedIds=new Set(insetStatic192)
export const hasInsetPilot=id=>pilotIds.has(id)
export const hasInsetV13=id=>pilotIds.has(id)||staticIds.has(id)
export const hasInsetBuilding=id=>hasInsetV13(id)||extendedIds.has(id)
const residential=/^(?:yes|house|residential|apartments|terrace|detached|semidetached_house|bungalow)$/
const street=/^(?:primary|secondary|tertiary|unclassified|residential|service|living_street|pedestrian)(?:_link)?$/
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
function separated(a,b){
 for(const ring of [a,b])for(let i=0;i<ring.length;i++){
  const p=ring[i],q=ring[(i+1)%ring.length],dx=q[0]-p[0],dz=q[1]-p[1]
  let l=Infinity,r=-Infinity,s=Infinity,t=-Infinity
  for(const v of a){const k=dx*(v[1]-p[1])-dz*(v[0]-p[0]);l=Math.min(l,k);r=Math.max(r,k)}
  for(const v of b){const k=dx*(v[1]-p[1])-dz*(v[0]-p[0]);s=Math.min(s,k);t=Math.max(t,k)}
  if(r<s-.005||t<l-.005)return true
 }
 return false
}
function corridorIsClear(model,o,c,separate,onBlocked){
 const xs=c.map(p=>p[0]),zs=c.map(p=>p[1]),pad=separate ? .005 : 0
 const l=Math.min(...xs)-pad,b=Math.min(...zs)-pad,r=Math.max(...xs)+pad,t=Math.max(...zs)+pad,seen=new Set()
 for(let i=Math.floor(l/512);i<=Math.floor(r/512);i++)for(let j=Math.floor(b/512);j<=Math.floor(t/512);j++)
  for(const n of model.grid.get(i+','+j)||[]){
   if(n===o||n.layer!=='buildings'||seen.has(n)||n.b[0]>r||n.b[2]<l||n.b[1]>t||n.b[3]<b)continue
   seen.add(n)
   if(!(separate||separated)(c,n.rr[0])){
    onBlocked?.(c,n.rr[0])
    return false
   }
  }
 return true
}
function containsInsetStrip(ring,edge,at,half,depth){
 const strip=[at(-half-.025,-.025),at(half+.025,-.025),at(half+.025,depth+.025),at(-half-.025,depth+.025)]
 return ring.every((a,i)=>i===edge||separated(strip,[a,ring[(i+1)%ring.length]]))
}

const eligibleStreet=(o,y)=>Math.abs(y)<=.60&&street.test(o.f.highway)&&o.f.access!=='private'

export function insetFront(model,o,{context=false,priorParts,shops,irregular=false,eligibleRoads=false,separate,onBlocked,yard=false,minArea=12,maxArea=465,maxYardVertices=12}={}){
 const f=o?.f,p=o?.rr?.[0]
 if(!context||priorParts!==0||!model?.grid||!f||!residential.test(f.type)||!(/^w\d+$/.test(o.id)&&o.rr.length===1||yard&&separate&&f.type==='yes'&&/^r\d+$/.test(o.id)&&o.rr.length>1)||p.length<3||p.length>(yard?maxYardVertices:12)||
     f.name||f.amenity||f.office||f.leisure||f.tourism||f.shop||f.man_made||f.part||f['building:part']||f.landmark||f.heightReview||
     o.art?.photoPlaced||o.art?.reference||o.art?.retailBuilding||shops?.length||o.area<minArea||o.area>maxArea)return null
 const {min,h,levels}=buildingMeasures(o),H=h-min
 if(min>.4||H<2.65||H>26||levels<1||levels>5||H/levels<2.2||H/levels>4.7)return null
 const sign=Math.sign(polygonArea(p))
 if(!sign)return null
 const convex=p.every((a,i)=>p.every((v,j)=>j===i||j===(i+1)%p.length||sign*cross(a,p[(i+1)%p.length],v)>.008))
 if(!convex&&!irregular)return null
 let best=null,fallback=null
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz)
  const narrow=yard==='narrow'||yard==='quarter'||yard==='gap'
  if((yard==='long'||yard==='multi') ? width<=28||width>45 : width<(narrow?1.95:2.1)||width>28)continue
  const ux=dx/width,uz=dz/width,nx=sign*uz,nz=-sign*ux,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
  const half=narrow?.37:Math.min(width*.31,1.17),depth=clamp(width*.055,.13,.22)
  const at=(u,d)=>[x+u*ux-d*nx,z+u*uz-d*nz]
  const inner=[at(-half,depth+.035),at(half,depth+.035)]
  if(yard){
   if(width<(narrow?1.95:2.6))continue
   const span=width*.5-half-.65
   const count=Math.ceil(span/.55)
   const bands=[]; const n=2*Math.floor((width-.5)/9)+1;
   const offsets=yard==='multi'?Array.from({length:n},(_,i)=>(i-(n-1)/2)*width/n):yard==='narrow'?(span>=.3?[0,-span,span]:[0]):yard==='quarter'?(span>=.6?[-span*.5,span*.5]:[]):yard==='gap'?(count>1?Array.from({length:2*count-1},(_,i)=>(i-count+1)*span/count).filter(v=>Math.abs(v)>.05&&Math.abs(Math.abs(v)-span*.5)>.05):[]):yard==='offset'?(span>=.3?[-span,span]:[]):[0]
   for(const offset of offsets){
    const shifted=(u,d)=>at(u+offset,d)
    if(!containsInsetStrip(p,i,shifted,half,depth+.035))continue
    if(o.rr.length>1){
     const strip=[shifted(-half-.25,-.025),shifted(half+.25,-.025),shifted(half+.25,depth+.065),shifted(-half-.25,depth+.065)]
     if(o.rr.slice(1).some(hole=>!separate(strip,hole)))continue
    }
    for(const clear of yard==='long'||yard==='multi'?[8]:[8,4.5]){
     const c=[shifted(-half-.24,-.02),shifted(half+.24,-.02),shifted(half+.24,-clear),shifted(-half-.24,-clear)]
     if(!p.every((q,k)=>separated(c,[q,p[(k+1)%p.length]])))continue
     c[0]=shifted(-half-.24,depth+.025);c[1]=shifted(half+.24,depth+.025)
     if(!corridorIsClear(model,o,c,separate))continue
     const score=Math.abs(width-5)*.09-clear,cx=x+offset*ux,cz=z+offset*uz
     const bay={id:o.id,edge:i,a,b,min,h,width,half,depth,ux,uz,nx,nz,x:cx,z:cz,offset,levels:clamp(Math.round(levels),1,5),score,clear,mode:'style-estimate',exposure:'yard'};
     if(yard==='multi')bands.push(bay); else if(!best||score<best.score-1e-9||Math.abs(score-best.score)<=1e-9&&(cx<best.x||cx===best.x&&cz<best.z)) best=bay
     break
    }
   }
   if(yard==='multi'&&bands.length>=3){const covered=2*half*bands.length/width, span=(bands.at(-1).offset-bands[0].offset+2*half)/width;if(covered>=.25&&span>=.55&&(!best||covered>best.covered+1e-9||Math.abs(covered-best.covered)<1e-9&&span>best.span)){const center=bands.reduce((l,r)=>Math.abs(l.offset)<Math.abs(r.offset)?l:r);best={...center,covered,span,bands};}}
   continue
  }
  const options={radius:38,paved:true,elevation:0}
  let road=findRoad(model,x,z,options)
  if(!road)continue
  const useFallback=!eligibleStreet(road.road,road.y)
  if(useFallback){
   if(!eligibleRoads||best)continue
   road=findRoad(model,x,z,{...options,accept:eligibleStreet})
   if(!road)continue
  }
  const rx=road.x-x,rz=road.z-z,front=rx*nx+rz*nz
  if(front<road.width*.5+.10||front<.55*road.dist)continue
  if(convex?!inner.every(v=>p.every((q,k)=>sign*cross(q,p[(k+1)%p.length],v)>.012)):!containsInsetStrip(p,i,at,half,depth+.035))continue
  const rdx=rx/road.dist,rdz=rz/road.dist,stop=road.dist-road.width*.5
  const left=at(-half-.09,-.02),right=at(half+.09,-.02)
  const corridor=[inner[0],inner[1],right,[right[0]+rdx*stop,right[1]+rdz*stop],[left[0]+rdx*stop,left[1]+rdz*stop],left]
  if(o.area>465&&!convex&&!p.every((q,k)=>separated(corridor.slice(2),[q,p[(k+1)%p.length]])))continue
  if(!corridorIsClear(model,o,corridor,separate,onBlocked))continue
  const score=road.dist*.16+Math.abs(width-6)*.09+(1-front/road.dist)*2
  const current=useFallback?fallback:best
  if(!current||score<current.score-1e-9||Math.abs(score-current.score)<=1e-9&&(x<current.x||x===current.x&&z<current.z)){
   const plan={id:o.id,edge:i,a,b,min,h,width,half,depth,ux,uz,nx,nz,x,z,levels:clamp(Math.round(levels),1,5),score,road:road.road.id,mode:'style-estimate'}
   if(useFallback)fallback=plan
   else best=plan
  }
 }
 return best??fallback
}

export function writeInsetWall(mesh,s,material){
 if(!s||typeof mesh?.vert!=='function'||!Array.isArray(mesh.i))return 0
 const {min:lo,h:hi,half,depth,ux,uz,nx,nz,x,z,width,levels}=s
 const glass=swatch('glass'),trim=swatch('concrete'),jamb=swatch('brick')
 const depthAt=(u,y,d)=>[x+u*ux-d*nx,y,z+u*uz-d*nz]
 const point=(u,v,d)=>[u,v,d]
 function face(points,normal,mat){
  const pos=points.map(v=>depthAt(...v)),[a,b,c]=pos,ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2]
  let n=[az*by-ay*bz,ax*bz-az*bx,ay*bx-ax*by]
  if(n[0]*normal[0]+n[1]*normal[1]+n[2]*normal[2]<0){pos.reverse();points=[...points].reverse();n=n.map(k=>-k)}
  const m=Math.hypot(...n);if(m<1e-10)throw Error('Invalid inset patch')
  const ix=pos.map((v,i)=>mesh.vert(...v,n[0]/m,n[1]/m,n[2]/m,mat,points[i][0],points[i][1],0,0))
  if(ix.length===4)mesh.quad(...ix);else mesh.i.push(...ix)
 }
 const of=[nx,0,nz],l=-half,r=half,halfW=width/2,d=depth,rows=[],pitch=(hi-lo)/levels
 for(let i=0;i<levels;i++){
  const bottom=lo+pitch*(i+.28),top=lo+pitch*(i+.73)
  rows.push(bottom,top)
  const l0=point(l,bottom,0),r0=point(r,bottom,0),l1=point(l,top,0),r1=point(r,top,0),splay=.042
  const bl=point(l+splay,bottom+splay,d),br=point(r-splay,bottom+splay,d),tl=point(l+splay,top-splay,d),tr=point(r-splay,top-splay,d)
  face([l0,r0,br,bl],[0,1,0],trim);face([l1,tl,tr,r1],[0,-1,0],trim)
  face([l0,bl,tl,l1],[ux,0,uz],jamb);face([r0,r1,tr,br],[-ux,0,-uz],jamb);face([bl,br,tr,tl],of,glass)
  if(i)face([point(l,rows[i*2-1],0),point(r,rows[i*2-1],0),r0,l0],of,material)
 }
 const first=rows[0],last=rows.at(-1),wallL=-halfW-(s.offset||0),wallR=halfW-(s.offset||0)
 face([point(wallL,lo,0),point(wallR,lo,0),point(r,first,0),point(l,first,0)],of,material)
 face([point(l,last,0),point(r,last,0),point(wallR,hi,0),point(wallL,hi,0)],of,material)
 for(const side of [-1,1]){
  const u=half*side,outer=side<0?wallL:wallR,p0=point(outer,lo,0)
  for(let i=1;i<rows.length;i++)face([p0,point(u,rows[i-1],0),point(u,rows[i],0)],of,material)
  face([p0,point(u,last,0),point(outer,hi,0)],of,material)
 }
 return levels
}

export function insetMesh(mesh,plan,onApplied){
 if(!plan)return mesh
 const target=Object.create(mesh)
 target.wall=(a,b,lo,hi,mat,...rest)=>{
  if(a===plan.a&&b===plan.b&&lo===plan.min&&hi===plan.h){const start=mesh.i.length; let n=0; if(plan.bands){const v=plan.bands;for(let i=0;i<v.length;i++){const p=v[i],lo=i?(v[i-1].offset+p.offset)/2:-p.width/2,hi=i===v.length-1?p.width/2:(p.offset+v[i+1].offset)/2; if(!(hi-lo>2*p.half&&p.offset-lo>p.half&&hi-p.offset>p.half))throw Error('Unsealed bay interval'); n+=writeInsetWall(mesh,{...p,width:hi-lo,offset:p.offset-(hi+lo)/2},mat);}}else n=writeInsetWall(mesh,plan,mat);if(n)onApplied?.({id:plan.id,mode:plan.mode,openings:n,triangles:(mesh.i.length-start)/3})}
  else mesh.wall(a,b,lo,hi,mat,...rest)
 }
 return target
}
