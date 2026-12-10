const tanks=[
 [.86,1.70,8,'dark','grille'],[.94,1.50,10,'grille','dark'],[.76,2.02,10,'bluegray','dark'],
 [.90,1.91,12,'dark','metal'],[.80,1.63,8,'bluegray','grille'],[1.02,1.48,12,'dark','grille']
]
const dishes=[
 [.68,.21,.64,'white'],[.78,.24,.86,'cream'],[.64,.19,1.00,'metal'],
 [.87,.22,.75,'white'],[.72,.28,.92,'bluegray'],[.82,.20,1.05,'cream']
]
const sheets=[
 [1.75,1.22,.63,.40,0,6,'metal','brick'],[1.95,1.10,.53,.62,.48,7,'oxide','plaster'],
 [1.54,1.38,.75,.38,-.30,7,'bluegray','sand'],[1.88,1.32,.48,.49,-.68,8,'shutter','brick'],
 [2.02,1.18,.60,.60,0,8,'roof','plaster'],[1.66,1.44,.68,.50,.76,6,'terracotta','concrete']
]
const circle=n=>Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)])
const circles=new Map([6,8,10,12].map(n=>[n,circle(n)]))
const quad=(d,a,b,c,e,m)=>{d(a,b,c,m);d(a,c,e,m)}
const join=(d,a,b,m)=>{for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(d,a[i],a[j],b[j],b[i],m)}}
const disk=(d,r,c,m,flip=false)=>{for(let i=0;i<r.length;i++){const j=(i+1)%r.length;d(c,flip?r[j]:r[i],flip?r[i]:r[j],m)}}
function lathe(draw,p,n,profile,cap){
 const cs=circles.get(n)
 let ring=null
 for(const [r,y,m] of profile){
  const next=cs.map(([x,z])=>p(r*x,y,r*z))
  if(ring)join(draw,ring,next,m)
  else disk(draw,next,p(0,y,0),m,true)
  ring=next
 }
 disk(draw,ring,p(0,cap[0],0),cap[1])
}
function tank(draw,p,v){
 const [r,h,n,m,band]=tanks[v]
 lathe(draw,p,n,[[r*.76,0,'concrete'],[r*.76,.26,'stone'],[r*.87,.33,m],[r,.48,m],
  [r,h*.57,m],[r*1.045,h*.60,band],[r,h*.64,m],[r,h-.18,m],[r*.86,h-.05,m],
  [r*.39,h,m],[r*.39,h+.07,band]],[h+.07,band])
}
function dish(draw,p,v){
 const [r,depth,tilt,m]=dishes[v], h=1.11+r*.23
 lathe(draw,p,6,[[.24,0,'stone'],[.24,.15,'stone'],[.095,.23,'metal'],[.095,h,'grille']],[h,'grille'])
 const c=Math.cos(tilt),s=Math.sin(tilt)
 const aperture=(x,y,z)=>p(x,h+c*y+s*z,-s*y+c*z)
 lathe(draw,aperture,10,[[r*.17,-.07,'grille'],[r*.60,depth*.27-.06,'metal'],
  [r,depth-.06,'metal'],[r,depth,m],[r*.55,depth*.22,m]],[0,m])
 const arm=(x,y,z)=>aperture(x,y,z+.36*r-.77*y)
 lathe(draw,arm,6,[[.043,-.025,'dark'],[.043,.59,'grille'],[.085,.62,'metal'],[.085,.75,'cream']],[.75,'cream'])
}
function sheet(draw,p,v){
 const [w,d,h,rise,apex,n,m,wall]=sheets[v], spans=n*2
 let prev=null
 for(let i=0;i<=spans;i++){
  const x=w*(2*i/spans-1),fold=i%2?.085:0, ridge=d*apex
  const row=[p(x,0,-d),p(x,0,d),p(x,h+fold,d),p(x,h+rise+fold,ridge),p(x,h+fold,-d)]
  if(prev)for(let j=0;j<5;j++){
   const k=(j+1)%5
   quad(draw,prev[j],prev[k],row[k],row[j],j===2||j===3?m:j===0?'stone':wall)
  }
  if(i===0||i===spans)disk(draw,row,p(x,h*.48,0),wall,i===0)
  prev=row
 }
}
export function emitBangladeshRoof(draw,c,{seed,kind,hi,tower,baseY}){
 const corners=c.corners, [cx,cz]=c.center, [a,b]=corners
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]), dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
 const radius=Math.min(...corners.map(([x,z],i)=>{
  const [q,r]=corners[(i+1)%4],u=q-x,v=r-z
  return (u*(cz-z)-v*(cx-x))/Math.hypot(u,v)
 }))
 if(!(radius>1.3))return hi
 const slot=(seed>>>16)%8, variant=(seed>>>24)%6
 const mode=(kind==='shop'?['sheet','sheet','none','tank','dish','sheet','dish','none']:
  kind==='apartment'||kind==='mall'?['tank','tank','dish','none','tank','dish','sheet','none']:
  ['sheet','tank','dish','none','dish','sheet','tank','none'])[slot]
 if(mode==='none')return hi
 const s=Math.min(1,radius*.51/2.55),u=radius*((seed&1)?.17:-.17),w=radius*((seed&2)?.17:-.17)
 const base=baseY??(tower?hi-.25:hi-.35)
 let max=hi
 const point=(x,h,z)=>{
  const px=u+s*x,pz=w+s*z,y=base+s*h
  max=Math.max(max,y)
  return [cx+dx*px-dz*pz,y,cz+dz*px+dx*pz]
 }
 if(mode==='tank')tank(draw,point,variant)
 else if(mode==='dish')dish(draw,point,variant)
 else sheet(draw,point,variant)
 return max
}
