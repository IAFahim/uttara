import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cityProfile,emitCityFacades} from '../site/city-building.js'
import {makeFeatures} from '../site/render-geometry.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {emitInferredShallowFrontage} from '../site/architecture-shallow-bd.js'

const areaTolerance=1e-8,distanceTolerance=1e-7
function clip(p,axis,at,sign){
 const a=[]
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const q=p[j],r=p[i],s=(q[axis]-at)*sign,t=(r[axis]-at)*sign
  if((s<0)!==(t<0)){const f=s/(s-t),v=q.map((x,k)=>x+(r[k]-x)*f);v[axis]=at;a.push(v)}
  if(t>=0)a.push(r)
 }
 return a
}
function clippedArea(p,hx,hz){
 const q=clip(clip(clip(clip(p,0,-hx,1),0,hx,-1),1,-hz,1),1,hz,-1)
 let a=0
 for(let i=0,j=q.length-1;i<q.length;j=i++)a+=q[j][0]*q[i][1]-q[j][1]*q[i][0]
 return Math.abs(a)*.5
}
const overlap=(p,hx,hz)=>clippedArea(p[0],hx,hz)-p.slice(1).reduce((s,q)=>s+clippedArea(q,hx,hz),0)
const norm=(a,b,c,d)=>(a-c)**2+(b-d)**2
function pointSegment(x,z,a,b,c,d){
 const dx=c-a,dz=d-b,ss=dx*dx+dz*dz
 const t=ss>0?Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/ss)):0
 return norm(x,z,a+t*dx,b+t*dz)
}
function centrelineDistanceSq(a,b,c,d,hx,hz){
 let from=0,to=1
 for(const [x,y,h] of [[a,c,hx],[b,d,hz]]){
  const delta=y-x
  if(Math.abs(delta)<1e-12){if(Math.abs(x)>h){from=1;to=0};continue}
  let s=(-h-x)/delta,t=(h-x)/delta
  if(s>t)[s,t]=[t,s]
  from=Math.max(from,s);to=Math.min(to,t)
 }
 if(from<=to)return 0
 const near=(x,z)=>Math.max(Math.abs(x)-hx,0)**2+Math.max(Math.abs(z)-hz,0)**2
 return Math.min(near(a,b),near(c,d),pointSegment(-hx,-hz,a,b,c,d),pointSegment(-hx,hz,a,b,c,d),pointSegment(hx,-hz,a,b,c,d),pointSegment(hx,hz,a,b,c,d))
}
assert.equal(centrelineDistanceSq(-2,0,2,0,1,1),0)
assert.equal(centrelineDistanceSq(-2,2,2,2,1,1),1)
assert.equal(centrelineDistanceSq(2,2,4,4,1,1),2)
assert.equal(centrelineDistanceSq(0,0,0,0,1,1),0)
const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]]
assert.ok(overlap([rect(-1,-1,4,4)],3,3)===16)
assert.ok(overlap([rect(-4,-4,4,4),rect(-3,-3,3,3)],1,1)===0)
assert.ok(overlap([rect(2,-4,5,4)],2,2)===0)
assert.ok(overlap([[[-4,-4],[4,-4],[4,4],[1,4],[1,-1],[-1,-1],[-1,4],[-4,4]]],2,2)===10)
assert.ok(centrelineDistanceSq(-.1,1.009,.1,1.009,1,1)<1.1e-4)

const read=p=>JSON.parse(readFileSync(new URL('../site/data/'+p,import.meta.url)))
const world=read('world.json'),model=makeFeatures(world,(f,c)=>cityProfile(f,c,true)),evidence=indexStreetEvidence(read('street-evidence.json'),world)
const all=model.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
const stats={buildings:0,boxes:0,own:0,adjacent:0,road:0,renderPathOnly:0,maxArea:0,maxRoadOverlapDepth:0,baselineExcluded:0}
const counterexamples=new Map()
function record(cls,o,b,q,depth){
 stats[cls]++
 stats[cls==='road'||cls==='renderPathOnly'?'maxRoadOverlapDepth':'maxArea']=Math.max(depth,stats[cls==='road'||cls==='renderPathOnly'?'maxRoadOverlapDepth':'maxArea'])
 const k=cls+'/'+o.id+'/'+b.id,e=counterexamples.get(k)
 if(!e||e.depth<depth)counterexamples.set(k,{type:cls,building:o.id,other:b.id,part:q.part,depth,xy:[q.x,q.z]})
}
for(const o of all){
 const shops=evidence.byBuilding.get(o.id),opts={context:true,shops,detailed:true}
 if(o.art.photoPlaced||emitCityFacades(model,o,{...opts,alternate:false,shallow:false,sparse:false},()=>{}).parts){stats.baselineExcluded++;continue}
 const payload=[]
 if(!emitInferredShallowFrontage(model,o,opts,q=>payload.push(q)))continue
 stats.buildings++;stats.boxes+=payload.length
 const near=new Set(),nearBuildings=[],nearRoads=[]
 const [a,b,c,d]=o.b
 for(let i=Math.floor((a-32)/512);i<=Math.floor((c+32)/512);i++)for(let j=Math.floor((b-32)/512);j<=Math.floor((d+32)/512);j++)for(const f of model.grid.get(i+','+j)||[])near.add(f)
 for(const f of near){
  const [x,z,xx,zz]=f.b,w=f.layer==='roads'?f.width*.5+5:1
  if(x>c+w||xx<a-w||z>d+w||zz<b-w)continue
  if(f.layer==='buildings')nearBuildings.push(f)
  else if(f.layer==='roads'&&!(f.f.tunnel&&f.f.tunnel!=='no')&&!(+f.f.layer<0))nearRoads.push(f)
 }
 for(const q of payload){
  const radius=Math.hypot(q.w,q.d)*.5,hx=q.w*.5,hz=q.d*.5,ss=Math.sin(q.yaw),cc=Math.cos(q.yaw)
  const toLocal=([a,b])=>[(a-q.x)*cc-(b-q.z)*ss,(a-q.x)*ss+(b-q.z)*cc]
  for(const f of nearBuildings){
   const [a,b,c,d]=f.b
   if(q.x+radius<a||q.x-radius>c||q.z+radius<b||q.z-radius>d)continue
   const area=overlap(f.rr.map(p=>p.map(toLocal)),hx,hz)
   if(area>areaTolerance)record(f===o?'own':'adjacent',o,f,q,area)
  }
  for(const r of nearRoads){
   const w=r.width*.5,[a,b,c,d]=r.b,delta=radius+w+4.0,rr=r.rr[0],draw=r.profile?.points||r.streetPath||rr
   if(q.x+delta<a||q.x-delta>c||q.z+delta<b||q.z-delta>d)continue
   function clearance(p){
    let prev=toLocal(p[0]),closest=Infinity
    for(let i=1;i<p.length;i++){
     const next=toLocal(p[i])
     if(!(Math.min(prev[0],next[0])>hx+w||Math.max(prev[0],next[0])< -hx-w||Math.min(prev[1],next[1])>hz+w||Math.max(prev[1],next[1])< -hz-w))
      closest=Math.min(closest,centrelineDistanceSq(...prev,...next,hx,hz))
     prev=next
    }
    return w-Math.sqrt(closest)
   }
   const source=clearance(rr)
   if(source>distanceTolerance)record('road',o,r,q,source)
   else if(draw!==rr){const actual=clearance(draw);if(actual>distanceTolerance)record('renderPathOnly',o,r,q,actual)}
  }
 }
}
assert.equal(stats.baselineExcluded,28623)
console.log(JSON.stringify(stats))
for(const v of [...counterexamples.values()].sort((a,b)=>b.depth-a.depth).slice(0,32))console.log(JSON.stringify(v))
assert.equal(counterexamples.size,0,'Building polygon or nominal road-width intersection detected; projection invalid.')
