import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {architectureProfile,emitDetail} from '../site/modules.js'
import {makeFeatures,findRoad,facadeClearance} from '../site/render-geometry.js'
import {attachedShopEvidence,shopfronts} from '../site/shopfronts.js'
const building={id:'w83',osmId:'w83',type:'yes',height:9,width:17,x:0,y:0,z:0,pts:[[-8.5,0],[8.5,0],[8.5,-11],[-8.5,-11]],clearance:1.2,lod:2}
const road={roadClass:'residential',roadDistance:6}
const shop=(id,kind='bakery',x=0,z=-3,extra={})=>({id,kind,center:[x,z],name:'দোকান',buildingId:'w83',attachment:'unique-cover',...extra})
const emit=(f,items,c=road)=>{
  const out=[],r=architectureProfile(f,{...c,shops:items})
  assert.equal(emitDetail('uttara-facade',{...f,profile:r},x=>out.push(x)),out.length)
  return out
}
const one=shop('n42','bakery',-5)
const two=shop('n43','clothes',-.95,-4,{level:'0;1'})
const three=shop('n44','hardware',4.5)
const vertical=shop('n45','clothes',2,-3,{level:'2'})
const distant=shop('n46','yes',2,-7.8)
const outside=shop('n48','hardware',0,3)
const accepted=[one,two,three]
const excluded=[vertical,distant,outside,shop('n47','supermarket',2,-3,{attachment:'ambiguous-cover'}),shop('n49','yes',2,-3,{buildingId:'w84'}),shop('n50','no'),shop('n51','construction'),shop('n52','yes',0,-3,{location:'underground'}),shop('n0','yes')]
const v=emit(building,accepted), reordered=emit(building,[...accepted].reverse())
assert.deepEqual(v,reordered)
assert.equal(new Set(v.map(x=>x.id)).size,v.length)
assert.equal(v.filter(x=>x.part.endsWith('unlettered-fascia')).length,3)
assert.equal(v.filter(x=>x.part.endsWith('awning-deck')).length,2)
assert.equal(v.filter(x=>x.part.endsWith('raised-entry-ledge')).length,3)
assert.deepEqual(emit(building,excluded),[])
assert.deepEqual(emit(building,accepted,{roadClass:'motorway',roadDistance:2}),[])
assert.deepEqual(emit(building,accepted,{roadClass:'trunk',roadDistance:55}),[])
assert.deepEqual(emit(building,[]),[])
assert.deepEqual(emit(building,[shop('n62','hardware',0,-3,{attachment:'same-source-footprint'})]),[])
assert.ok(emit(building,[shop('w83','hardware',0,-7.2,{attachment:'same-source-footprint'})]).length>0)
assert.ok(emit({...building,type:'retail'},[]).some(o=>o.part.startsWith('shop:retail-use:')))
assert.deepEqual(emit({...building,type:'commercial'},[]),[])
assert.ok(v.every(o=>o.y-o.h*.5>=-.001&&o.y+o.h*.5<=3.15&&Math.abs(o.x)+o.w/2<=building.width*.5&&o.z+o.d*.5<=building.clearance))
for(const c of [0,.18,.39,.58,.7,1.6]){
 const out=emit({...building,clearance:c},accepted)
 assert.equal(out.some(x=>x.part.endsWith('awning-deck')),c>=.70)
 assert.equal(out.some(x=>x.part.endsWith('raised-entry-ledge')),c>=.39)
 assert.ok(out.filter(x=>/awning|ledge/.test(x.part)).every(x=>x.z+x.d/2<=c))
}
const short=emit({...building,width:3.3},[shop('n542','bakery',0)])
assert.ok(short.some(x=>x.part.endsWith('unlettered-fascia')))
const labels=attachedShopEvidence(building,[one,two,vertical,shop('n71','yes',1,-4,{name:'শপিং\u202e spoof'})])
assert.equal(labels.find(x=>x.id===one.id).name,'দোকান')
assert.equal(labels.find(x=>x.id===two.id).level,'ground-tag')
assert.equal(labels.find(x=>x.id==='n71').name,'')
assert.ok(!labels.some(x=>x.id===vertical.id))
const candidates=(list)=>shopfronts(building,architectureProfile(building,{...road,shops:list}),()=>{},p=>p)
assert.equal(candidates([one])[0].ifSeen,'mapped-tenant-floor-unknown')
assert.equal(candidates([two])[0].ifSeen,'mapped-ground-tenant')
const cluster=candidates([one,shop('n554','grocery',-4.3)])
assert.equal(cluster.length,1)
assert.deepEqual(cluster[0].sourceIds,['n42','n554'])
assert.equal(cluster[0].name,'')
const over=Array.from({length:28},(_,i)=>shop('n'+(1000+i),'yes',i-14,-3))
assert.ok(emit({...building,width:40},over).length<=65)
const angle=.73, x=123,z=-243, q=([a,b])=>[x+a*Math.cos(angle)+b*Math.sin(angle),z-a*Math.sin(angle)+b*Math.cos(angle)]
const oriented=emit({...building,x,z,yaw:angle},accepted.map(s=>({...s,center:q(s.center)})))
assert.equal(oriented.length,v.length)
for(let i=0;i<v.length;i++){const a=oriented[i],b=v[i],expected=q([b.x,b.z]);assert.ok(Math.abs(a.x-expected[0])+Math.abs(a.z-expected[1])<1e-8)}
const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
const sidecar=process.argv[2]??new URL('../site/data/street-evidence.json',import.meta.url)
let receipts={source:'synthetic adversarial witnesses and exact building-only retail fallback',actualAttachedShops:0,actualRenderableAtMeasuredEdge:0}
if(existsSync(sidecar)){
 const worldShops=JSON.parse(readFileSync(sidecar,'utf8')).shops, byId=new Map(world.buildings.map(f=>[f.id,f])),byBuilding=new Map()
 const model=makeFeatures(world);let attachments=0,renderable=0,streetVisible=0,physicalByKind={},samples=[]
 for(const s of worldShops){
   const b=byId.get(s.buildingId)
   if(!b)continue
   const list=byBuilding.get(s.buildingId)??[];list.push(s);byBuilding.set(s.buildingId,list)
 }
 for(const [id,ss] of byBuilding){
   const f=byId.get(id),attached=attachedShopEvidence(f,ss),verts=f.pts
   attachments+=attached.length
   let area=0;for(let i=0,j=verts.length-1;i<verts.length;j=i++)area+=verts[j][0]*verts[i][1]-verts[i][0]*verts[j][1]
   const intervals=verts.map(([x,z],i)=>{
     const [x2,z2]=verts[(i+1)%verts.length],dx=x2-x,dz=z2-z,w=Math.hypot(dx,dz)
     return {width:w,x:(x+x2)/2,z:(z+z2)/2,yaw:Math.atan2(Math.sign(area)*dz,-Math.sign(area)*dx)}
   }).sort((a,b)=>b.width-a.width)
   const proof=intervals.map(e=>emit({...f,...e,clearance:1.17,lod:2},ss)).find(out=>out.some(p=>/^shop:[nwr]/.test(p.part)))
   renderable+=Number(Boolean(proof))
   const obj=model.registry.get('buildings:'+id)
   if(obj&&proof){
     const ranked=intervals.map(e=>{
       const hit=findRoad(model,e.x,e.z,{radius:36,paved:true})
       if(!hit)return null
       const nx=Math.sin(e.yaw),nz=Math.cos(e.yaw),dist=Math.hypot(hit.x-e.x,hit.z-e.z)
       if((hit.x-e.x)*nx+(hit.z-e.z)*nz<=Math.max(1,dist*.35))return null
       const proposed=Math.max(0,Math.min(1.6,dist-hit.width*.5-.85))
       const clearance=facadeClearance(model,obj,e.x,e.z,nx,nz,e.width,proposed)
       if(!clearance&&proposed>0)return null
       const ctx={roadDistance:dist,roadClass:hit.road.f.highway}
       const parts=emit({...f,...e,clearance,lod:2},ss,ctx)
       return {parts,e,fit:hit,clearance}
     }).filter(Boolean).sort((a,b)=>b.e.width-a.e.width)
     const fit=ranked.find(o=>o.parts.some(x=>/^shop:[nwr]/.test(x.part)))
     if(fit){
       streetVisible++;if(samples.length<4)samples.push({id,name:attached.find(s=>s.name)?.name??'',edge:[fit.e.x,fit.e.z],road:[fit.fit.x,fit.fit.z]})
       const {e,clearance}=fit
       for(const p of fit.parts.filter(x=>/^shop:.*:(awning|raised-entry-ledge)/.test(x.part))){
         const front=(p.x-e.x)*Math.sin(e.yaw)+(p.z-e.z)*Math.cos(e.yaw)
         assert.ok(front+p.d*.5<=clearance+1e-8)
       }
     }
   }
   if(proof){
     assert.ok(proof.filter(p=>/^shop:/.test(p.part)).length<=65)
     for(const q of attached)physicalByKind[q.kind]=(physicalByKind[q.kind]??0)+1
   }
 }
 receipts={source:'local pinned retail sidecar',sourceShops:worldShops.length,attachedHostBuildings:byBuilding.size,actualAttachedShops:attachments,
     eligibleAtSomeRealEdgeBeforeRendererRoadCheck:renderable,validStreetFacingBuildings:streetVisible,samples,kindsInEligibleBuildings:Object.keys(physicalByKind).length}
}
console.log(JSON.stringify({fixtureModules:v.filter(x=>x.part.endsWith('unlettered-fascia')).length,fixtureParts:v.length,assertedNoExtraTextures:true,...receipts}))
