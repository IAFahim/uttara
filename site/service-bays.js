import {clearEnvelope} from './city-facade-alternate.js'
import {buildingMeasures} from './render-geometry.js'

const types=new Set(['industrial','warehouse','hangar','garage','garages','shed'])
const roads=/^(?:primary|secondary|tertiary|unclassified|residential|service|living_street)(?:_link)?$/

export function emitServiceBays(model,o,{shops}={},getEdges,put){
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
