import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const raw=readFileSync(new URL('../site/data/world.json',import.meta.url))
assert.equal(createHash('sha256').update(raw).digest('hex'),'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc')
const w=JSON.parse(raw),b=w.buildings.find(i=>i.id==='w1127331091'),road=w.roads.find(i=>i.id==='w502023494:4926248362:2398679989')
assert.equal(b.type,'yes');assert.equal(road.widthSource,'class-estimate');assert.equal(road.width,5.5)
const r=Math.PI/180,f=6.6943799901413165e-3,d=1-f*Math.sin(w.origin.lat*r)**2
const xScale=6378137*r*Math.cos(w.origin.lat*r)/Math.sqrt(d),zScale=6378137*r*(1-f)/d**1.5
const local=([lat,lon])=>[(lon-w.origin.lon)*xScale,(lat-w.origin.lat)*zScale]
const ring=[[23.8742554,90.3615357],[23.8743002,90.3611210],[23.8751742,90.3612341],[23.8751293,90.3616486]].map(local)
const node0=[23.8688512,90.3607090],node1=[23.8760166,90.3618103]
assert.deepEqual(ring.map(p=>p.map(x=>+x.toFixed(1))),b.pts)
assert.deepEqual([node0,node1].map(p=>local(p).map(x=>+x.toFixed(1))),road.pts)
const rows=[
 {label:'Pinned compiler rounding',building:b.pts,points:road.pts,expected:[.412,1.495]},
 {label:'Raw December 2026',building:ring,points:[node0,node1].map(local),expected:[.394,1.474]},
 {label:'August 2024 way alignment',building:ring,points:[[23.8688535,90.3607092],[23.8759656,90.3618038]].map(local),expected:[.493,1.582]},
 {label:'January 2023 building creation',building:ring,points:[[23.8688301,90.3607051],[23.8758215,90.3617812],[23.8759582,90.3618226]].map(local),expected:[.449,1.538]}
]
function signDistance([x,z],[ax,az],[bx,bz]){
 const dx=bx-ax,dz=bz-az
 return (dx*(z-az)-dz*(x-ax))/Math.hypot(dx,dz)
}
function clampedDistance(p,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)))
 return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)
}
const rounding=v=>+v.toFixed(3)
for(const row of rows){
 const p=row.building,[a,h]=row.points
 assert.ok(p.every(v=>signDistance(v,a,h)>0),'first segment and polygon touch or cross')
 const closest=Math.min(...p.map(v=>clampedDistance(v,a,h)))
 const eastMid=p[0].map((x,i)=>(x+p[3][i])*.5)
 assert.deepEqual([rounding(closest),rounding(clampedDistance(eastMid,a,h))],row.expected,row.label)
 for(let i=2;i<row.points.length;i++)assert.ok(row.points[i][1]>Math.max(...p.map(v=>v[1]))&&h[1]>Math.max(...p.map(v=>v[1])),'last segment not north')
 assert.ok(closest<road.width*.5&&clampedDistance(eastMid,a,h)<road.width*.5)
 console.log(row.label+': no source line crossing; closest '+row.expected[0]+' m, east wall midpoint '+row.expected[1]+' m')
}

const left=90.3608,right=90.3621,south=23.87395,north=23.87565,W=920,H=1300,metresPerX=(right-left)*xScale/W
const [u,v]=[node0,node1].map(local),pavementPadding=road.width*.5*Math.hypot(v[0]-u[0],v[1]-u[1])/(v[1]-u[1])
const column=(lat,a,b)=>(a[1]+(lat-a[0])*(b[1]-a[1])/(b[0]-a[0])-left)*W/(right-left)
const mappedSouth=[23.8742554,90.3615357],mappedNorth=[23.8751293,90.3616486]
const sights=[
 [400,586,608,632,[3.17,3.45,-.27,2.05,1.85,.21]],
 [600,557,579,598,[3.17,2.73,.17,2.79,1.93,.86]],
 [800,529,549,573,[2.88,3.45,.04,3.37,1.86,1.51]],
 [1000,500,522,549,[3.17,3.89,-.39,4.11,1.94,2.16]]
]
for(const [row,roofEave,trackWest,trackEast,expected] of sights){
 const lat=north-(row+.5)*(north-south)/H,trackOSM=column(lat,node0,node1),oldRoof=column(lat,mappedSouth,mappedNorth)
 const gap=(trackWest-roofEave)*metresPerX,width=(trackEast-trackWest)*metresPerX
 const centreDelta=(trackOSM-(trackEast+trackWest)*.5)*metresPerX,roofDelta=(oldRoof-roofEave)*metresPerX
 const nominalGap=(trackOSM-roofEave)*metresPerX-pavementPadding
 const modelOverlap=(oldRoof-trackOSM)*metresPerX+pavementPadding
 assert.deepEqual([gap,width,centreDelta,roofDelta,nominalGap,modelOverlap].map(x=>+x.toFixed(2)),expected)
 assert.ok(gap>2*.45&&nominalGap>.45&&modelOverlap>0)
 console.log('GPAD scene row '+row+': [eave gap, apparent width, road-centre delta, mapped roof delta, nominal ribbon-to-image eave gap, nominal ribbon-to-mapped shell overlap] = '+expected.join(', '))
}
