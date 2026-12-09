import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geometry,makeFeatures,polygonArea} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {game6N2CladdingBasis,game6N2CladdingPlan,hasGame6N2Cladding} from '../site/architecture-game-6-n2.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const data=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const w=data('world'),S=indexStreetEvidence(data('street-evidence'),w),A=makeFeatures(w,cityProfile),B=makeFeatures(w,cityProfile,gameFootprintFor)
const ids=['w1184738625','w1184738626','w1184738627'],block=data('block-audit').tiles.find(q=>q.tile.join()==='6,-2')
const rows=[],neighbors=(q,put,detailed)=>emitCityFacades(B,q,{context:true,detailed,shops:S.byBuilding.get(q.id)},put)
const opt={context:true,gameOnly:true,priorParts:0,streetEvidence:S,neighborParts:neighbors}
const capture=(M,o,enabled,on)=>geometry({features:[o]},null,new Map(),null,null,cityInsetWalls(M,S.byBuilding,true,on,true,enabled,S))
const T=m=>Array.from({length:m.i.length/3},(_,j)=>m.i.slice(j*3,j*3+3).map(i=>m.v.slice(i*11,i*11+11)))
const key=v=>v.slice(0,3).map(x=>Math.round(x*1e7)).join(',')
const tk=t=>t.map(key).sort().join('|')
const ek=(a,b)=>[key(a),key(b)].sort().join('|')
for(const [i,id] of ids.entries()){
 const a=A.registry.get('buildings:'+id),b=B.registry.get('buildings:'+id)
 assert(hasGame6N2Cladding(id))
 assert.equal(a.f,b.f)
 assert.equal(gameFootprintFor(a.f),null)
 assert.deepEqual(a.rr,b.rr)
 const s=game6N2CladdingPlan(B,b,opt)
 assert(s)
 assert.equal(s.basis,game6N2CladdingBasis)
 assert.deepEqual([s.a,s.b,s.depth],[b.rr[0][[0,0,3][i]],b.rr[0][[1,1,0][i]],.16])
 assert.ok(Math.abs(s.r-s.l-12.8)<1e-9)
 assert.equal(game6N2CladdingPlan(B,b,{...opt,gameOnly:false}),null)
 assert.equal(game6N2CladdingPlan(B,b,{...opt,shops:[{}]}),null)
 assert.equal(game6N2CladdingPlan(B,b,{...opt,priorParts:1}),null)
 assert.equal(game6N2CladdingPlan(B,{...b,f:{...b.f,type:'yes'}},opt),null)
 assert.equal(game6N2CladdingPlan(B,{...b,f:{...b.f,name:'unsupported'}},opt),null)
 assert.equal(game6N2CladdingPlan(B,{...b,f:{...b.f,osmId:'w1'}},opt),null)
 assert.equal(game6N2CladdingPlan(B,{...b,rr:[b.rr[0].toReversed()]},opt),null)
 assert.equal(game6N2CladdingPlan(B,{...b,f:{...b.f,pts:b.f.pts.toReversed()}},opt),null)
 const x=(s.a[0]+s.b[0])/2,z=(s.a[1]+s.b[1])/2
 assert.equal(game6N2CladdingPlan(B,b,{...opt,streetEvidence:{...S,poles:[{pt:[x,z]}]}}),null)
 const flood={layer:'water',b:[x-1,z-1,x+1,z+1],rr:[[[x-1,z-1],[x+1,z-1],[x+1,z+1],[x-1,z+1]]]}
 assert.equal(game6N2CladdingPlan({...B,groups:[...B.groups,{layer:'water',b:flood.b,features:[flood]}]},b,opt),null)
 const before=capture(A,a,false,()=>assert.fail('canonical cannot emit game cladding')),after=capture(B,b,true,r=>rows.push(r))
 assert.deepEqual(after.shadows,before.shadows);assert.deepEqual(after.props,before.props)
 assert.equal(after.main.i.length-before.main.i.length,48*3)
 const old=T(before.main),now=T(after.main),oldK=new Set(old.map(tk)),newK=new Set(now.map(tk))
 const [L,R,U,V]=[[s.a[0],0,-s.a[1]],[s.b[0],0,-s.b[1]],[s.b[0],s.h,-s.b[1]],[s.a[0],s.h,-s.a[1]]]
 assert.deepEqual(old.filter(q=>!newK.has(tk(q))).map(tk).sort(),[tk([L,R,U]),tk([L,U,V])].sort())
 const exterior=new Set([[L,R],[R,U],[U,V],[V,L]].map(([a,b])=>ek(a,b))),edges=new Map(),heights=new Set()
 let plane=0
 for(const q of now.filter(t=>!oldK.has(tk(t)))){
  const p=[]
  for(let j=0;j<3;j++){
   const a=q[j],b=q[(j+1)%3],k=ek(a,b),v=edges.get(k)??[0,0]
   v[0]++;v[1]+=key(a)<key(b)?1:-1;edges.set(k,v)
   const X=a[0]-s.a[0],Z=-a[2]-s.a[1],u=X*s.ux+Z*s.uz,d=X*s.nx+Z*s.nz
   assert.ok(u>=-1e-7&&u<=s.width+1e-7&&d>=-.160001&&d<=.000001&&a[1]>=0&&a[1]<=9.3)
   if(d<-.15)heights.add(Math.round(a[1]*1e5))
   p.push([u,a[1]])
  }
  plane+=Math.abs(polygonArea(p))
 }
 for(const [k,v] of edges)assert.deepEqual(exterior.has(k)?v.slice(0,1):v,exterior.has(k)?[1]:[2,0],k)
 assert.ok([...exterior].every(k=>edges.has(k)))
 assert.ok(Math.abs(plane-s.width*s.h)<1e-6)
 assert.deepEqual([...heights].sort((a,b)=>a-b),[183200,206800,493200,516800,803200,826800])
}
assert.deepEqual(rows,ids.map(id=>({id,mode:'style-estimate',basis:game6N2CladdingBasis,openings:0,recessedPanels:3,triangles:50})))
const clip=(r,i,n,s)=>{
 const out=[]
 for(let k=0,j=r.length-1;k<r.length;j=k++){
  const a=r[j],b=r[k],u=(a[i]-n)*s,v=(b[i]-n)*s
  if((u<0)!==(v<0)){const t=u/(u-v);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
  if(v>=0)out.push(b)
 }
 return out
}
const [x,z,u,v]=block.bounds,hit=r=>Math.abs(polygonArea(clip(clip(clip(clip(r,0,x,1),1,z,1),0,u,-1),1,v,-1)))
const include=({b,rr})=>b[0]<=u&&b[2]>=x&&b[1]<=v&&b[3]>=z&&rr.reduce((n,p,i)=>n+(i?-1:1)*hit(p),0)>1e-7
let canonicalN=0,gameN=0
const list=A.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features).filter(include)
assert.deepEqual(list.map(o=>o.id).sort(),[...ids,'w502035277'].sort())
for(const o of list){
 const a=[],b=[],p=B.registry.get('buildings:'+o.id)
 capture(A,o,false,r=>a.push(r));capture(B,p,true,r=>b.push(r))
 canonicalN+=Number(!!a.length||!!emitCityFacades(A,o,{context:true,detailed:true},()=>{}).parts||!!o.art?.photoPlaced)
 gameN+=Number(!!b.length||!!emitCityFacades(B,p,{context:true,detailed:true},()=>{}).parts||!!p.art?.photoPlaced)
}
assert.deepEqual([canonicalN,gameN],[0,4])
console.log('Verified [6,-2] four of four game-view facades, zero of four canonical; three exact same-footprint no-opening cladding reliefs with original boundaries, enclosed seams and unchanged shadows.')
