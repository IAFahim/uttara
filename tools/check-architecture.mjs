import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {architectureProfile,emitDetail} from '../site/modules.js'
const square=[[-8,-6],[8,-6],[8,6],[-8,6]]
const distinct=new Set()
for(const [type,height,levels,area,expected] of [
  ['house',8,2,66,'low-masonry'],['apartments',17,5,120,'veranda'],['apartments',31,10,265,'terrace'],['shed',3,1,35,'utility']
]){
  const f={id:type,x:0,z:0,yaw:0,width:13,height,levels,type,lod:2,clearance:1.2}
  const p=architectureProfile(f,{area,roadClass:'primary',roadDistance:10})
  assert.equal(p.kind,expected);distinct.add(p.wall)
  assert.notEqual(p.ground,'shop')
  const parts=[], replay=[]
  emitDetail('uttara-facade',{...f,profile:p},v=>parts.push(v))
  emitDetail('uttara-facade',{...f,profile:p},v=>replay.push(v))
  assert.deepEqual(parts,replay)
  assert.ok(parts.every(x=>x.y-x.h/2>=0&&x.y+x.h/2<=height+.015))
  if(expected==='veranda')assert.ok(parts.some(x=>x.part.startsWith('rail-picket')))
  if(expected==='low-masonry')assert.ok(parts.some(x=>x.part.startsWith('masonry-grille')))
  if(expected==='terrace')assert.ok(parts.some(x=>x.part.startsWith('tower-pier')))
}
assert.ok(distinct.size>=3)
const store={type:'retail',id:'retail',height:6,levels:2,width:7,lod:2,x:0,z:0}
assert.equal(architectureProfile(store,{area:70,roadClass:'primary',roadDistance:14}).active,true)
assert.equal(architectureProfile(store,{area:70,roadClass:'service',roadDistance:14}).active,false)
const get=(kind,s)=>{const result=[];emitDetail(kind,s,v=>result.push(v));return result}
const shop={...store,profile:architectureProfile(store,{area:70,roadClass:'secondary',roadDistance:14})}
assert.ok(!get('uttara-facade',shop).some(x=>x.part.includes('canopy')))
assert.ok(get('uttara-facade',{...shop,clearance:1.1}).some(x=>x.part.includes('canopy')))
const roomy={id:'stairs',type:'apartments',height:21,x:0,z:0,lod:2,footprint:square}
assert.ok(get('uttara-roof',roomy).some(x=>x.part==='rcc-overhead-tank'))
assert.deepEqual(get('uttara-roof',{...roomy,holes:[[[-7.95,-5.95],[7.95,-5.95],[7.95,5.95],[-7.95,5.95]]]}),[])
assert.deepEqual(get('uttara-roof',{...roomy,footprint:[[-8,-2],[8,-2],[8,-1.4],[-7,-1.4],[-7,6],[-8,6]]}),[])
function corners(v){return [[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]].map(([a,b])=>{
  const cx=Math.cos(v.yaw),sn=Math.sin(v.yaw)
  return [v.x+a*v.w*cx+b*v.d*sn,v.z-a*v.w*sn+b*v.d*cx]
})}
function encloses([x,z],ring){
  let odd=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++)if((ring[j][1]>z)!=(ring[i][1]>z)&&x<(ring[i][0]-ring[j][0])*(z-ring[j][1])/(ring[i][1]-ring[j][1])+ring[j][0])odd=!odd
  return odd
}
function partCheck(output,max){
  assert.ok(output.length<=max,'geometry budget')
  assert.equal(new Set(output.map(v=>v.id)).size,output.length)
  for(const v of output){
    assert.ok([v.x,v.y,v.z,v.w,v.h,v.d,v.yaw].every(Number.isFinite))
    assert.ok(v.w>0&&v.h>0&&v.d>0)
  }
}
if(!process.argv.includes('--source-only')){
 const w=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
 const blocks=new Set(),types={},n={veranda:0,terrace:0,'low-masonry':0,utility:0},byRoof={};let fc=0,rc=0,mr=0,mf=0
 for(const f of w.buildings){
    let length=0,best
    for(let i=0,j=f.pts.length-1;i<f.pts.length;j=i++){
      const [x,z]=f.pts[j],[X,Z]=f.pts[i],dx=X-x,dz=Z-z,d=Math.hypot(dx,dz)
      if(d>length){length=d;best={x:(x+X)/2,z:(z+Z)/2,yaw:Math.atan2(dz,-dx),width:d}}
    }
    if(!best)continue
    blocks.add(Math.floor(best.x/256)+','+Math.floor(best.z/256))
    const p=architectureProfile(f)
    n[p.kind]++
    if(p.ground==='shop')assert.equal(p.observedUse,true)
    const facade=get('uttara-facade',{...f,...best,lod:2,profile:p})
    const roof=get('uttara-roof',{...f,...best,lod:2,profile:p,footprint:f.pts})
    partCheck(facade,165);partCheck(roof,8)
    for(const v of roof)for(const q of corners(v)){
      assert.ok(encloses(q,f.pts)&&!(f.holes??[]).some(r=>encloses(q,r)),f.id+' roof attachment leaves its footprint')
    }
    fc+=facade.length;rc+=roof.length;mf=Math.max(mf,facade.length);mr=Math.max(mr,roof.length)
    types[p.kind]=(types[p.kind]??0)+Number(!!facade.length)
    byRoof[p.kind]=(byRoof[p.kind]??0)+Number(!!roof.length)
 }
 assert.ok(blocks.size>700&&Object.values(n).reduce((a,b)=>a+b,0)===w.buildings.length)
 console.log(JSON.stringify({mappedFootprints:w.buildings.length,occupied256mCells:blocks.size,profiles:n,sampleFacadeCount:types,containedRoofCount:byRoof,facadePartsExamined:fc,roofPartsExamined:rc,maxFacadeParts:mf,maxRoofParts:mr}))
}
