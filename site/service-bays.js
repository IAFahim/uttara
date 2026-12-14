import {cityFacadeEdges,emitCityFacades} from './city-building.js'
import {buildingMeasures,roadY} from './render-geometry.js'
import {walkRoadSections} from './road-junctions.js'

function clip(r,axis,bound,sense){
  const out=[]
  for(let j=0,i=r.length-1;j<r.length;i=j++){
    const p=r[i],q=r[j],a=(p[axis]-bound)*sense,b=(q[axis]-bound)*sense
    if((a<0)!==(b<0)){
      const t=a/(a-b),v=[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]
      v[axis]=bound;out.push(v)
    }
    if(b>=0)out.push(q)
  }
  return out
}
function area(r){
  if(!r.length)return 0
  const [x,z]=r[0]
  let a=0
  for(let i=1;i+1<r.length;i++)a+=(r[i][0]-x)*(r[i+1][1]-z)-(r[i+1][0]-x)*(r[i][1]-z)
  return Math.abs(a*.5)
}
function clearEnvelope(model,o,e,lo,hi){
  const half=e.len*.5-.005,depth=Math.min(1.24,e.clear-.028)+.02,cs=Math.cos(e.yaw),sn=Math.sin(e.yaw)
  const local=([x,z])=>[(x-e.x)*cs-(z-e.z)*sn,(x-e.x)*sn+(z-e.z)*cs]
  const intersection=r=>area(clip(clip(clip(clip(r.map(local),0,-half,1),0,half,-1),1,.0005,1),1,depth,-1))
  if(intersection(o.rr[0])-o.rr.slice(1).reduce((a,r)=>a+intersection(r),0)>1e-7)return false
  const wx=half*Math.abs(cs)+depth*Math.abs(sn),wz=half*Math.abs(sn)+depth*Math.abs(cs),nearby=new Set()
  for(let x=Math.floor((e.x-wx-64)/512);x<=Math.floor((e.x+wx+64)/512);x++)
    for(let z=Math.floor((e.z-wz-64)/512);z<=Math.floor((e.z+wz+64)/512);z++)
      for(const r of model.grid.get(x+','+z)??[])if(r.layer==='roads')nearby.add(r)
  const atHeight=(a,b)=>Math.min(a,b)<=hi+.12&&Math.max(a,b)>=lo-.12
  for(const r of nearby){
    const f=r.f
    if((f.tunnel&&f.tunnel!=='no')||Number(f.layer)<0)continue
    const pad=(r.width+.18)*.5/.52+2.2,b=r.b
    if(e.x+wx<b[0]-pad||e.x-wx>b[2]+pad||e.z+wz<b[1]-pad||e.z-wz>b[3]+pad)continue
    const nominal=roadY(f),ys=r.profile?.y
    let prev,hit=false
    walkRoadSections(r.profile?.points||r.streetPath||r.rr[0],r.width+.18,(i,a,b)=>{
      if(hit)return
      if(prev&&atHeight(prev.y,ys?.[i]??nominal)){
        hit=intersection([prev.a,prev.b,b])>1e-7||intersection([prev.a,b,a])>1e-7
      }
      prev={a,b,y:ys?.[i]??nominal}
    })
    if(hit||atHeight(nominal,nominal)&&r.streetCorners?.some(p=>intersection(p)>1e-7))return false
  }
  return true
}



const types=new Set(['industrial','warehouse','hangar','garage','garages','shed'])
const roads=/^(?:primary|secondary|tertiary|unclassified|residential|service|living_street)(?:_link)?$/

function emitServiceBays(model,o,{shops}={},getEdges,put){
  if(!types.has(o.f.type)||o.f.heightReview||o.art?.reference||o.art?.photoPlaced||o.rr.length!==1||shops?.length)return 0
  const {min,h}=buildingMeasures(o)
  if(min>.2||h-min<2.7)return 0
  const edges=getEdges(model,o).filter(e=>roads.test(e.roadClass)&&Math.abs(e.roadGrade)<.6&&e.faceDistance<=23&&e.clear>=.22&&e.len>=4.3)
  edges.sort((a,b)=>a.faceDistance-b.faceDistance||b.len-a.len||a.j-b.j)
  for(const e of edges){
    if(!clearEnvelope(model,o,{...e,clear:.21},min,min+3.8))continue
    const count=Math.max(1,Math.min(3,Math.floor((e.len-1.1)/4))),width=Math.min(3.9,(e.len-1.25)/count-.28)
    const height=Math.min(3.65,(h-min)*.76),door=.044,frame=.096
    let parts=0
    const add=(part,u,v,depth,w,h,d,material)=>{
      const {x,z,yaw}=e
      put({part,x:x+u*Math.cos(yaw)+depth*Math.sin(yaw),z:z-u*Math.sin(yaw)+depth*Math.cos(yaw),y:min+v,yaw,w,h,d,swatch:material})
      parts++
    }
    for(let i=0;i<count;i++){
      const u=(i-(count-1)*.5)*(width+.40)
      add('service-shutter',u,height*.5,door,width,height,.10,'dark')
      for(const side of [-1,1])add('service-jamb',u+side*(width*.5+.05),height*.5,frame,.10,height,.20,'concrete')
      add('service-lintel',u,height+.075,frame,width+.20,.15,.20,'concrete')
      for(let y=.42;y<height-.16;y+=.38)add('service-slat',u,y,.102,width-.10,.045,.014,'metal')
    }
    return parts
  }
  return 0
}

export function emitServiceBayFacades(model,o,opts,put){
  const base=emitCityFacades(model,o,opts,put)
  if(base.parts||opts.context===false||opts.serviceBays!==true||o.gameFootprintEstimate||opts.sparse===false)return base
  const bays=emitServiceBays(model,o,opts,cityFacadeEdges,put)
  return bays?{parts:bays,estimateParts:bays,serviceBays:true}:base
}
