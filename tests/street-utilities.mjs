import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Mesh,palette,swatch} from '../site/render-geometry.js'
import {createUtilityLayer,emitUtilityDetail} from '../site/utility-streets.js'

const box=[-128,-128,128,128],pole=(id,x,z,type='pole')=>({type,id:'n'+id,pt:[x,z]}),line=(id,nodes,pts,type='minor_line')=>({type,id:'w'+id,nodes,pts})
const example={poles:[pole(1,-28,0),pole(2,32,0),pole(3,45,4),pole(4,47,4)],lines:[line(1,[1,2],[[-28,0],[32,0]]),line(2,[2,3],[[32,0],[45,4]])]}
const build=(data=example,bounds=box)=>createUtilityLayer(data,bounds)
const emit=(index,view={x:0,z:0,radius:120,lod:2})=>{
  const mesh=new Mesh(),parts=[]
  const box=mesh.box.bind(mesh)
  mesh.box=q=>{parts.push(q);box(q)}
  const counts=emitUtilityDetail(index,view,mesh)
  assert.ok(mesh.v.every(Number.isFinite)&&mesh.i.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.v.length/11))
  assert.ok(parts.every(p=>Object.hasOwn(palette,p.swatch)))
  return {counts,parts,v:mesh.v,i:mesh.i}
}
const baseline=emit(build())
assert.deepEqual(baseline.counts,{poles:4,spans:2})
assert.equal(baseline.parts.length,7)
assert.ok(baseline.parts.some(p=>p.id==='n4:support')&&!baseline.parts.some(p=>p.id==='n4:crosspiece'))
assert.ok(baseline.i.length/3<=4*26+2*40)
const rev=structuredClone(example);rev.poles.reverse();rev.lines.reverse();rev.lines.forEach(l=>{l.nodes.reverse();l.pts.reverse()});rev.lines.push({...rev.lines[0],id:'w987'})
assert.deepEqual(emit(build(rev)),baseline)
assert.deepEqual(emit(build({poles:example.poles,lines:[]})).counts,{poles:4,spans:0})
const malformed={poles:[...example.poles,pole(1,8,0),pole(2,32,0),pole(5,12,2,'tower'),pole(6,129,0),pole(7,NaN,0),{id:'addr:8',type:'pole',pt:[2,3]}],lines:[...example.lines,line(4,[2,4],[[32,0],[47,4]],'line'),line(4,[2,4],[[32,2],[47,4]]),line(7,[2,4],[[32,0]]),line(8,[2,99,4],[[32,0],[39,2],[47,4]])]}
assert.deepEqual(build(malformed).counts,{poles:3,spans:1})
assert.deepEqual(build({poles:[pole(1,-54,0),pole(2,54,0)],lines:[line(1,[1,2],[[-54,0],[54,0]])]}).counts,{poles:2,spans:0})
const crossing=emit(build(),{x:0,z:0,radius:8,lod:2})
assert.deepEqual(crossing.counts,{poles:0,spans:1})
assert.equal(crossing.i.length/3,40)
assert.ok(crossing.v.filter((_,i)=>i%11===1).every(h=>h>=5.4&&h<=6.51))
assert.ok(crossing.v.filter((_,i)=>i%11===6).every(x=>x===swatch('dark')))
for(const v of [{x:0,z:0,radius:20,lod:0},{x:0,z:0,radius:Infinity,lod:2},{x:0,z:NaN,radius:20,lod:2},{x:-110,z:-110,radius:5,lod:2}])assert.deepEqual(emit(build(),v).counts,{poles:0,spans:0})
assert.deepEqual(emit(build(example,[0,0,0,0])).counts,{poles:0,spans:0})
const crowded={poles:[],lines:[]}
for(let i=0;i<160;i++)crowded.poles.push(pole(i+1,Math.floor(i/10)*3,(i%10)*3))
for(let i=0;i<159;i++)crowded.lines.push(line(i+1,[i+1,i+2],[crowded.poles[i].pt,crowded.poles[i+1].pt]))
assert.deepEqual(emit(build(crowded)).counts,{poles:96,spans:128})
assert.deepEqual(emit(build(crowded),{x:0,z:0,radius:1000,lod:1}).counts,{poles:96,spans:128})
assert.deepEqual(emit(createUtilityLayer({poles:[{id:'n1',pt:[0,0],type:'substation'}]},box)).counts,{poles:0,spans:0})
if(process.argv[2]){
  const data=JSON.parse(readFileSync(process.argv[2],'utf8')),world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
  const input=data.streetUtilities||data,idx=build(input,world.bounds)
  let occupied=0,maxTriangles=0
  for(const key of idx.grid.keys()){
    const [ix,iz]=key.split(',').map(Number),g=emit(idx,{x:(ix+.5)*64,z:(iz+.5)*64,radius:96,lod:2})
    if(g.counts.poles||g.counts.spans)occupied++
    maxTriangles=Math.max(maxTriangles,g.i.length/3)
  }
  console.log(JSON.stringify({...idx.counts,occupied64mCells:occupied,maxLocalTriangles:maxTriangles}))
}
console.log('PASS: exact source identities, conflicting and untagged positions rejected, no inferred spans, closed bounds, radius and LOD, order invariance, geometric and triangle budgets.')
const {makeUtilityStudy}=await import('../site/utility-study.js')
const sample=makeUtilityStudy(),without=makeUtilityStudy(false)
assert.equal(sample.origin,'synthetic-local')
assert.equal(sample.sourceFeatures,0)
assert.deepEqual(sample.counts,{poles:3,spans:2})
assert.deepEqual(without.counts,{poles:3,spans:0})
assert.equal(sample.mesh.i.length-without.mesh.i.length,80*3)
assert.equal(sample.mesh.i.length/3,318)
assert.ok(sample.mesh.v.every(Number.isFinite)&&without.mesh.v.every(Number.isFinite))
assert.deepEqual(sample.mesh.v,makeUtilityStudy().mesh.v)
console.log('PASS: separate fictional study remains unlocated; two traces toggle independently of three supports.')
