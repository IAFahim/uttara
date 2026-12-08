import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Mesh,makeFeatures,buildingMeasures,polygonArea,swatch} from '../site/render-geometry.js'
import {renderParapet} from '../site/roof-massing.js'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL,fileURLToPath} from 'node:url'
import earcut from '../site/vendor/earcut.js'
const root=process.argv.includes('--baseline')?resolve(process.argv[process.argv.indexOf('--baseline')+1]):fileURLToPath(new URL('..',import.meta.url))
const {cityProfile,emitCityFacades}=await import(pathToFileURL(resolve(root,'site/city-building.js')))
import {indexStreetEvidence} from '../site/street-evidence.js'
import {insetFront,insetMesh,hasInsetPilot} from '../site/architecture-inset-bd.js'
const read=f=>JSON.parse(readFileSync(resolve(root,'site/data/'+f)))
const fixture=JSON.parse(readFileSync(new URL('./inset-v10-missing.json',import.meta.url)));assert.equal(fixture.cells.length,1008)
assert.equal(createHash('sha256').update(readFileSync(resolve(root,'site/data/world.json'))).digest('hex'),fixture.worldSha256)
const w=read('world.json'),ev=indexStreetEvidence(read('street-evidence.json'),w),m=makeFeatures(w,cityProfile)
const cells=new Map(fixture.cells.map(([x,z])=>[x+','+z,{prior:0,n:0,ids:[]}]))
const pilot=[-11,-4,-9,-3],insidePilot=([x,z])=>x>=pilot[0]&&z>=pilot[1]&&x<=pilot[2]&&z<=pilot[3]
function intersects(p,x,z){
 const c=[[x,z],[x+256,z],[x+256,z+256],[x,z+256]]
 for(const ring of [p,c])for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1]
  const v=p.map(q=>(q[1]-a[1])*dx-(q[0]-a[0])*dz),k=c.map(q=>(q[1]-a[1])*dx-(q[0]-a[0])*dz)
  if(Math.max(...v)<=Math.min(...k)+1e-9||Math.max(...k)<=Math.min(...v)+1e-9)return false
 }
 return true
}
function covered(o){
 const [a,b,c,d]=o.b,i0=Math.floor(a/256),j0=Math.floor(b/256),i1=Math.floor(c/256),j1=Math.floor(d/256)
 if(i0===i1&&j0===j1)return [i0+','+j0]
 const rings=o.rr,flat=rings.flat(),holes=[];let n=rings[0].length
 for(const h of rings.slice(1)){holes.push(n);n+=h.length}
 const indices=earcut(flat.flat(),holes),keys=[]
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)for(let k=0;k<indices.length;k+=3){
  if(intersects([flat[indices[k]],flat[indices[k+1]],flat[indices[k+2]]],i*256,j*256)){keys.push(i+','+j);break}
 }
 return keys
}
const key=p=>p.map(v=>Math.round(v*1e6)).join(':')
function verify(s,p,mesh){
 const edges=new Map(),faces=new Set(),n=mesh.v.length/11
 assert.equal(n,Math.trunc(n));assert.ok(mesh.v.every(Number.isFinite))
 const V=Array.from({length:n},(_,i)=>[mesh.v[i*11],mesh.v[i*11+1],-mesh.v[i*11+2]])
 const pt=(p)=>[(p[0]-s.x)*s.ux+(p[2]-s.z)*s.uz,p[1],-((p[0]-s.x)*s.nx+(p[2]-s.z)*s.nz)]
 const sign=Math.sign(polygonArea(p))
 for(const v of V){
  const [u,y,d]=pt(v)
  assert.ok(Math.abs(u)<=s.width/2+1e-7&&y>=s.min&&y<=s.h)
  assert.ok(d>=-1e-8&&d<=s.depth+1e-8)
  assert.ok(p.every((a,k)=>{const b=p[(k+1)%p.length];return sign*((b[0]-a[0])*(v[2]-a[1])-(b[1]-a[1])*(v[0]-a[0]))>=-1e-7}))
 }
 let apertureArea=0,skinArea=0,projected=0
 for(let i=0;i<mesh.i.length;i+=3){
  const a=V[mesh.i[i]],b=V[mesh.i[i+1]],c=V[mesh.i[i+2]],k=[key(a),key(b),key(c)]
  assert.equal(new Set(k).size,3);const tri=k.slice().sort().join('|');assert.ok(!faces.has(tri));faces.add(tri)
  for(let j=0;j<3;j++){
   const a=k[j],b=k[(j+1)%3],id=[a,b].sort().join('|');const e=edges.get(id)??[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(id,e)
  }
  const [A,B,C]=[a,b,c].map(pt),area=Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))/2
  const depths=[A[2],B[2],C[2]],ix=mesh.i[i]*11
  if(Math.max(...depths)<1e-8)skinArea+=area
  if(Math.min(...depths)>s.depth-1e-8){assert.equal(mesh.v[ix+6],swatch('glass'));apertureArea+=area}
  projected+=area
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=a[2]-b[2],ex=c[0]-a[0],ey=c[1]-a[1],ez=a[2]-c[2]
  const N=[dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex],L=Math.hypot(...N)
  assert.ok(L>1e-8);assert.ok(N.reduce((n,q,j)=>n+q*mesh.v[ix+3+j],0)/L>.99999)
 }
 assert.ok(apertureArea>.25);assert.ok(Math.abs(projected-s.width*(s.h-s.min))<1e-7)
 assert.ok(Math.abs(skinArea+2*s.half*(s.h-s.min)*.45-s.width*(s.h-s.min))<1e-7)
 const outer=new Set(),a=[s.a[0],s.min,s.a[1]],b=[s.b[0],s.min,s.b[1]],c=[s.b[0],s.h,s.b[1]],d=[s.a[0],s.h,s.a[1]],q=[a,b,c,d]
 for(let i=0;i<4;i++)outer.add([key(q[i]),key(q[(i+1)%4])].sort().join('|'))
 for(const [id,[count,balance]] of edges){if(outer.delete(id))assert.equal(count,1);else assert.ok(count===2&&balance===0,'non-manifold '+id)}
 assert.equal(outer.size,0)
}
const pilotCost={records:0,triangles:0,vertices:0,openings:0},maxPer={tri:0,vertices:0}
function auditPilot(o,s){
 const render=(skin,m)=>{
  const {min,h,floor}=buildingMeasures(o),r=o.rr[0],mat=swatch(o.art?.wall||'plaster'),roof=swatch(o.art?.roof||'roof')
  if(!(o.art.cityMassing&&renderParapet(skin,r,min,h,{wall:mat,roof,trim:0},13,floor))){
   for(let j=0;j<r.length;j++)skin.wall(r[j],r[(j+1)%r.length],min,h,mat,13,floor,Math.sign(polygonArea(r)))
   m.face([r],h,roof,6)
  }
 }
 const old=new Mesh(),now=new Mesh(),receipts=[]
 render(old,old);render(insetMesh(now,s,data=>receipts.push(data)),now)
 assert.equal(receipts.length,1);assert.equal(receipts[0].mode,'style-estimate')
 assert.equal((now.i.length-old.i.length)/3,receipts[0].triangles-2)
 const baselineRoof=old.v.filter((x,i,buf)=>buf[i-i%11+9]===6),patchedRoof=now.v.filter((x,i,buf)=>buf[i-i%11+9]===6)
 assert.deepEqual(patchedRoof,baselineRoof)
 const inc=new Map(),lower=new Set(),r=o.rr[0]
 for(let i=0;i<r.length;i++)lower.add([r[i],r[(i+1)%r.length]].map(q=>key([q[0],s.min,-q[1]])).sort().join('|'))
 for(let i=0;i<now.i.length;i+=3)for(let j=0;j<3;j++){
  const id=[now.i[i+j],now.i[i+(j+1)%3]].map(k=>key(now.v.slice(k*11,k*11+3))).sort().join('|');inc.set(id,(inc.get(id)||0)+1)
 }
 for(const [k,n] of inc)assert.equal(n,lower.delete(k)?1:2,'open wall or roof seam '+k)
 assert.equal(lower.size,0)
 pilotCost.records++;pilotCost.openings+=s.levels;pilotCost.triangles+=(now.i.length-old.i.length)/3;pilotCost.vertices+=(now.v.length-old.v.length)/11
}
let old=0,admitted=0,tri=0,verts=0,maxTri=0,all=0,example=null
for(const group of m.groups)if(group.layer==='buildings')for(const o of group.features){
 all++
 const shops=ev.byBuilding.get(o.id),opt={context:true,shops,detailed:true}
 if(o.art.photoPlaced||emitCityFacades(m,o,opt,()=>{}).parts){old++;continue}
 const overlaps=covered(o);for(const key of overlaps)cells.get(key).prior++
 const s=insetFront(m,o,{...opt,priorParts:0})
 if(!s)continue
 assert.ok(!o.f.name&&!shops?.length&&!o.art.reference&&!o.art.photoPlaced)
 const mesh=new Mesh(),wrap=insetMesh(mesh,s),{min,h}=buildingMeasures(o);wrap.wall(s.a,s.b,min,h,swatch('plaster'),13,3.1,1)
 assert.ok(mesh.i.length>6);const n=mesh.i.length/3;maxTri=Math.max(maxTri,n);tri+=n-2;verts+=mesh.v.length/11-4
 verify(s,o.rr[0],mesh);if(hasInsetPilot(o.id))auditPilot(o,s);maxPer.tri=Math.max(maxPer.tri,n-2);maxPer.vertices=Math.max(maxPer.vertices,mesh.v.length/11-4);admitted++;example??={o,s}
 for(const key of overlaps){const c=cells.get(key);c.n++;c.ids.push(o.id)}
}
assert.equal(all,67067);assert.ok([31296,31313].includes(old));const sparse=old===31313;assert.ok(admitted>0)
for(const c of cells.values())assert.ok(c.n<=c.prior)
const complete=[...cells].filter(([k,c])=>c.prior>0&&c.n===c.prior).map(([k])=>k)
assert.deepEqual(complete,['-18,2','-17,10','-14,12','-13,6','-6,-14','-5,-1','-5,0','-3,-1','-2,-8','15,-10','17,-11'].filter(k=>!sparse||!['-18,2','-2,-8'].includes(k)))
assert.equal(pilotCost.records,sparse?11:13)
for(const k of complete)assert.ok(cells.get(k).ids.every(hasInsetPilot))
assert.equal(admitted,sparse?5160:5172)
assert.deepEqual(cells.get('-10,-4').ids.filter(hasInsetPilot),['w988076685'])
if(sparse)for(const [x,z,n] of fixture.cells)assert.equal(cells.get(x+','+z).prior,n,'sparse baseline '+[x,z])
assert.equal(pilotCost.openings,sparse?33:39)
assert.equal(pilotCost.triangles,sparse?528:624);assert.equal(pilotCost.vertices,sparse?1188:1404)
const before=[...cells.values()].filter(c=>c.prior>0).length
assert.equal(before,sparse?771:773)
const {o,s}=example
assert.equal(insetFront(m,o,{context:false,priorParts:0}),null)
assert.equal(insetFront(m,o,{context:true,priorParts:1}),null)
assert.equal(insetFront(m,{...o,f:{...o.f,name:'protected'}},{context:true,priorParts:0}),null)
assert.equal(insetFront(m,o,{context:true,priorParts:0,shops:[{}]}),null)
const other=new Mesh();insetMesh(other,s).wall(s.b,s.a,s.min,s.h,0);assert.equal(other.i.length,6)
console.log(JSON.stringify({pilotCost,maxPer,all,old,admitted,priorBlocked:before,newlyComplete:complete,stillBlocked:before-complete.length,cellsImproved:[...cells.values()].filter(c=>c.n>0).length,fullyCleared:Object.fromEntries(complete.map(k=>[k,cells.get(k).ids])),netExtraTriangles:tri,netExtraVertices:verts,maxAddedTrianglesPerWall:maxTri-2,pilot:Object.fromEntries([...cells].filter(([k])=>insidePilot(k.split(',').map(Number))).map(([k,c])=>[k,c]))}))
