import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,findRoad,nearestFeature} from '../site/render-geometry.js'
import {applyLotSetbacks} from '../site/lot-setback-preview.js'

const read=p=>JSON.parse(readFileSync(new URL('../site/data/'+p,import.meta.url)))
const world=read('world.json'), plan=read('lot-setback-preview.json')
const owner=world.buildings.find(b=>b.id==='w904367954')
const one={...plan,rows:plan.rows.filter(r=>r[0]===owner.id)}
function fixture(f,painterBounds,source=plan.source){
 const slice={metadata:world.metadata,buildings:[owner],roads:[f]}
 const model=makeFeatures(slice),o=model.registry.get('roads:'+f.id)
 const mesh=()=>geometry({features:[o]},null,new Map(),null).main
 const before=mesh(),points=structuredClone(o.rr[0])
 applyLotSetbacks(model,slice,{...one,source},painterBounds)
 assert.deepEqual(o.rr[0],points)
 return {model,o,before,after:mesh()}
}
function check(f,corner,witness){
 const {model,o,before,after}=fixture(f),p=o.streetPath||o.rr[0],r=o.width/2
 const distance=([x,z])=>Math.min(...p.slice(1).map(([u,v],i)=>{
  const [a,b]=p[i],dx=u-a,dz=v-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(x-a-t*dx,z-b-t*dz)
 }))
 const point=(m,i)=>[m.v[i*11],-m.v[i*11+2]]
 const excess=m=>Math.max(...m.i.map(i=>point(m,i)).filter(([x,z])=>Math.hypot(x-corner[0],z-corner[1])<2*r).map(q=>distance(q)-r))
 assert.ok(excess(before)>.3)
 assert.ok(excess(after)<.005,'outer join exceeds unchanged half width: '+f.id+' '+excess(after)+' m')
 const hit=findRoad(model,...corner,{radius:.1,paved:true,renderedPavement:true})
 assert.equal(hit.road,o);assert.equal(hit.width,2*r)
 const side=([x,z],[u,v],[l,n])=>(u-x)*(n-z)-(v-z)*(l-x)
 const inside=(pt,m=after)=>m.i.some((idx,k)=>{
  if(k%3)return false
  const a=point(m,idx),b=point(m,m.i[k+1]),c=point(m,m.i[k+2])
  return [side(a,b,pt),side(b,c,pt),side(c,a,pt)].every(d=>d<=1e-7)
 })
 if(witness){
  const building=world.buildings.find(b=>b.id==='w503115406')
  assert.equal(nearestFeature(makeFeatures({buildings:[building]}),...witness)?.id,building.id)
  assert.ok(inside(witness,before)&&!inside(witness),'pavement must clear the mapped wall')
 }
 for(let i=0;i<after.i.length;i+=3)assert.ok(side(...after.i.slice(i,i+3).map(k=>point(after,k))) < -1e-7)
 for(let j=0;j<72;j++){
  const t=Math.PI*j/36
  assert.ok(inside([corner[0]+(r-.0002)*Math.cos(t),corner[1]+(r-.0002)*Math.sin(t)]))
 }
}
const base={id:'test',layer:0,width:5.5,highway:'residential',pts:[[-20,0],[0,0],[0,20]]}
check(world.roads.find(f=>f.id==='w502277719:11333361310:4370818334'),[28.7,2956.6],[24.9095,2959.0154])
check(base,[0,0])
check({...base,pts:[...base.pts].reverse()},[0,0])
for(const args of [[base,[-5,-5,5,5]],[base,null,'stale'],[{...base,layer:1,bridge:true}],[{...base,highway:'footway'}],
 [{...base,pts:[[-10,0],[0,0],[0,1]]}],[{...base,pts:[[-10,0],[0,0],[-9,1]]}],
 [{...base,pts:[[-10,0],[0,0],[0,20],[1,1]]}],[{...base,pts:[[-10,0],[0,0],[0,20],[.01,1]]}]]){
 const {before,after}=fixture(...args)
 assert.deepEqual(after,before)
}
console.log('PASS: opt-in exterior road joins stay within the ribbon and preserve inner coverage, including mapped w502277719.')
