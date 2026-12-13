import {buildingMeasures,swatch} from './render-geometry.js'
import {innerParapet} from './roof-massing.js'
import {emitCityFacades} from './city-building.js'
import {insetFront,insetMesh} from './architecture-inset-bd.js'

export function makeSmallInsetPreview(model,shops,base,onApplied){
  const plans=new WeakMap()
  return (mesh,o)=>{
    const authored=base(mesh,o)
    if(authored!==mesh||o.gameFootprintEstimate||o.area<12||o.area>155||o.f.name)return authored
    const {min,h}=buildingMeasures(o)
    if(o.art?.cityMassing&&o.rr.length===1&&h-min>3.4&&innerParapet(o.rr[0]))return mesh
    let plan=plans.get(o)
    if(plan===undefined){
      const options={context:true,shops:shops.get(o.id),detailed:true}
      plan=insetFront(model,o,{...options,priorParts:emitCityFacades(model,o,options,()=>{}).parts})
      plans.set(o,plan)
    }
    if(!plan)return mesh
    return insetMesh(mesh,plan,receipt=>{
      const indices=mesh.i.length
      frameOpenings(mesh,plan)
      onApplied?.({...receipt,triangles:receipt.triangles+(mesh.i.length-indices)/3})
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
  for(let floor=0;floor<levels;floor++){
    const y0=min+pitch*(floor+.28)+.07,y1=min+pitch*(floor+.73)-.07
    patch(split-w,split+w,y0,y1,depth-.026)
    if(half>.74){
      const mid=y0+(y1-y0)*.43
      patch(-half+.07,half-.07,mid-w,mid+w,depth-.033)
    }
  }
}
