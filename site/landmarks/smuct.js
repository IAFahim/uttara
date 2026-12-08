import {Mesh,swatch,polygonArea} from '../render-geometry.js'

export const smuctId='w875683196'
const pin=[[-883.7,-1554.9],[-830.6,-1561.4],[-825.7,-1564.4],[-824.2,-1569.3],[-826,-1575.3],[-830.8,-1579.1],[-885.8,-1572.4]]
const origin=[-884.75,-1563.65],ux=.9925909902478242,un=-.12150360520924397
export const smuctPoint=(s,t)=>[origin[0]+ux*s-un*t,origin[1]+un*s+ux*t]
const local=([x,n])=>[(x-origin[0])*ux+(n-origin[1])*un,-(x-origin[0])*un+(n-origin[1])*ux]
export const smuctEvidence=Object.freeze({mappedId:smuctId,campusReportedStoreys:10,measuredHeight:null,facadeStatus:'reference-led estimate',year:2025})
export function matchesSmuct(f){
  if(f?.id!==smuctId||!Array.isArray(f.pts))return false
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
  const shell=(r,lo,hi,finish,caps=true)=>{
    const p=r.map(([s,t])=>smuctPoint(s,t)),mat=swatch(finish),sign=polygonArea(p)>0?1:-1
    for(let j=0;j<p.length;j++)m.wall(p[j],p[(j+1)%p.length],lo,hi,mat,0,0,sign)
    if(!caps)return
    m.face([p],hi,mat)
    const v=m.v.length,i=m.i.length;m.face([p],lo,mat)
    for(let j=v+4;j<m.v.length;j+=11)m.v[j]=-1
    for(let j=i;j<m.i.length;j+=3)[m.i[j+1],m.i[j+2]]=[m.i[j+2],m.i[j+1]]
  }
  const rect=(a,b,c,d,y,h,mat)=>shell([[a,c],[b,c],[b,d],[a,d]],y,y+h,mat)
  const post=(s,t,r,y,h,mat)=>shell(Array.from({length:12},(_,i)=>[s+r*Math.cos(i*Math.PI/6),t+r*Math.sin(i*Math.PI/6)]),y,y+h,mat)
  return {shell,rect,post}
}
export function appendSmuct(m,f){
  if(!matchesSmuct(f))return false
  const {shell,rect,post}=helpers(m)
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
  const back=.9,front=54.1,south=-8.1,north=8.1
  rect(back,front,south,north,8.09,.22,'white')
  rect(back+.2,front-.6,south+.5,north-.5,8.31,.53,'cream')
  rect(back,front,south,north,8.84,.18,'white')
  rect(back+.4,front-.95,south+.8,north-.8,9.02,1.97,'glass')
  for(let x=back+2;x<front-1;x+=2.68)for(const t of [south+.77,north-.77])rect(x,x+.11,t-.08,t+.08,9.02,1.97,'cream')
  for(let y=south+.92;y<north-.8;y+=2.08)rect(front-.97,front-.79,y,y+.11,9.02,1.97,'cream')
  rect(back-.13,front+.16,south-.2,north+.2,10.99,.26,'white')
  rect(back,front,south,north,11.25,.83,'cream')
  rect(back-.18,front+.21,south-.21,north+.21,12.08,.19,'white')
  rect(back+1.2,front-8,south+1.6,north-1.6,12.27,1.67,'plaster')
  for(const t of [south+.6,north-.6])rect(32.7,front-1.1,t-.19,t+.19,12.27,.62,'cream')
  rect(front-1.47,front-1.05,south+.62,north-.62,12.27,.62,'cream')
  const hedges=[]
  for(let j=0;j<=29;j++){
    const t=-6.93+j*.48,wiggle=Math.sin(j*1.71)*.062,drop=.43+.25*Math.cos(j*.94)+.25*Math.sin(j*.52)
    const row=[[front-2.10,t,12.86],[front-1.71+wiggle,t,13.40+.19*Math.sin(j*.71)],[front-1.10+wiggle,t,13.45+.18*Math.sin(j*.93)],[front-.81+wiggle,t,13.12+.06*Math.cos(j*2)],[front-.85+wiggle,t,12.96-drop]]
    const ids=row.map(([s,t,y],k)=>{const [x,n]=smuctPoint(s,t);return m.vert(x,y,n,ux*(k-1)*.30,1-(k*.21),un*(k-1)*.30,swatch('leaf'),0,0,0,0)})
    if(hedges.length)for(let k=1;k<5;k++)m.quad(hedges.at(-1)[k-1],hedges.at(-1)[k],ids[k],ids[k-1])
    hedges.push(ids)
  }
  for(const x of [38.9,45.0,51.15])for(const t of [-6.3,6.3])rect(x-.30,x+.30,t-.30,t+.30,12.27,4.08,'white')
  for(const t of [-6.3,6.3])rect(37.93,52.18,t-.64,t+.64,16.35,.49,'cream')
  for(const x of [38.5,45,51.55])rect(x-.6,x+.6,-5.65,5.65,16.35,.49,'white')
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
