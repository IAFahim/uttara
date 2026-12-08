import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {makeFeatures,polygonArea} from '../site/render-geometry.js'
import {cityProfile,emitCityFacades} from '../site/city-building.js'
import {emitShallowRelief} from '../site/architecture-shallow-bd.js'
import {candidateSparseBay,emitSparseCellFrontage} from '../site/architecture-sparse-cells.js'
import {sparseBays} from '../site/data/sparse-cell-frontages.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

const data=p=>readFileSync(new URL('../site/data/'+p,import.meta.url)),raw=data('world.json')
const world=JSON.parse(raw),ledger=JSON.parse(data('city-building-coverage.json')),size=ledger.cellSizeM
assert.equal(createHash('sha256').update(raw).digest('hex'),ledger.worldSha256)
const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true)),ev=indexStreetEvidence(JSON.parse(data('street-evidence.json')),world)
const census=JSON.parse(readFileSync(new URL('./sparse-cell-baseline.json',import.meta.url)))
const v9only={context:true,detailed:true,sparse:false}
const sparse=census.map(([x,z,overlaps,missingCount])=>({tile:[x,z],overlaps,missingCount}))
assert.equal(sparse.length,171)
const eligible=new Map(sparse.map(c=>[String(c.tile),{cell:c,missing:[]}]))
const candidateCache=new Map,eps=1e-7
function rectArea(r,x0,y0,x1,y1){
 for(const [i,v,k] of [[0,x0,1],[1,y0,1],[0,x1,-1],[1,y1,-1]]){
  const dst=[];for(let n=0,m=r.length-1;n<r.length;m=n++){const a=r[m],b=r[n],aV=k*(a[i]-v),bV=k*(b[i]-v)
   if((aV<0)!==(bV<0)){const t=aV/(aV-bV);dst.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
   if(bV>=0)dst.push(b)
  }r=dst
 }return Math.abs(polygonArea(r))
}
for(const o of model.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features)){
 if(o.layer!=='buildings')continue
 const [x,z,x1,z1]=o.b,hit=[]
 for(let i=Math.floor(x/size);i<=Math.floor(x1/size);i++)for(let j=Math.floor(z/size);j<=Math.floor(z1/size);j++){
  const cell=eligible.get(i+','+j);if(!cell)continue
  const calc=r=>rectArea(r,i*size,j*size,(i+1)*size,(j+1)*size)
  if(calc(o.rr[0])-o.rr.slice(1).reduce((s,p)=>s+calc(p),0)>eps)hit.push(cell)
 }
 if(!hit.length||o.art?.photoPlaced||emitCityFacades(model,o,{...v9only,shops:ev.byBuilding.get(o.id)},()=>{}).parts)continue
 const opts={...v9only,shops:ev.byBuilding.get(o.id)},found=candidateSparseBay(model,o,opts),actual=[]
 const emitted=emitSparseCellFrontage(model,o,{...opts,priorParts:0},q=>actual.push(q))
 if(found){
  const {spec,...witness}=found,expected=[]
  const count=emitShallowRelief(spec,{},q=>expected.push(q))
  assert.deepEqual(sparseBays[o.id],[witness.edge,witness.t,witness.road],o.id)
  assert.equal(emitted,count);assert.deepEqual(actual,expected)
  assert.ok(count>0&&actual.every(q=>q.estimate&&Number.isFinite(q.x+q.y+q.z+q.yaw)&&q.d>0&&q.h>0&&q.w>0))
  for(const opt of [{context:false,priorParts:0},{context:true,priorParts:1},{context:true,shops:[{}],priorParts:0},{context:true}]){
   assert.equal(emitSparseCellFrontage(model,o,opt,()=>assert.fail('ineligible emitted')),0)
  }
  candidateCache.set(o.id,{...witness,parts:count})
 }else{assert.equal(emitted,0);assert.equal(actual.length,0)}
 for(const c of hit)c.missing.push(o.id)
}
const rows=[...eligible.values()].map(({cell,missing})=>{
 assert.equal(missing.length,cell.missingCount)
 const witnesses=missing.map(id=>candidateCache.get(id)).filter(Boolean),blocked=missing.filter(id=>!candidateCache.get(id))
 return {tile:cell.tile,total:cell.overlaps,missing:missing.length,witnesses,blocked}
})
const rank=(a,b)=>a.blocked.length-b.blocked.length||b.witnesses.length-a.witnesses.length||b.total-a.total||a.tile[0]-b.tile[0]||a.tile[1]-b.tile[1]
const report=rows.filter(r=>r.witnesses.length).sort(rank)
assert.deepEqual([...candidateCache.keys()].sort(),Object.keys(sparseBays).sort())
assert.deepEqual(report.filter(q=>!q.blocked.length).map(q=>q.tile),[[-2,-8],[-18,2]])
assert.equal(report.length,16);assert.equal(candidateCache.size,17)
const fixture=JSON.parse(readFileSync(new URL('./sparse-cell-witnesses.json',import.meta.url)))
const normalized=report.map(r=>({...r,witnesses:r.witnesses.map(w=>({...w,nearest:+w.nearest.toFixed(4),width:+w.width.toFixed(4)}))}))
assert.deepEqual(normalized,fixture)
for(const o of model.registry.values())if(!Object.hasOwn(sparseBays,o.id))assert.equal(emitSparseCellFrontage(model,o,{context:true,priorParts:0},()=>assert.fail('unlisted emitted')),0)
console.log(JSON.stringify({sparse:eligible.size,improved:report.length,footprints:candidateCache.size,boxes:[...candidateCache.values()].reduce((s,q)=>s+q.parts,0),complete:report.filter(r=>!r.blocked.length).map(r=>r.tile)}))
if(process.argv.includes('--blocks'))for(const r of report)console.log((r.blocked.length?'BLOCKED':'CANDIDATE')+' '+r.tile.join(',')+' | '+r.witnesses.map(w=>w.building).join(' ')+' | remaining: '+(r.blocked.join(' ')||'none'))

const witness='w986663086',owner=model.registry.get('buildings:'+witness)
const pin=sparseBays[witness],opts={context:true,priorParts:0}
const {spec}=candidateSparseBay(model,owner,opts,pin)
const v=(u,d)=>[spec.x+u*Math.cos(spec.yaw)+d*Math.sin(spec.yaw),spec.z-u*Math.sin(spec.yaw)+d*Math.cos(spec.yaw)]
const around=(m,feature)=>{
 const grid=new Map(m.grid),[a,b,c,d]=feature.b
 for(let x=Math.floor(a/512);x<=Math.floor(c/512);x++)for(let z=Math.floor(b/512);z<=Math.floor(d/512);z++){
  const k=x+','+z;grid.set(k,[...(grid.get(k)||[]),feature])
 }return {...m,grid}
}
const obstacle=(p,layer,extra={})=>({layer,id:'fixture',f:{},rr:[p],b:[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))],...extra})
const footprint=obstacle([v(-.7,.20),v(.7,.20),v(.7,.72),v(-.7,.72)],'buildings')
const hiddenRoad=obstacle([v(-3.5,1.4),v(3.5,1.4)],'roads',{f:{highway:'path',layer:0},width:2.5})
for(const obstacle of [footprint,hiddenRoad]){
 assert.equal(emitSparseCellFrontage(around(model,obstacle),owner,opts,()=>assert.fail('new obstruction admitted')),0)
}
assert.equal(emitSparseCellFrontage(model,{...owner,f:{...owner.f,name:'Protected'}},opts,()=>assert.fail('protected admitted')),0)
assert.equal(candidateSparseBay(model,owner,opts,[...pin.slice(0,2),'different-road']),undefined)

let integrated=0,parts=0
for(const o of model.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features)){
 if(o.layer!=='buildings')continue
 const opts={context:true,shops:ev.byBuilding.get(o.id),detailed:true}
 const old=[],now=[]
 const before=emitCityFacades(model,o,{...opts,sparse:false},q=>old.push(q))
 const after=emitCityFacades(model,o,opts,q=>now.push(q))
 if(!Object.hasOwn(sparseBays,o.id)){
  assert.deepEqual(after,before,o.id);assert.deepEqual(now,old,o.id)
 }else{
  const expected=[],n=emitSparseCellFrontage(model,o,{...opts,priorParts:0},q=>expected.push(q))
  assert.equal(before.parts,0,o.id);assert.deepEqual(after,{parts:n,estimateParts:n});assert.deepEqual(now,expected,o.id)
  assert.ok(n>0);integrated++;parts+=n
 }
}
assert.equal(integrated,17);assert.equal(parts,500)
