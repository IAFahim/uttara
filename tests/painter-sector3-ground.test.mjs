import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Mesh,swatch,makeFeatures} from '../site/render-geometry.js'
import {cityProfile} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {buildPainterGrid} from '../site/painter-grid.js'
import {createVoxelPainter} from '../site/painter-voxels.js'
import {createGroundPlaceCompiler,emitPainterVoxels} from '../site/painter-voxel-mesh.js'
import {makeVoxelPicker,pickPainterLayers} from '../site/painter-voxel-pick.js'

const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url)))
const grid=buildPainterGrid(world,makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor))
const fresh=storage=>createVoxelPainter(grid,{storage})
const a=grid.find(c=>c.id==='sector3:3570919436:266683337:266683486:3789469388:2:2')
const b=fresh().neighbor(a.id,1), hit=(cell,face='ground',level=0)=>({cellId:cell.id,face,level})
const put=(p,cell,brush,face='ground')=>p.apply(p.target(hit(cell,face),false,brush),brush)
const shape=(p,cells=grid,items=p.entries(),detail=false)=>{
 const mesh=new Mesh(),{parts,occluders}=emitPainterVoxels(mesh,cells,items,{detail,motifs:detail,facadeStreet:true})
 return {mesh,parts,occluders}
}
const geom=(view,id)=>{
 const {mesh,parts}=view,p=parts.find(v=>v.cellId===id&&v.face==='top'&&v.level===0)
 return p?mesh.i.slice(p.start,p.end).map(i=>[mesh.v[i*11],mesh.v[i*11+1],-mesh.v[i*11+2],mesh.v[i*11+6]]):[]
}
const digest=a=>createHash('sha256').update(JSON.stringify(a)).digest('hex')
const bare=(c,p)=>Array.from({length:10},(_,level)=>p.get(c.id,level)).every(v=>v===null)
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
const close=(x,y)=>Math.abs(x-y)<1e-7
const material=(verts,m)=>verts.filter(p=>p[3]===swatch(m))
function edgeSegments(verts,e0,e1,m){
 const pts=material(verts,m),dx=e1[0]-e0[0],dz=e1[1]-e0[1],lenSq=dx*dx+dz*dz,edges=[]
 for(let i=0;i<pts.length;i+=3){
  const tri=pts.slice(i,i+3)
  const on=tri.filter(([x,y,z])=>Math.abs(side(e0,e1,[x,z]))<1e-7)
   .map(([x,y,z])=>[+(((x-e0[0])*dx+(z-e0[1])*dz)/lenSq).toFixed(6),+y.toFixed(6)])
  if(on.length===2&&!close(on[0][0],on[1][0]))edges.push(on.sort((a,b)=>a[0]-b[0]))
 }
 return edges
}

test('two clicks on vacant, real Sector 3 lots open both curbs into one continuous, walkable park path',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},p=fresh(storage)
 assert.ok(bare(a,p)&&bare(b,p))
 const initial=p.exportState(),[e0,e1]=[a.corners[1],a.corners[2]]
 assert.ok(put(p,a,'green'))
 const one=p.exportState(), single=geom(shape(p,[a,b]),a.id)
 const curb=edgeSegments(single,e0,e1,'cream').sort((a,b)=>a[0][0]-b[0][0])
 assert.equal(curb[0][0][0],0);assert.equal(curb.at(-1)[1][0],1)
 assert.ok(curb.every(([a,b],i)=>a[1]===.298&&b[1]===.298&&(i===0||curb[i-1][1][0]===a[0])))
 assert.deepEqual(edgeSegments(single,e0,e1,'sand'),[])
 assert.ok(put(p,b,'green'))
 const two=p.exportState(), scene=shape(p,[a,b]), ga=geom(scene,a.id),gb=geom(scene,b.id)
 for(const [c,g] of [[a,ga],[b,gb]]){
  assert.deepEqual(edgeSegments(g,e0,e1,'sand'),[[[.39,.27],[.61,.27]]],'both halves must meet across the full path at the same height')
  assert.deepEqual(edgeSegments(g,e0,e1,'cream'),[],'no internal raised curb')
  for(const [x,y,z] of g)for(let e=0;e<4;e++)assert.ok(side(c.corners[e],c.corners[(e+1)%4],[x,z])>=-1e-7,'detail escaped a protected lot')
  const point=lerp(lerp(e0,e1,.5),c.centroid,.51)
  const hasTop=code=>{
   const verts=material(g,code)
   for(let i=0;i<verts.length;i+=3){
    const tri=verts.slice(i,i+3).map(([x,,z])=>[x,z])
    const turns=tri.map((v,j)=>side(v,tri[(j+1)%3],point))
    if(turns.every(x=>x>=-1e-8)||turns.every(x=>x<=1e-8))return true
   }
   return false
  }
  assert.ok(hasTop('sand')&&!hasTop('green'),'path replaces the turf instead of drawing over it')
  assert.ok(material(g,'terracotta').length>0,'automatically seated')
  assert.ok(material(g,'leaf').length>0,'automatically planted')
  assert.ok(!material(g,'glass').length,'ground plots are not buildings')
 }
 assert.ok(material(ga,'trunk').length>0)
 assert.ok(ga.some(v=>v[1]>2.3))
 const picker=makeVoxelPicker(scene.mesh,scene.parts,[a,b]),point=lerp(e0,e1,.5)
 for(const c of [a,b]){
  const [x,z]=lerp(point,c.centroid,.002),r=picker([x,5,-z],[0,-1,0])
  assert.equal(r?.cellId,c.id);assert.equal(r?.face,'top');assert.ok(Math.abs(r.point[1]-.27)<1e-5)
 }
 assert.ok(p.undo());assert.equal(p.exportState(),one);assert.deepEqual(geom(shape(p,[a,b]),a.id),single)
 assert.ok(p.redo());assert.equal(p.exportState(),two);assert.equal(fresh(storage).exportState(),two)
 const replay=shape(fresh(storage),[b,a],[...p.entries()].reverse())
 assert.deepEqual([geom(replay,a.id),geom(replay,b.id)],[ga,gb])
 assert.ok(p.undo()&&p.undo());assert.equal(p.exportState(),initial)
})

test('the paired starter Green lots expose the path from the actual Edit view',()=>{
 const p=fresh(),left=grid.find(c=>c.id===a.id.replace(/:2:2$/,':3:2')),right=p.neighbor(left.id,1)
 assert.ok(put(p,left,'green')&&put(p,right,'green'))
 const {mesh,parts}=shape(p,[left,right]),pick=makeVoxelPicker(mesh,parts,[left,right])
 const shared=left.corners.filter((_,i)=>right.cornerIds.includes(left.cornerIds[i]))
 assert.equal(shared.length,2)
 const pitch=1.06,heading=.15,distance=140
 const eye=[1878.2625-Math.sin(heading)*Math.cos(pitch)*distance,5+Math.sin(pitch)*distance,
  -126.025+Math.cos(heading)*Math.cos(pitch)*distance]
 for(const c of [left,right]){
  const hits=[.12,.22,.35,.48].map(t=>{
   const [x,z]=lerp(lerp(...shared,.5),c.centroid,t),delta=[x-eye[0],.27-eye[1],-z-eye[2]]
   const h=pick(eye,delta.map(v=>v/Math.hypot(...delta)))
   return h?.cellId===c.id&&close(h.point[1],.27)
  })
  assert.ok(hits.every(Boolean),'tree canopy obscures the joined walk from the starting view')
 }
})

test('Open Ground is flat, no taller buildings or old floors get overwritten, and save/import fails closed',()=>{
 const p=fresh(), blank=p.exportState()
 assert.equal(put(p,a,'open'),true)
 const f=geom(shape(p,[a,b]),a.id)
 assert.equal(f.length,6);assert.ok(f.every(v=>close(v[1],.235)&&v[3]===swatch('stone')))
 assert.equal(p.apply({cellId:a.id,level:1},'apartment'),false)
 assert.equal(p.apply({cellId:b.id,level:1},'green'),false)
 assert.ok(put(p,a,'green','top'));assert.ok(put(p,a,'open','top'))
 assert.ok(put(p,a,'shop','top'));assert.equal(p.get(a.id,0),'shop')
 assert.equal(p.get(a.id,1),null)
 assert.equal(put(p,a,'green','top'),false);assert.equal(p.apply(hit(a),'open'),false)
 assert.ok(p.apply({cellId:b.id,level:3},'mall'))
 assert.equal(put(p,b,'green'),false)
 assert.equal(p.target({...hit(a,'side',0),edge:1},false,'green'),null)
 assert.ok(p.apply({cellId:b.id,level:3},null))
 assert.deepEqual(p.target({...hit(a,'side'),edge:1},false,'green'),{cellId:b.id,level:0})
 assert.equal(p.target({...hit(a,'top')},false,'green'),null)
 assert.equal(p.apply({cellId:'road-or-water',level:0},'green'),false)
 const old=p.exportState();assert.ok(fresh().importState(old));assert.equal(JSON.parse(old).version,1)
 for(const invalid of [[{cellId:b.id,level:1,swatch:'green'}],[{cellId:b.id,level:0,swatch:'open'},{cellId:b.id,level:1,swatch:'shop'}]]){
  assert.equal(p.importState({...JSON.parse(blank),voxels:invalid}),false)
  assert.throws(()=>createVoxelPainter(grid,{seed:invalid}),/Invalid map seed/)
  assert.equal(p.exportState(),old)
 }
})

test('state and building geometry outside the edits are exact on the full seeded starter',()=>{
 const p=fresh(),initial=p.entries(),before=shape(p)
 const {mesh}=before,baseV=mesh.v.length,baseI=mesh.i.length
 const baseDigest=digest([mesh.v,mesh.i]),baseParts=digest([before.parts,before.occluders])
 assert.ok(put(p,a,'green')&&put(p,b,'green'))
 assert.deepEqual(p.entries().filter(e=>e.cellId!==a.id&&e.cellId!==b.id),initial)
 const after=shape(p)
 assert.equal(digest([after.mesh.v.slice(0,baseV),after.mesh.i.slice(0,baseI)]),baseDigest)
 assert.equal(digest([after.parts.filter(v=>v.cellId!==a.id&&v.cellId!==b.id),after.occluders]),baseParts)
})

test('wider pilot: only active affected ground recipes rebuild; every existing mapped façade and other plot stays exact',async()=>{
 const [{buildSector3Topology},{buildSector3Cells,alignSector3Footprints},{planSector3MapSeed},{indexStreetEvidence}]=await Promise.all([
  import('../site/painter-sector3-topology.js'),import('../site/painter-sector3-cells.js'),import('../site/painter-sector3-seed.js'),import('../site/street-evidence.js')])
 const features=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor),frame=buildSector3Topology(world)
 const evidence=indexStreetEvidence(JSON.parse(readFileSync(new URL('../site/data/street-evidence.json',import.meta.url))),world).byBuilding
 const all=alignSector3Footprints(features,frame,[...grid,...buildSector3Cells(features,frame,grid).cells],evidence)
 const seed=planSector3MapSeed(features,all,evidence),cells=all.filter(c=>!seed.blockedCellIds.has(c.id)&&(c.mappedId==null||seed.replacedIds.has(c.mappedId)))
 const p=createVoxelPainter(cells,{seed:seed.entries}),cache=new Map()
 const nonStarter=cells.filter(c=>c.id.startsWith('sector3-road-frame:')&&bare(c,p))
 const A=nonStarter.find(c=>[0,1,2,3].some(i=>{const n=p.neighbor(c.id,i);return n&&bare(n,p)}))
 const B=[0,1,2,3].map(i=>p.neighbor(A.id,i)).find(n=>n&&bare(n,p))
 const other=nonStarter.find(c=>c.blockId!==A.blockId)
 const detailCells=new Set(cells.filter(c=>['w167772873','w167772861','w167772865'].includes(c.mappedId)).map(c=>c.id))
 const draw=(saved,groundCache)=>{
  const mesh=new Mesh(),out=emitPainterVoxels(mesh,cells,p.entries(),{detail:false,detailCells,widePalette:true,facadeStreet:true,groundCache})
  const floats=(arr,n)=>createHash('sha256').update(Float64Array.from(saved?arr.slice(0,n):arr)).digest('hex')
  return {nv:mesh.v.length,ni:mesh.i.length,v:floats(mesh.v,saved?.nv),i:floats(mesh.i,saved?.ni),ground:geom({mesh,...out},other.id)}
 }
 const base=draw(null,cache)
 assert.ok(put(p,other,'green')&&put(p,A,'green'))
 const one=draw(base,cache),remote=cache.get(other.id),single=cache.get(A.id)
 assert.equal(cache.size,2)
 assert.ok(put(p,B,'green'));const two=draw(base,cache)
 assert.deepEqual([two.v,two.i],[base.v,base.i])
 assert.deepEqual(one.ground,two.ground)
 assert.equal(cache.get(other.id),remote);assert.notEqual(cache.get(A.id),single)
 assert.equal(cache.size,3)
 const entries=p.entries()
 assert.deepEqual(entries.filter(x=>![A,B,other].some(c=>c.id===x.cellId)),seed.entries.slice().sort((a,b)=>a.cellId.localeCompare(b.cellId)||a.level-b.level))
 const cold=draw(null),warm=draw(null,cache);assert.deepEqual(cold,warm)
 assert.ok(put(p,B,'open','top'));draw(base,cache);assert.equal(cache.size,3);assert.equal(cache.get(other.id),remote)
 assert.ok(p.apply(hit(B),null));draw(base,cache);assert.equal(cache.size,2);assert.ok(!cache.has(B.id))
 assert.ok(p.reset());draw(base,cache);assert.equal(cache.size,0)
})

test('a new ground draft never overwrites the last legacy draft',()=>{
 const legacy=fresh()
 assert.ok(put(legacy,a,'shop'))
 const original=legacy.exportState(),data=new Map([['legacy',original]])
 const keys=[],storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{keys.push(k);data.set(k,v)}}
 const open=()=>createVoxelPainter(grid,{storage,storageKey:'ground-v2',legacyStorageKey:'legacy'})
 const p=open()
 assert.equal(p.get(a.id,0),'shop')
 assert.deepEqual(keys,[])
 assert.ok(put(p,b,'green'))
 assert.equal(data.get('legacy'),original)
 assert.deepEqual(keys,['ground-v2'])
 assert.equal(open().exportState(),p.exportState())
 data.set('ground-v2','malformed')
 assert.equal(open().storageStatus(),'invalid')
 assert.equal(data.get('legacy'),original)
})

test('the live ground compiler rebuilds only joined lots and keeps ray blockers in depth order',()=>{
 const p=fresh(),compile=createGroundPlaceCompiler(grid),patches=new Map(),built=[],retired=[]
 const other=grid.find(c=>c.blockId!==a.blockId&&bare(c,p))
 const apply=()=>compile(p.entries(),patches,(mesh,c)=>{
  built.push(c.id)
  const pick=makeVoxelPicker(mesh,[{cellId:c.id,level:0,face:'top',start:0,end:mesh.i.length}],[c],{solidsOnly:true})
  return {pick,id:c.id}
 },patch=>retired.push(patch.id))
 for(const c of [other,a])assert.ok(put(p,c,'green'))
 apply()
 assert.deepEqual(new Set(built),new Set([other.id,a.id]))
 const remote=patches.get(other.id)
 built.length=0
 assert.ok(put(p,b,'green'))
 apply()
 assert.deepEqual(new Set(built),new Set([a.id,b.id]))
 assert.deepEqual(retired,[a.id])
 assert.equal(patches.get(other.id),remote)
 const buildings=shape(p,grid,p.entries().filter(e=>e.swatch!=='green'))
 const base=makeVoxelPicker(buildings.mesh,[...buildings.parts,...buildings.occluders],grid,{blockers:true})
 const merged=shape(p),oracle=makeVoxelPicker(merged.mesh,[...merged.parts,...merged.occluders],grid)
 const [e0,e1]=[a.corners[1],a.corners[2]]
 for(const c of grid)for(const [x,z] of [c.centroid,...c.corners.map(v=>lerp(v,c.centroid,.15)),lerp(e0,e1,.5)]){
  const eye=[x,30,-z],ray=[0,-1,0]
  const got=pickPainterLayers(base,patches,eye,ray),expect=oracle(eye,ray)
  assert.deepEqual(got,expect)
 }
 const [x,z]=lerp(e0,e1,.5),eye=[x,30,-z],ray=[0,-1,0]
 const blocker=height=>{
  const m=new Mesh()
  m.face([[[x-1,z-1],[x+1,z-1],[x+1,z+1],[x-1,z+1]]],height,swatch('concrete'))
  return makeVoxelPicker(m,[{cellId:a.id,level:0,face:'occluder',start:0,end:m.i.length}],grid,{blockers:true})
 }
 assert.equal(pickPainterLayers(blocker(4),patches,eye,ray),null)
 assert.equal(pickPainterLayers(blocker(.27),patches,eye,ray),null)
 assert.equal(pickPainterLayers(blocker(.22),patches,eye,ray)?.face,'top')
 assert.ok(p.apply(hit(b),null));apply()
 assert.equal(patches.get(other.id),remote)
 assert.equal(patches.has(b.id),false)
})
