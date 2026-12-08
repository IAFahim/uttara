import {Mesh,swatch,polygonArea} from '../render-geometry.js'

const source='w988076683'
const pin=[[-2325.3,-923.3],[-2289.2,-927.6],[-2297.1,-986],[-2313,-983.9],[-2319.5,-988.9],[-2328.9,-983.5],[-2331,-967.4]]
const width=30.26,length=50.46,height=18.288,cx=5.96,cz=48.55,radius=4.99,inner=4.68
const portalAngle=1.975,portalWidth=.118
const windowRanges=[[2.39,3.06],[4.54,5.22],[6.72,7.40],[8.90,9.58],[11.06,11.76],[13.23,13.93]]
const abs=Math.abs,radial=(a,r)=>[cx+r*Math.cos(a),cz+r*Math.sin(a)],rgb=swatch
export const sector18Community=Object.freeze({
  id:source,observedStatus:'dated south-west exterior; plan-matched community-hall volume',
  mappedPlacement:false,reportedMaximumHeightMetres:height,mappedTypeEstimateMetres:9.3,
  plannedWidthMetres:width,plannedLengthMetres:length,mappedWidthMetres:36.355,
  planMatchedBuildingUse:'community centre',
  photoDate:'2022-09-26',
  plan:'https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-rajuk/2024/12/16d126faf6a04248bd9dd88cd4256d76.pdf#page=1',
  publishedPhoto:'https://www.prothomalo.com/amp/story/bangladesh/capital/pq9cq1r90c',
  unmatched:'plan registration differs materially from mapped outline; upper surface and other sides not verified'
})
export const sector18CommunityStudyCameras=Object.freeze({
  southwest:{eye:[-40,4.8,88],target:[11,8.5,33],focal:2.59},
  southwestClose:{eye:[-30,9.6,81],target:[7.1,10.0,36.7],focal:2.48},
  south:{eye:[25,5.7,114],target:[13.2,8.5,34],focal:3.04}
})
export const sector18CylinderSamples=()=>windowRanges.map(([a,b])=>({center:[cx,(a+b)*.5,cz],yaw:portalAngle,radius,halfAngle:portalWidth*.5}))
export function matchesSector18Community(f){
  if(f?.id!==source||f.osmId!==source||f.type!=='yes'||f.name||f.holes?.length||!Array.isArray(f.pts)||f.pts.length!==pin.length)return false
  return pin.some((_,start)=>[1,-1].some(d=>f.pts.every((p,i)=>{
    const q=pin[(start+d*i+pin.length)%pin.length]
    return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.hypot(p[0]-q[0],p[1]-q[1])<.065
  })))
}
export function sector18CommunityStudy(){
  const m=new Mesh()
  const top=(ring,y,mat)=>m.face([ring],y,rgb(mat))
  const side=(a,b,lo,hi,mat,out=1)=>m.wall(a,b,lo,hi,rgb(mat),0,0,out)
  const box=(a,b,c,d,lo,hi,mat,roof=mat)=>{
    if(!(a<b&&c<d&&lo<hi))return
    const p=[[a,c],[b,c],[b,d],[a,d]]
    for(let i=0;i<p.length;i++)side(p[i],p[(i+1)%p.length],lo,hi,mat)
    top(p,hi,roof)
  }
  const west=([[a,b],[lo,hi],x0,x1,mat,roof])=>box(x0,x1,a,b,lo,hi,mat,roof)
  const south=([[a,b],[lo,hi],z0,z1,mat,roof])=>box(a,b,z0,z1,lo,hi,mat,roof)
  const roof=15.91,westEnd=44.01,southStart=9.18
  box(.17,10.63,.08,39.42,0,roof-.08,'concrete','roof')
  box(10.641,width-.07,.08,length-.662,0,roof-.122,'concrete','roof')
  box(.20,10.621,39.433,43.89,0,roof-.14,'concrete','roof')
  box(.15,width,0,.13,0,roof+.09,'plaster')
  box(width-.07,width,.133,length-.21,0,roof+.07,'plaster')
  box(.40,9.40,39.51,44.87,roof-.11,17.71,'white','concrete')
  box(.22,width-.15,.17,41.72,roof-.06,roof+.11,'concrete','roof')
  west([[.17,westEnd],[.02,.64],0,.286,'concrete','stone'])
  const westA=.25,westB=39.66,bays=7,dx=(westB-westA)/bays
  for(let i=0;i<=bays;i++){
    const t=westA+i*dx,w=i===0||i===bays?.445:.285
    west([[t-w*.5,t+w*.5],[.65,roof-.14],.021,.246,i===bays?'cream':'white'])
  }
  const rows=[[.68,3.02],[3.19,6.15],[6.31,9.28],[9.44,12.41],[12.57,15.61]]
  for(const [j,[lo,hi]] of rows.entries()){
    west([[.14,39.82],[hi,hi+.127],0,.302,'white'])
    for(let i=0;i<bays;i++){
      const p=westA+i*dx,a=p+.183,b=p+dx-.185
      if(j>0){
        west([[a,b],[lo+.045,hi-.33],.081,.284,i%3===1?'terracotta':'brick'])
        west([[a+.03,b-.022],[hi-.312,hi-.05],.297,.33,'dark'])
      }else{
        west([[a,b],[lo+.022,hi-.07],.291,.331,'glass'])
        for(let k=1;k<=4;k++)west([[a+(b-a)*k/5-.033,a+(b-a)*k/5+.033],[lo+.04,hi-.085],.182,.281,'gold'])
      }
    }
  }
  west([[39.435,41.55],[.64,17.47],.005,.386,'white','concrete'])
  west([[42.26,45.19],[.64,17.47],.005,.386,'white','concrete'])
  west([[39.52,44.99],[.744,1.26],.003,.247,'concrete'])
  let j0=1.265
  for(const [lo,hi] of windowRanges.slice(0,4)){
    west([[41.555,42.256],[j0,lo+.038],.005,.386,'white','concrete'])
    west([[41.56,42.250],[lo+.04,hi+.31],.179,.197,'dark'])
    west([[41.53,41.59],[lo+.04,hi+.31],.010,.414,'stone'])
    west([[42.24,42.30],[lo+.04,hi+.31],.010,.414,'stone'])
    j0=hi+.316
  }
  west([[41.555,42.256],[j0,17.47],.005,.386,'white','concrete'])
  const bands=[southStart,14.30,18.31,22.44,26.13,30.14]
  south([[southStart,width-.13],[.16,.68],length-.36,length-.035,'concrete','stone'])
  for(const [i,a] of bands.entries()){
    const mat=i===3||i===5?'brick':'white'
    south([[a-.171,a+.171],[.69,roof-.04],length-.518,length-.005,mat])
  }
  for(const [j,[lo,hi]] of rows.entries()){
    south([[southStart,width-.127],[hi+.015,hi+.115],length-.40,length-.003,'white'])
    for(let i=0;i<bands.length-1;i++){
      const a=bands[i]+.183,b=bands[i+1]-.182
      south([[a,b],[lo,hi],length-.629,length-.565,'glass'])
      if(i===2)south([[a+.20,a+.67],[lo,hi],length-.31,length-.014,'terracotta'])
      else for(let k=1;k<=3;k++){
        const x=a+(b-a)*k/4
        south([[x-.055,x+.055],[lo+.016,hi-.036],length-.466,length-.267,k%2?'sand':'gold'])
      }
    }
  }
  south([[southStart,width-.05],[roof-.158,roof+.064],length-.409,length-.002,'white','concrete'])
  const loSlot=portalAngle-portalWidth*.5,hiSlot=portalAngle+portalWidth*.5,notch=.085
  const angles=[...new Set([...Array.from({length:89},(_,i)=>i*2*Math.PI/88),loSlot,hiSlot,portalAngle-notch,portalAngle+notch])].sort((a,b)=>a-b)
  const vertical=[.04,...windowRanges.flat(),16.94,height]
  for(let j=0;j<angles.length-1;j++){
    const a=angles[j],b=angles[j+1],mA=(a+b)*.5,x=radial(a,radius),z=radial(b,radius),X=radial(a,inner),Z=radial(b,inner)
    const open=mA>loSlot&&mA<hiSlot,inNotch=abs(mA-portalAngle)<notch,upper=inNotch?16.94:height
    for(let i=0;i<vertical.length-1;i++){
      const lo=vertical[i],hi=vertical[i+1],isWindow=i%2===1&&i<13
      if(hi>upper+.0001)continue
      if(open&&isWindow){
        top([x,z,Z,X],lo,'stone')
        top([x,z,Z,X],hi,'plaster')
        side(radial(a,inner-.47),radial(b,inner-.47),lo-.018,hi+.018,'dark')
        continue
      }
      side(x,z,lo,hi,i%4===3?'cream':'white')
      side(X,Z,lo,hi,'plaster',-1)
    }
    top([x,z,Z,X],upper,'concrete')
  }
  for(const [lo,hi] of windowRanges){
    side(radial(loSlot,radius),radial(loSlot,inner),lo,hi,'cream')
    side(radial(hiSlot,inner),radial(hiSlot,radius),lo,hi,'cream')
  }
  side(radial(portalAngle-notch,radius),radial(portalAngle-notch,inner),16.94,height,'concrete')
  side(radial(portalAngle+notch,inner),radial(portalAngle+notch,radius),16.94,height,'concrete')
  const deck=angles.slice(0,-1).map(a=>radial(a,inner-.016))
  if(polygonArea(deck)<0)deck.reverse()
  top(deck,16.91,'roof')
  return m
}
