import {Mesh,swatch,polygonArea} from '../render-geometry.js'

export const smuctId='w875683196'
const pin=[[-883.7,-1554.9],[-830.6,-1561.4],[-825.7,-1564.4],[-824.2,-1569.3],[-826,-1575.3],[-830.8,-1579.1],[-885.8,-1572.4]]
const origin=[-884.75,-1563.65],ux=.9925909902478242,un=-.12150360520924397
export const smuctPoint=(s,t)=>[origin[0]+ux*s-un*t,origin[1]+un*s+ux*t]
const local=([x,n])=>[(x-origin[0])*ux+(n-origin[1])*un,-(x-origin[0])*un+(n-origin[1])*ux]
export const smuctEvidence=Object.freeze({mappedId:smuctId,campusReportedStoreys:10,measuredHeight:null,nominalMaximumHeightMetres:33.283,facadeStatus:'front and two sides reference-led; rear unverified',year:2025})
export function matchesSmuct(f){
  if(f?.id!==smuctId||f.osmId!==smuctId||f.name!=='Shanto-Mariam University of Creative Technology'||!Array.isArray(f.pts))return false
  const near=(a,b)=>Array.isArray(a)&&Math.hypot(a[0]-b[0],a[1]-b[1])<=.32
  const p=f.pts.length===8&&near(f.pts[0],f.pts[7])?f.pts.slice(0,-1):f.pts
  return p.length===7&&[1,-1].some(d=>p.some((_,j)=>pin.every((v,i)=>near(v,p[(j+7+d*i)%7]))))
}
function roundedNose(start,inset){
  const p=pin.map(local),s=1-inset/8.80
  p[0][0]=p[6][0]=start;p[0][1]=8.8;p[6][1]=-8.8
  const a=p.map(([x,y])=>[x>=52?53+(x-53)*s:x,y*s]),out=[a[0]]
  for(let j=1;j<6;j++){
    const x=a[j],prev=a[j-1],next=a[j+1]
    const point=(q,dist)=>{const d=Math.hypot(q[0]-x[0],q[1]-x[1]);return x.map((n,i)=>n+(q[i]-n)*Math.min(dist/d,.46))}
    const b=point(prev,2.6),c=point(next,2.6)
    for(let k=0;k<=5;k++){const t=k/5;out.push(b.map((z,i)=>(1-t)**2*z+2*t*(1-t)*x[i]+t*t*c[i]))}
  }
  out.push(a.at(-1));return out
}
function helpers(m){
  const flat=(r,y,finish,up)=>{
    const p=r.map(([s,t])=>smuctPoint(s,t)),v=m.v.length,i=m.i.length
    m.face([p],y,swatch(finish))
    if(up)return
    for(let j=v+4;j<m.v.length;j+=11)m.v[j]=-1
    for(let j=i;j<m.i.length;j+=3)[m.i[j+1],m.i[j+2]]=[m.i[j+2],m.i[j+1]]
  }
  const shell=(r,lo,hi,finish,caps=true)=>{
    const p=r.map(([s,t])=>smuctPoint(s,t)),mat=swatch(finish),sign=polygonArea(p)>0?1:-1
    for(let j=0;j<p.length;j++)m.wall(p[j],p[(j+1)%p.length],lo,hi,mat,0,0,sign)
    if(caps){flat(r,hi,finish,true);flat(r,lo,finish,false)}
  }
  const rect=(a,b,c,d,y,h,mat)=>shell([[a,c],[b,c],[b,d],[a,d]],y,y+h,mat)
  const post=(s,t,r,y,h,mat)=>shell(Array.from({length:12},(_,i)=>[s+r*Math.cos(i*Math.PI/6),t+r*Math.sin(i*Math.PI/6)]),y,y+h,mat)
  return {shell,rect,post,flat}
}
export function appendSmuct(m,f){
  if(!matchesSmuct(f))return false
  const {shell,rect,post,flat}=helpers(m)
  const p=pin.map(local)
  shell(p,0,.18,'stone')
  rect(.5,47,-7.6,7.6,.18,2.87,'plaster')
  rect(46.8,51.5,-4.9,4.9,.18,2.85,'glass')
  for(const x of [49.2,54.2])for(const t of [-6.15,5.95])post(x,t,.32,.18,3.04,'cream')
  for(const t of [-2.95,3.85])post(57.6,t,.36,.18,3.04,'cream')
  const band=(low,high,setback,finish)=>shell(roundedNose(.45+setback,setback),low,high,finish)
  band(3.22,3.54,.04,'white');band(3.54,4.14,.29,'cream')
  band(4.14,4.28,.08,'white');band(4.28,4.36,.34,'concrete')
  const r=roundedNose(1,1.01)
  const wall=(a,b,lo,hi,mat)=>m.wall(smuctPoint(...a),smuctPoint(...b),lo,hi,swatch(mat),0,0,-1)
  let carry=.35,panel=0
  for(let i=0;i<r.length;i++){
    const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),along=d=>[a[0]+dx*d/len,a[1]+dy*d/len]
    let begin=0
    for(;carry<len;carry+=.86){
      const [x,t]=along(carry)
      wall(along(begin),[x,t],4.36,6.57,['bluegray','bluegray','aqua','bluegray','bluegray','aqua','bluegray'][panel%7])
      post(x-dy/len*.05,t+dx/len*.05,.050,4.36,2.21,panel%5===0?'paint':'metal')
      begin=carry;panel++
    }
    wall(along(begin),b,4.36,6.57,['bluegray','bluegray','aqua','bluegray','bluegray','aqua','bluegray'][panel%7]);carry-=len
  }
  band(6.57,6.74,.09,'white');band(6.74,7.24,.37,'cream')
  band(7.24,7.38,.11,'white');band(7.38,7.68,.44,'plaster')
  band(7.68,7.84,.12,'paint');band(7.84,8.09,.63,'cream')
  const stack=[[8.09,55.15],[11.11,54.05],[14.13,46.42],[17.15,39.55],[20.17,33.35],[23.19,33.35],[26.21,33.35],[29.23,33.35],[32.25,33.35]]
  const edge=(x,margin=0)=>{
    const near=.64+margin,n=8.30-margin,front=x-margin,r=Math.max(.26,1.25-margin),tail=.12
    return [[near,-n],[front-r,-n],[front-r*.34,-n+r*.10],[front-r*.10,-n+r*.34],[front,-n+r],[front,n-tail],[front-tail,n],[near,n]]
  }
  let previous
  const layer=(r,lo,hi,mat)=>{
    if(previous){
      const [p,finish]=previous,up=Math.abs(polygonArea(p))>Math.abs(polygonArea(r))
      for(let i=0,j=p.length-1;i<p.length;j=i++){
        const ramp=[p[j],p[i],r[i],r[j]]
        if(Math.abs(polygonArea(ramp))>.0001)flat(ramp,lo,up?finish:mat,up)
      }
    }
    shell(r,lo,hi,mat,false)
    previous=[r,mat]
  }
  for(let j=0;j<stack.length-1;j++){
    const [y,x]=stack[j],top=stack[j+1][0],p=edge(x,.72)
    layer(edge(x),y,y+.22,'white')
    layer(edge(x,.26),y+.22,y+.88,'cream')
    layer(edge(x,.04),y+.88,y+1.08,'white')
    layer(p,y+1.08,top-.53,'glass')
    layer(edge(x,.14),top-.53,top-.17,'cream')
    layer(edge(x),top-.17,top,'white')
    for(let u=.82;u<x-1.82;u+=1.92)for(const side of [-1,1]){
      const t=side*7.59
      rect(u,u+.10,t-.055,t+.055,y+1.08,top-.53-y-1.08,'bluegray')
    }
    for(let i=1;i<7;i++){
      const a=p[i],b=p[i+1],dx=b[0]-a[0],dt=b[1]-a[1],d=Math.hypot(dx,dt),count=Math.ceil(d/1.84)
      for(let k=1;k<count;k++){
        const s=a[0]+dx*k/count,t=a[1]+dt*k/count
        post(s+dt/d*.057,t-dx/d*.057,.06,y+1.08,top-.53-y-1.08,'cream')
      }
    }
  }
  const rail=(x,top,back)=>{
    rect(x-.18,x+.08,-7.12,7.12,top,.43,'cream')
    for(const t of [-7.29,7.12])rect(back,x-.18,t,t+.17,top,.43,'cream')
    for(let t=-6.98;t<7.03;t+=.84)rect(x-.11,x-.06,t,t+.05,top+.43,.35,'metal')
    rect(x-.129,x-.038,-7.01,7.07,top+.779,.074,'metal')
  }
  const plants=(x,top,start,end)=>{
    let prev
    for(let j=0;j<=29;j++){
      const t=start+j*(end-start)/29,wiggle=Math.sin(j*1.71)*.062,drop=.36+.23*Math.cos(j*.94)+.23*Math.sin(j*.52)
      const row=[[x-1.15,t,.55],[x-.66+wiggle,t,1.01+.16*Math.sin(j*.71)],[x-.18+wiggle,t,1.09+.16*Math.sin(j*.93)],[x+.04+wiggle,t,.82+.06*Math.cos(j*2)],[x+wiggle,t,.34-drop]]
      const ids=row.map(([s,v,y],k)=>{const [e,n]=smuctPoint(s,v);return m.vert(e,top+y,n,ux*(k-1)*.34,1-k*.21,un*(k-1)*.34,swatch('leaf'),0,0,0,0)})
      if(prev)for(let k=1;k<5;k++)m.quad(prev[k-1],prev[k],ids[k],ids[k-1])
      prev=ids
    }
  }
  const pergola=(start,end,top,rise)=>{
    const x=[start+.46,(start+end)/2,end-.46],y=top+rise
    for(const s of [x[0],x[2]])for(const t of [-6.58,6.58])post(s,t,.28,top,rise,'white')
    for(const t of [-6.58,6.58])rect(start-.42,end+.42,t-.55,t+.55,y,.35,'cream')
    for(const s of x)rect(s-.48,s+.48,-6.02,6.02,y+.055,.29,'white')
    for(const t of [-2.5,2.5])rect(start+.17,end-.17,t-.15,t+.15,y+.103,.208,'cream')
  }
  for(const [line,start,end,rise] of [[14.13,46.5,53.42,4.08],[17.15,39.81,45.94,3.96],[20.17,33.72,39.10,3.86]]){
    rail(end-.48,line,start)
    plants(end-.66,line,-6.9,6.85)
    pergola(start,end,line,rise)
  }
  const roof=edge(33.35,.055)
  layer(roof,32.25,32.43,'roof');flat(roof,32.43,'roof',true)
  rail(32.58,32.43,1.06)
  for(const [a,b] of [[1.32,3.22],[28.08,31.55]])for(const sign of [-1,1]){
    const span=(p,q)=>[Math.min(p*sign,q*sign),Math.max(p*sign,q*sign)]
    const cap=a>10?33.11:32.83
    rect(a-.18,b+.16,...span(8.16,8.38),3.21,cap-3.21,'bluegray')
    for(let s=a;s<=b;s+=.265)rect(s,s+.126,...span(8.24,8.65),3.17,cap-3.17,'white')
  }
  for(const t of [-6.98,6.98])rect(27.94,31.65,t-.32,t+.32,32.43,.71,'white')
  for(let x=28.02;x<31.53;x+=.37)rect(x,x+.105,-6.64,6.64,32.52,.19,'cream')
  return true
}
export function smuctMesh(feature){const mesh=new Mesh();return appendSmuct(mesh,feature)?mesh:null}
export function appendSmuctStudyContext(m){
  const {rect}=helpers(m)
  rect(-28,100,-45,37,-.56,.35,'ground')
  rect(66.8,83.2,-45,37,-.20,.13,'asphalt')
  rect(60.9,66.8,-28,22,-.12,.12,'stone')
  rect(47,61.6,-19,-9.12,-.105,.13,'stone')
  for(const t of [-18.5,-11.0])rect(54.4,55.03,t-.2,t+.2,.025,3.3,'cream')
  rect(54.2,55.24,-18.88,-10.56,3.325,.38,'white')
  rect(54.67,55.31,-18.65,-10.78,3.705,.53,'glass')
  rect(53.94,54.25,-18.55,-15.10,.025,2.36,'brick')
  for(let j=0;j<15;j++){const t=-18.51+j*.216;rect(54.27,54.43,t,t+.09,.025,3.11,'cream')}
  rect(54.04,54.81,-10.43,-9.24,.025,1.29,'dark')
  for(let j=0;j<5;j++){const t=-10.38+j*.25;rect(54.27,54.39,t,t+.052,1.315,1.48,'metal')}
}
