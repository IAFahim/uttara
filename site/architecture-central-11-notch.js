import {polygonArea} from './render-geometry.js'
import earcut from './vendor/earcut.js'

export const denseBlockCentralNotch=Object.freeze([Object.freeze([
 'w493743834',9,0.5,0,'-2443.2,-1177.4,-2446.2,-1176.8,-2445.5,-1173,-2442.5,-1173.5,-2439.9,-1159.6,-2443.9,-1158.9,-2443.1,-1154.4,-2439.1,-1155.1,-2438.8,-1153.5,-2432.2,-1154.6,-2436.8,-1178.2'
])])
export const centralNotchId=denseBlockCentralNotch[0][0]
const area=p=>Math.abs(polygonArea(p))
function bound(p,axis,value,sign){
 const out=[]
 for(let i=0;i<p.length;i++){
  const a=p[(i+p.length-1)%p.length],b=p[i],x=(a[axis]-value)*sign,y=(b[axis]-value)*sign
  if((x<0)!==(y<0)){const t=x/(x-y);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
  if(y>=0)out.push(b)
 }
 return out
}
function cut(p,lo,hi,near,far){
 return bound(bound(bound(bound(p,0,lo,1),0,hi,-1),1,near,1),1,far,-1)
}
export function localNotchStripAreas(r,edge,t,h,depth,outsideDepth=2){
 if(!Array.isArray(r)||r.length<3||!r.every(v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite))||
    !Number.isInteger(edge)||edge<0||edge>=r.length||!Number.isFinite(t+h+depth+outsideDepth)||t<=0||t>=1||h<=0||depth<=0||outsideDepth<=0)return null
 const a=r[edge],b=r[(edge+1)%r.length],x=b[0]-a[0],z=b[1]-a[1],w=Math.hypot(x,z),s=Math.sign(polygonArea(r))
 if(!s||w<.1)return null
 const ux=x/w,uz=z/w,nx=uz*s,nz=-ux*s,u=t*w
 const projected=r.map(([px,pz])=>[(px-a[0])*ux+(pz-a[1])*uz-u,(px-a[0])*nx+(pz-a[1])*nz])
 const tri=earcut(projected.flat(),[],2)
 let fill=0,inside=0,outside=0
 for(let j=0;j<tri.length;j+=3){
  const f=tri.slice(j,j+3).map(v=>projected[v])
  fill+=area(f);inside+=area(cut(f,-h,h,-depth,0));outside+=area(cut(f,-h,h,0,outsideDepth))
 }
 const footprint=area(projected),expected=2*h*depth
 return Math.abs(fill-footprint)<1e-8?{fill,footprint,inside,outside,expected,safe:Math.abs(inside-expected)<1e-8&&outside<1e-8}:null
}
export function matchingNotchOutline(rr,count,coordinates){
 if(!Array.isArray(rr)||rr.length!==1)return false
 const r=rr[0]
 if(!Array.isArray(r)||r.length!==count)return false
 for(const v of r)
  if(!Array.isArray(v)||v.length!==2||!Number.isFinite(v[0])||!Number.isFinite(v[1]))return false
 return r.flat().join(',')===coordinates
}
export function centralNotchFits(o,edge,t,half,depth){
 const pin=denseBlockCentralNotch[0]
 if(o?.id!==centralNotchId||edge!==pin[1]||t!==pin[2]||half!==1.48||depth!==.16||
    !matchingNotchOutline(o.rr,11,pin[4]))return false
 return localNotchStripAreas(o.rr[0],edge,t,half+.10,depth+.045)?.safe===true
}
