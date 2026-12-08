import {buildingMeasures,Mesh,polygonArea,roadY,swatch} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'

const id='w988076682',poiId='n13640153801',roadId='w1049527248:12848270000:9644990443'
const ring=[[-2286.8,-923.5],[-2240.9,-929.8],[-2251.8,-1008.3],[-2297.6,-1002.1]]
const roadLine=[[-2345.7,-1002.6],[-2334.1,-1002.2],[-2253.7,-1012.9],[-2249.1,-1013.5],[-2244.3,-1014.1]]
const preserve=5,margin=1.2,depth=.19
const eq=(a,b)=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&Math.hypot(a[0]-b[0],a[1]-b[1])<.0001
const area=p=>Math.abs(polygonArea(p))
function clip(p,l,d,r,u){
 for(const [i,b,k] of [[0,l,1],[1,d,1],[0,r,-1],[1,u,-1]]){
  const out=[]
  for(let j=0;j<p.length;j++){
   const t=p[j],v=p[(j+1)%p.length],a=(t[i]-b)*k,c=(v[i]-b)*k
   if((a<0)!==(c<0)){const s=a/(a-c);out.push([t[0]+(v[0]-t[0])*s,t[1]+(v[1]-t[1])*s])}
   if(c>=0)out.push(v)
  }
  p=out
 }
 return p
}
export function sector18EastPlan(model,o,{context=false,priorParts,shops}={}){
 const f=o?.f,p=o?.rr?.[0],road=model?.registry?.get('roads:'+roadId),rf=road?.f,rp=rf?.pts
 const s=Array.isArray(shops)&&shops.length===1?shops[0]:null
 if(!context||priorParts!==0||s?.id!==poiId||s.kind!=='fast_food'||s.buildingId!==id||
    s.attachment!=='unique-cover'||!eq(s.center,[-2269.2,-970.1])||!model?.groups||!model?.grid||
    o?.id!==id||f?.id!==id||f.osmId!==id||f.type!=='yes'||f.name||f.levels||f.height!==9.3||
    f.heightSource!=='type-estimate'||f.heightReview||f.holes?.length||f.shop||f.amenity||f.office||f.tourism||
    f.leisure||f.man_made||f.part||f['building:part']||o.art?.photoPlaced||o.art?.reference||o.art?.retailBuilding||
    o.rr?.length!==1||p?.length!==4||Math.abs(o.area-3669.33)>.001||
    rf?.osmId!=='w1049527248'||rf.highway!=='residential'||rf.surface!=='asphalt'||rf.access==='private'||rf.access==='no'||
    rf.layer!==0||rf.bridge||rf.tunnel||road.width!==6.4||rf.widthSource!=='lanes-estimate'||Math.abs(roadY(rf)-.11)>.00001||
    !Array.isArray(rp)||rp.length!==roadLine.length||!rp.every((q,i)=>eq(q,roadLine[i])))return
 const first=ring.findIndex(q=>eq(p[0],q))
 if(first<0||![1,3].some(d=>p.every((q,i)=>eq(q,ring[(first+d*i)%4]))))return
 const j=p.findIndex((a,i)=>[2,3].every(k=>eq(a,ring[k])||eq(p[(i+1)%4],ring[k])))
 if(j<0)return
 const a=p[j],b=p[(j+1)%4],west=eq(a,ring[3])?a:b,east=west===a?b:a
 const width=Math.hypot(east[0]-west[0],east[1]-west[1]),ux=(east[0]-west[0])/width,uz=(east[1]-west[1])/width,nx=uz,nz=-ux
 const {min,h}=buildingMeasures(o)
 if(min!==0||h!==9.3||width<46.21||width>46.23)return
 const local=([x,z])=>[(x-west[0])*ux+(z-west[1])*uz,(x-west[0])*nx+(z-west[1])*nz]
 const at=(u,d)=>[west[0]+ux*u+nx*d,west[1]+uz*u+nz*d]
 if(Math.abs(area(clip(p.map(local),margin,-depth,width-margin,0))-(width-2*margin)*depth)>1e-6)return
 const band=[at(-.25,-.24),at(width+.25,-.24),at(width+.25,12),at(-.25,12)]
 const xs=band.map(v=>v[0]),zs=band.map(v=>v[1]),bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
 const overlaps=b=>b[0]<=bounds[2]&&b[1]<=bounds[3]&&b[2]>=bounds[0]&&b[3]>=bounds[1]
 const neighbors=model.groups.filter(g=>['roads','buildings','water'].includes(g.layer)&&overlaps(g.b))
  .flatMap(g=>g.features.filter(n=>n!==o&&overlaps(n.b)))
 let near=Infinity,far=-Infinity
 const ranges=[]
 for(const n of neighbors)if(n.layer==='roads'&&!(n.f.tunnel&&n.f.tunnel!=='no')&&Number(n.f.layer??0)>=0){
  const scan=(q,source=false)=>{
   const c=clip(q.map(local),margin,-.24,width-margin,12)
   if(area(c)<1e-8)return
   near=Math.min(near,...c.map(p=>p[1]))
   if(source){
    far=Math.max(far,...c.map(p=>p[1]))
    ranges.push([Math.min(...c.map(p=>p[0])),Math.max(...c.map(p=>p[0]))])
   }
  }
  const path=n.profile?.points||n.streetPath||n.rr[0]
  for(const line of new Set([n.rr[0],path])){
   let old
   walkRoadSections(line,n.width+.28,(_,z,w)=>{if(old)scan([old[0],old[1],w,z],n===road&&line===path);old=[z,w]})
  }
  for(const q of n.streetCorners??[])scan(q)
 }
 if(near<.65||!Number.isFinite(far)||far>=10)return
 let covered=margin
 for(const [l,r] of ranges.sort((a,b)=>a[0]-b[0])){if(l>covered+1e-7)return;covered=Math.max(covered,r)}
 if(covered<width-margin-1e-7||neighbors.some(n=>n.layer!=='roads'&&area(clip(n.rr[0].map(local),margin,-depth,width-margin,far+.12))>1e-8))return
 return {id,a,b,west,east,width,ux,uz,nx,nz,min,h,depth,road:roadId,streetNear:near,streetFar:far,preservedBelow:preserve,
  mode:'style-estimate',basis:'mapped-envelope-estimate'}
}
function retainLowerWall(mesh,a,b,lo,hi,material,rest){
 const old=new Mesh()
 old.wall(a,b,lo,hi,material,...rest)
 for(let i=0;i<old.i.length;i+=3){
  const f=old.i.slice(i,i+3).map(j=>old.v.slice(j*11,j*11+11)),p=[]
  for(let j=0;j<3;j++){
   const v=f[j],w=f[(j+1)%3],a=v[1]<=preserve,b=w[1]<=preserve
   if(a)p.push(v)
   if(a!==b){const t=(preserve-v[1])/(w[1]-v[1]),q=v.map((x,k)=>x+t*(w[k]-x));q[1]=preserve;p.push(q)}
  }
  const vs=p.map(([x,y,z,nx,ny,nz,m,u,v,k,j])=>mesh.vert(x,y,-z,nx,ny,-nz,m,u,v,k,j))
  for(let j=1;j+1<vs.length;j++)mesh.i.push(vs[0],vs[j],vs[j+1])
 }
}
function writeUpper(mesh,s){
 const {west,east,width,ux,uz,nx,nz,h}=s
 const front=[nx,0,nz],right=[ux,0,uz],left=[-ux,0,-uz],cells=[]
 for(const [lo,hi] of [[5.95,6.54],[7.27,7.86]])for(const u of [.302,.333,.364,.426,.457,.488])
  cells.push([u*width-.35,lo,u*width+.35,hi,'dark',depth])
 for(const [l,r,mat,d] of [[.686,.742,'bluegray',.11],[.756,.782,'aqua',.10],[.868,.916,'terracotta',.075]])
  cells.push([l*width,5.58,r*width,8.36,mat,d])
 const X=[...new Set([margin,.23*width,.55*width,.655*width,.81*width,.848*width,.944*width,width-margin,...cells.flatMap(([l,,r])=>[l,r])])].sort((a,b)=>a-b)
 const Y=[...new Set([5.32,8.72,...cells.flatMap(([,lo,,hi])=>[lo,hi])])].sort((a,b)=>a-b)
 const P=(u,y,d=0)=>[u,y,d],pos=([u,y,d])=>{
  const b=u===0?west:u===width?east:[west[0]+u*ux,west[1]+u*uz]
  return [b[0]+d*nx,y,b[1]+d*nz]
 }
 const cross=(a,b,c)=>{const A=pos(a),B=pos(b).map((v,i)=>v-A[i]),C=pos(c).map((v,i)=>v-A[i]);return [B[1]*C[2]-B[2]*C[1],B[2]*C[0]-B[0]*C[2],B[0]*C[1]-B[1]*C[0]]}
 const dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0),V=(p,n,m)=>mesh.vert(...pos(p),...n,swatch(m),p[0],p[1],0,0)
 const frontCache=new Map(),fv=(p,m)=>{const k=p.join(',')+'|'+m;if(!frontCache.has(k))frontCache.set(k,V(p,front,m));return frontCache.get(k)}
 function tri(a,b,c,m){
  if(dot(cross(a,b,c),front)<0)[b,c]=[c,b]
  mesh.i.push(fv(a,m),fv(b,m),fv(c,m))
 }
 function quad(r,w,m){
  let v=cross(...r),l=Math.hypot(...v)
  if(dot(v,w)<0){r.reverse();v=v.map(x=>-x)}
  mesh.quad(...r.map(p=>V(p,v.map(x=>x/l),m)))
 }
 for(let i=0;i+1<X.length;i++)for(let j=0;j+1<Y.length;j++){
  const l=X[i],r=X[i+1],b=Y[j],t=Y[j+1]
  if(cells.some(([x,y,R,T])=>l>=x&&r<=R&&b>=y&&t<=T))continue
  const mat=l>=.655*width&&r<=.81*width||l>=.848*width&&r<=.944*width?'plaster':'white'
  tri(P(l,b),P(r,b),P(r,t),mat);tri(P(l,b),P(r,t),P(l,t),mat)
 }
 const A=P(0,preserve),B=P(width,preserve),C=P(width,h),D=P(0,h)
 function strip(a,b,row,m){const v=[b,...row.reverse()];for(let i=0;i+1<v.length;i++)tri(a,v[i],v[i+1],m)}
 strip(A,B,X.map(x=>P(x,Y[0])),'concrete')
 strip(B,C,Y.map(y=>P(X.at(-1),y)),'white')
 strip(C,D,X.toReversed().map(x=>P(x,Y.at(-1))),'concrete')
 strip(D,A,Y.toReversed().map(y=>P(X[0],y)),'white')
 for(const [l,b,r,t,m,d] of cells){
  const q=.041,xs=X.filter(x=>x>=l&&x<=r),ys=Y.filter(y=>y>=b&&y<=t)
  const inset=(x,y)=>P(l+q+(x-l)*(1-2*q/(r-l)),b+q+(y-b)*(1-2*q/(t-b)),-d)
  for(let j=0;j+1<xs.length;j++){
   const a=xs[j],z=xs[j+1]
   quad([P(a,b),P(z,b),inset(z,b),inset(a,b)],[0,1,0],'concrete')
   quad([P(a,t),inset(a,t),inset(z,t),P(z,t)],[0,-1,0],'white')
  }
  for(let j=0;j+1<ys.length;j++){
   const a=ys[j],z=ys[j+1]
   quad([P(l,a),inset(l,a),inset(l,z),P(l,z)],right,'plaster')
   quad([P(r,a),P(r,z),inset(r,z),inset(r,a)],left,'plaster')
  }
  quad([inset(l,b),inset(r,b),inset(r,t),inset(l,t)],front,m)
 }
 return cells.length
}
export function sector18EastWalls(mesh,plan,onApplied){
 if(!plan)return mesh
 const proxy=Object.create(mesh)
 proxy.wall=(a,b,lo,hi,mat,...rest)=>{
  if(a!==plan.a||b!==plan.b||lo!==plan.min||hi!==plan.h){mesh.wall(a,b,lo,hi,mat,...rest);return}
  retainLowerWall(mesh,a,b,lo,hi,mat,rest)
  const start=mesh.i.length,panels=writeUpper(mesh,plan)
  onApplied?.({id,mode:plan.mode,basis:plan.basis,panels,openings:0,preservedBelow:preserve,triangles:(mesh.i.length-start)/3})
 }
 return proxy
}
