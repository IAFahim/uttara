import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import earcut from '../site/vendor/earcut.js'
import {centralNotchFits,centralNotchId,denseBlockCentralNotch,localNotchStripAreas} from '../site/architecture-central-11-notch.js'
import {denseBlockPlan,inspectDenseWall} from '../site/architecture-dense-block.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {geometry,makeFeatures,polygonArea,swatch} from '../site/render-geometry.js'
import {walkRoadSections} from '../site/road-junctions.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const file=k=>readFileSync(new URL('../site/'+k,import.meta.url)),read=k=>JSON.parse(file(k))
for(const [f,h] of Object.entries({
 'data/world.json':'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc',
 'data/block-audit.json':'86fca86f6faabc43bb10a5bd7ddd7b919b162a3e2db320215951b88b66cea2a9',
 'data/street-evidence.json':'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c',
 'textures/base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
 'textures/emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
 'textures/attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'
}))assert.equal(createHash('sha256').update(file(f)).digest('hex'),h,f)
const w=read('data/world.json'),street=indexStreetEvidence(read('data/street-evidence.json'),w),m=makeFeatures(w,cityProfile)
const [[id,edge,t,mode,pin]]=denseBlockCentralNotch
assert.deepEqual([id,centralNotchId,edge,t,mode],['w493743834','w493743834',9,.5,0])
const o=m.registry.get(id),r=o.rr[0],area=p=>Math.abs(polygonArea(p))
assert.equal(r.flat().join(','),pin)
assert(Math.abs(o.area-189.11)<1e-7)
assert.equal(earcut(r.flat(),[],2).length,27)
const cell=read('data/block-audit.json').tiles.find(x=>x.tile.join(',')==='-10,-5'),b=cell.bounds
const inCell=([x,z])=>x>b[0]&&x<b[2]&&z>b[1]&&z<b[3]
assert(r.every(inCell))
const projected=(o,f,detailed)=>emitCityFacades(m,o,{context:true,shops:street.byBuilding.get(o.id),detailed},f)
const opts={context:true,priorParts:0,shops:street.byBuilding.get(id),neighborParts:projected}
assert.equal(projected(o,()=>{},true).parts,0)
assert.equal(opts.shops,undefined)
const p=denseBlockPlan(m,o,opts)
assert(p&&p.depth===.16&&p.half===1.48&&p.h===9.3&&p.min===0&&!p.window)
assert.deepEqual([p.x,p.z],[-2434.5,-1166.4])
assert(Math.abs(p.width-24.044126101815593)<1e-8)
assert(centralNotchFits(o,edge,t,1.48,.16))
assert(!centralNotchFits(o,8,t,1.48,.16))
assert(!centralNotchFits(o,edge,t,1.5,.16))
assert(!centralNotchFits(o,edge,t,1.48,.205))
const legacy=m.registry.get('w593266850')
for(const [source,e,u] of [[o,edge,t],[legacy,4,.8]]){
 assert(denseBlockPlan(m,source,opts))
 assert(inspectDenseWall(m,source,opts,e,u))
 const {rr,...missing}=source,ring=rr[0]
 const trap={length:1,get 0(){assert.fail('must reject non-array before indexing')}}
 const malformed=[missing,...[undefined,null,[],{length:0},{0:ring,length:1},trap,'x',new Uint8Array(1),[null],[{length:ring.length}],[ring,ring],Array(1),
  [[...ring.slice(0,-1),ring.at(-1).map(String)]],[[...ring.slice(0,-1),[ring.at(-1)[0],{toString(){assert.fail('must reject non-numeric coordinate')}}]]]
 ].map(rr=>({...source,rr}))]
 for(const candidate of malformed){
  if(source===o)assert.equal(centralNotchFits(candidate,e,u,1.48,.16),false)
  assert.equal(denseBlockPlan(m,candidate,opts),null)
  assert.equal(inspectDenseWall(m,candidate,opts,e,u),null)
 }
}
for(const offset of [.01,.1,.3,.49,.500001,.85,.9,.99]){
 assert.equal(inspectDenseWall(m,o,opts,edge,offset),null)
 assert(!centralNotchFits(o,edge,offset,1.48,.16))
}
const positive=localNotchStripAreas(r,edge,t,1.58,.205)
assert(positive.safe&&Math.abs(positive.inside-.6478)<1e-10&&positive.outside<1e-10)
const out=localNotchStripAreas(r,9,.025,1.58,.205)
assert(out&&!out.safe&&out.inside<out.expected)
assert(!localNotchStripAreas(r,9,.5,80,.205)?.safe)
const c=[[0,0],[6,0],[6,1],[1,1],[1,2],[6,2],[6,3],[0,3]]
const reentry=localNotchStripAreas(c,2,.5,1.1,.205)
assert(reentry&&Math.abs(reentry.inside-reentry.expected)<1e-10&&reentry.outside>2&&reentry.safe===false)
const oldOrientation=r.toReversed(),mirrored=r.map(([x,z])=>[-4868-x,z]),drift=r.map(([x,z],i)=>i===9?[x+.01,z]:[x,z])
for(const ring of [oldOrientation,mirrored,drift,r.slice(1).concat([r[0]])]){
 assert(!centralNotchFits({...o,rr:[ring]},edge,t,1.48,.16))
 assert.equal(denseBlockPlan(m,{...o,rr:[ring]},opts),null)
}
for(const f of [{...o.f,name:'invented'},{...o.f,levels:3},{...o.f,height:10},{...o.f,heightSource:'height'}])
 assert.equal(denseBlockPlan(m,{...o,f},opts),null)
for(const request of [{...opts,context:false},{...opts,priorParts:1},{...opts,shops:[{id:'n1'}]}])
 assert.equal(denseBlockPlan(m,o,request),null)
const at=(u,d)=>[p.x+u*p.ux+d*p.nx,p.z+u*p.uz+d*p.nz]
const bump={id:'w1',osmId:'w1',type:'yes',height:3,pts:[at(-.4,.4),at(.4,.4),at(.4,1),at(-.4,1)]}
const fakeRoad={id:'w2',osmId:'w2',highway:'residential',width:3.4,layer:0,pts:[at(-1,1),at(1,1)]}
for(const [buildings,water,roads] of [[[bump],[],[]],[[],[bump],[]],[[],[],[fakeRoad]]]){
 const x=makeFeatures({buildings:[o.f,...buildings],water,roads},cityProfile)
 assert.equal(denseBlockPlan(x,x.registry.get(id),{...opts,neighborParts:()=>{}}),null)
}
const blank=makeFeatures({buildings:[o.f]},cityProfile)
assert(denseBlockPlan(blank,blank.registry.get(id),{...opts,neighborParts:()=>{}}))
const G={features:[o]},draw=f=>geometry(G,null,new Map(),null,null,f)
let trace=[]
const old=draw(cityInsetWalls(m,street.byBuilding,true,()=>assert.fail(),t=>t!==id))
const now=draw(cityInsetWalls(m,street.byBuilding,true,r=>trace.push(r)))
assert.deepEqual(trace,[{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:2,openings:0,triangles:34}])
assert.deepEqual(draw(cityInsetWalls(m,street.byBuilding,false,()=>assert.fail())),old)
assert.deepEqual(old.shadows,now.shadows);assert.deepEqual(old.props,now.props)
const tri=q=>Array.from({length:q.i.length/3},(_,i)=>q.i.slice(i*3,i*3+3).map(j=>q.v.slice(j*11,j*11+11)))
const a=tri(old.main),c0=tri(now.main),beg=a.findIndex((o,i)=>JSON.stringify(o)!==JSON.stringify(c0[i]))
assert(beg>=0)
assert.deepEqual(a.slice(beg+2),c0.slice(beg+34))
assert.equal(c0.length-a.length,32)
assert.equal((now.main.v.length-old.main.v.length)/11,72)
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const ccw=r=>polygonArea(r)<0?r.toReversed():r
function clip(p,r){
 for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length],out=[]
  for(let j=0;j<p.length;j++){
   const x=p[j],y=p[(j+1)%p.length],u=cross(a,b,x),v=cross(a,b,y)
   if(u>=0)out.push(x)
   if((u<0)!==(v<0)){const t=u/(u-v);out.push([x[0]+t*(y[0]-x[0]),x[1]+t*(y[1]-x[1])])}
  }
  p=out
 }
 return p
}
const pr=([x,y,z])=>{const a=x-p.x,b=-z-p.z;return [a*p.ux+b*p.uz,y,-a*p.nx-b*p.nz]}
const seen=[];let surface=0,solid=0
for(const t of c0.slice(beg,beg+34)){
 const p0=t.map(pr),q=ccw(p0.map(x=>x.slice(0,2))),A=area(q)
 assert(A>1e-8);surface+=A
 for(const [x,y,d] of p0){
  assert(x>=-p.u-1e-9&&x<=p.width-p.u+1e-9&&y>=0&&y<=p.h&&d>=-1e-8&&d<=.16+1e-8)
  assert(inCell(at(x,-d)))
 }
 for(const prior of seen)assert(area(clip(q,prior))<1e-7)
 seen.push(q)
 if(t.every(v=>v[6]===swatch('brick'))&&p0.every(x=>Math.abs(x[2]-.16)<1e-8))solid++
}
assert.equal(solid,4);assert(Math.abs(surface-p.width*p.h)<1e-8)
const h=p.half+.10
const clear=ccw([at(-h,-.205),at(h,-.205),at(h,2),at(-h,2)])
const triangles=earcut(r.flat(),[],2),owner=Array.from({length:triangles.length/3},(_,i)=>ccw(triangles.slice(i*3,i*3+3).map(j=>r[j])))
const bound=[Math.min(...clear.map(v=>v[0]))-45,Math.min(...clear.map(v=>v[1]))-45,Math.max(...clear.map(v=>v[0]))+45,Math.max(...clear.map(v=>v[1]))+45]
const touch=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1]
const renderedOverlaps=[]
let bandOverlap=0
for(const g of m.groups.filter(g=>['roads','water','channels'].includes(g.layer)&&touch(g.b,bound)))for(const f of g.features.filter(f=>touch(f.b,bound))){
 const full=tri(geometry({features:[f]},null,new Map()).main).map(t=>t.map(([x,y,z])=>[x,-z]))
 const sum=full.reduce((v,q)=>v+owner.reduce((a,r)=>a+area(clip(q,r)),0),0)
 if(sum>1e-7)renderedOverlaps.push([f.id,sum])
 if(f.layer==='roads'&&!(f.f.tunnel&&f.f.tunnel!=='no')&&!(Number(f.f.layer)<0))for(const line of new Set([f.rr[0],f.profile?.points||f.streetPath||f.rr[0]])){
  let q
  walkRoadSections(line,f.width+.36,(_,a,b)=>{if(q)full.push([q[0],q[1],b,a]);q=[a,b]})
 }
 bandOverlap+=full.reduce((a,t)=>a+area(clip(t,clear)),0)
}
assert.equal(bandOverlap,0)
assert.equal(renderedOverlaps.length,1);assert.equal(renderedOverlaps[0][0],'w1427334464:4856259420:4856320959')
assert(Math.abs(renderedOverlaps[0][1]-.074034204473719)<1e-7)
const road=m.registry.get(renderedOverlaps[0][0]),line=road.rr[0]
assert.equal(road.f.widthSource,'class-estimate');assert.equal(road.width,1.8)
assert(!r.some((a,i)=>line.slice(1).some((b,j)=>{
 const c=r[(i+1)%r.length],d=line[j];return cross(a,c,b)*cross(a,c,d)<0&&cross(d,b,a)*cross(d,b,c)<0
})))
console.log(JSON.stringify({id,exactWall:[edge,t],panels:2,openings:0,netTriangles:32,depth:p.depth,bandOverlap,surface,originalFootwayContact:renderedOverlaps[0][1],areaProof:positive}))
