import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {architectureProfile} from '../site/architecture.js'
import {emitAlternateCityFacade} from '../site/city-facade-alternate.js'
import {buildingMeasures,makeFeatures,Mesh} from '../site/render-geometry.js'
import {cityProfile,cityFacadeEdges} from '../site/city-building.js'
import {stableFacadeEdges} from '../site/facade-placement.js'
import {residentialForm,emitResidentialFacade} from '../site/architecture-residential-bd.js'
import {indexStreetEvidence} from '../site/street-evidence.js'

function collect(o,edges,first,opts){
  const boxes=[]
  assert.equal(emitAlternateCityFacade(o,edges,first,opts,q=>boxes.push(q)),boxes.length)
  return boxes
}
const f={id:'w1',osmId:'w1',type:'yes',height:9.3,pts:[[0,0],[10,0],[10,8],[0,8]]}
const o={id:f.id,f,rr:[f.pts],area:80,art:architectureProfile(f)}
const form=residentialForm(f,{context:true,area:80,height:9.3,levels:3,profile:o.art})
const opts={model:{grid:new Map()},form,h:9.3,min:0,levels:3}
const a={j:1,x:0,z:0,rank:12,len:12,yaw:0,clear:.3,faceDistance:29,roadClass:'residential',roadGrade:.11}
const b={...a,j:2,x:40,rank:8,faceDistance:13},c={...b,j:3,x:80}
const above={...b,j:4,rank:999,roadGrade:5.11}
const missingGrade={...b,j:5,rank:999,roadGrade:null}
const path={...b,j:6,rank:999,roadClass:'footway'}
const far={...b,j:7,rank:999,faceDistance:24.001}
const tight={...b,j:8,rank:999,clear:.094}
const wide={...b,j:9,rank:999,len:27.001}
const edges=[wide,c,above,missingGrade,path,far,tight,b,a]
const made=collect(o,edges,a,opts)
assert(made.length>0&&made.every(q=>q.x>34&&q.x<46&&!/entry|shop|tenant/i.test(q.part)))
assert.deepEqual(collect(o,[...edges].reverse(),a,opts),made)
assert.deepEqual(collect(o,edges,a,{...opts,priorParts:1}),[])
assert.deepEqual(collect(o,edges,a,{...opts,shops:[{id:'n1'}]}),[])
assert.deepEqual(collect({...o,f:{...f,name:'Library'}},edges,a,opts),[])
assert.deepEqual(collect({...o,art:{...o.art,photoPlaced:true}},edges,a,opts),[])
assert.deepEqual(collect({...o,art:{...o.art,reference:{title:'Library'}}},edges,a,opts),[])
assert.deepEqual(collect(o,edges,a,{...opts,form:{...form,mode:'mapped-residential'}}),[])
assert.deepEqual(collect(o,edges,a,{...opts,form:{...form,id:'w2'}}),[])
assert.deepEqual(collect(o,[above,missingGrade,path,far,tight,wide,a],a,opts),[])
assert.deepEqual(collect(o,[b,c],null,opts),[])
assert.deepEqual(collect(o,[b,c],a,{...opts,model:null}),[])
const behind=[[35,-4],[45,-4],[45,.15],[44,.15],[44,.40],[38,.40],[38,.16],[35,.16]]
assert.deepEqual(collect({...o,rr:[behind]},[b],a,opts),[])
const road={layer:'roads',f:{highway:'residential'},b:[37,-4,48,5],width:3.8,rr:[[[37,-4],[40,.25],[48,5]]]}
assert.deepEqual(collect(o,[b],a,{...opts,model:{grid:new Map([['0,0',[road]]])}}),[])
const curved={...road,rr:[[[35,8],[50,8]]],streetPath:[[35,8],[40,1],[50,8]],b:[35,1,50,8]}
assert.deepEqual(collect(o,[b],a,{...opts,model:{grid:new Map([['0,0',[curved]]])}}),[])
const byPart=new Map(made.map(q=>[q.part,q]))
assert(collect(o,edges,a,{...opts,detailed:false}).every(q=>JSON.stringify(q)===JSON.stringify(byPart.get(q.part))))

if(process.argv.includes('--mapped')){
  const read=x=>JSON.parse(readFileSync(new URL('../site/data/'+x+'.json',import.meta.url)))
  const world=read('world'),evidence=indexStreetEvidence(read('street-evidence'),world)
  const model=makeFeatures(world,(f,c)=>cityProfile(f,c,true)),found=new Map()
  let count=0,protectedExisting=0
  for(const f of world.buildings){
    const o=model.registry.get('buildings:'+f.id),shops=evidence.byBuilding.get(f.id)
    if(o.art.photoPlaced||o.art.reference||shops?.length)continue
    const {min,h,levels}=buildingMeasures(o),form=residentialForm(f,{context:true,area:o.area,height:h-min,levels,profile:o.art})
    if(form?.mode!=='style-estimate')continue
    const edges=cityFacadeEdges(model,o),first=stableFacadeEdges(edges,true,2)[0]
    if(!first)continue
    const opts={model,form,min,h,levels,shops},last=new Map()
    const profile=architectureProfile(f,{area:o.area,roadClass:first.roadClass,roadDistance:first.faceDistance})
    const initial={...first,id:o.id+'-'+first.j,width:first.len,height:h-min,y:min,levels,clearance:first.clear,profile,form,primary:true,entry:false}
    const prior2=emitResidentialFacade({...initial,lod:2},()=>{})
    const prior1=emitResidentialFacade({...initial,lod:1},()=>{})
    if(prior1||prior2){
      assert(prior1&&prior2,f.id)
      assert.equal(emitAlternateCityFacade(o,edges,first,{...opts,priorParts:prior2},()=>assert.fail('existing facade was changed')),0)
      protectedExisting++
      continue
    }
    const near=collect(o,edges,first,opts)
    if(['w505221955','w502263006','w444130966'].includes(f.id)){
      const rejected={w505221955:11,w502263006:1,w444130966:1}[f.id]
      const v=edges.find(e=>e.j===rejected)
      assert.ok(v,f.id);assert.deepEqual(collect(o,[v],first,opts),[],f.id)
    }
    if(!near.length)continue
    const mid=collect(o,edges,first,{...opts,detailed:false})
    const parts=new Map(near.map(q=>[q.part,q])),mesh=new Mesh()
    assert(near.length<=300&&mid.length>0&&parts.size===near.length,f.id)
    assert(mid.every(q=>JSON.stringify(q)===JSON.stringify(parts.get(q.part))),f.id)
    assert.deepEqual(collect(o,[...edges].reverse(),first,opts),near,f.id)
    for(const q of near){
      assert([q.x,q.y,q.z,q.w,q.h,q.d,q.yaw].every(Number.isFinite)&&q.w>0&&q.h>0&&q.d>0,f.id)
      assert(q.y-q.h*.5>=min-.001&&q.y+q.h*.5<=h+.001&&!/entry|shop|tenant/i.test(q.part),f.id)
      mesh.box(q)
    }
    assert(mesh.i.length>0&&mesh.v.every(Number.isFinite),f.id)
    count++
    if(['w490645038','w609725315','w1301248030','w444142538'].includes(f.id))found.set(f.id,[near.length,mid.length])
  }
  assert.equal(count,784)
  assert.deepEqual([...found].sort(),[['w1301248030',[85,57]],['w444142538',[85,57]],['w490645038',[117,79]],['w609725315',[37,27]]])
  console.log(JSON.stringify({newMappedFootprints:count,protectedExisting,samples:Object.fromEntries(found)}))
}else console.log('alternate city facade gates passed')
