import {hash,polygonArea,swatch} from './render-geometry.js'

const regional='2364513b2d9f5ed33619e19666d1b5d0c11191a649ad945b8d420009ccc31df0'
const shell=Object.freeze([[1883.2,135.6],[1906.4,135.4],[1907.5,125.8],[1883.0,126.5]].map(Object.freeze))
const pilot=Object.freeze({id:'w351315313',shell,height:9.3,storeys:3,front:3,typology:'plaster-residence',basis:'same-footprint-typology-estimate',mode:'connected-kit-estimate'})

export function connectedKitFor(feature,source){
 const f=feature?.source??feature?.f??feature
 if(source!==regional||f?.id!==pilot.id||f.osmId!==pilot.id||f.height!==pilot.height||f.heightSource!=='type-estimate'||(f.holes!=null&&(!Array.isArray(f.holes)||f.holes.length)))return null
 return Array.isArray(f.pts)&&f.pts.length===shell.length&&shell.every(([x,z],i)=>Array.isArray(f.pts[i])&&f.pts[i].length===2&&f.pts[i][0]===x&&f.pts[i][1]===z)?pilot:null
}

const cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]]
function frame(a,b,sign){
 const [x,z]=sub(b,a),len=Math.hypot(x,z),ux=x/len,uz=z/len,nx=sign*uz,nz=-sign*ux
 return {len,yaw:-Math.atan2(uz,ux),at:(u,d=0)=>[a[0]+u*ux+d*nx,a[1]+u*uz+d*nz]}
}
function inset(r,margin,sign){
 const lines=r.map((a,i)=>{const b=r[(i+1)%r.length],f=frame(a,b,sign);return [f.at(0,-margin),sub(b,a)]})
 return lines.map(([a,u],i)=>{
  const [b,v]=lines[(i+lines.length-1)%lines.length],t=cross(sub(b,a),v)/cross(u,v)
  return [a[0]+u[0]*t,a[1]+u[1]*t]
 })
}
function facade(m,f,sign,height,floors,front,seed,paletteWall){
 const corner=.46,apron=.10,pitch=height/floors,length=f.len
 const panel=(a,b,y0,y1,material,depth=0)=>m.wall(f.at(a,depth),f.at(b,depth),y0,y1,swatch(material),0,0,sign)
 const block=(u,d,y,w,deep,h,material)=>{const [x,z]=f.at(u,d);m.box({x,z,y,w,d:deep,h,yaw:f.yaw,swatch:material,solidBottom:true})}
 panel(0,corner,0,height,'terracotta')
 panel(length-corner,length,0,height,'terracotta')
 const bays=Math.max(1,Math.floor((length-2*corner)/2.9)),bay=(length-2*corner)/bays,entry=seed%bays
 for(let i=0;i<bays;i++)for(let level=0;level<floors;level++){
  const a=corner+i*bay,b=a+bay,mid=(a+b)*.5,lo=level*pitch,hi=(level+1)*pitch,door=front&&level===0&&i===entry
  const wide=door?.50:front?.65:.58,w=bay*wide,l=mid-w*.5,r=mid+w*.5,from=lo+(door?.14:.94),to=hi-(door?.48:.65)
  panel(a,b,lo,lo+apron,level===0?'stone':'concrete')
  panel(a,b,lo+apron,from,paletteWall)
  panel(a,b,to,hi,paletteWall)
  panel(a,l,from,to,paletteWall)
  panel(r,b,from,to,paletteWall)
  panel(l,r,from,to,door?'metal':'glass',-.11)
  m.wall(f.at(l,-.11),f.at(l),from,to,swatch('concrete'),0,0,sign)
  m.wall(f.at(r),f.at(r,-.11),from,to,swatch('concrete'),0,0,sign)
  m.face([[f.at(l,-.11),f.at(r,-.11),f.at(r),f.at(l)]],from,swatch('concrete'))
  const top=to-.07,bottom=from+.07
  for(let j=1;j<4;j++)block(l+w*j/4,.026,(top+bottom)*.5,.024,.025,top-bottom,'grille')
  if(front&&level>0&&(i+level+seed)%3!==0){
   const deck=w*.98,edge=.29
   block(mid,.162,lo+.18,deck,.29,.09,'concrete')
   block(mid,edge,lo+.79,deck,.038,.045,'metal')
   for(let j=1;j<7;j++)block(mid+deck*(j/7-.5),edge,lo+.493,.022,.031,.5,'metal')
  }
 }
}

export function emitConnectedBuilding(mesh,feature,source,variant=null){
 const p=connectedKitFor(feature,source)
 if(!p)return false
 const sign=Math.sign(polygonArea(p.shell)),wall=inset(p.shell,.72,sign),deck=inset(wall,.22,sign),roof=p.height-.63,seed=hash(p.id)
 for(let i=0;i<wall.length;i++){
  facade(mesh,frame(wall[i],wall[(i+1)%wall.length],sign),sign,roof,p.storeys,i===p.front,seed,variant==='home'?'aqua':'plaster')
  mesh.wall(wall[i],wall[(i+1)%wall.length],roof,p.height,swatch('terracotta'),0,0,sign)
  mesh.wall(deck[i],deck[(i+1)%deck.length],roof,p.height,swatch('concrete'),0,0,-sign)
 }
 mesh.face([deck],roof,swatch('roof'),6)
 mesh.face([wall,deck],p.height,swatch('concrete'),6)
 return true
}
