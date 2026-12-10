import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Mesh,makeFeatures,swatch} from '../site/render-geometry.js'
import {cityProfile} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {buildPainterGrid} from '../site/painter-grid.js'
import {buildSector3Topology} from '../site/painter-sector3-topology.js'
import {buildSector3Cells,alignSector3Footprints} from '../site/painter-sector3-cells.js'
import {planSector3MapSeed} from '../site/painter-sector3-seed.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
import {createVoxelPainter} from '../site/painter-voxels.js'
import {emitPainterVoxels} from '../site/painter-voxel-mesh.js'
import {draftKitEnabled,emitDraftFixture,emitDraftPassage} from '../site/painter-draft-architecture.js'
import {makeVoxelPicker} from '../site/painter-voxel-pick.js'

const json=f=>JSON.parse(readFileSync(new URL('../site/data/'+f+'.json',import.meta.url)))
const world=json('world'),features=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const starter=buildPainterGrid(world,features),frame=buildSector3Topology(world)
const evidence=indexStreetEvidence(json('street-evidence'),world).byBuilding
const eligible=alignSector3Footprints(features,frame,[...starter,...buildSector3Cells(features,frame,starter).cells],evidence)
const seed=planSector3MapSeed(features,eligible,evidence)
const cells=eligible.filter(c=>!seed.blockedCellIds.has(c.id)&&(c.mappedId==null||seed.replacedIds.has(c.mappedId)))
const prefix='sector3-road-frame:w24525346:11106946393:266684321:266684321:'
const [a,b,c]=[0,1,2].map(i=>cells.find(c=>c.id===prefix+i+':0')),field=[a,b,c]
const byId=new Map(cells.map(c=>[c.id,c]))
const yard=id=>byId.get(id)?.corners
const read=({mesh},j)=>mesh.v.slice(11*mesh.i[j],11*mesh.i[j]+11)
const ranges=(s,v,l,e,acc=false)=>s.parts.filter(x=>x.cellId===v.id&&x.level===l&&x.edge===e&&Boolean(x.accessory)===acc)
const points=(s,ranges)=>ranges.flatMap(({start,end})=>Array.from({length:end-start},(_,i)=>read(s,start+i)))
const stripe=(s,v,l,e,mat)=>points(s,ranges(s,v,l,e,true)).filter(p=>p[6]===swatch(mat))
const target=(cell,face='ground',level=0,edge)=>({cellId:cell.id,face,level,edge})
const put=(s,cell,kind,face='ground',level=0,edge)=>s.apply(s.target(target(cell,face,level,edge),false,kind),kind)
const options={detail:false,widePalette:true,facadeStreet:true}
const make=(grid=field,storage,baseline=false)=>createVoxelPainter(grid,{seed:baseline,storage})
const edited=p=>(id,level,kind)=>!p.isBaseVoxel(id,level,kind)
const scene=(p,grid=field,opts={})=>{
 const mesh=new Mesh()
 return {mesh,...emitPainterVoxels(mesh,grid,p.entries(),{...options,draftArchitectural:edited(p),...opts})}
}
const signature=s=>createHash('sha256').update(JSON.stringify([s.mesh.v,s.mesh.i,s.parts,s.occluders])).digest('hex')
function rays(s,c,edge,t,height,extent=10){
 const [A,B]=[c.corners[edge],c.corners[(edge+1)%4]],v=B.map((x,i)=>x-A[i]),w=Math.hypot(...v),n=[-v[1]/w,v[0]/w]
 const xy=A.map((x,i)=>x+t*v[i]-1.5*n[i])
 return makeVoxelPicker(s.mesh,[...s.parts,...s.occluders],field)([xy[0],height,-xy[1]],[n[0],0,-n[1]],extent)
}
const edgeTo=(p,x,y)=>[0,1,2,3].find(e=>p.neighbor(x.id,e)?.id===y.id)
const strictlyIn=(pt,poly)=>poly.every(([x,z],i)=>{const [X,Z]=poly[(i+1)%4];return (X-x)*(-pt[2]-z)-(Z-z)*(pt[0]-x)>=-1e-8})

test('real Road 15 edit: recessed two-bay shop, balcony, setback terrace and corner return',()=>{
 assert.ok(field.every(Boolean) && a.frontEdges.includes(3) && a.frontEdges.includes(0))
 const p=make(),blank=p.exportState()
 assert.ok(put(p,a,'shop'))
 const shop=scene(p),stock=scene(p,field,{draftArchitectural:undefined})
 const opening=[.28,.73].map(t=>[rays(shop,a,3,t,1.18),rays(stock,a,3,t,1.18)])
 assert.ok(opening.every(([k,v])=>k?.cellId===a.id&&v?.cellId===a.id&&k.edge===3&&k.t-v.t>.25),JSON.stringify(opening))
 const shell=points(shop,ranges(shop,a,0,3)),mats=new Set(shell.map(p=>p[6]))
 assert.ok(mats.has(swatch('glass'))&&mats.has(swatch('shutter')))
 assert.ok(put(p,a,'residence','top',0))
 const balcony=scene(p),rail=stripe(balcony,a,1,3,'grille'),side=stripe(balcony,a,1,0,'grille')
 assert.ok(rail.length>96&&side.length>48)
 assert.ok(put(p,a,'apartment','top',1))
 const terrace=scene(p),top=stripe(terrace,a,2,3,'grille'),height=[...new Set(top.map(v=>Math.round(100*v[1])))].sort((a,b)=>a-b)
 assert.ok(top.length>rail.length&&height.at(-1)>800)
 for(const s of [shop,balcony,terrace])for(const r of s.parts)for(const v of points(s,[r]))assert.ok(strictlyIn(v,yard(r.cellId)),r.cellId)
 const layouts=[shop,balcony,terrace].map(signature)
 assert.equal(new Set(layouts).size,3)
 assert.ok(p.undo());assert.equal(signature(scene(p)),layouts[1])
 assert.ok(p.redo());assert.equal(signature(scene(p)),layouts[2])
 assert.ok(p.reset());assert.equal(p.exportState(),blank)
})

test('a reachable Road 15 span creates support while preserving a full street-to-court through path',()=>{
 const p=make()
 for(const end of [a,c]){assert.ok(put(p,end,'residence'));assert.ok(put(p,end,'residence','top'))}
 const side=edgeTo(p,a,b);assert.ok(Number.isInteger(side))
 assert.ok(put(p,a,'residence','side',1,side))
 const both=scene(p),edge=3,supports=points(both,ranges(both,b,1,edge))
 assert.ok(supports.some(v=>Math.abs(v[1]-.20)<1e-6))
 assert.equal(p.get(b.id,0),null)
 for(const t of [.25,.5,.75])for(const y of [.65,1.12,2.80])assert.equal(rays(both,b,edge,t,y,8),null)
 const col=rays(both,b,edge,.113,1.3,8)
 assert.equal(col?.cellId,b.id);assert.equal(col?.edge,3)
 assert.ok(put(p,a,'residence','side',0,side))
 const infill=scene(p)
 assert.equal(rays(infill,b,edge,.5,1.12,8)?.level,0)
 for(const s of [both,infill])for(const r of s.parts)for(const v of points(s,[r]))assert.ok(strictlyIn(v,yard(r.cellId)))
 assert.ok(p.undo());assert.equal(signature(scene(p)),signature(both))
})

test('production seeded scene, user layout format, ground shapes and mapped fallbacks remain unchanged',()=>{
 for(const [i,grid] of [starter,cells].entries()){
  const base=i===0?createVoxelPainter(grid):make(grid,undefined,seed.entries)
  assert.ok(base.entries().length>200)
  assert.equal(signature(scene(base,grid)),signature(scene(base,grid,{draftArchitectural:undefined})))
 }
 const p=make(),map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
 const original=make(field,storage)
 assert.ok(put(original,a,'shop')&&put(original,a,'residence','top')&&put(original,b,'green'))
 const prior=original.exportState(),restored=make(field,storage)
 assert.equal(restored.exportState(),prior)
 assert.equal(signature(scene(original)),signature(scene(restored)))
 assert.ok(p.importState(prior));assert.equal(signature(scene(p)),signature(scene(original)))
 assert.ok(p.isBaseVoxel(a.id,0,'shop')===false)
 const explicit=make(field,undefined,p.entries())
 assert.equal(explicit.isBaseVoxel(a.id,0,'shop'),true)
 assert.equal(signature(scene(explicit)),signature(scene(explicit,field,{draftArchitectural:undefined})))
 const tagged={...a,mappedId:'w123'}
 const pure=make([tagged,b,c]);assert.ok(put(pure,tagged,'shop'))
 assert.equal(signature(scene(pure,[tagged,b,c])),signature(scene(pure,[tagged,b,c],{draftArchitectural:undefined})))
})

test('the preview query is opt-in; ultra-thin, nonquad and nonfinite inputs fail closed',()=>{
 for(const query of ['', '?kit=legacy', '?kit=Uttara', '?voxel-proof=1', '?painter-area=sector3-road-frame'])assert.equal(draftKitEnabled(query),false)
 assert.equal(draftKitEnabled('?painter-area=sector3-road-frame&kit=uttara'),true)
 const sculpt=(cell)=>{const mesh=new Mesh();return {mesh,...emitPainterVoxels(mesh,[cell],[{cellId:cell.id,level:0,swatch:'shop'}],{...options,draftArchitectural:()=>true})}}
 const baseline=(cell)=>{const mesh=new Mesh();return {mesh,...emitPainterVoxels(mesh,[cell],[{cellId:cell.id,level:0,swatch:'shop'}],options)}}
 const pinch={...a,frontEdges:[0],corners:[[0,0],[8,0],[8.01,.08],[.02,.142]]}
 for(const bad of [pinch,{...a,corners:[...a.corners,[10,20],[20,30]]},{...a,corners:a.corners.map((p,i)=>i?[...p]:[Infinity,p[1]])}]){
  assert.equal(signature(sculpt(bad)),signature(baseline(bad)))
 }
 assert.equal(sculpt({...a,corners:[...a.corners,[10,20],[20,30]]}).parts.length,0)
 assert.equal(sculpt({...a,corners:a.corners.map((p,i)=>i?[...p]:[Infinity,p[1]])}).parts.length,0)
})

test('new fixture boxes wind out on real lot corners; rendered normals light the upper face and keep pick coverage',()=>{
 const xyz=([x,y,z])=>[x,y,-z],minus=(a,b)=>a.map((v,i)=>v-b[i]),mid=v=>v[0].map((_,i)=>v.reduce((sum,p)=>sum+p[i],0)/v.length)
 const cross=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X]
 const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
 let boxes=0,top=0
 for(const cell of field)for(let edge=0;edge<4;edge++)for(const type of ['retail','return','gallery','balcony','terrace','passage']){
  const tri=[]
  const draw=(a,b,c)=>tri.push([a,b,c].map(xyz))
  if(type==='passage')emitDraftPassage(draw,cell,edge,3.4)
  else emitDraftFixture(draw,cell,edge,3.4,type)
  assert.ok(tri.length&&tri.length%12===0)
  for(let i=0;i<tri.length;i+=12){
   const chunk=tri.slice(i,i+12),verts=chunk.flat(),center=mid(verts),hi=Math.max(...verts.map(v=>v[1]))
   let up=0
   for(const t of chunk){
    const n=cross(minus(t[1],t[0]),minus(t[2],t[0]))
    assert.ok(dot(n,minus(mid(t),center))>1e-11,`${cell.id} edge ${edge} ${type} triangle ${i}`)
    if(t.every(v=>v[1]===hi)){assert.ok(n[1]>0);up++;top++}
   }
   assert.equal(up,2);boxes++
  }
 }
 assert.ok(boxes>300)
 assert.equal(top,boxes*2)
 const p=make();assert.ok(put(p,a,'shop')&&put(p,a,'residence','top'))
 const painted=scene(p),body=ranges(painted,a,1,3,true)
 const buffer=points(painted,body)
 assert.ok(buffer.length&&buffer.length%36===0)
 for(let i=0;i<buffer.length;i+=36){
  const box=buffer.slice(i,i+36),center=mid(box.map(v=>v.slice(0,3))),hi=Math.max(...box.map(v=>v[1]))
  let tops=0
  for(let j=0;j<box.length;j+=3){
   const face=box.slice(j,j+3),pts=face.map(v=>v.slice(0,3)),n=face[0].slice(3,6)
   assert.ok(face.every(v=>v.slice(3,6).every((q,k)=>q===n[k])))
   assert.ok(dot(n,minus(mid(pts),center))>1e-5)
   if(face.every(v=>v[1]===hi)){assert.ok(n[1]>.99);tops++}
  }
  assert.equal(tops,2)
 }
 const normals=buffer.filter(v=>v[6]===swatch('concrete')&&v[4]>.90)
 assert.ok(normals.length>=6,'actual renderer buffer must light the exposed balcony slab top')
 const rail=rays(painted,a,3,.5,4.97,8)
 assert.equal(rail?.cellId,a.id);assert.equal(rail?.level,1);assert.equal(rail?.edge,3)
 assert.ok(rail.t<1.8,'outside ray hits the near rail, not a retreating wall')
})
