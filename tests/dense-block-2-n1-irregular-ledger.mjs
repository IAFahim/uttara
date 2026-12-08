import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry,polygonArea} from '../site/render-geometry.js'
import {cityProfile,cityInsetWalls} from '../site/city-building.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import earcut from '../site/vendor/earcut.js'
import {priority2N1Irregular} from '../site/data/dense-block-2-n1-irregular.js'

const read=f=>JSON.parse(readFileSync(f)),src=f=>new URL('../site/data/'+f+'.json',import.meta.url)
const sha=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex')
const frozen=read(new URL('./dense-block-2-n1-irregular-baseline.json',import.meta.url))
const report=read(process.argv[2]??src('city-building-coverage')),prior=process.argv[3]?read(process.argv[3]):null
const world=read(src('world')),audit=read(src('block-audit')),model=makeFeatures(world,cityProfile)
const street=indexStreetEvidence(read(src('street-evidence')),world)
const id0='2,-1',key=r=>r.tile.join(',')
const before=prior?.cells.find(r=>key(r)===id0)??frozen.row
const expected=structuredClone(before)
assert.equal(report.cells.length,1008)
for(const n of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(report[n],frozen[n])
assert.equal(sha(report.cells.map(r=>key(r)===id0?before:r)),prior?sha(prior.cells):frozen.cellsSha256)

function clip(p,q){
 const sign=Math.sign(polygonArea(q))
 for(let j=0;j<q.length;j++){
  const a=q[j],b=q[(j+1)%q.length],cross=([x,z])=>sign*((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0])),out=[]
  for(let i=0;i<p.length;i++){
   const A=p[i],B=p[(i+1)%p.length],x=cross(A),y=cross(B)
   if((x<0)!==(y<0)){const t=x/(x-y);out.push([A[0]+t*(B[0]-A[0]),A[1]+t*(B[1]-A[1])])}
   if(y>=0)out.push(B)
  }
  p=out
 }
 return Math.abs(polygonArea(p))
}
const triangles=(p,i)=>Array.from({length:i.length/3},(_,k)=>i.slice(3*k,3*k+3).map(j=>p[j]))
const rect=([x,z,X,Z])=>[[x,z],[X,z],[X,Z],[x,Z]]
const touch=(a,b,p=0)=>a[0]<=b[2]+p&&a[2]>=b[0]-p&&a[1]<=b[3]+p&&a[3]>=b[1]-p
const roads=model.groups.filter(g=>['roads','water','channels'].includes(g.layer))
function intersections(o){
 const p=o.rr[0],ours=triangles(p,earcut(p.flat())),out=[]
 for(const g of roads)if(touch(g.b,o.b,72))for(const q of g.features)if(touch(q.b,o.b,q.layer==='roads'?72:q.layer==='water'?0:20)){
  const mesh=geometry({features:[q]},null,new Map()).main
  const t=triangles(Array.from({length:mesh.v.length/11},(_,i)=>[mesh.v[i*11],-mesh.v[i*11+2]]),mesh.i)
  const area=t.reduce((s,b)=>s+ours.reduce((n,a)=>n+clip(b,a),0),0)
  if(area>1e-7)out.push([q.id,q.layer,q.f.widthSource,area])
 }
 return out
}
for(const [id,[, ,ring]] of priority2N1Irregular){
 const o=model.registry.get('buildings:'+id),p=o.rr[0]
 assert.equal(p.flat().join(','),ring)
 assert.equal(o.rr.length,1)
 const T=triangles(p,earcut(p.flat())),cells=audit.tiles.filter(r=>touch(o.b,r.bounds)&&T.some(t=>clip(t,rect(r.bounds))>1e-7))
 assert.deepEqual(cells.map(key),[id0])
 const [x,z,X,Z]=cells[0].bounds
 assert.ok(o.b[0]>x&&o.b[1]>z&&o.b[2]<X&&o.b[3]<Z)
 assert.deepEqual(intersections(o),[])
 for(const k of ['intersects','anchored']){expected[k].plainMass--;expected[k].modeledFacade++}
}
const blocked=intersections(model.registry.get('buildings:w502553745'))
assert.equal(blocked.length,2)
for(const [road,area] of [['w34151796:4737726778:391694071',5.062508784729289],['w34151797:391694071:4928049349',1.9324516431806842]]){
 const item=blocked.find(x=>x[0]===road)
 assert.deepEqual(item.slice(1,3),['roads','class-estimate'])
 assert.ok(Math.abs(area-item[3])<1e-6)
}
for(const [id,digest] of Object.entries(frozen.old)){
 const o=model.registry.get('buildings:'+id),rs=[],wall=cityInsetWalls(model,street.byBuilding,true,r=>rs.push(r))
 const q=geometry({features:[o]},null,new Map(),null,null,wall)
 assert.equal(sha([q.main,q.shadows,q.props,rs]),digest,id)
}
expected.examples=frozen.afterExamples
const actual=report.cells.find(r=>key(r)===id0)
assert.deepEqual(actual,expected)
assert.equal(actual.style,'BLOCKED: modeled facade missing')
assert.equal(actual.individualFidelity,'BLOCKED: not individually verified from all sides')
assert.equal(actual.intersects.modeledParapetOnly+actual.intersects.plainMass,15)
const sum=structuredClone(prior?.summary??frozen.summary)
for(const k of ['withFacade','withEstimatedFacade','insetBuildings'])sum[k]+=2
sum.insetPanels+=6;sum.mainTriangles+=96
sum.classes.modeledFacade+=2;sum.classes.plainMass-=2
assert.deepEqual(report.summary,sum)
console.log('BLOCKED [2,-1] '+before.intersects.modeledFacade+' → '+actual.intersects.modeledFacade+'/157; 15 held, 1,007 other rows and 5 prior witness meshes unchanged.')
