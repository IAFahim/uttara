import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {architectureProfile,emitDetail} from '../site/modules.js'
const pts=[[-6,-4],[6,-4],[6,4],[-6,4]]
const base={id:'synthetic',x:0,y:0,z:0,width:12,height:18,levels:6,clearance:1.4,lod:2,pts}
const road={area:96,roadClass:'residential',roadDistance:9}
const model=(f,c=road)=>architectureProfile({...base,...f},c)
const emit=(kind,s)=>{const out=[];assert.equal(emitDetail(kind,s,v=>out.push(v)),out.length);return out}
const sample=(s,p)=>emit('uttara-facade',{...base,...s,profile:p??model(s)})
const forms=[
 ['yes','mapped-shell','footprint-only'],
 ['warehouse','utility','mapped-use'],
 ['house','low-masonry','mapped-use'],
 ['apartments','veranda','mapped-use'],
 ['retail','retail','mapped-use'],
 ['commercial','utility','mapped-use']
]
for(const [type,kind,confidence] of forms){
 const p=model({type})
 assert.equal(p.kind,kind)
 assert.equal(p.confidence,confidence)
 assert.equal(p.ground==='shop',type==='retail')
 const s={type,profile:p}
 assert.deepEqual(sample(s),sample(s))
 if(kind==='mapped-shell'||kind==='utility')assert.deepEqual(sample(s),[])
 if(type==='house')assert.ok(sample(s).some(o=>o.part.startsWith('grille-')))
 if(type==='apartments')assert.ok(sample(s).some(o=>o.part.startsWith('veranda-post-')))
 if(type==='retail'){
   assert.ok(sample(s).some(o=>o.part.endsWith(':inset-opening')))
   const away=model({type},{area:96,roadClass:'residential',roadDistance:37})
   assert.equal(away.ground,'blank')
   assert.deepEqual(sample({type},away),[])
 }
 assert.deepEqual(emit('uttara-roof',{...base,...s,footprint:pts,roof:'observed',roofType:'tank'}),[])
}
const p=model({type:'apartments'})
assert.ok(!sample({type:'apartments',clearance:.18},p).some(o=>o.part.startsWith('veranda-post-')))
const ros={id:'w1040430990',name:'Sheltech Rosaleen',type:'apartments',pts,height:43.4,levels:14,heightSource:'levels-estimate'}
const bg={id:'w875683199',name:'Bangladesh Garment Manufacturers and Exporters Association (BGMEA)',type:'yes',pts,height:9.3,levels:null,heightSource:'type-estimate'}
assert.equal(architectureProfile(ros).confidence,'owner-reference')
assert.equal(architectureProfile(ros).referenceLevels,14)
assert.equal(architectureProfile(bg).kind,'reference-office')
assert.equal(architectureProfile(bg).referenceLevels,13)
assert.equal(architectureProfile(bg).preferredHeight,9.3)
assert.equal(architectureProfile(bg).heightConfidence,'complex-levels-no-tower-split')
assert.equal(architectureProfile({...ros,id:'w99999'}).reference,null)
assert.equal(architectureProfile({...ros,name:'Different Building'}).reference,null)
assert.equal(architectureProfile({...ros,pts:[]}).reference,null)
assert.equal(architectureProfile({...bg,id:'w875683199:1'}).reference,null)
assert.equal(architectureProfile({id:'n8860021394',name:'Zam Zam Tower'}).confidence,'reference-point')
assert.equal(architectureProfile({id:'n8860021394',name:'Zam Zam Tower',pts}).reference,null)
assert.equal(architectureProfile({id:'w777',name:'Zam Zam Tower',pts}).reference,null)
assert.equal(architectureProfile({height:260,levels:8,heightSource:'height'}).preferredHeight,8*3.1)
assert.equal(architectureProfile({height:260,levels:8,heightSource:'height'}).heightConfidence,'conflicting-height-use-osm-levels')
assert.equal(architectureProfile({height:24,levels:8,heightSource:'height'}).heightConfidence,'osm-height')
assert.equal(architectureProfile({type:'yes',pts,height:40,levels:12,heightSource:'levels-estimate'},{...road,area:20000}).kind,'mapped-shell')
assert.equal(architectureProfile({type:'apartments',pts,height:38}).kind,'veranda')
assert.ok(!sample({type:'house',windows:false}).some(o=>o.part.startsWith('wall-opening-')))
for(const f of [ros,bg]){
 assert.deepEqual(emit('uttara-roof',{...base,...f,footprint:pts,profile:architectureProfile(f)}),[])
}
if(!process.argv.includes('--source-only')){
 const w=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url),'utf8'))
 const cells=new Map(),counts={},refs=[],corrections=[]
 let silhouettes=0,facadePieces=0,maxPieces=0
 for(const f of w.buildings){
   let longest=0,edge
   for(let i=0,j=f.pts.length-1;i<f.pts.length;j=i++){
     const a=f.pts[j],b=f.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz)
     if(d>longest){longest=d;edge={width:d,x:(a[0]+b[0])*.5,z:(a[1]+b[1])*.5,yaw:Math.atan2(dz,-dx)}}
   }
   assert.ok(edge,f.id)
   const cell=Math.floor(edge.x/256)+','+Math.floor(edge.z/256)
   const p=architectureProfile(f)
   const contextFree=emit('uttara-facade',{...f,...edge,profile:p,lod:2})
   const near=architectureProfile(f,{roadClass:'residential',roadDistance:8})
   const best=emit('uttara-facade',{...f,...edge,profile:near,clearance:1.2,lod:2})
   assert.deepEqual(emit('uttara-roof',{...f,...edge,profile:p,footprint:f.pts,lod:2}),[],f.id)
   assert.ok(!contextFree.some(o=>/^entry-|^shop/.test(o.part)),f.id+' invented road-facing use')
   if(p.kind==='mapped-shell'||p.kind==='utility')assert.equal(best.length,0,f.id)
   if(f.type==='yes'&&!p.reference)assert.equal(p.confidence,'footprint-only',f.id)
   if(near.ground==='shop')assert.ok(['retail','supermarket','kiosk'].includes(f.type),f.id)
   if(near.reference)refs.push(f.id)
   if(near.heightConfidence==='conflicting-height-use-osm-levels')corrections.push(f.id)
   assert.equal(new Set(best.map(v=>v.id)).size,best.length)
   assert.ok(best.length<=66,f.id+' facade part budget')
   for(const o of best){
     assert.ok([o.x,o.y,o.z,o.w,o.h,o.d,o.yaw].every(Number.isFinite)&&o.w>0&&o.h>0&&o.d>0)
     assert.ok(o.y-o.h*.5>=-.001&&o.y+o.h*.5<=f.height+.01,f.id+' part above source base mass')
   }
   silhouettes+=Number(!!best.length);facadePieces+=best.length;maxPieces=Math.max(maxPieces,best.length)
   const grade=cells.get(cell)??{mapped:0,reference:0,inferredFacade:0};grade.mapped++;grade.reference+=Number(!!p.reference);grade.inferredFacade+=Number(!!best.length);cells.set(cell,grade)
   counts[p.confidence]=(counts[p.confidence]??0)+1
 }
 assert.ok(cells.size>730)
 assert.deepEqual(refs.sort(),['w1040430990','w875683199'])
 assert.deepEqual(corrections.sort(),['w350986462','w444145118','w499025854'])
 assert.equal(Object.values(counts).reduce((s,x)=>s+x,0),w.buildings.length)
 console.log(JSON.stringify({mappedFootprints:w.buildings.length,occupied256mCells:cells.size,confidence:counts,referencedFootprints:refs,conflictingHeightTags:corrections,eligibleFacadeMocks:silhouettes,facadePartsChecked:facadePieces,maxPieces,roofAttachments:0}))
}
