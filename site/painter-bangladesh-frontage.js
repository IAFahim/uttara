const paint=['oxide','aqua','bluegray','moss','terracotta','shutter']
const enamel=['bluegray','oxide','moss','terracotta','aqua','dark']
const lime=['cream','plaster','sand','rose','aqua','white']
const pigment=['brick','terracotta','mud','oxide','trunk','brick']
const profile=[
 [[0,.15],[.42,0],[1,.09],[.88,.56],[.25,.95]],
 [[0,0],[.65,.08],[1,.48],[.65,.91],[.21,.75]],
 [[.09,.3],[.45,0],[.98,.21],[.84,.86],[0,1]],
 [[.15,.11],[1,0],[.78,.75],[.32,1],[0,.67]],
 [[0,.38],[.27,0],[.92,.17],[1,.74],[.46,1],[.07,.86]],
 [[.03,.13],[.88,0],[1,.57],[.49,1],[0,.72]]
]

function extrude(draw,front,back,face,edge){
 for(let i=1;i+1<front.length;i++){
  draw(front[0],front[i],front[i+1],face)
  draw(back[0],back[i+1],back[i],edge)
 }
 for(let i=0,j=front.length-1;i<front.length;j=i++){
  draw(front[i],front[j],back[j],edge)
  draw(front[i],back[j],back[i],edge)
 }
}

export const balconyRight=(seed,edge)=>((seed>>>3)+edge*3)%5>1

export function emitBangladeshFrontage(draw,c,edge,level,kind,y,{street,seed,facadeStreet=false}){
 if(!street)return
 const a=c.corners[edge],b=c.corners[(edge+1)%4],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz)
 if(width<2)return
 const cx=c.center[0],cz=c.center[1],salt=(seed+Math.imul(edge+1,2654435761))>>>0
 const variety=shift=>(salt>>>shift)%6
 const at=(t,h,d)=>{
  if(facadeStreet&&level)d+=.019
  const x=a[0]+dx*t,z=a[1]+dz*t
  return [x+(cx-x)*d,y+h,z+(cz-z)*d]
 }
 const plate=(points,d,k,face,side=face)=>{
  extrude(draw,points.map(([u,v])=>at(u,v,d)),points.map(([u,v])=>at(u,v,k)),face,side)
 }
 const rect=(x,z,X,Z,d,k,color,side=color)=>plate([[x,z],[X,z],[X,Z],[x,Z]],d,k,color,side)
 const rod=(x,z,X,Z,thick,d,k,color)=>{
  const lx=(X-x)*width,ly=Z-z,length=Math.hypot(lx,ly),nx=ly*thick/(2*width*length),ny=-lx*thick/(2*length)
  plate([[x+nx,z+ny],[X+nx,Z+ny],[X-nx,Z-ny],[x-nx,z-ny]],d,k,color)
 }
 if(facadeStreet&&level===0&&kind!=='shop'&&kind!=='mall'){
  rect(.18,.24,.40,2.10,.096,.151,'grille')
  rect(.172,.22,.408,.30,.079,.167,'stone')
  rect(.17,2.09,.41,2.22,.083,.157,'concrete')
  for(let i=0;i<7;i++){
   const t=.202+i*.029
   rect(t,.30,t+.005,2.09,.088,.10,'dark')
  }
  return
 }
 const surface=variety(9),chip=profile[surface],u=.49+(surface%2)*.015
 const z0=level?.23:.54
 if(!facadeStreet||level===0)plate(chip.map(([t,h])=>[u+(t-.5)*.06,z0+h*(level?.36:1.02)]),.014,.052,lime[surface],'concrete')
 for(let i=0;i<(!facadeStreet||level===0?3:0);i++){
  const x=u+(i%2?-.004:-.017),h=z0+.13+i*(level?.068:.165)
  rect(x,h,x+.022+(i%2)*.005,h+(level?.037:.079),.011-i*.0004,.057,pigment[surface])
 }
 if(level){
  const grill=variety(0),metal=['grille','bluegray','dark','grille','moss','dark'][grill]
  const start=balconyRight(seed,edge)?.565:.125
  const l=facadeStreet?start:.15+(grill%2)*.023,r=facadeStreet?start+.32:.85-(grill%3)*.015,h=.85,H=(facadeStreet?1.57:1.79)+(grill%3)*.09
  rect(l-.009,H,r+.009,H+.08,.004,.036,metal)
  rect(l-.006,h,r+.006,h+.052,.006,.034,metal)
  const bays=3+(grill%3),pitch=(r-l)/bays
  for(let i=0;i<=bays;i++){
   const t=l+pitch*i,w=Math.min(.010,.047/width)
   rect(t-w,h+.032,t+w,H+.025,.010,.031,metal)
   if(i===0||i===bays)rect(t-w*.8,.74,t+w*.8,h+.038,.0025,.052,metal)
   if(i===bays)break
   const end=t+pitch,mid=(t+end)*.5,low=h+.17,top=H-.11
   if(grill===0||grill===3){
    rect(mid-w,h+.045,mid+w,H+.012,.013,.029,metal)
    if(grill===3)rod(t,top,mid,low,.058,.018,.033,metal)
   }else if(grill===1||grill===4){
    const ym=(top+low)*.5
    rod(t,ym,mid,top,.065,.013,.029,metal)
    rod(mid,top,end,ym,.065,.013,.029,metal)
    if(grill===4){
     rod(t,ym,mid,low,.065,.016,.033,metal)
     rod(mid,low,end,ym,.065,.016,.033,metal)
    }
   }else{
    rod(t,low,end,top,.065,.013,.029,metal)
    if(grill===5)rod(t,top,end,low,.065,.019,.034,metal)
   }
  }
  if(grill===0||grill===2)rect(l,h+.42,r,h+.48,.018,.037,metal)
  return
 }
 const shutter=variety(1),stock=paint[shutter],L=.16,R=.427
 const sill=.37+(shutter%3)*.15,lintel=2.15,bands=6+(shutter%3)*2
 const folds=[]
 for(let i=0;i<=bands;i++){
  const v=sill+(lintel-sill)*i/bands
  folds.push([v,.112])
  if(i<bands)folds.push([v+.42*(lintel-sill)/bands,.095])
 }
 const left=folds.map(([h,d])=>at(L,h,d)),right=folds.map(([h,d])=>at(R,h,d))
 const backL=folds.map(([h])=>at(L,h,.172)),backR=folds.map(([h])=>at(R,h,.172))
 const quad=(a,b,c,d,col)=>{draw(a,b,c,col);draw(a,c,d,col)}
 for(let i=0;i+1<folds.length;i++){
  const band=i>>1,accent=band===1+(shutter%4)||shutter>2&&band===bands-2
  quad(left[i],right[i],right[i+1],left[i+1],accent?lime[shutter]:stock)
  quad(backL[i],left[i],left[i+1],backL[i+1],'metal')
  quad(right[i],backR[i],backR[i+1],right[i+1],'metal')
  quad(backR[i],backL[i],backL[i+1],backR[i+1],'metal')
 }
 const n=folds.length-1
 quad(backL[0],backR[0],right[0],left[0],'metal')
 quad(left[n],right[n],backR[n],backL[n],'metal')
 const sign=variety(14),mid=.65+(sign%3)*.036,half=.105+(sign%2)*.022
 const low=1.83+(sign%3)*.04,high=2.39,board=enamel[sign],ink=sign===4?'dark':'cream'
 for(const t of [mid-half*.77,mid+half*.77]){
  rect(t-.005,high-.019,t+.005,2.54,.016,.035,'metal')
  rect(t-.011,2.49,t+.011,2.56,.023,.063,'metal')
 }
 const shape=sign%3===0?[[-1,.16],[-.88,0],[.9,0],[1,.15],[1,.84],[.88,1],[-.88,1],[-1,.85]]:
  sign%3===1?[[-1,0],[1,0],[1,.78],[.83,1],[-.84,1],[-1,.77]]:[[-1,0],[.83,0],[1,.24],[1,1],[-1,1]]
 plate(shape.map(([t,h])=>[mid+t*half,low+h*(high-low)]),.009,.045,board,'trunk')
 const pic=(p,color,depth=.006)=>plate(p.map(([t,h])=>[mid+t*half,low+h*(high-low)]),depth,.014,color)
 if(sign===0){
  pic([[-.46,.54],[.32,.54],[.22,.25],[-.28,.25]],ink)
  pic([[-.54,.2],[.43,.2],[.34,.13],[-.39,.13]],'gold')
 }else if(sign===1){
  pic([[-.59,.29],[-.08,.15],[-.08,.68],[-.59,.8]],ink)
  pic([[.015,.15],[.55,.3],[.55,.8],[.015,.68]],'gold')
 }else if(sign===2){
  pic([[-.62,.48],[-.18,.23],[.23,.39],[.39,.52],[.14,.7],[-.17,.71]],ink)
  pic([[.29,.48],[.63,.27],[.63,.73]],'gold',.004)
 }else if(sign===3){
  pic([[-.53,.23],[-.35,.58],[.22,.81],[.50,.78],[.3,.43],[-.15,.25]],ink)
 }else if(sign===4){
  pic([[-.50,.56],[-.30,.23],[.29,.23],[.52,.56]],ink)
  pic([[-.33,.65],[.08,.84],[.38,.62]],'cream')
 }else{
  pic([[-.53,.26],[.43,.26],[.43,.40],[-.53,.4]],ink)
  pic([[-.42,.48],[.28,.48],[.40,.61],[-.32,.75]],'gold')
 }
}
