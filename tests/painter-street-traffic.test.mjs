import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {makeFeatures,Mesh,geometry,swatch} from '../site/render-geometry.js'
import {createPilotTraffic,emitTrafficActor} from '../site/painter-street-traffic.js'

test('Road 6 traffic stays on its rendered asphalt while pedestrians stay off it',()=>{
 const data=JSON.parse(fs.readFileSync(process.env.UTTARA_WORLD||new URL('../site/data/world.json',import.meta.url)))
 const roads=data.roads.filter(r=>r.pts.some(([x,n])=>x>=1800&&x<1900&&n>=80&&n<175))
 const model=makeFeatures({roads}),traffic=createPilotTraffic(model,[1]),mesh=geometry({features:model.groups.flatMap(g=>g.features)},null,new Map()).main
 const tri=[]
 for(let i=0;i<mesh.i.length;i+=3)tri.push(mesh.i.slice(i,i+3).map(j=>[mesh.v[11*j],-mesh.v[11*j+2]]))
 const near=(x,z)=>tri.some(t=>{const c=t.map(([a,b],i)=>{const [d,e]=t[(i+1)%3];return (d-a)*(z-b)-(e-b)*(x-a)});return c.every(v=>v>=-1e-7)||c.every(v=>v<=1e-7)})
 assert.deepEqual(traffic.actors.map(a=>a.kind).sort(),['bus','cng','cng','rickshaw','rickshaw','walker','walker','walker','walker'])
 let samples=0
 for(const a of traffic.actors){
  const m=new Mesh();emitTrafficActor(m,a,swatch);assert.ok(m.i.length>=24&&m.v.every(Number.isFinite))
  const coords=new Set();for(let i=0;i<m.v.length;i+=11)coords.add(m.v[i]+','+(-m.v[i+2]))
  const points=Array.from(coords,k=>k.split(',').map(Number))
  const check=(pose)=>{const {x,n,yaw}=pose,s=Math.sin(yaw),c=Math.cos(yaw)
   return points.every(([u,v])=>near(x+u*c+v*s,n-u*s+v*c)===(a.kind!=='walker'))
  }
  for(let i=0;i<600;i++){assert.ok(check(traffic.pose(a,i*.2)),a.id+' @ '+i*.2);samples++}
  const p=traffic.pose(a,0);assert.deepEqual(traffic.pose(a,0),p)
  if(!a.parked)assert.notDeepEqual(traffic.pose(a,.25),p)
  if(a.kind==='cng')assert.equal(check({...p,x:p.x-8}),false,'planted off-road move must be detected')
 }
 assert.equal(samples,5400)
 assert.equal(createPilotTraffic(model,[]).actors.length,0)
 const road=model.registry.get('roads:w24545831:266683337:266683486')
 const prior=road.width;road.width=2;assert.equal(createPilotTraffic(model,[1]).actors.length,0);road.width=prior
})
