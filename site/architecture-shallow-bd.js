import {buildingMeasures,facadeClearance,findRoad,polygonArea} from './render-geometry.js'

const types=/^(yes|house|apartments|residential|detached|semidetached_house|terrace|bungalow)$/
const accepted=/^(unclassified|residential|service|living_street|tertiary|secondary|primary|trunk|pedestrian)(?:_link)?$/
const paved=/^(asphalt|concrete|concrete:plates|paved|paving_stones|sett|cobblestone|bricks)$/
const maxDepth=.37,maxSetback=.59,limit=(v,l,h)=>Math.max(l,Math.min(v,h))
const streetOf=r=>r&&Math.abs(r.y)<=.65&&(accepted.test(r.road.f.highway??'')||r.road.f.highway==='footway'&&paved.test(r.road.f.surface??''))&&r.road.f.access!=='private'

function sourceFits(o,context,shops){
 const {f,art,area}=o??{}
 return !!(context&&f&&art&&!art.photoPlaced&&!art.reference&&!art.retailBuilding&&!shops?.length
  &&types.test(String(f.type??f.building??'yes').trim().toLowerCase())&&!f.name&&!f.amenity&&!f.shop&&!f.office&&!f.landmark&&!f.tourism&&!f.leisure&&!f.part&&!f['building:part']
  &&Number.isFinite(area)&&area>=12&&area<=480&&Array.isArray(o.rr?.[0])&&o.rr[0].length>=3)
}

export function shallowStreetFront(model,o,{context=false,shops}={}){
 if(!sourceFits(o,context,shops))return null
 const {min,h,levels}=buildingMeasures(o),height=h-min
 if(min>.4||height<2.6||height>37)return null
 const p=o.rr[0],out=Math.sign(polygonArea(p))
 if(!out)return null
 let best=null
 for(let j=0;j<p.length;j++){
  const a=p[j],b=p[(j+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz)
  if(!(width>=2.25&&width<=14))continue
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,nx=dz/width*out,nz=-dx/width*out
  const face=findRoad(model,x,z,{radius:24,paved:true,elevation:0})
  if(!streetOf(face)||!facing(face,x,z,nx,nz))continue
  let wanted=limit(face.dist-face.width*.5-.86,0,1.6)
  if(wanted<.065)continue
  for(const t of [-.47,.47]){
   const px=x+dx*t,pz=z+dz*t,road=findRoad(model,px,pz,{radius:26,paved:true,elevation:0})
   if(!streetOf(road)||!facing(road,px,pz,nx,nz)){wanted=0;break}
   wanted=Math.min(wanted,road.dist-road.width*.5-.86)
  }
  if(wanted<.065)continue
  const clear=facadeClearance(model,o,x,z,nx,nz,width,wanted)
  const depth=Math.min(maxDepth,clear-.017)
  if(clear<.069||width>=4&&clear>maxSetback||selfBlocked(p,j,x,z,nx,nz,width,depth))continue
  const rank=width*.90+Math.min(clear,.8)*3-face.dist*.13
  if(!best||rank>best.rank+1e-8||Math.abs(rank-best.rank)<=1e-8&&(x<best.x||x===best.x&&z<best.z)){
   if(roadBandBlocked(model,x,z,nx,nz,width,depth))continue
   best={x,z,width,y:min,height,levels,clearance:clear,yaw:Math.atan2(nx||0,nz||0),rank,roadId:face.road.id}
  }
 }
 return best
}

function selfBlocked(p,edge,x,z,nx,nz,width,depth){
 const half=width*.48
 const project=([a,b])=>[(a-x)*nz-(b-z)*nx,(a-x)*nx+(b-z)*nz]
 for(let i=0;i<p.length;i++){
  if(i===edge)continue
  const [u,v]=project(p[i]),[a,b]=project(p[(i+1)%p.length])
  let lo=0,hi=1
  for(const [from,to,left,right] of [[u,a,-half,half],[v,b,.0005,depth+.005]]){
   const d=to-from
   if(Math.abs(d)<1e-10){if(from<left||from>right){lo=1;hi=0};continue}
   const t=(left-from)/d,s=(right-from)/d
   lo=Math.max(lo,Math.min(t,s));hi=Math.min(hi,Math.max(t,s))
  }
  if(lo<=hi)return true
 }
 return false
}

function roadBandBlocked(model,x,z,nx,nz,width,depth){
 const half=width*.48,radius=half+32,roads=new Set()
 for(let i=Math.floor((x-radius)/512);i<=Math.floor((x+radius)/512);i++)for(let j=Math.floor((z-radius)/512);j<=Math.floor((z+radius)/512);j++)for(const r of model.grid.get(i+','+j)||[]){
  if(r.layer!=='roads'||r.f.tunnel&&r.f.tunnel!=='no'||+r.f.layer<0)continue
  const reach=half+r.width*.5+1
  if(r.b[0]>x+reach||r.b[2]<x-reach||r.b[1]>z+reach||r.b[3]<z-reach)continue
  roads.add(r)
 }
 for(const r of roads){
  const pad=r.width*.5+.012,t=half+pad,left=-pad,right=depth+pad
  const source=r.rr[0],rendered=r.profile?.points||r.streetPath||source
  if(hits(source,t,left,right)||rendered!==source&&hits(rendered,t,left,right))return true
 }
 return false
 function hits(p,side,minD,maxD){
  let nu=(p[0][0]-x)*nz-(p[0][1]-z)*nx,nd=(p[0][0]-x)*nx+(p[0][1]-z)*nz
  for(let i=1;i<p.length;i++){
   const u=nu,d=nd,dx=p[i][0]-x,dz=p[i][1]-z
   nu=dx*nz-dz*nx;nd=dx*nx+dz*nz
   if(Math.max(u,nu)<-side||Math.min(u,nu)>side||Math.max(d,nd)<minD||Math.min(d,nd)>maxD)continue
   let start=0,end=1
   const tu=nu-u,td=nd-d
   if(Math.abs(tu)>1e-12){let a=(-side-u)/tu,b=(side-u)/tu;start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b))}
   if(Math.abs(td)>1e-12){let a=(minD-d)/td,b=(maxD-d)/td;start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b))}
   if(start<=end)return true
  }
  return false
 }
}

function facing(r,x,z,nx,nz){return (r.x-x)*nx+(r.z-z)*nz>Math.max(.70,r.dist*.38)}

export function emitShallowRelief(s,{detailed=true}={},emitBox){
 if(!s||typeof emitBox!=='function'||![s.x,s.z,s.y,s.width,s.height,s.yaw,s.clearance].every(Number.isFinite)||s.width<2.25||s.width>14||s.height<2.60||s.height>37||s.clearance<.069||s.width>=4&&s.clearance>maxSetback)return 0
 const {width,height}=s,depth=Math.min(maxDepth,s.clearance-.017),pitch=limit(height/(+s.levels||height/3.18),2.35,4.20)
 const n=limit(Math.round(height/pitch),1,10),H=height/n,span=width-Math.max(.29,width*.12)
 const bays=Math.min(3,Math.max(1,Math.floor(span/3.1))),w=span/bays,sn=Math.sin(s.yaw),cs=Math.cos(s.yaw)
 const brick=depth>=.137,apron=brick?'brick':'plaster',head=Math.min(.24,Math.max(.121,depth*.62))
 let count=0
 const put=(part,u,y,b,h,d0,d1,swatch,solidBottom=false)=>{
  if(!(h>.035&&b>.025&&d1-d0>.016&&d0>=0&&d1<=depth&&Math.abs(u)+b/2<width*.5&&y-h/2>=0&&y+h/2<=height))return
  const d=(d0+d1)/2
  emitBox({part:'bd-shallow-'+part,x:s.x+u*cs+d*sn,y:s.y+y,z:s.z-u*sn+d*cs,yaw:s.yaw,w:b,h,d:d1-d0,swatch,solidBottom,estimate:true})
  count++
 }
 for(let j=0;j<=bays;j++)put('pilaster-'+j,(j-bays*.5)*w,(height-.13)*.5,.109,height-.13,.001,depth,'concrete')
 for(let f=0;f<n;f++){
  const lo=f*H,hi=(f+1)*H,base=lo+H*(f===0?.105:.254),L=lo+H*.85,topen=base+(L-base)*.48
  for(let b=0;b<bays;b++){
   const u=(b+.5-bays*.5)*w,id=f+'-'+b,outer=w-.28,inner=outer*.82
   const portal=f===0&&b===(bays>>1)
   if(!portal)put('apron-'+id,u,lo+H*.126,outer,H*.188,.003,Math.min(depth*.60,.136),apron)
   put('backing-'+id,u,(base+L)*.5,inner,L-base,.004,.026,portal?'dark':'bluegray')
   put('jamb-l-'+id,u-(inner*.5+.038),topen,.069,L-base-.073,.006,depth*.83,'cream')
   put('jamb-r-'+id,u+(inner*.5+.038),topen,.069,L-base-.073,.007,depth*.83,'cream')
   put('lintel-'+id,u,L+head*.5,outer,head,.003,depth*.95,'concrete',true)
   if(!portal)put('sill-'+id,u,base-.046,outer*.945,.068,.003,depth*.91,'concrete',true)
   if(depth>.067){
    const at=depth*.74,h=L-base-.118
    put('grille-cross-'+id,u,topen,inner-.042,.039,at-.018,at+.006,'grille')
    const bars=inner>=2.3?5:3
    for(let k=0;k<bars;k++)if(detailed||k===0||k===bars-1)
      put('grille-bar-'+id+'-'+k,u+(k/(bars-1)-.5)*(inner-.075),topen,.028,h,at-.020,at-.002,'grille')
   }
  }
 }
 return count
}

export function emitInferredShallowFrontage(model,o,options={},emitBox){
 return options.existingParts>0?0:emitShallowRelief(shallowStreetFront(model,o,options),options,emitBox)
}
