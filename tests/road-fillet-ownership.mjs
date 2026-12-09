import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Mesh,geometry,makeFeatures} from '../site/render-geometry.js'
import {gameFootprintFor} from '../site/game-footprints.js'

const id='w499424398:9976717655:11665251355',key='roads:'+id,world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url)))
const before=makeFeatures(world,null,gameFootprintFor,'reserve-only'),after=makeFeatures(world,null,gameFootprintFor)
const dry=new Map(),mud=new Map([[id,'mud']])
const mesh=(o,paint=dry)=>geometry({features:[o]},null,paint).main
function xyz(m){
 const out=new Float32Array(3*m.i.length)
 for(let i=0;i<m.i.length;i++)for(let j=0;j<3;j++)out[3*i+j]=m.v[11*m.i[i]+j]
 return Buffer.from(out.buffer)
}
function projected(m){
 const items=[]
 for(let i=0;i<m.i.length;i+=3)items.push(m.i.slice(i,i+3).map(k=>[Math.fround(m.v[k*11]),Math.fround(-m.v[k*11+2])]))
 return items
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function intersection(tri,cut){
 const sign=Math.sign(cross(...cut));if(!sign)return 0
 let cur=tri
 for(let i=0;i<3&&cur.length;i++){
  const a=cut[i],b=cut[(i+1)%3],next=[]
  for(let k=0;k<cur.length;k++){
   const p=cur[k],q=cur[(k+1)%cur.length],h=sign*cross(a,b,p),j=sign*cross(a,b,q)
   if(h>=0)next.push(p)
   if(h*j<0){const f=h/(h-j);next.push([p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])])}
  }
  cur=next
 }
 let twice=0;for(let i=1;i+1<cur.length;i++)twice+=cross(cur[0],cur[i],cur[i+1]);return Math.abs(twice)/2
}
function duplicate(o,paint){
 const base=projected(mesh({...o,streetCorners:undefined},paint)),caps=new Mesh()
 for(const ring of o.streetCorners||[])caps.face([ring],.11,0)
 let area=0;for(const c of projected(caps))for(const t of base)area+=intersection(c,t)
 return area
}
const pre=before.registry.get(key),post=after.registry.get(key),bad=duplicate(pre,dry),fixed=duplicate(post,dry)
assert.ok(bad>.5,bad);assert.ok(fixed<1e-7,fixed);assert.equal(fixed,duplicate(post,mud))
assert.deepEqual(xyz(mesh(post)),xyz(mesh(post,mud)))
let elevated=0
for(const g of after.groups)if(g.layer==='roads')for(const r of g.features)if((r.f.layer>0||r.f.bridge)&&!(r.f.tunnel&&r.f.tunnel!=='no')){
 assert.deepEqual(xyz(mesh(r)),xyz(mesh(before.registry.get('roads:'+r.id))),r.id);elevated++
}
assert.ok(elevated>200)
console.log(JSON.stringify({witness:id,uncutDuplicateM2:bad,drawnDuplicateM2:fixed,repaintIdentical:true,unchangedElevatedWays:elevated}))
