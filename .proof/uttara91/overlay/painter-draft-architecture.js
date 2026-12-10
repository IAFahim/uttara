const lerp=(a,b,t)=>a+(b-a)*t
const width=(c,e)=>Math.hypot(c.corners[(e+1)%4][0]-c.corners[e][0],c.corners[(e+1)%4][1]-c.corners[e][1])

const depth=(c,e)=>{
 const [a,b,d,f]=[0,1,2,3].map(i=>c.corners[(e+i)%4]),dx=b[0]-a[0],dz=b[1]-a[1]
 return Math.min(dx*(d[1]-a[1])-dz*(d[0]-a[0]),dx*(f[1]-a[1])-dz*(f[0]-a[0]))/width(c,e)
}

export const draftKitEnabled=search=>new URLSearchParams(search).get('kit')==='uttara'

export function draftRecipes(c,kind,level,fronts,on,hasGroundIntent){
 if(c.mappedId||kind==='mall')return null
 const exposed=[0,1,2,3].filter(e=>!on(c.near[e],level))
 const main=exposed.filter(e=>!c.near[e]&&fronts.has(e)&&width(c,e)>=3.8&&depth(c,e)>=3).sort((a,b)=>width(c,b)-width(c,a)||a-b)[0]
 if(main===undefined)return null
 const faces=[]
 if(level===1&&!on(c,0)&&!hasGroundIntent){
  const a=c.near[(main+3)%4],b=c.near[(main+1)%4]
  if(on(a,0)&&on(a,1)&&on(b,0)&&on(b,1)&&width(c,main)>=5.4&&depth(c,main)>=4.4)return {faces,passage:main}
  return null
 }
 if(level>0&&!on(c,level-1))return null
 const type=level===0?(kind==='shop'?'retail':null):(kind==='shop'?'gallery':level>=2&&!on(c,level+1)?'terrace':'balcony')
 if(!type)return null
 faces[main]=type
 if(type!=='retail'){
  const side=exposed.find(e=>e!==main&&(e+2)%4!==main&&!c.near[e]&&fronts.has(e)&&width(c,e)>=4.8&&depth(c,e)>=2.8)
  if(side!==undefined)faces[side]='return'
 }
 return {faces,passage:null}
}

export function draftReveal(type,slot,t){
 const tap=(a,b,d)=>d*Math.max(0,Math.min(1,(t-a)/.031,(b-t)/.031))
 if(type==='retail'){
  if(!['threshold','balcony','window','soffit'].includes(slot))return 0
  return Math.max(tap(.094,.442,.125),tap(.558,.906,.165))
 }
 if(type==='return')return slot==='window'||slot==='sill'?tap(.22,.78,.087):0
 if(type==='terrace')return ['balcony','sill','window','head'].includes(slot)?tap(.083,.925,.168):0
 if(type==='balcony'||type==='gallery')return slot==='window'||slot==='sill'?tap(.085,.915,type==='balcony'?.109:.077):0
 return 0
}

export function draftMaterial(type,row,tag,tone){
 if(tag.corner)return null
 const b=tag.bay
 if(type==='retail'){
  if(row==='window'&&b===2)return 'shutter'
  if(row==='window'&&b===6)return 'glass'
  if(row==='window'&&(b===1||b===3||b===5||b===7))return 'dark'
  if(row==='soffit'&&b>0&&b<8)return 'concrete'
  if((row==='threshold'||row==='balcony')&&(b===2||b===6))return 'stone'
  return row==='eave'?null:tone
 }
 if(row==='window'&&(b===2||b===6||type==='return'&&b===3))return type==='return'?'bluegray':'glass'
 if(row==='window'&&b===4)return 'brick'
 if(row==='sill'&&type==='terrace')return 'concrete'
 return null
}

export function makeDraftSpace(draw,c,e,y){
 const a=c.corners[e],b=c.corners[(e+1)%4],d=c.corners[(e+2)%4],f=c.corners[(e+3)%4]
 const p=(t,h,inset)=>[lerp(lerp(a[0],b[0],t),lerp(f[0],d[0],t),inset),y+h,lerp(lerp(a[1],b[1],t),lerp(f[1],d[1],t),inset)]
 const q=(a,b,c,d,m)=>{draw(a,b,c,m);draw(a,c,d,m)}
 const box=(l,r,lo,hi,n,f,m)=>{
  const a=p(l,lo,n),b=p(r,lo,n),c=p(r,hi,n),d=p(l,hi,n)
  const e=p(l,lo,f),g=p(r,lo,f),h=p(r,hi,f),i=p(l,hi,f)
  q(a,b,c,d,m);q(g,e,i,h,m);q(e,a,d,i,m);q(b,g,h,c,m);q(d,c,h,i,m);q(e,g,b,a,m)
 }
 return {p,box}
}

export function emitDraftFixture(draw,c,e,y,type){
 const {box}=makeDraftSpace(draw,c,e,y),w=width(c,e)
 if(type==='retail'){
  box(.102,.899,2.45,2.59,.007,.208,'concrete')
  for(const [a,b] of [[.145,.399],[.603,.852]])box(a,b,.203,.244,.042,.147,'stone')
  return
 }
 if(type==='return'){
  box(.267,.733,.87,.94,.020,.145,'concrete')
  for(const t of [.32,.43,.54,.65])box(t,t+.014,.94,1.81,.028,.056,'grille')
  box(.27,.73,1.81,1.85,.022,.063,'grille')
  return
 }
 if(type==='gallery'){
  box(.116,.881,1.69,1.79,.014,.072,'concrete')
  return
 }
 const terr=type==='terrace',l=terr?.124:.192,r=terr?.882:.808,inner=terr?.232:.179
 box(l,r,.55,.689,.009,inner,'concrete')
 box(l,r,1.54,1.60,.015,.057,'grille')
 const count=Math.max(4,Math.min(12,Math.ceil(w*(r-l)/.58))),half=Math.min(.008,.043/w)
 for(let i=0;i<=count;i++){
  const mid=lerp(l+2*half,r-2*half,i/count)
  box(mid-half,mid+half,.689,1.54,.027,.045,'grille')
 }
}

export function emitDraftPassage(draw,c,e,y,foot=y-3.2){
 const {box}=makeDraftSpace(draw,c,e,y)
 for(const [l,r] of [[.075,.147],[.855,.927]])box(l,r,foot-y,-.235,.185,.264,'concrete')
 box(.075,.927,-.235,.075,.192,.257,'concrete')
}
