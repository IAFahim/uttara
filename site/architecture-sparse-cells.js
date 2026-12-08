import {findRoad,facadeClearance,polygonArea,buildingMeasures} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'
import {emitShallowRelief} from './architecture-shallow-bd.js'
import {sparseBays} from './data/sparse-cell-frontages.js'

const eps=1e-7
function rectArea(r,x0,y0,x1,y1){
 for(const [i,v,k] of [[0,x0,1],[1,y0,1],[0,x1,-1],[1,y1,-1]]){
  const dst=[];for(let n=0,m=r.length-1;n<r.length;m=n++){const a=r[m],b=r[n],aV=k*(a[i]-v),bV=k*(b[i]-v)
   if((aV<0)!==(bV<0)){const t=aV/(aV-bV);dst.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
   if(bV>=0)dst.push(b)
  }r=dst
 }return Math.abs(polygonArea(r))
}
function touchesBand(a,b,side,lo,hi){
 let from=0,to=1
 for(const [v,w,l,r] of [[a[0],b[0],-side,side],[a[1],b[1],lo,hi]]){
  const d=w-v
  if(Math.abs(d)<1e-12){if(v<l||v>r)return false;continue}
  const t=(l-v)/d,u=(r-v)/d;from=Math.max(from,Math.min(t,u));to=Math.min(to,Math.max(t,u))
 }
 return from<=to
}
export function candidateSparseBay(model,o,{context=false,shops}={},pin){
 if(!context||!model?.grid||!o?.rr?.[0])return null
 const f=o.f,{min,h,levels}=buildingMeasures(o)
 if(f.name||f.amenity||f.shop||f.office||f.part||f['building:part']||f.leisure||f.tourism||f.landmark||o.art?.reference||o.art?.photoPlaced||o.art?.retailBuilding||shops?.length||!/^(yes|house|apartments|residential|detached|semidetached_house|terrace|bungalow)$/.test(f.type)||o.area<12||o.area>480||min>.4||h-min<2.6||h-min>37)return
 const p=o.rr[0],out=Math.sign(polygonArea(p)),near=new Set()
 for(let i=Math.floor((o.b[0]-96)/512);i<=Math.floor((o.b[2]+96)/512);i++)
  for(let j=Math.floor((o.b[1]-96)/512);j<=Math.floor((o.b[3]+96)/512);j++)for(const q of model.grid.get(i+','+j)||[])near.add(q)
 for(const g of model.groups)if(g.layer==='water'&&g.b[0]<o.b[2]+26&&g.b[2]>o.b[0]-26&&g.b[1]<o.b[3]+26&&g.b[3]>o.b[1]-26)for(const w of g.features)near.add(w)
 let best
 for(let j=0;j<p.length;j++){
  if(pin&&pin[0]!==j)continue
  const a=p[j],b=p[(j+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
  if(len<4.2||len>32)continue
  const nx=out*dz/len,nz=-out*dx/len,width=Math.min(3.3,len*.68)
  for(const t of [.5,.32,.68]){
   if(pin&&t!==pin[1])continue
   if(Math.min(t,1-t)*len<width*.5+.28)continue
   const x=a[0]+dx*t,z=a[1]+dz*t,at=u=>findRoad(model,x+u*nz,z-u*nx,{radius:20,paved:true,elevation:0})
   const roads=[at(0),at(width*.5),at(-width*.5)],r=roads[0]
   if(roads.some((q,i)=>!q||Math.abs(q.y)>.55||q.road.f.bridge&&q.road.f.bridge!=='no'||Number(q.road.f.layer)||q.road.f.access==='private'||!/^(residential|unclassified|living_street|secondary|tertiary)$/.test(q.road.f.highway)||q.road.f.osmId!==r.road.f.osmId||q.dist-q.width*.5<1.29||(q.x-x)*nx+(q.z-z)*nz<.75*q.dist))continue
   if(pin&&r.road.id!==pin[2])continue
   if(facadeClearance(model,o,x,z,nx,nz,width,.37)<.36999)continue
   const local=([u,v])=>[(u-x)*nz-(v-z)*nx,(u-x)*nx+(v-z)*nz]
   const clipped=(ring,side,depth,start=.0005)=>rectArea(ring.map(local),-side,start,side,depth)
   const clearTo=Math.max(1,r.dist-r.width*.5),narrow=.5*width+.08
   let collision=false
   for(const other of near){
    const [a,b,c,d]=other.b,g=other.layer
    if(g==='buildings'||g==='water'){
     if(x+clearTo+3<a||x-clearTo-3>c||z+clearTo+3<b||z-clearTo-3>d)continue
     const r=other.rr,net=clipped(r[0],narrow,clearTo)-r.slice(1).reduce((s,k)=>s+clipped(k,narrow,clearTo),0)
     if(net>eps){collision=true;break}
    }else if(g==='roads'&&!(other.f.tunnel&&other.f.tunnel!=='no')&&!(Number(other.f.layer)<0)){
     const pad=other.width+.5+width+3
     if(x+pad<a||x-pad>c||z+pad<b||z-pad>d)continue
     for(const path of new Set([other.rr[0],other.profile?.points||other.streetPath||other.rr[0]])){
      const margin=other.width*.5+.02
      for(let k=1;k<path.length&&!collision;k++)if(touchesBand(local(path[k-1]),local(path[k]),narrow+margin,-margin,.47+margin))collision=true
      let u,v;walkRoadSections(path,other.width+.20,(_,a,b)=>{if(u&&!collision&&(clipped([u,v,b],narrow,.47)>eps||clipped([u,b,a],narrow,.47)>eps))collision=true;u=a;v=b})
     }
     if(collision||other.streetCorners?.some(q=>clipped(q,narrow,.47)>eps)){collision=true;break}
    }
   }
   if(collision)continue
   const spec={x,z,y:min,height:h-min,levels,yaw:Math.atan2(nx,nz),width,clearance:.37}
   const cand={building:o.id,road:r.road.id,edge:j,t,width,clearance:.37,nearest:r.dist,spec}
   if(!best||cand.nearest<best.nearest)best=cand
  }
 }
 return best
}

export function emitSparseCellFrontage(model,o,{context=false,shops,detailed=true,priorParts}={},emitBox){
 if(!context||priorParts!==0||!Object.hasOwn(sparseBays,o?.id)||typeof emitBox!=='function')return 0
 const bay=candidateSparseBay(model,o,{context,shops},sparseBays[o.id])
 return bay?emitShallowRelief(bay.spec,{detailed},emitBox):0
}
