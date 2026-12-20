import {buildingMeasures,polygonArea} from './render-geometry.js'
import {writeInsetWall} from './architecture-inset-bd.js'

const inside=(p,r)=>r.reduce((hit,a,i)=>{
  const b=r[(i+1)%r.length]
  return (a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])?!hit:hit
},false)

export function courtyardRecessPlan(model,o,shops,parts,separate){
  const {f,rr}=o, r=rr[1]
  if(f.type!=='yes'||!/^r\d+$/.test(o.id)||rr.length!==2||r.length!==4||
     o.area<=900||o.area>3000||f.name||o.art?.kind!=='mapped-shell'||o.art.reference||o.art.photoPlaced||
     f.heightReview||shops?.length||parts||o.gameFootprintEstimate)return null
  const {min,h,levels}=buildingMeasures(o),pitch=(h-min)/levels
  const sign=Math.sign(polygonArea(r))
  if(!sign||min>.1||!Number.isInteger(levels)||levels<2||levels>5||pitch<2.5||pitch>4.2)return null
  const vectors=r.map((a,i)=>{const b=r[(i+1)%4];return [b[0]-a[0],b[1]-a[1]]})
  const lengths=vectors.map(v=>Math.hypot(...v))
  if(lengths.some(w=>w<6||w>30)||vectors.some(([u,v],i)=>{
    const [x,z]=vectors[(i+1)%4], cross=u*z-v*x, dot=u*x+v*z
    return sign*cross<.98*lengths[i]*lengths[(i+1)%4]||Math.abs(dot)>.16*lengths[i]*lengths[(i+1)%4]
  }))return null
  const candidates=[]
  for(let j=0;j<4;j++){
    const a=r[j],b=r[(j+1)%4],width=lengths[j]
    if(width<8)continue
    const [dx,dz]=vectors[j],ux=dx/width,uz=dz/width,nx=-sign*uz,nz=sign*ux
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,half=.78,depth=.18
    const at=(u,d)=>[x+u*ux+d*nx,z+u*uz+d*nz]
    const air=[at(-.95,.025),at(.95,.025),at(.95,5.5),at(-.95,5.5)]
    const solid=[at(-.95,-.025),at(.95,-.025),at(.95,-.275),at(-.95,-.275)]
    if(!air.every(p=>inside(p,r))||!solid.every(p=>inside(p,rr[0])&&!inside(p,r))||
       !r.every((p,i)=>i===j||separate(air,[p,r[(i+1)%4]])&&separate(solid,[p,r[(i+1)%4]]))||
       !rr[0].every((p,i)=>separate(solid,[p,rr[0][(i+1)%rr[0].length]])))continue
    const xs=air.map(p=>p[0]),zs=air.map(p=>p[1]),l=Math.min(...xs)-.005,bottom=Math.min(...zs)-.005,e=Math.max(...xs)+.005,t=Math.max(...zs)+.005
    let blocked=false
    for(let i=Math.floor(l/512);i<=Math.floor(e/512)&&!blocked;i++)for(let k=Math.floor(bottom/512);k<=Math.floor(t/512)&&!blocked;k++)
      for(const n of model.grid.get(i+','+k)||[]){
        if(n===o||n.layer!=='buildings'||n.b[0]>e||n.b[2]<l||n.b[1]>t||n.b[3]<bottom)continue
        if(!separate(air,n.rr[0])){blocked=true;break}
      }
    if(!blocked)candidates.push({id:o.id,a,b,min,h,levels,x,z,ux,uz,nx,nz,width,half,depth,firstFloor:1,air,solid})
  }
  return candidates.sort((a,b)=>b.width-a.width||a.x-b.x||a.z-b.z)[0]??null
}

export function courtyardRecessMesh(mesh,plan,onApplied){
  const target=Object.create(mesh)
  target.wall=(a,b,lo,hi,mat,kind,floor,out)=>{
    if(a!==plan.a||b!==plan.b||lo!==plan.min||hi!==plan.h)return mesh.wall(a,b,lo,hi,mat,kind,floor,out)
    const start=mesh.i.length,upper=lo+(hi-lo)/plan.levels
    mesh.wall(a,b,lo,upper,mat,kind,floor,out)
    const uv=Object.create(mesh)
    uv.vert=(x,y,z,nx,ny,nz,m,u,v,k,f)=>{
      if(m===mat&&Math.abs(ny)<1e-7&&nx*plan.nx+nz*plan.nz>.999999&&Math.abs((x-a[0])*plan.nx+(z-a[1])*plan.nz)<1e-8)
        return mesh.vert(x,y,z,nx,ny,nz,m,(x-a[0])*plan.ux+(z-a[1])*plan.uz,y,kind,floor)
      return mesh.vert(x,y,z,nx,ny,nz,m,u,v,k,f)
    }
    const openings=writeInsetWall(uv,{...plan,min:upper,levels:plan.levels-1},mat)
    onApplied?.({id:plan.id,mode:'courtyard-recess-estimate',openings,triangles:(mesh.i.length-start)/3})
  }
  return target
}
