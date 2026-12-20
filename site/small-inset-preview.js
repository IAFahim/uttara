import {swatch} from './render-geometry.js'
import {emitCityFacades} from './city-building.js'
import {insetFront,insetMesh} from './architecture-inset-bd.js'
import {commercialUpperPlan,commercialUpperMesh} from './commercial-upper-preview.js'

import {courtyardRecessPlan,courtyardRecessMesh} from './courtyard-recess-preview.js'
import {industrialWallMesh,industrialWallPlan} from './industrial-wall-preview.js'
export function makeSmallInsetPreview(model,shops,base,onApplied){
  const plans=new WeakMap()
  return (mesh,o)=>{
    const authored=base(mesh,o)
    if(authored!==mesh||o.gameFootprintEstimate||o.f.name)return authored
    if(o.f.type==='industrial'){
      let plan=plans.get(o)
      if(plan===undefined){
        const options={context:true,shops:shops.get(o.id),detailed:true}
        plan=industrialWallPlan(o,options.shops,emitCityFacades(model,o,options,()=>{}).parts)
        plans.set(o,plan)
      }
      return plan?industrialWallMesh(mesh,plan,onApplied):mesh
    }
    if(o.area>900&&o.rr.length>1&&o.f.type==='yes'){
      let plan=plans.get(o)
      if(plan===undefined){
        const options={context:true,shops:shops.get(o.id),detailed:true}
        plan=courtyardRecessPlan(model,o,options.shops,emitCityFacades(model,o,options,()=>{}).parts,frontageSeparated)
        plans.set(o,plan)
      }
      return plan?courtyardRecessMesh(mesh,plan,onApplied):mesh
    }
    if(o.area<8||o.area>900)return mesh
    let plan=plans.get(o)
    if(plan===undefined){
      const options={context:true,shops:shops.get(o.id),detailed:true}
      const frontage={...options,maxArea:900,maxYardVertices:o.f.type==='yes'?24:12,irregular:true,eligibleRoads:true,priorParts:emitCityFacades(model,o,options,()=>{}).parts}
      if(o.f.type==='commercial')plan=commercialUpperPlan(model,o,options.shops,frontage.priorParts,frontageSeparated)
      else if(o.area<12)plan=insetFront(model,o,{...frontage,minArea:8,maxArea:12,yard:'narrow',separate:frontageSeparated})
      else{
        let retry=false
        plan=insetFront(model,o,{...frontage,onBlocked:(a,b)=>{
          retry||=frontageSeparated(a,b)
        }})
        if(!plan&&retry)plan=insetFront(model,o,{...frontage,separate:frontageSeparated})
        if(!plan)plan=insetFront(model,o,{...frontage,yard:true,separate:frontageSeparated})
        if(!plan)plan=insetFront(model,o,{...frontage,yard:'offset',separate:frontageSeparated})
        if(!plan)plan=insetFront(model,o,{...frontage,yard:'narrow',separate:frontageSeparated})
        if(!plan)plan=insetFront(model,o,{...frontage,yard:'quarter',separate:frontageSeparated})
        if(!plan)plan=insetFront(model,o,{...frontage,yard:'gap',separate:frontageSeparated})
        if(!plan)plan=insetFront(model,o,{...frontage,yard:'multi',separate:frontageSeparated}); if(!plan)plan=insetFront(model,o,{...frontage,yard:'long',separate:frontageSeparated})
      }
      plans.set(o,plan)
    }
    if(!plan)return mesh
    if(o.f.type==='commercial')return commercialUpperMesh(mesh,plan,frameOpenings,onApplied)
    return insetMesh(mesh,plan,receipt=>{
      const indices=mesh.i.length
      for(const bay of plan.bands??[plan]) frameOpenings(mesh,bay)
      onApplied?.({...receipt,bays:plan.bands?.length??1,coverage:plan.covered??(2*plan.half/plan.width),span:plan.span??(2*plan.half/plan.width),wallWidth:plan.width,...(plan.exposure&&{exposure:plan.exposure,clearance:plan.clear,view:[plan.x,plan.z,plan.nx,plan.nz]}),triangles:receipt.triangles+(mesh.i.length-indices)/3})
    })
  }
}

function frameOpenings(mesh,p){
  const mat=swatch('grille'),{min,h,levels,half,depth,x,z,ux,uz,nx,nz}=p
  const pitch=(h-min)/levels,split=(Number(p.id.slice(1))%3-1)*half*.24,w=Math.min(.036,half*.065)
  function patch(l,r,y0,y1,d){
    const point=(u,y)=>mesh.vert(x+u*ux-d*nx,y,z+u*uz-d*nz,nx,0,nz,mat,u,y,0,0)
    const a=point(l,y0),b=point(r,y0),c=point(r,y1),e=point(l,y1)
    if(nx*uz-nz*ux<0)mesh.quad(e,c,b,a)
    else mesh.quad(a,b,c,e)
  }
  const firstFloor=p.firstFloor??0
  for(let floor=firstFloor;floor<levels;floor++){
    const y0=min+pitch*(floor+.28)+.07,y1=min+pitch*(floor+.73)-.07
    const mullion=firstFloor?0:split
    patch(mullion-w,mullion+w,y0,y1,depth-.026)
    if(half>.74){
      const mid=y0+(y1-y0)*.43
      patch(-half+.07,half-.07,mid-w,mid+w,depth-.033)
    }
  }
}

const clearance=.005
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
function near(p,a,b){
  const x=b[0]-a[0],z=b[1]-a[1],len=x*x+z*z
  const t=len?Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*z)/len)):0
  return (p[0]-a[0]-t*x)**2+(p[1]-a[1]-t*z)**2<=clearance**2
}
function inside(p,ring){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i]
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))hit=!hit
  }
  return hit
}
export function frontageSeparated(a,b){
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length]
    if(cross(p,q,r)*cross(p,q,s)<0&&cross(r,s,p)*cross(r,s,q)<0||
      near(p,r,s)||near(q,r,s)||near(r,p,q)||near(s,p,q))return false
  }
  return !inside(a[0],b)&&!inside(b[0],a)
}
