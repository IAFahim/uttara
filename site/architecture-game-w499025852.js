import {buildingMeasures,polygonArea,geometry} from './render-geometry.js'
import {denseWallCorridorClear} from './architecture-dense-block.js'
import {localNotchStripAreas,matchingNotchOutline} from './architecture-central-11-notch.js'
import earcut from './vendor/earcut.js'

export const gameSingleId='w499025852',gameSingleBasis='game-only-exact-source-opaque-relief'
const source='-1630.3,-2436.1,-1624.6,-2425.2,-1632.2,-2421.2,-1625.7,-2408.8,-1613.6,-2415.1,-1610.6,-2409.4,-1602.2,-2413.8,-1608.7,-2426.1,-1603.8,-2428.6,-1610.1,-2440.6,-1616.9,-2437,-1619.4,-2441.9'
const touches=(a,b,p=0)=>a[0]<=b[2]+p&&a[2]>=b[0]-p&&a[1]<=b[3]+p&&a[3]>=b[1]-p
const finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const bounds=p=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))]
const area=p=>Math.abs(polygonArea(p))
const inside=([x,z])=>x>-1791.8&&x<-1536.2&&z>-2559.8&&z<-2304.2
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
function collides(p,r){
 const sign=Math.sign(polygonArea(r))
 for(let i=0;i<r.length&&p.length;i++){
  const a=r[i],b=r[(i+1)%r.length],out=[]
  for(let j=0;j<p.length;j++){
   const c=p[j],q=p[(j+1)%p.length],x=sign*cross(a,b,c),y=sign*cross(a,b,q)
   if(x>=0)out.push(c)
   if((x<0)!==(y<0)){const u=x/(x-y);out.push([c[0]+u*(q[0]-c[0]),c[1]+u*(q[1]-c[1])])}
  }
  p=out
 }
 return area(p)>1e-8
}
function wholeClear(model,o,r){
 const ix=earcut(r.flat(),[],2),T=[],box=bounds(r)
 for(let i=0;i<ix.length;i+=3)T.push(ix.slice(i,i+3).map(j=>r[j]))
 if(Math.abs(T.reduce((s,q)=>s+area(q),0)-area(r))>1e-7)return false
 for(const g of model.groups.filter(g=>['water','channels','roads'].includes(g.layer)&&touches(g.b,box,75)))for(const f of g.features.filter(f=>touches(f.b,box,75))){
  const m=geometry({features:[f]},null,new Map()).main
  for(let i=0;i<m.i.length;i+=3){
   const q=m.i.slice(i,i+3).map(j=>[m.v[j*11],-m.v[j*11+2]])
   if(T.some(t=>collides(q,t)))return false
  }
 }
 return true
}
export function singleGameWallPlan(model,o,{gameOnly=false,context=false,shops,priorParts,neighborParts,streetEvidence}={}){
 const f=o?.f
 if(!gameOnly||!context||priorParts!==0||o?.id!==gameSingleId||f?.id!==gameSingleId||f.osmId!==gameSingleId||
   f.type!=='yes'||f.heightSource!=='type-estimate'||f.height!==9.3||f.levels!=null||o.source||o.gameFootprintEstimate||shops?.length||
   Object.keys(f).some(k=>!['id','osmId','type','height','heightSource','levels','pts'].includes(k))||
   o.art?.reference||o.art?.photoPlaced||o.art?.retailBuilding||
   !matchingNotchOutline(o.rr,12,source)||!matchingNotchOutline([f.pts],12,source)||
   !model?.grid||!Array.isArray(model.groups)||typeof neighborParts!=='function'||!Array.isArray(streetEvidence?.poles)||!Array.isArray(streetEvidence?.lines))return null
 const r=o.rr[0],edge=0,t=.5,half=1.48,depth=.16,a=r[0],b=r[1],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz)
 const ux=dx/width,uz=dz/width,sign=Math.sign(polygonArea(r)),nx=uz*sign,nz=-ux*sign,u=width*t,x=a[0]+ux*u,z=a[1]+uz*u,{min,h}=buildingMeasures(o)
 if(min!==0||h!==9.3||!localNotchStripAreas(r,edge,t,half+.28,depth+.045,2.18)?.safe||!wholeClear(model,o,r))return null
 const point=(v,d)=>[x+ux*v+nx*d,z+uz*v+nz*d],H=half+.28,D=depth+.045
 const strip=[point(-H,-D),point(H,-D),point(H,2.18),point(-H,2.18)],eye=point(0,1.64)
 if(!strip.every(inside)||!inside(eye)||!denseWallCorridorClear(model,o,strip,neighborParts))return null
 const utility=bounds([point(-half-.65,-.65),point(half+.65,-.65),point(half+.65,2.65),point(-half-.65,2.65)])
 if(streetEvidence.poles.some(p=>!finite(p?.pt)||touches(bounds([p.pt]),utility))||
   streetEvidence.lines.some(l=>!Array.isArray(l?.pts)||l.pts.length<2||!l.pts.every(finite)||l.pts.slice(1).some((p,i)=>touches(bounds([p,l.pts[i]]),utility))))return null
 return {gameOnly:true,id:gameSingleId,a,b,min,h,x,z,ux,uz,nx,nz,width,u,half,depth,edge,t,eye,window:null,mode:'style-estimate',basis:gameSingleBasis}
}
