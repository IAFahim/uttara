import {emitGroundPlace} from './painter-ground.js'
import {isGroundPlace} from './painter-voxels.js'
import {hash,swatch,Mesh} from './render-geometry.js'
import {emitBangladeshRoof} from './painter-bangladesh-roofs.js'
import {balconyRight,emitBangladeshFrontage} from './painter-bangladesh-frontage.js'

export const VOXEL_HEIGHT=3.2
const BASE=.2, EPS=1e-9
const BAYS=[.09,.125,.435,.465,.535,.565,.875,.91], SIMPLE=[.16,.31,.5,.69,.84]
const reveal=i=>i===1||i===3||i===5||i===7
const portal=i=>i===2||i===6
const doorPoint=i=>i===1||i===2||i===5||i===6
const styles={
 residence:[['rose','cream','aqua','plaster','sand'],'terracotta','oxide'],
 shop:[['plaster','cream','brick','sand','aqua'],'roof','aqua'],
 apartment:[['concrete','aqua','white','plaster','rose'],'bluegray','bluegray'],
 mall:[['sand','bluegray','aqua','plaster','white'],'concrete','gold']
}
const streetStyles={
 residence:[['plaster','cream','white','sand'],'roof','brick'],
 shop:[['cream','concrete','plaster','sand'],'roof','brick'],
 apartment:[['concrete','plaster','cream','white'],'roof','brick'],
 mall:[['concrete','cream','sand','plaster'],'concrete','bluegray']
}
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const centre=p=>p.reduce(([x,z],v)=>[x+v[0]/p.length,z+v[1]/p.length],[0,0])
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const valid=p=>Array.isArray(p)&&p.length===4&&p.every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite))
  &&p.every((a,j)=>cross(a,p[(j+1)%4],p[(j+2)%4])>EPS)
const point3=(p,y)=>[p[0],y,p[1]]
const mid=(a,b)=>mix(a,b,.5)
const edgeIndex=(c,d)=>c.near.indexOf(d)
const compare=(a,b)=>a<b?-1:a>b?1:0

function topology(cells){
 const nodes=new Map(), knots=new Map(), edges=new Map()
 for(const raw of cells){
  if(typeof raw?.id!=='string'||nodes.has(raw.id)||!valid(raw.corners))continue
  const block=String(raw.blockId??'')
  const pointIds=raw.corners.map((p,i)=>JSON.stringify([block,raw.cornerIds?.[i]??p]))
  const c={...raw,pointIds,center:centre(raw.corners),near:Array(4).fill(null)}
  nodes.set(c.id,c)
  for(let i=0;i<4;i++){
   const knot=pointIds[i]
   if(!knots.has(knot))knots.set(knot,[])
   knots.get(knot).push(c)
   const j=(i+1)%4, key=JSON.stringify([knot,pointIds[j]].sort())
   const a=edges.get(key)
   if(a&&a.c.corners[a.j][0]===c.corners[i][0]&&a.c.corners[a.j][1]===c.corners[i][1]
      &&a.c.corners[a.i][0]===c.corners[j][0]&&a.c.corners[a.i][1]===c.corners[j][1]){
    a.c.near[a.i]=c; c.near[i]=a.c
   }else if(!a)edges.set(key,{c,i,j})
  }
 }
 return {nodes,knots}
}

function triangles(mesh){
 const materials=new Map()
 const index=(p,nx,ny,nz,mat,kind)=>{
  const k=(mat<<24)|((nx+128)<<16)|((ny+128)<<8)|(nz+128)|(kind?0x40000000:0)
  const values=p[3]??(p[3]=new Map())
  const prior=values.get(k)
  if(prior!==undefined)return prior
  const id=mesh.vert(p[0],p[1],p[2],nx/127,ny/127,nz/127,mat,p[0],p[2],kind,0)
  values.set(k,id)
  return id
 }
 return (a,b,c,code)=>{
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
  const nx=uz*vy-uy*vz,ny=ux*vz-uz*vx,nz=uy*vx-ux*vy,d=Math.sqrt(nx*nx+ny*ny+nz*nz)
  if(!Number.isFinite(d)||d<EPS)return
  const i=127/d,x=Math.round(nx*i),y=Math.round(ny*i),z=Math.round(nz*i)
  const kind=code==='litGlass'?16:0,material=kind?'glass':code
  let mat=materials.get(material)
  if(mat===undefined){mat=swatch(material);materials.set(material,mat)}
  mesh.i.push(index(a,x,y,z,mat,kind),index(b,x,y,z,mat,kind),index(c,x,y,z,mat,kind))
 }
}

function crown(c,slot,flags,knots,occupied,fronts,walkway,facadeStreet,buildingSeed,entryEdge){
 const connected=c.near.map(flags), cut=c.corners.map((p,i)=>{
  if(connected[i]||connected[(i+3)%4])return [p,p,p]
  const around=knots.get(c.pointIds[i]), count=around.reduce((n,a)=>n+occupied(a),0)
  const prev=c.corners[(i+3)%4], next=c.corners[(i+1)%4]
  const reach=facadeStreet?(slot.lid?.42:count>1?.48:.55):(slot.lid?.58:count>1?.73:.84)
  const a=mix(p,prev,Math.min(.18,reach/len(p,prev))), b=mix(p,next,Math.min(.18,reach/len(p,next)))
  const q=slot.parapet?mid(a,b):mix(p,c.center,slot.lid ? .056 : .027)
  return [a,mix(mid(a,b),q,.58),b]
 })
 const rim=[], tags=[]
 for(let i=0;i<4;i++){
  const [a,q,b]=cut[i], end=cut[(i+1)%4][0]
  rim.push(...[a,q,b].map(p=>point3(slot.parapet?mix(p,c.center,slot.inset):p,slot.y)))
  const reverse=connected[i]&&c.pointIds[i]>c.pointIds[(i+1)%4]
  const walk=slot.lid&&walkway[i], shops=!c.near[i]&&fronts.has(i)
  const divisions=shops?BAYS:SIMPLE
  const right=balconyRight(buildingSeed,i)
  const depth=shops&&slot.pocket?Math.min(.16,.34/Math.max(.01,Math.abs(cross(b,end,c.center))/Math.max(.01,len(b,end)))):0
  const bays=divisions.map((t,j)=>{
   if(reverse)t=divisions[divisions.length-1-j]
   const p=reverse?mix(end,b,t):mix(b,end,t)
   const recessed=right?j===5||j===6:j===1||j===2
   const entry=entryEdge===i&&['base','threshold','balcony','sill','window'].includes(slot.name)
   const recess=entry?.148*Math.min(1,Math.max(0,(Math.min(t,1-t)-.07)/.055)):
      depth&&recessed?depth:shops&&doorPoint(j)?slot.recess??0:0
   return point3(mix(p,c.center,connected[i]?0:slot.inset+recess),walk&&j>0&&j+1<divisions.length?slot.y-.31:slot.y)
  })
  rim.push(...bays)
  tags.push({edge:(i+3)%4,corner:true},{edge:i,corner:true},...Array.from({length:divisions.length+1},(_,bay)=>({edge:i,bay,shops})))
 }
 return {rim,tags}
}

function returnElevation(seed,edge){
 const flip=balconyRight(seed,edge)
 return {pier:flip?1:4,window:flip?2:3,vent:flip?4:1,
  masonry:['brick','plaster','bluegray','terracotta'][(seed>>>5)%4]}
}

function returnOpenings(draw,a,b,c,d,center,vent){
 const at=(u,v)=>[
  a[0]+(b[0]-a[0])*u+(d[0]-a[0])*v+(c[0]-b[0]-d[0]+a[0])*u*v,
  a[1]+(b[1]-a[1])*u+(d[1]-a[1])*v+(c[1]-b[1]-d[1]+a[1])*u*v,
  a[2]+(b[2]-a[2])*u+(d[2]-a[2])*v+(c[2]-b[2]-d[2]+a[2])*u*v
 ]
 const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
 if(len<.3)return
 const mark=(l,lo,r,hi,paint,depth)=>{
  const f=(u,v)=>{const p=at(u,v);const x=p[0]-center[0],z=p[2]-center[1],r=Math.min(.03,depth/Math.max(.01,Math.hypot(x,z)));p[0]+=x*r;p[2]+=z*r;return p}
  wall(draw,f(l,lo),f(r,lo),f(r,hi),f(l,hi),paint)
 }
 if(vent){
  mark(.27,.53,.73,.9,'dark',.006)
  for(const h of [.6,.7,.8])mark(.31,h,.69,h+.025,'metal',.009)
  return
 }
 mark(.03,.04,.97,.98,'stone',.006)
 mark(.095,.13,.905,.91,'dark',.010)
 mark(.135,.18,.478,.86,'glass',.014)
 mark(.522,.18,.865,.86,'glass',.014)
 mark(.105,.62,.895,.655,'metal',.017)
 mark(.025,.045,.975,.13,'concrete',.019)
}

function coherentFacade(style,level,slot,tag,seed,kind,above,front,side){
 const [tone,roof,trim]=style
 const commercial=kind==='shop'||kind==='mall'
 const pier=side&&tag.bay===side.pier?side.masonry:front&&tag.shops&&tag.bay===4?(seed&4?'brick':'stone'):null
 if(slot.name==='base')return level?(pier??tone):'stone'
 if(slot.name==='eave')return above?(pier??tone):roof
 if(tag.corner)return tone
 if(level===0&&tag.shops){
  if(commercial)return facade(style,level,slot,tag,false,seed)
  if(slot.recess&&tag.bay===2)return 'dark'
  if(slot.recess&&tag.bay===6)return 'grille'
  return tone
 }
 if(pier)return pier
 const right=balconyRight(seed,tag.edge),pocket=tag.bay===(right?6:2),lining=tag.bay===(right?5:1)||tag.bay===(right?7:3)
 if(side)return slot.name==='window'&&tag.bay===side.window?'glass':tone
 const window=tag.shops?portal(tag.bay):tag.bay===2||tag.bay===4
 if(slot.pocket&&front&&tag.shops&&lining)return 'dark'
 if(slot.name==='window'&&window)return front&&pocket?'dark':front?'glass':'bluegray'
 if(slot.name==='balcony'&&front&&tag.shops&&pocket)return 'concrete'
 return tone
}


function mallFront(c,level,fronts,kindAt){
 const principal=lot=>{
  if(!lot||lot.mappedId)return -1
  let best=-1,span=0
  for(const e of [0,1,2,3]){
   if(!fronts(lot).has(e)||lot.near[e])continue
   const width=len(lot.corners[e],lot.corners[(e+1)%4])
   if(width>span){span=width;best=e}
  }
  return best
 }
 const edge=principal(c)
 if(edge<0)return null
 const a=c.corners[edge],b=c.corners[(edge+1)%4]
 const joint=[0,1].map(side=>{
  const n=c.near[(edge+(side?1:3))%4]
  if(kindAt(n,level)!=='mall')return false
  const e=principal(n)
  if(e<0||n.pointIds[(e+1-side)%4]!==c.pointIds[(edge+side)%4])return false
  const p=n.corners[e],q=n.corners[(e+1)%4]
  return (b[0]-a[0])*(q[0]-p[0])+(b[1]-a[1])*(q[1]-p[1]) >= .985*len(a,b)*len(p,q)
 })
 return {edge,joint,entry:level===0&&!joint[0]}
}

function mallElevation(tone,slot,{bay,corner},entry){
 if(corner)return tone
 if(slot.name==='window'){
  if(portal(bay))return entry?'glass':'bluegray'
  if(bay>=3&&bay<=5)return entry?'dark':'concrete'
 }
 if((slot.name==='threshold'||slot.name==='balcony')&&bay>=2&&bay<=6)return entry?'dark':'stone'
 return tone
}

function emitMallBand(draw,c,edge,y,joint){
 const a=c.corners[edge],b=c.corners[(edge+1)%4]
 const at=(t,h,d)=>{
  const end=t===0||t===1
  const inward=end?c.corners[(edge+(t===0?3:2))%4]:c.center
  return point3(mix(mix(a,b,t),inward,end&&d===.009?0:d),y+h)
 }
 const range=[joint[0]?0:.09,.125,.875,joint[1]?1:.91],bands=[[2.12,2.19,'dark'],[2.19,2.23,'gold'],[2.23,2.58,'bluegray']]
 for(let i=1;i<range.length;i++){
  const l=range[i-1],r=range[i]
  for(const [lo,hi,mat] of bands){
   wall(draw,at(l,lo,.009),at(r,lo,.009),at(r,hi,.009),at(l,hi,.009),mat)
   wall(draw,at(r,lo,.060),at(l,lo,.060),at(l,hi,.060),at(r,hi,.060),'concrete')
  }
  wall(draw,at(l,2.58,.009),at(r,2.58,.009),at(r,2.58,.060),at(l,2.58,.060),'concrete')
  wall(draw,at(l,2.12,.009),at(l,2.12,.060),at(r,2.12,.060),at(r,2.12,.009),'metal')
 }
 for(const [i,t] of [[0,range[0]],[1,range.at(-1)]]){
  if(joint[i])continue
  for(const [lo,hi] of bands){
   const rim=[at(t,lo,.009),at(t,hi,.009),at(t,hi,.060),at(t,lo,.060)]
   if(i)rim.reverse()
   wall(draw,...rim,'concrete')
  }
 }
}

function emitMallFitout(draw,c,edge,y,entry,join){
 const a=c.corners[edge],b=c.corners[(edge+1)%4]
 const at=(t,h,d)=>point3(mix(mix(a,b,t),c.center,d),y+h)
 const prism=(l,r,bottom,front,back,d,D,mat,top=mat)=>{
  const rim=(lo,hi)=>[at(l,lo,d),at(r,lo,d),at(r,hi,D),at(l,hi,D)]
  const low=rim(bottom,bottom),high=rim(front,back)
  for(let i=0;i<4;i++){const j=(i+1)%4;wall(draw,low[i],low[j],high[j],high[i],mat)}
  wall(draw,high[0],high[1],high[2],high[3],top)
  wall(draw,low[3],low[2],low[1],low[0],mat)
 }
 const box=(l,r,lo,hi,d,D,mat)=>prism(l,r,lo,hi,hi,d,D,mat)
 if(entry){
  const l=.122,r=join?.915:.878,q=l+.039,Q=r-.041
  prism(q+.01,Q-.01,-.196,-.183,.046,.002,.178,'stone','concrete')
  box(l,q,.014,2.15,.011,.167,'cream')
  box(Q,r,.016,2.151,.012,.169,'cream')
  box(l+.006,r-.005,1.955,2.166,.008,.168,'cream')
  box(q+.003,Q-.002,.071,1.976,.140,.172,'dark')
  const panes=[q+.016,.34,.50,.66,Q-.016]
  for(let i=1;i<panes.length;i++)box(panes[i-1]+.008,panes[i]-.008,.107,1.913,.130,.142,'glass')
  for(const t of panes)box(t-.005,t+.005,.089,1.936,.117,.136,'grille')
  box(panes[0]-.009,panes.at(-1)+.008,1.566,1.623,.115,.135,'grille')
  box(panes[0]-.005,panes.at(-1)+.006,.095,.148,.113,.134,'grille')
  for(const t of [.483,.517])box(t-.004,t+.004,.869,1.123,.106,.124,'metal')
  return
 }
 for(const [i,l,r] of [[0,join?.066:.123,.438],[1,.562,.891]]){
  box(l-.012,l+.025,.061,1.998,.002,.033,'concrete')
  box(r-.025,r+.012,.066,1.997,.003,.034,'concrete')
  box(l-.009,r+.008,1.822,2.012,.001,.035,'stone')
  box(l+.021,r-.022,.147,.367,.005,.024,'stone')
  box(l+.029,r-.029,.373,1.841,.006,.020,i?'shutter':'glass')
  if(!i){
   const t=(l+r)*.5
   box(t-.005,t+.005,.365,1.853,.002,.014,'grille')
   box(l+.024,r-.023,1.48,1.524,.002,.013,'grille')
  }else for(let j=0;j<9;j++){const h=.51+j*.139;box(l+.031,r-.031,h,h+.020,.002,.010,'grille')}
 }
}

function facade(style,level,slot,tag,shared,seed){
 const [tone,roof,trim]=style
 if(slot.name==='base')return level?'concrete':'stone'
 if(slot.name==='eave')return roof
 if(slot.name==='balcony'&&shared)return 'concrete'
 if(tag.corner)return tone
 if(tag.shops&&level===0){
  if(slot.name==='head'&&portal(tag.bay))return ['oxide','gold','aqua','moss'][(seed+tag.edge)%4]
  if(slot.name==='threshold')return portal(tag.bay)?'stone':tone
  if(slot.name==='soffit')return portal(tag.bay)||reveal(tag.bay)?'dark':tone
  if(slot.recess){
   if(reveal(tag.bay))return 'dark'
   if(portal(tag.bay))return tag.bay===2?'shutter':'glass'
   return tag.bay===4?'concrete':tone
  }
  return tone
 }
 if(slot.name==='sill')return 'plaster'
 if(slot.name==='window'&&tag.shops&&portal(tag.bay))return ((seed>>>3)+tag.edge*3+tag.bay)%5<2?'litGlass':'glass'
 if(slot.name==='window'&&tag.shops&&reveal(tag.bay))return 'grille'
 if(slot.name==='window'&&!tag.shops&&tag.bay>=1&&tag.bay<=4)return tag.bay===2?'grille':'glass'
 if(slot.name==='balcony'&&tag.bay>=2&&tag.bay<=(tag.shops?6:3))return trim
 return tone
}

function wall(draw,a,b,c,d,material){draw(a,b,c,material);draw(a,c,d,material)}
function cap(draw,rim,p,material,reverse=false){
 for(let i=0;i<rim.length;i++){
  const a=rim[i], b=rim[(i+1)%rim.length], tone=typeof material==='function'?material(i):material
  if(reverse)draw(p,b,a,tone)
  else draw(p,a,b,tone)
 }
}

function support(draw,c,edge,y,seed){
 const a=c.corners[edge],b=c.corners[(edge+1)%4], y0=y-VOXEL_HEIGHT
 const at=(t,d,h)=>point3(mix(mix(a,b,t),c.center,d),h)
 const span=.64
 if(seed%2){
  for(const t of [.23,.77]){
   const half=Math.min(.075,.50/len(a,b))
   const ring=[[t-half,.17],[t+half,.17],[t+half,.29],[t-half,.29]]
   for(let i=0;i<4;i++){
    const [l,d]=ring[i],[r,e]=ring[(i+1)%4]
    wall(draw,at(l,d,y0),at(r,e,y0),at(r,e,y),at(l,d,y),'concrete')
   }
  }
  return
 }
 const t=[.09,.20,.28,.38,.50,.62,.72,.80,.91]
 const bottom=[0,0,.46,.66,.72,.66,.46,0,0].map(h=>y0+h*VOXEL_HEIGHT)
 for(let i=0;i<t.length-1;i++){
  const l=t[i],r=t[i+1],lo=bottom[i],hi=bottom[i+1],f=.13,k=.13+span*.2
  wall(draw,at(l,f,lo),at(r,f,hi),at(r,f,y),at(l,f,y),'brick')
  wall(draw,at(r,k,hi),at(l,k,lo),at(l,k,y),at(r,k,y),'stone')
  if(lo!==y0||hi!==y0)wall(draw,at(l,k,lo),at(r,k,hi),at(r,f,hi),at(l,f,lo),'concrete')
 }
 const l=t[0],r=t.at(-1),f=.13,k=.13+span*.2
 wall(draw,at(l,k,y0),at(l,f,y0),at(l,f,y),at(l,k,y),'concrete')
 wall(draw,at(r,f,y0),at(r,k,y0),at(r,k,y),at(r,f,y),'concrete')
}

export function createGroundPlaceCompiler(cells,baseY=BASE){
 const {nodes}=topology(cells),source=new Map(cells.map(c=>[c.id,c]))
 return (entries,patches,replace,remove)=>{
  const ground=new Map(entries.filter(e=>e.level===0&&isGroundPlace(e.swatch)).map(e=>[e.cellId,e.swatch]))
  for(const [id,patch] of patches)if(!ground.has(id)){remove(patch);patches.delete(id)}
  for(const [id,kind] of ground){
   const c=nodes.get(id)
   if(!c)continue
   const joined=c.near.map(n=>ground.get(n?.id)==='green')
   const mask=kind==='green'?joined.reduce((bits,on,e)=>on?bits|1<<e:bits,0):0
   const key=kind+':'+mask,old=patches.get(id)
   if(old?.key===key)continue
   const mesh=new Mesh()
   emitGroundPlace(triangles(mesh),c,kind,joined,baseY)
   if(old)remove(old)
   patches.set(id,{key,...replace(mesh,source.get(id))})
  }
 }
}

export function emitPainterVoxels(mesh,cells,entries,{baseY=BASE,frontEdges,detail:allDetail=true,detailCells,motifs=true,bangladesh=true,widePalette=false,facadeStreet=false,groundCache}={}){
 const parts=[],occluders=[]
 if(!Number.isFinite(baseY)||!Array.isArray(cells)||!Array.isArray(entries))return {parts,occluders,maxHeight:BASE}
 const {nodes,knots}=topology(cells), stock=new Map(),ground=new Map()
 for(const e of entries){
  const cell=nodes.get(e?.cellId)
  if(cell&&e.level===0&&isGroundPlace(e.swatch)){
   if(!ground.has(cell)||compare(e.swatch,ground.get(cell))<0)ground.set(cell,e.swatch)
   continue
  }
  if(!cell||!Number.isSafeInteger(e.level)||e.level<0||e.level>4096||!Object.hasOwn(styles,e.swatch))continue
  if(!stock.has(cell))stock.set(cell,new Map())
  const levels=stock.get(cell), old=levels.get(e.level)
  if(old===undefined||compare(e.swatch,old)<0)levels.set(e.level,e.swatch)
 }
 const kindAt=(c,l)=>c&&stock.get(c)?.get(l)
 const on=(c,l)=>!!kindAt(c,l)
 const frontCache=new Map()
 const frontsFor=c=>{
  if(!frontCache.has(c)){
   const front=typeof frontEdges==='function'?frontEdges(c):(frontEdges?.get?.(c.id)??c.frontEdges)
   frontCache.set(c,new Set(front??[0,1,2,3].filter(e=>!c.near[e])))
  }
  return frontCache.get(c)
 }
 const draw=triangles(mesh)
 const append=(list,fields,fn)=>{
  const start=mesh.i.length
  fn()
  const end=mesh.i.length
  if(end>start)list.push({...fields,start,end})
 }
 let maxHeight=baseY
 for(const [c,levels] of [...stock].sort(([a],[b])=>compare(a.id,b.id))){
  const detail=allDetail||detailCells?.has(c.id)===true
  const fronts=frontsFor(c)
  for(const [level,kind] of [...levels].sort(([a],[b])=>a-b)){
   const y=baseY+VOXEL_HEIGHT*level, hi=baseY+VOXEL_HEIGHT*(level+1)
   const above=on(c,level+1), below=on(c,level-1)
   const local=c.near.map(d=>on(d,level))
   const walkway=c.near.map(d=>on(d,level)&&!on(d,level+1))
   const tower=motifs&&!above&&!local.some(Boolean)&&(!facadeStreet||!below)
   const decorated=detail&&motifs&&bangladesh
   const seed=hash(c.id+':'+level+':'+kind)
   const [colors,standardRoof,standardTrim]=(facadeStreet?streetStyles:styles)[kind]
   const buildingSeed=hash(c.id+':'+kind),style=buildingSeed>>>2
   const roof=facadeStreet&&widePalette?['roof','concrete','stone','bluegray'][style%4]:
     !facadeStreet&&widePalette&&kind==='apartment'?['bluegray','terracotta','roof','bluegray','oxide'][style%5]:standardRoof
   const trim=!facadeStreet&&widePalette&&kind==='apartment'?['sand','stone','bluegray'][style%3]:standardTrim
   const tone=colors[style%colors.length]
   const flags=(other,plane)=>on(other,level)||plane==='bottom'&&below&&on(other,level-1)||plane==='top'&&above&&on(other,level+1)
   const current=(other,plane)=>Number(on(other,level))+(plane==='bottom'?Number(on(other,level-1)):plane==='top'?Number(on(other,level+1)):0)
   const relief=detail&&level===0&&[...fronts].some(e=>!c.near[e])
   const base={y,plane:'bottom',inset:.035,name:'base'}
   const coherentUpper=facadeStreet&&level>0
   const head={y:y+2.57,inset:coherentUpper?.035:.043,name:'head'}
   const parapet=!!detailCells?.has(c.id)&&!above&&!local.some(Boolean)
   const eave={parapet,y:tower&&!parapet?hi-.57:hi,plane:'top',lid:true,inset:above?.035:facadeStreet?.052:.067,name:'eave'}
   const commercial=motifs&&bangladesh&&kind==='mall'?mallFront(c,level,frontsFor,kindAt):null
   const rows=relief?[
    base,{y:y+.22,inset:.035,name:'base'},
    {y:y+.34,inset:.036,name:'threshold',recess:.115},
    {y:y+2.22,inset:.048,name:'window',recess:.115},
    {y:y+2.36,inset:.048,name:'soffit'},head,eave
   ]:[
    base,{y:y+.22,inset:.035,name:'base'},
    {y:y+.57,inset:coherentUpper?.035:facadeStreet?.023:.008,name:'balcony'},
    {y:y+.78,inset:coherentUpper?.035:facadeStreet?.023:.008,name:'balcony'},
    {y:y+.93,inset:coherentUpper?.035:.048,name:'sill',pocket:coherentUpper},
    {y:y+2.22,inset:coherentUpper?.035:.048,name:'window',pocket:coherentUpper},head,eave
   ]
   // A plane shared by vertical voxels must be the same shape from either side.
   if(above){rows.at(-1).lid=false;rows.at(-1).inset=.035}
   const surfaceRows=(detail?rows:[rows[0],rows[2],rows[5],rows.at(-1)])
   const rings=surfaceRows.map(row=>crown(c,row,d=>flags(d,row.plane),knots,d=>current(d,row.plane),fronts,motifs&&!above?walkway:[],facadeStreet,buildingSeed,commercial?.entry?commercial.edge:-1))
   const {tags}=rings[0]
   const group={cellId:c.id,level}
   for(let edge=0;edge<4;edge++){
    // The balcony band is carved from the same shell; jointly occupied coplanar bays share its endpoint.
    const shared=motifs&&level>0&&!local[edge]&&[c.near[(edge+3)%4],c.near[(edge+1)%4]].some(d=>{
     if(!on(d,level))return false
     const e=edgeIndex(d,c)
     const next=(e+(edge===(edgeIndex(c,d)+1)%4?3:1))%4
     return !on(d.near[next],level)
    })
    const mall=commercial?.edge===edge?commercial:null
    const side=coherentUpper&&!local[edge]&&!fronts.has(edge)?returnElevation(buildingSeed,edge):null
    const openings=side&&decorated?[]:null
    append(parts,{...group,face:'side',edge},()=>{
     for(let k=1;k<rings.length;k++){
      const lo=rings[k-1].rim,high=rings[k].rim
      for(let i=0;i<tags.length;i++){
       const tag=tags[i]
       if(tag.edge!==edge||local[edge]&&!tag.corner)continue
       const j=(i+1)%tags.length
       const slot=surfaceRows[k]
       const opening=side&&slot.name==='window'&&!tag.corner&&(tag.bay===side.window||tag.bay===side.vent)
       const material=mall?mallElevation(tone,slot,tag,mall.entry):opening&&decorated?tone:facadeStreet?coherentFacade([tone,roof,trim],level,slot,tag,buildingSeed,kind,above,fronts.has(edge),side):
        facade([tone,roof,trim],level,surfaceRows[k],tag,shared,seed)
       wall(draw,lo[i],lo[j],high[j],high[i],material)
       if(opening&&openings)openings.push([lo[i],lo[j],high[j],high[i],tag.bay===side.vent])
      }
     }
    })
    if(openings?.length)append(parts,{...group,face:'side',edge,accessory:true},()=>{
     for(const [a,b,c1,d,vent] of openings)returnOpenings(draw,a,b,c1,d,c.center,vent)
    })
    if(mall)append(parts,{...group,face:'side',edge,accessory:true},()=>emitMallBand(draw,c,edge,y,mall.joint))
    if(mall&&level===0)append(parts,{...group,face:'side',edge,accessory:true,fitout:mall.entry?'portal':'tenant'},()=>
     emitMallFitout(draw,c,edge,y,mall.entry,mall.joint[mall.entry?1:0]))
    if(decorated&&!local[edge]&&!mall)append(parts,{...group,face:'side',edge,accessory:true},()=>
     emitBangladeshFrontage(draw,c,edge,level,kind,y,{street:!c.near[edge]&&fronts.has(edge),seed:facadeStreet&&level?buildingSeed:seed,facadeStreet}))
   }
   if(!above)append(parts,{...group,face:'top'},()=>{
    const rim=rings.at(-1).rim
    if(!motifs){cap(draw,rim,point3(c.center,hi),roof);return}
    const tier=parapet?hi-.09:tower?hi-.23:hi-.31
    const inner=rim.map(p=>point3(mix([p[0],p[2]],c.center,parapet ? .028 : tower ? .39 : .16),tier))
    for(let i=0;i<rim.length;i++){
     const j=(i+1)%rim.length
     wall(draw,rim[i],rim[j],inner[j],inner[i],walkway[tags[i].edge]?'stone':facadeStreet?tone:trim)
    }
    cap(draw,inner,point3(c.center,tower&&!parapet?hi:tier),roof)
   })
   if(!above&&decorated&&![...levels.keys()].some(other=>other>level))
    append(parts,{...group,face:'top',accessory:true},()=>{maxHeight=Math.max(maxHeight,emitBangladeshRoof(draw,c,{seed,kind,hi,tower,baseY:parapet?hi-(motifs?.13:.04):undefined}))})
   if(!below)append(occluders,group,()=>cap(draw,rings[0].rim,point3(c.center,y),'concrete',true))
   if(motifs&&level>0&&!below){
    const exposed=[0,1,2,3].filter(i=>!local[i])
    if(exposed.length){
     const edge=exposed[seed%exposed.length]
     append(parts,{...group,face:'side',edge},()=>support(draw,c,edge,y,seed>>>5))
    }
   }
   maxHeight=Math.max(maxHeight,hi)
  }
 }
 if(groundCache)for(const id of groundCache.keys())if(!ground.has(nodes.get(id))||stock.has(nodes.get(id)))groundCache.delete(id)
 const planted=c=>c&&!stock.has(c)&&ground.get(c)==='green'
 for(const [c,kind] of [...ground].sort(([a],[b])=>compare(a.id,b.id))){
  if(stock.has(c))continue
  const joined=c.near.map(planted)
  append(parts,{cellId:c.id,level:0,face:'top'},()=>{
   if(!groundCache){maxHeight=Math.max(maxHeight,emitGroundPlace(draw,c,kind,joined,baseY));return}
   const mask=joined.reduce((bits,on,e)=>on?bits|1<<e:bits,0),key=[kind,mask,baseY].join(':')
   let patch=groundCache.get(c.id)
   if(!patch||patch.key!==key||patch.corners!==c.corners){
    const local=new Mesh(),height=emitGroundPlace(triangles(local),c,kind,joined,baseY)
    patch={key,corners:c.corners,height,v:Float64Array.from(local.v),i:Uint16Array.from(local.i)}
    groundCache.set(c.id,patch)
   }
   const offset=mesh.v.length/11
   for(const n of patch.v)mesh.v.push(n)
   for(const i of patch.i)mesh.i.push(i+offset)
   maxHeight=Math.max(maxHeight,patch.height)
  })
 }
 return {parts,occluders,maxHeight}
}
