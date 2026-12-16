import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,findRoad,swatch} from '../site/render-geometry.js'
import * as preview from '../site/lot-setback-preview.js'
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'))
const world=json('../site/data/world.json'),data=json('../site/data/pavement-preview.json')
const make=()=>makeFeatures(world),mesh=o=>geometry({features:[o]},null,new Map(),null).main

const stock=make(),model=make(),skipped=make()
const targets=new Map(data.rows.map(q=>[q.id,q]))
assert.equal(preview.applyImageryPavement?.(model,world,data),targets.size,'historical pavement traces must reach the actual City renderer')
const meshTri=(m,mat)=>m.i.reduce((out,k,i)=>{
 if(i%3)return out
 const kk=m.i.slice(i,i+3).map(k=>k*11)
 if(kk.every(k=>m.v[k+6]===mat&&m.v[k+4]===1))out.push(kk.map(k=>[m.v[k],-m.v[k+2]]))
 return out
},[])
const intersects=(a,b)=>[a,b].every((p,i)=>p.every((s,k)=>{
 const t=p[(k+1)%3],q=i?a:b,u=t[0]-s[0],v=t[1]-s[1]
 const d=([x,z])=>u*(z-s[1])-v*(x-s[0]),sgn=Math.sign(d(p[(k+2)%3]))
 return q.some(x=>sgn*d(x)>1e-7)
}))
const minCases=[['w367608775:4923590734:4924025151','w501659535'],['w367608775:4923590733:4926123911','w502013026'],['w367608775:4923767192:3108614909','w501965063'],['w367608775:4923950422:3108614912','w501988744']]
for(const [roadId,buildingId] of minCases){
 const name='roads:'+roadId,before=stock.registry.get(name),after=model.registry.get(name)
 const s=after.pavementPreview.sections
 const original=mesh(before),changed=mesh(after)
 assert.notDeepEqual(original,changed)
 assert.deepEqual(changed.v.slice(0,22),original.v.slice(0,22))
 if(!data.joins?.some(([id])=>id===roadId))for(const off of [0,11])assert.deepEqual(changed.v.slice((s.length-1)*22+off,(s.length-1)*22+off+3),original.v.slice(22+off,25+off))
 for(let i=1;i<s.length;i++){
  assert.ok(s[i].t>s[i-1].t&&s[i].w<=before.width)
  assert.ok(Number.isFinite(s[i].p[0]+s[i].p[1]))
 }
 assert.deepEqual(after.rr,before.rr)
 assert.strictEqual(after.f,before.f)
 const mid=s[Math.floor(s.length/2)],p=findRoad(model,...mid.p,{radius:1,paved:true,renderedPavement:true})
 const raw=findRoad(model,...mid.p,{radius:15,paved:true}),old=findRoad(stock,...mid.p,{radius:15,paved:true})
 assert.deepEqual([raw.road.id,raw.x,raw.z,raw.width],[old.road.id,old.x,old.z,old.width])
 assert.equal(p.road.id,roadId)
 assert.ok(p.dist<1e-6&&Math.abs(p.width-mid.w)<1e-6)
 const building=stock.registry.get('buildings:'+buildingId)
 const roof=meshTri(mesh(building),swatch('roof')),asphalt=swatch('asphalt')
 assert.ok(roof.length)
 assert.ok(meshTri(original,asphalt).some(t=>roof.some(b=>intersects(t,b))))
 assert.ok(meshTri(changed,asphalt).every(t=>roof.every(b=>!intersects(t,b))))
}
const lane='roads:w502002091:4926123912:4926123911'
const laneBefore=stock.registry.get(lane),laneAfter=model.registry.get(lane)
const laneMesh=mesh(laneAfter),p0=mesh(laneBefore)
assert.deepEqual(laneAfter.rr,laneBefore.rr)
assert.deepEqual(laneMesh.v.slice(0,44),p0.v.slice(0,44))
for(const offset of [0,11]){
 const pos=22*(laneAfter.pavementPreview.sections.length-1)+offset
 assert.deepEqual(laneMesh.v.slice(pos,pos+3),p0.v.slice(44+offset,47+offset))
}
const corner=meshTri(mesh(stock.registry.get('buildings:w502002093')),swatch('roof'))
const asphalt=swatch('asphalt')
assert.ok(meshTri(p0,asphalt).some(t=>corner.some(b=>intersects(t,b))))
assert.ok(meshTri(laneMesh,asphalt).every(t=>corner.every(b=>!intersects(t,b))))
for(const [left,right] of data.joins){
 const a=model.registry.get('roads:'+left).pavementPreview.sections.at(-1)
 const b=model.registry.get('roads:'+right).pavementPreview.sections[0]
 assert.deepEqual([a.a,a.b],[b.a,b.b])
 assert.ok(mesh(model.registry.get('roads:'+left)).i.length&&mesh(model.registry.get('roads:'+right)).i.length)
}

assert.equal(preview.applyImageryPavement(model,world,data),0)
assert.equal(preview.applyImageryPavement(skipped,world,{...data,source:'other'}),0)
assert.equal(preview.applyImageryPavement(skipped,world,data,[3000,1800,3600,2050]),0)
const row=data.rows[0],bad={...data,rows:[{...row,stations:[[5,-3,8],[12,-3,8]]},{...row,source:[[0,0],[6,9]]}]}
assert.equal(preview.applyImageryPavement(skipped,world,bad),0)
assert.ok(skipped.groups.every(g=>g.features.every(o=>!o.pavementPreview)))
for(const group of model.groups)if(group.layer==='roads')for(const o of group.features)if(!targets.has(o.id))
 assert.deepEqual(mesh(o),mesh(stock.registry.get('roads:'+o.id)))
console.log('PASS: actual pavement witness overlap, continuous endpoints, unchanged other roads, and protected map guards.')
