import {buildingMeasures,findRoad,polygonArea,swatch} from './render-geometry.js'

const id='w1127330897',roadId='w498147126:4896302819:4896302776'
const outline=[[285.2,-525.1],[284.4,-536.7],[353.1,-541.7],[353.9,-530.1]]
const street=[[241.3,-596.4],[250.4,-520.8]]
const matches=(a,b)=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&Math.hypot(a[0]-b[0],a[1]-b[1])<.0001
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const inBox=(p,a,b)=>p.every((v,i)=>v>=Math.min(a[i],b[i])-.00001&&v<=Math.max(a[i],b[i])+.00001)
function hit(a,b,p,q){
 const v=cross(a,b,p),w=cross(a,b,q),u=cross(p,q,a),x=cross(p,q,b)
 return v*w<0&&u*x<0||Math.abs(v)<1e-8&&inBox(p,a,b)||Math.abs(w)<1e-8&&inBox(q,a,b)||
   Math.abs(u)<1e-8&&inBox(a,p,q)||Math.abs(x)<1e-8&&inBox(b,p,q)
}
function inside(p,ring){
 let v=false
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length]
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))v=!v
 }
 return v
}
function clear(model,o,path){
 const xs=path.map(p=>p[0]),zs=path.map(p=>p[1]),b=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
 const eligible=n=>n!==o&&n.id!==id&&n.b[0]<=b[2]&&n.b[1]<=b[3]&&n.b[2]>=b[0]&&n.b[3]>=b[1]
 for(const g of model.groups)if(g.layer==='buildings'||g.layer==='water'){
  if(!eligible(g))continue
  for(const n of g.features)if(eligible(n)){
   const r=n.rr[0]
   if(inside(path[0],r)||inside(r[0],path))return false
   for(let i=0;i<path.length;i++)for(let j=0;j<r.length;j++)
    if(hit(path[i],path[(i+1)%path.length],r[j],r[(j+1)%r.length]))return false
  }
 }
 return true
}
export function planBauniaLongFacade(model,o,{context=false,priorParts,shops}={}){
 const f=o?.f,p=o?.rr?.[0]
 if(!context||priorParts!==0||!model?.groups||!model?.grid||o?.id!==id||f?.id!==id||f.osmId!==id||f.type!=='yes'||f.name||
    f.height!==9.3||f.heightSource!=='type-estimate'||f.levels||f.holes?.length||o.rr.length!==1||p.length!==4||
    f.shop||f.amenity||f.office||f.leisure||f.man_made||f.tourism||f.indoor||f.heightReview||f.part||f['building:part']||
    o.art?.photoPlaced||o.art?.reference||o.art?.retailBuilding||shops?.length)return
 const seq=outline.findIndex(q=>matches(p[0],q))
 if(seq<0||![1,3].some(d=>p.every((q,i)=>matches(q,outline[(seq+d*i)%4]))))return
 const j=p.findIndex((a,i)=>[0,1].every(k=>matches(a,outline[k])||matches(p[(i+1)%4],outline[k])))
 if(j<0||Math.abs(o.area-800.92)>.002)return
 const {min,h}=buildingMeasures(o)
 if(min!==0||h!==9.3)return
 const a=p[j],b=p[(j+1)%4],width=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/width,uz=(b[1]-a[1])/width
 const sign=Math.sign(polygonArea(p)),nx=uz*sign,nz=-ux*sign,x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5
 const r=findRoad(model,x,z,{radius:36,elevation:0,paved:true})
 const rf=r?.road?.f,rp=rf?.pts
 if(r?.road?.id!==roadId||rf.osmId!=='w498147126'||rf.highway!=='residential'||rf.width!==5.5||
    rf.widthSource!=='class-estimate'||rf.access==='private'||rf.access==='no'||rf.layer!==0||rf.bridge||rf.tunnel||
    !Array.isArray(rp)||rp.length!==2||!rp.every((q,i)=>matches(q,street[i]))||Math.abs(r.y-.11)>.0001)return
 const dx=r.x-x,dz=r.z-z,d=Math.hypot(dx,dz),front=dx*nx+dz*nz
 if(d<35.35||d>35.37||front<d*.99)return
 const at=(u,v)=>[x+u*ux-v*nx,z+u*uz-v*nz],s=width*.5-.44
 const outside=[at(-s,0),at(s,0)],stop=1-(r.width*.5+.35)/d
 const far=outside.map(([u,v])=>[u+dx*stop,v+dz*stop])
 if(!clear(model,o,[outside[0],outside[1],far[1],far[0]]))return
 const maxDepth=.165
 for(const u of [-s,s])for(const dep of [.01,maxDepth])
  if(!p.every((q,i)=>sign*cross(q,p[(i+1)%4],at(u,dep))>.03))return
 return {id,mode:'style-estimate',a,b,min,h,width,ux,uz,nx,nz,maxDepth,road:roadId}
}
function writeBauniaLong(mesh,s,material){
 const {a,b,min,h,width,ux,uz,nx,nz,maxDepth}=s
 const concrete=swatch('concrete'),plaster=swatch('plaster'),stone=swatch('stone')
 const panelMats=[swatch('brick'),swatch('terracotta'),swatch('brick'),swatch('terracotta')]
 function face(p,n,m){
  const positions=p.map(([u,y,d])=>{
   const v=u===0?a:u===width?b:[a[0]+u*ux,a[1]+u*uz]
   return [v[0]-d*nx,y,v[1]-d*nz]
  })
  const v=positions, A=v[1].map((k,i)=>k-v[0][i]),B=v[2].map((k,i)=>k-v[0][i])
  let normal=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]]
  if(normal.reduce((acc,k,i)=>acc+k*n[i],0)<0){v.reverse();p.reverse();normal=normal.map(k=>-k)}
  const l=Math.hypot(...normal)
  const ix=v.map((q,i)=>mesh.vert(...q,...normal.map(k=>k/l),m,p[i][0],p[i][1],0,0))
  mesh.quad(...ix)
 }
 const out=[nx,0,nz],strip=(a,b,lo,hi,m)=>face([[a,lo,0],[b,lo,0],[b,hi,0],[a,hi,0]],out,m)
 const xs=[[.075,.25],[.28,.475],[.51,.705],[.735,.925]].map(pair=>pair.map(v=>v*width))
 const bands=[
  [min,min+.42,concrete],[min+.42,min+.64,stone],
  [min+.64,min+2.05,material],[min+4.13,min+4.58,plaster],
  [min+7.68,min+8.32,material],[min+8.32,min+8.51,stone],
  [min+8.51,h,concrete]
 ]
 for(const [lo,hi,mat] of bands){
  let u=0
  for(const v of xs.flat().concat(width)){strip(u,v,lo,hi,mat);u=v}
 }
 for(const [band,[lo,hi]] of [[min+2.05,min+4.13],[min+4.58,min+7.68]].entries()){
  let e=0
  for(const [i,[l,r]] of xs.entries()){
   strip(e,l,lo,hi,i%2===0?concrete:material);e=r
   const d=i%2===0?maxDepth:.142, q=.074
   const a=[l,lo,0],b=[r,lo,0],c=[r,hi,0],e0=[l,hi,0]
   const al=[l+q,lo+q,d],br=[r-q,lo+q,d],cr=[r-q,hi-q,d],dl=[l+q,hi-q,d]
   face([a,b,br,al],[0,1,0],concrete)
   face([e0,dl,cr,c],[0,-1,0],plaster)
   face([a,al,dl,e0],[ux,0,uz],plaster)
   face([b,c,cr,br],[-ux,0,-uz],plaster)
   face([al,br,cr,dl],out,panelMats[(i+band)%panelMats.length])
  }
  strip(e,width,lo,hi,material)
 }
 return 8
}
export function bauniaLongWalls(mesh,plan,onApplied){
 if(!plan)return mesh
 const proxy=Object.create(mesh)
 proxy.wall=(a,b,lo,hi,mat,...rest)=>{
  if(a!==plan.a||b!==plan.b||lo!==plan.min||hi!==plan.h){mesh.wall(a,b,lo,hi,mat,...rest);return}
  const start=mesh.i.length,panels=writeBauniaLong(mesh,plan,mat)
  onApplied?.({id,mode:plan.mode,panels,openings:0,triangles:(mesh.i.length-start)/3})
 }
 return proxy
}
