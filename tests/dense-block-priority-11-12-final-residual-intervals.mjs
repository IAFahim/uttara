import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,polygonArea} from '../site/render-geometry.js'
import {cityProfile} from '../site/city-building.js'
import earcut from '../site/vendor/earcut.js'
const read=f=>JSON.parse(readFileSync(f)),w=read(new URL('../site/data/world.json',import.meta.url))
const m=makeFeatures(w,(f,c)=>cityProfile(f,c,true)),Bounds=[-2816,-3072,-2560,-2816]
const touch=(a,b,p=0)=>a[0]<=b[2]+p&&a[2]>=b[0]-p&&a[1]<=b[3]+p&&a[3]>=b[1]-p
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const triangulation=new WeakMap()
function ownerTriangles(o){
 if(!triangulation.has(o)){
  const r=o.rr[0],f=earcut(r.flat(),[],2),p=[]
  for(let i=0;i<f.length;i+=3)p.push(f.slice(i,i+3).map(j=>r[j]))
  triangulation.set(o,p)
 }
 return triangulation.get(o)
}
function clip(p,d,sign){
 const out=[]
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],x=(a[1]-d)*sign,y=(b[1]-d)*sign
  if(x>=0)out.push(a)
  if((x<0)!==(y<0)){const t=x/(x-y);out.push([a[0]+(b[0]-a[0])*t,d])}
 }
 return out
}
const EPS=1e-9
function restrict(I,f){
 if(!I)return null
 let [lo,hi]=I,fl=f(lo),fh=f(hi)
 if(fl>=0&&fh>=0)return I
 if(fl<0&&fh<0)return null
 const at=lo+(hi-lo)*fl/(fl-fh)
 const q=fl<0?[at,hi]:[lo,at]
 return q[1]-q[0]>EPS?q:null
}
function shapeIntervals(o,edge,obs){
 const r=o.rr[0],a=r[edge],b=r[(edge+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),sgn=Math.sign(polygonArea(r))
 const X=(b[0]-a[0])/L,Z=(b[1]-a[1])/L,N=sgn*Z,M=-sgn*X,H=Math.min(1.48,.24*L)
 const at=(u,d)=>[a[0]+X*u+N*d,a[1]+Z*u+M*d]
 const project=([x,z])=>[(x-a[0])*X+(z-a[1])*Z,(x-a[0])*N+(z-a[1])*M]
 const h=u=>Math.min(H,u-.38,L-u-.38),cuts=[.1*L,...[L/2,H+.38,L-H-.38].filter(u=>u>.1*L&&u<.9*L),.9*L].sort((a,b)=>a-b)
 const stripes=[]
 for(const q of obs)for(const p of ownerTriangles(q)){
  const f=clip(clip(p.map(project),-.205,1),2,-1)
  if(Math.abs(polygonArea(f))>1e-10){
   const xs=f.map(p=>p[0]);stripes.push([Math.min(...xs),Math.max(...xs),q.id])
  }
 }
 const span=[],cert=new Set()
 let support=0
 for(let i=1;i<cuts.length;i++){
  let d=[cuts[i-1],cuts[i]]
  if(d[1]-d[0]<EPS)continue
  d=restrict(d,u=>h(u)-.58)
  for(let j=0;j<r.length;j++)for(const k of [-1,1])d=restrict(d,u=>sgn*cross(r[j],r[(j+1)%r.length],at(u+k*(h(u)+.1),-.205))-.018)
  for(const [k,z] of [[0,1.64],[-1,0],[1,0],[-1,-.16],[1,-.16]])for(let n=0;n<2;n++){
   d=restrict(d,u=>at(u+k*h(u),z)[n]-Bounds[n])
   d=restrict(d,u=>Bounds[n+2]-at(u+k*h(u),z)[n])
  }
  if(!d)continue
  support+=d[1]-d[0]
  const rejects=[]
  for(const [l,r,id] of stripes){
   const a=restrict(restrict(d,u=>u+h(u)+.1-l),u=>r-(u-h(u)-.1))
   if(a){rejects.push(a);cert.add(id)}
  }
  let cur=d[0]
  for(const [a,b] of rejects.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
   if(a-cur>EPS)span.push([cur/L,a/L,L])
   cur=Math.max(cur,b)
  }
  if(d[1]-cur>EPS)span.push([cur/L,d[1]/L,L])
 }
 return {span,sourceBlockers:[...cert].sort(),support}
}
const census=read(new URL('dense-block-priority-11-12-final-residual-census.json',import.meta.url)).walk
const stock=census.filter(r=>['exact-source-neighbor-cover','no-in-cell-own-kernel'].includes(r[1]))
assert.equal(stock.length,46)
function obstacles(o){
 return m.groups.filter(g=>g.layer==='buildings'&&touch(g.b,o.b,5)).flatMap(g=>g.features).filter(q=>q!==o&&touch(q.b,o.b,5))
}
for(const [id,reason,count] of stock){
 const o=m.registry.get('buildings:'+id)
 assert.equal(count,4);assert.equal(o.rr[0].length,4)
 const other=obstacles(o),arms=[0,1,2,3].map(edge=>shapeIntervals(o,edge,other))
 assert(arms.every(x=>!x.span.length),id)
 if(reason==='exact-source-neighbor-cover')assert(arms.some(x=>x.support>0&&x.sourceBlockers.length),id)
 else assert(arms.every(x=>x.support===0),id)
}
const control=m.registry.get('buildings:w1019082990'),t=.874829609
assert(shapeIntervals(control,2,obstacles(control)).span.some(([lo,hi])=>t>lo&&t<hi))
console.log('45 source-neighbor-covered intervals, one in-cell geometry exclusion, and an accepted source control.')
