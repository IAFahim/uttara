import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const current=new URL('../site/',import.meta.url),fromPath=path=>pathToFileURL(resolve(path,'site')+'/')
const scope=['dense-block-15-4','dense-block-15-5','dense-block-15-6','dense-block-16-4','dense-block-16-5','dense-block-16-6','dense-block-17-5','dense-block-18-5','dense-block-4-9','dense-block-5-8','dense-block-5-9','dense-block-6-9','onegap-south']
const needsFlip=new Set(['w991212453','w1007189626','w1127348347','w1433253497','w1044403369'])
async function setup(base){
 const from=f=>import(new URL(f,base)),read=f=>JSON.parse(readFileSync(new URL(f,base)))
 const {cityInsetWalls,cityProfile}=await from('city-building.js'),{geometry,makeFeatures,polygonArea}=await from('render-geometry.js'),{indexStreetEvidence}=await from('street-evidence.js')
 const w=read('data/world.json'),m=makeFeatures(w,cityProfile),e=indexStreetEvidence(read('data/street-evidence.json'),w),rc=[]
 const live=cityInsetWalls(m,e.byBuilding,true,r=>rc.push(r)),mute=cityInsetWalls(m,e.byBuilding,true,undefined,()=>false)
 const pins=new Map()
 for(const file of scope)for(const [id,j] of Object.values(await from('data/'+file+'.js'))[0]){
  assert.ok(!pins.has(id),id);pins.set(id,j)
 }
 const render=(id,raw=false)=>geometry({features:[m.registry.get('buildings:'+id)]},null,new Map(),null,null,raw?mute:live)
 return {pins,render,rc,shape:id=>m.registry.get('buildings:'+id).rr[0],sign:id=>Math.sign(polygonArea(m.registry.get('buildings:'+id).rr[0]))}
}
function put(hash,data){
 const b=Buffer.allocUnsafe(4+data.length*8)
 b.writeUInt32LE(data.length)
 data.forEach((v,i)=>b.writeDoubleLE(v,4+i*8))
 hash.update(b)
}
function fingerprints(c){
 const old=createHash('sha256'),fixed=createHash('sha256'),count={negative:0,positive:0}
 for(const id of [...c.pins.keys()].sort()){
  const m=c.render(id),positive=needsFlip.has(id),h=positive?fixed:old
  assert.equal(c.sign(id),positive?1:-1,id)
  count[positive?'positive':'negative']++
  h.update(id+'\0')
  for(const name of ['main','shadows','props']){
   put(h,m[name].v)
   if(name!=='main'||!positive)put(h,m[name].i)
  }
 }
 return {...count,negativeMeshesSha256:old.digest('hex'),positiveUnchangedAttributesSha256:fixed.digest('hex')}
}
if(process.argv[2]==='--capture'){
 const frozen=await setup(fromPath(process.argv[3]))
 console.log(JSON.stringify(fingerprints(frozen),null,2))
 process.exit(0)
}
const read=new URL('./dense-wall-winding-baseline.json',import.meta.url),expected=JSON.parse(readFileSync(read))
const c=await setup(current)
assert.deepEqual(fingerprints(c),expected)
const opt=process.argv.find(s=>s.startsWith('--pre='))
const frozen=opt?await setup(fromPath(opt.slice(6))):null
const key=p=>p.map(v=>Math.round(v*1e7)).join(',')
const pos=(m,i)=>m.v.slice(i*11,i*11+3),normal=(m,i)=>m.v.slice(i*11+3,i*11+6)
function winding(m,t){
 const [a,b,c]=t.map(v=>pos(m,v)),u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i])
 const q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],norm=Math.hypot(...q)
 assert.ok(norm>1e-8)
 return t.map(i=>normal(m,i).reduce((s,x,i)=>s+x*q[i],0)/norm)
}
function edges(m){
 const E=new Map(),p=i=>key(pos(m,i))
 for(let i=0;i<m.i.length;i+=3){
  const q=m.i.slice(i,i+3).map(p)
  for(let j=0;j<3;j++){const a=q[j],b=q[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,v=E.get(k)??[0,0];v[0]++;v[1]+=a<b?1:-1;E.set(k,v)}
 }
 return E
}
let checked=0
for(const id of needsFlip){
 const base=c.render(id,true),now=c.render(id),receipt=c.rc.at(-1),before=edges(base.main),after=edges(now.main)
 assert.deepEqual(receipt,{id,mode:'style-estimate',basis:'mapped-envelope-estimate',panels:2,openings:0,triangles:34})
 assert.deepEqual(now.shadows,base.shadows);assert.deepEqual(now.props,base.props)
 for(const [k,v] of before)if(after.has(k)||v[0]===1)assert.deepEqual(after.get(k),v,id+' original weld '+k)
 for(const [k,v] of after)if(!before.has(k))assert.deepEqual(v,[2,0],id+' new weld '+k)
 const r=c.shape(id),j=c.pins.get(id),p=[r[j],r[(j+1)%r.length]].map(([x,z])=>key([x,0,-z]))
 function atFloor(mesh){
  for(let i=0;i<mesh.i.length;i+=3){const t=mesh.i.slice(i,i+3).map(k=>key(pos(mesh,k)));if(p.every(k=>t.includes(k)))return i}
  assert.fail(id+' missing outer ground edge')
 }
 const start=atFloor(base.main),raw=base.main.i.slice(start,start+3)
 assert.ok(winding(base.main,raw).every(n=>n>.999999),id+' Mesh.wall normal convention')
 for(let i=start;i<start+3*receipt.triangles;i+=3){
  const t=now.main.i.slice(i,i+3)
  assert.ok(winding(now.main,t).every(n=>n>.999999),id+' replacement signed vertex normal')
  checked+=3
 }
 if(frozen){
  const old=frozen.render(id)
  assert.deepEqual(now.main.v,old.main.v)
  for(let i=0;i<now.main.i.length;i+=3){
   const [a,b,c]=old.main.i.slice(i,i+3),wanted=i>=start&&i<start+3*receipt.triangles?[a,c,b]:[a,b,c]
   assert.deepEqual(now.main.i.slice(i,i+3),wanted,id+' indices at '+i)
  }
 }
}
assert.equal(checked,510)
console.log(JSON.stringify({...expected,checkedSignedNormals:checked,correctedWalls:needsFlip.size}))
