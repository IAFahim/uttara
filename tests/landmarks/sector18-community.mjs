import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {polygonArea,palette,swatch} from '../../site/render-geometry.js'
import * as model from '../../site/landmarks/sector18-community.js'

const read=p=>readFileSync(new URL('../../site/'+p,import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
const world=JSON.parse(read('data/world.json')), byId=new Map(world.buildings.map(f=>[f.id,f]))
const f=byId.get('w988076683'), east=byId.get('w988076682'), street=world.roads.filter(r=>r.osmId==='w1387959664')
assert(f&&east&&street.length===1)
assert.deepEqual(world.buildings.filter(model.matchesSector18Community),[f])
assert(Math.abs(Math.abs(polygonArea(f.pts))-2152.51)<.005)
assert.equal(f.height,9.3)
assert.equal(f.heightSource,'type-estimate')
assert.equal(model.sector18Community.reportedMaximumHeightMetres,18.288)
assert.equal(model.sector18Community.mappedPlacement,false)
assert.equal(model.appendSector18Community,undefined)
for(const ring of [f.pts,[...f.pts].reverse()])for(let i=0;i<ring.length;i++)
  assert(model.matchesSector18Community({...f,pts:ring.slice(i).concat(ring.slice(0,i))}))
for(const bad of [null,east,{...east,id:f.id,osmId:f.osmId},{...f,osmId:east.osmId},
  {...f,name:'guessed'},{...f,pts:f.pts.map(([x,z])=>[x+.066,z])},
  {...f,pts:f.pts.map(p=>p.map(String))},{...f,pts:f.pts.slice(1)},{...f,holes:[[[0,0],[1,0],[1,1]]]}])
  assert(!model.matchesSector18Community(bad))
for(const [file,hash] of Object.entries({
  'base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
  'emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
  'attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'}))
  assert.equal(sha(read('textures/'+file)),hash)

const avg=(arr,f)=>arr.reduce((a,r)=>a+f(r),0)/arr.length
function centroid(p){
  let wx=0,wz=0,w=0
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[X,Z]=p[(i+1)%p.length],v=x*Z-z*X
    wx+=(x+X)*v;wz+=(z+Z)*v;w+=v
  }
  return [wx/(3*w),wz/(3*w)]
}
const controls=[
  [631.4,219.391641,[502038739,502038740,502038741,502038742]],
  [719.96,219.391641,[502038735,502038736,502038737,502038738]],
  [716.96,307.471641,[502039696,502039697,502039698,502039699]],
  [715.28,387.991641,[493750254,493750255,988076686,988076687]],
  [717.32,548.431641,[493743842,988076675,988076676,988076677]],
  [716.48,627.751641,[988076678,988076679,988076680,988076681]],
  [375.32,344.191641,[502040536,502040541,502040538,502040533]],
  [285.68,384.751641,[502028461,502028457,502028459,502032206]],
  [286.52,306.991641,[502028463,502040530,502028462,502040528]],
  [338.36,475.111641,[502030208,493750258,988076668,493750257]]
].map(([x,y,ids])=>{
  const centers=ids.map(id=>centroid(byId.get('w'+id).pts))
  return [x+12.2230485,-y-3.8707695,avg(centers,p=>p[0]),avg(centers,p=>p[1])]
})
const means=[0,1,2,3].map(i=>avg(controls,p=>p[i]))
const d=controls.map(p=>p.map((x,i)=>x-means[i]))
const den=avg(d,([u,v])=>u*u+v*v),a=avg(d,([u,v,x,z])=>u*x+v*z)/den,b=avg(d,([u,v,x,z])=>u*z-v*x)/den
const tx=means[2]-a*means[0]+b*means[1],tz=means[3]-b*means[0]-a*means[1]
const project=([u,y])=>[a*u+b*y+tx,b*u-a*y+tz]
const residuals=controls.map(([u,v,x,z])=>Math.hypot(...project([u,-v]).map((r,i)=>r-[x,z][i])))
const rmse=Math.sqrt(avg(residuals,x=>x*x)),maxResidual=Math.max(...residuals)
assert(rmse>1.2&&rmse<1.35&&maxResidual<2.21,[rmse,maxResidual])
const [ox,oz]=f.pts[0],dX=f.pts[1][0]-ox,dZ=f.pts[1][1]-oz,width=Math.hypot(dX,dZ)
const local=([x,z])=>[((x-ox)*dX+(z-oz)*dZ)/width,((x-ox)*dZ-(z-oz)*dX)/width]
const planM=p=>local(project(p))
const ring=f.pts.map(local),planRect=[[702.08,451.36],[725.48,451.36],[725.48,490.36],[702.08,490.36]].map(planM)
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
const c=centroid(planRect)
const westDistance=distance(c,local(centroid(f.pts))),eastDistance=distance(c,local(centroid(east.pts)))
assert(westDistance<9&&eastDistance>45)
assert(width>36.3&&width<36.4)
assert(street[0].pts.every(p=>local(p)[1]<-5))
assert.equal(street[0].widthSource,'lanes-estimate')
const interp=([x,y],[u,v],s)=>x+(u-x)*(s-y)/(v-y)
const [p0,,p2,p3]=planRect
const lineAtU=(a,b,u)=>interp([a[1],a[0]],[b[1],b[0]],u)
const west=[20,30,40].map(v=>interp(ring[0],ring[6],v)-interp(p0,p3,v))
const south=[20,23,26].map(u=>lineAtU(p3,p2,u)-lineAtU(ring[3],ring[2],u))
const cylinder=planM([706.7,489.62]),actualWest=interp(ring[5],ring[6],cylinder[1])
const cylinderOut=actualWest-cylinder[0]
assert(Math.min(...west)>maxResidual+.6,[west,maxResidual])
assert(south.every(m=>m>1.8&&m<maxResidual),[south,maxResidual])
assert(cylinderOut>1&&cylinderOut<2)
assert(cylinderOut+model.sector18CylinderSamples()[0].radius>maxResidual+4)
const ledger=JSON.parse(readFileSync(new URL('../targeted-insets-v15.json',import.meta.url)))
const cell=ledger.cells.find(e=>e.tile[0]===-10&&e.tile[1]===-4)
assert.equal(cell.geometry,'READY'); assert.equal(cell.examples.plainMass,f.id)
assert(cell.individualFidelity.startsWith('BLOCKED:'))
assert.deepEqual(cell.intersects,{photoPlaced:0,modeledFacade:15,modeledParapetOnly:0,plainMass:1})

const mesh=model.sector18CommunityStudy(), vertexCount=mesh.v.length/11, triangleCount=mesh.i.length/3
const meshSha=m=>sha(Buffer.concat([Buffer.from(new Float32Array(m.v).buffer),Buffer.from(new Uint16Array(m.i).buffer)]))
assert.equal(meshSha(mesh),meshSha(model.sector18CommunityStudy()))
assert.equal(triangleCount,7804)
assert(Number.isInteger(vertexCount)&&vertexCount<65536)
assert(mesh.v.every(Number.isFinite));assert(mesh.i.every(i=>Number.isInteger(i)&&i>=0&&i<vertexCount))
const point=i=>mesh.v.slice(i*11,i*11+3)
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const tris=[],swatches=new Set
for(let i=0;i<mesh.v.length;i+=11){
  const [x,y,z,,,,m]=mesh.v.slice(i,i+7)
  assert(x>=0&&x<=30.32&&y>=0&&y<=18.288&&z<=0&&-z<=53.55)
  assert(Number.isInteger(m)&&m>=0&&m<Object.keys(palette).length)
  swatches.add(m)
}
for(let i=0;i<mesh.i.length;i+=3){
  const ix=mesh.i.slice(i,i+3), [a,b,c]=ix.map(point), ab=sub(b,a), ac=sub(c,a)
  assert(Math.hypot(...cross(ab,ac))>1e-7,[i,a,b,c])
  assert(ix.every(x=>mesh.v[x*11+6]===mesh.v[ix[0]*11+6]))
  tris.push([a,ab,ac])
}
for(const k of ['white','cream','concrete','brick','terracotta','glass','gold','dark','roof'])
  assert(swatches.has(swatch(k)))
function ray(origin,dir){
  let nearest=Infinity
  for(const [a,ab,ac] of tris){
    const k=cross(dir,ac),det=dot(ab,k)
    if(Math.abs(det)<1e-9)continue
    const f=1/det,s=sub(origin,a),u=dot(s,k)*f
    if(u<0||u>1)continue
    const l=cross(s,ab),v=dot(dir,l)*f
    if(v<0||u+v>1)continue
    const d=dot(ac,l)*f
    if(d>=0&&d<nearest)nearest=d
  }
  return nearest
}
function inward(sample,angle,y){
  const [x,,z]=sample.center,c=Math.cos(angle),s=Math.sin(angle),r=sample.radius+2
  return ray([x+r*c,y,-z-r*s],[-c,0,s])
}
const cuts=model.sector18CylinderSamples()
assert.equal(cuts.length,6)
const apertures=cuts.map((s,i)=>{
  const [,y]=s.center, hole=inward(s,s.yaw,y), side=inward(s,s.yaw+s.halfAngle+.07,y)
  const between=inward(s,s.yaw,i+1<cuts.length?(y+cuts[i+1].center[1])*.5:y+1)
  assert(hole>2.60&&hole<3.15&&side>=2&&side<2.02&&between>=2&&between<2.02,[i,hole,side,between])
  return +(hole-side).toFixed(3)
})
console.log(JSON.stringify({source:f.id,vertices:vertexCount,triangles:triangleCount,meshSha256:meshSha(mesh),apertures,
  fit:{rmse,maxResidual,westDistance,eastDistance,cylinderOut,west,south},cell:{tile:cell.tile,intersects:cell.intersects}}))
