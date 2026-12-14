import {architectureProfile} from './architecture.js'
import {emitResidentialFacade} from './architecture-residential-bd.js'
import {roadY} from './render-geometry.js'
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
export function clearEnvelope(model,o,e,lo,hi){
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

export function emitAlternateCityFacade(o,edges,blockedEdge,{model,form,min,h,levels,shops,detailed=true,priorParts=0}={},emitBox){
  const f=o?.f
  if(priorParts||!model?.grid||!o?.rr?.[0]||!f||f.type!=='yes'||f.name||form?.mode!=='style-estimate'||form.id!==o.id||
     o.art?.reference||o.art?.photoPlaced||shops?.length||!Number.isInteger(blockedEdge?.j)||typeof emitBox!=='function')return 0
  const alternatives=edges.filter(e=>e.j!==blockedEdge.j&&e.roadClass&&Number.isFinite(e.roadGrade)&&Math.abs(e.roadGrade)<=.9&&
    e.faceDistance<=24&&e.clear>=.095&&e.len>=4&&e.len<=27).sort((a,b)=>b.rank-a.rank||a.j-b.j)
  for(const e of alternatives){
    if(!clearEnvelope(model,o,e,min,h))continue
    const profile=architectureProfile(f,{area:o.area,roadClass:e.roadClass,roadDistance:e.faceDistance})
    const n=emitResidentialFacade({...e,id:o.id+'-'+e.j,width:e.len,height:h-min,y:min,levels,lod:detailed?2:1,
      clearance:e.clear,profile,form,primary:true,entry:false},emitBox)
    if(n)return n
  }
  return 0
}
