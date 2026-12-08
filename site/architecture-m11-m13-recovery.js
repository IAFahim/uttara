import earcut from './vendor/earcut.js'
import {polygonArea} from './render-geometry.js'
import {localNotchStripAreas,matchingNotchOutline} from './architecture-central-11-notch.js'
import {denseBlockM11M13Recovery} from './data/dense-block-m11-m13-recovery.js'

const exact=new Map(denseBlockM11M13Recovery.filter(r=>r[5]!==4).map(r=>[r[0],r]))
export function southRecoveryNotchPin(o){
 const id=o?.id,r=exact.get(id)
 return r&&o.f?.id===id&&o.f.osmId===id&&matchingNotchOutline(o.rr,r[5],r[4])&&matchingNotchOutline([o.f.pts],r[5],r[4])?r:null
}
function clip(p,k,v,s){
 const out=[]
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],x=(a[k]-v)*s,y=(b[k]-v)*s
  if((x<0)!==(y<0)){const t=x/(x-y);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
  if(y>=0)out.push(b)
 }
 return out
}
export function southRecoveryNotchFits(o,edge,t,half,depth){
 const r=southRecoveryNotchPin(o)
 if(!r||edge!==r[1]||t!==r[2]||depth!==.16||!Number.isFinite(half)||Math.abs(half-r[6])>1e-10)return false
 const p=o.rr[0],h=half+.28
 if(!localNotchStripAreas(p,edge,t,h,.205)?.safe)return false
 const a=p[edge],b=p[(edge+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz),sign=Math.sign(polygonArea(p))
 const q=p.map(([x,z])=>[((x-a[0])*dx+(z-a[1])*dz)/w-t*w,sign*((x-a[0])*dz-(z-a[1])*dx)/w]),ix=earcut(q.flat())
 let outside=0
 for(let j=0;j<ix.length;j+=3){
  const tri=ix.slice(j,j+3).map(i=>q[i])
  outside+=Math.abs(polygonArea(clip(clip(clip(clip(tri,0,-h,1),0,h,-1),1,2,1),1,2.18,-1)))
 }
 return outside<1e-8
}
