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
import {makeVoxelPicker} from '../site/painter-voxel-pick.js'

const json=f=>JSON.parse(readFileSync(new URL('../site/data/'+f+'.json',import.meta.url)))
const world=json('world'),features=makeFeatures(world,(f,c)=>cityProfile(f,c,true),gameFootprintFor)
const starter=buildPainterGrid(world,features),frame=buildSector3Topology(world)
const evidence=indexStreetEvidence(json('street-evidence'),world).byBuilding
const eligible=alignSector3Footprints(features,frame,[...starter,...buildSector3Cells(features,frame,starter).cells],evidence)
const seed=planSector3MapSeed(features,eligible,evidence)
const cells=eligible.filter(c=>!seed.blockedCellIds.has(c.id)&&(c.mappedId==null||seed.replacedIds.has(c.mappedId)))
const prefix='sector3-road-frame:w24525346:11106946393:266684321:266684321:'
const [a,b,c]=[0,1,2].map(i=>cells.find(c=>c.id===prefix+i+':0'))
const face=3, close=(a,b)=>Math.abs(a-b)<1e-7
const hit=(cell,side='ground',edge,level=0)=>({cellId:cell.id,level,face:side,edge})
const make=(storage)=>createVoxelPainter(cells,{seed:seed.entries,storage})
const place=(p,h,k)=>p.apply(p.target(h,false,k),k)
const compile=(rows,grid=cells,opts={})=>{
 const mesh=new Mesh(),{parts,occluders}=emitPainterVoxels(mesh,grid,rows,{detail:false,facadeStreet:true,widePalette:true,...opts})
 return {mesh,parts,occluders}
}
const vertices=({mesh,parts},cell,edge=face,level=0,accessory=false)=>parts.filter(r=>r.cellId===cell.id&&r.edge===edge&&r.level===level&&Boolean(r.accessory)===accessory)
 .flatMap(r=>mesh.i.slice(r.start,r.end).map(i=>[mesh.v[i*11],mesh.v[i*11+1],-mesh.v[i*11+2],mesh.v[i*11+6]]))
const material=(v,k)=>v.filter(p=>p[3]===swatch(k))
const at=(v,[x,z])=>v.filter(p=>close(p[0],x)&&close(p[2],z))
const fascia=(v,p,y=0)=>at(material(v,'bluegray'),p).filter(q=>q[1]>2.42+y&&q[1]<2.79+y)
const distance=(p,c)=>{
 const [ax,az]=c.corners[face],[bx,bz]=c.corners[(face+1)%4],dx=bx-ax,dz=bz-az
 return ((p[2]-az)*dx-(p[0]-ax)*dz)/Math.hypot(dx,dz)
}
const digest=({mesh,parts,occluders})=>createHash('sha256').update(JSON.stringify([mesh.v,mesh.i,parts,occluders])).digest('hex')
const shop='shop',mall='mall',residence='residence'

function closed({mesh},ranges){
 const edges=new Map()
 for(const {start,end} of ranges)for(let i=start;i<end;i+=3){
  const vertices=[i,i+1,i+2].map(j=>mesh.v.slice(mesh.i[j]*11,mesh.i[j]*11+3).map(x=>Math.round(1e6*x)).join(','))
  for(let j=0;j<3;j++){
   const x=vertices[j],y=vertices[(j+1)%3],k=x<y?x+'|'+y:y+'|'+x
   const [count,wind]=edges.get(k)??[0,0]
   edges.set(k,[count+1,wind+(x<y?1:-1)])
  }
 }
 assert.ok(edges.size>6)
 for(const [count,wind] of edges.values())assert.deepEqual([count,wind],[2,0])
}

test('Road 15 frontage: two real adjacent Mall clicks join shell fascia and leave one principal recessed entry',()=>{
 assert.ok(a&&b&&c)
 assert.ok(a.frontEdges.includes(face)&&b.frontEdges.includes(face))
 assert.ok(!a.mappedId&&!b.mappedId&&a.corners.every(q=>Number.isFinite(q[0]+q[1])))
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
 const p=make(storage),edge=a.cornerIds.findIndex((id,i)=>b.cornerIds.includes(id)&&b.cornerIds.includes(a.cornerIds[(i+1)%4]))
 assert.equal(p.neighbor(a.id,edge)?.id,b.id)
 assert.ok(!p.entries().some(v=>v.cellId===a.id||v.cellId===b.id))
 assert.ok(place(p,hit(a),mall))
 const one=compile(p.entries()),single=digest(one),av=vertices(one,a)
 const entry=material(av,'glass').filter(v=>v[1]>.31&&v[1]<2.43)
 assert.ok(entry.length>8,'one vacant Mall lot needs a broad transparent entrance, not shutters')
 assert.ok(Math.min(...entry.map(v=>distance(v,a)))>.42,'the public entry must recess into the lot')
 assert.equal(material(av,'shutter').length,0)
 assert.equal(material(vertices(one,a,0),'glass').length,0,'the perpendicular corner edge is not a second public entry')
 const [[ax,az],[bx,bz]]=[a.corners[face],a.corners[(face+1)%4]]
 const dx=bx-ax,dz=bz-az,width=Math.hypot(dx,dz),xz=[(ax+bx)/2,(az+bz)/2]
 assert.ok(width>9.4)
 const normal=[-dz/width,dx/width]
 const eye=[xz[0]-normal[0]*1.5,1.25,-xz[1]+normal[1]*1.5],ray=[normal[0],0,-normal[1]]
 const pick=makeVoxelPicker(one.mesh,[...one.parts,...one.occluders],cells)(eye,ray)
 assert.equal(pick?.cellId,a.id);assert.equal(pick?.face,'side');assert.equal(pick?.edge,face)
 assert.ok(pick.t>1.92,'the existing picker should hit the actual recessed center, not a wall in front of it')
 const join=a.corners.find((_,i)=>a.cornerIds[i]===b.cornerIds[(face+1)%4])
 assert.ok(join)
 assert.ok(!fascia(vertices(one,a,face,0,true),join).length,'a one-lot band must stop short of its end')
 assert.ok(place(p,hit(a,'side',edge),mall))
 const both=compile(p.entries()),av2=vertices(both,a),bv2=vertices(both,b)
 const ends=cell=>[...new Set(fascia(vertices(both,cell,face,0,true),join).map(q=>+q[1].toFixed(6)))].sort((a,b)=>a-b)
 assert.deepEqual(ends(a),[2.43,2.78],'first Mall side must carry the band to the shared frontage point')
 assert.deepEqual(ends(b),ends(a),'both panels must meet at the same heights and have no post interrupting the band')
 assert.equal(material(av2,'glass').length+material(bv2,'glass').length,material(av,'glass').length,'pair has exactly one principal glass entrance')
 for(const c of [a,b])for(const q of [...vertices(both,c),...vertices(both,c,face,0,true)])for(let i=0;i<4;i++){
  const [[x,z],[X,Z]]=[c.corners[i],c.corners[(i+1)%4]]
  assert.ok((X-x)*(q[2]-z)-(Z-z)*(q[0]-x)>-1e-7,'the new frontage leaves its protected lot')
 }
 const signature=digest(both),back=make()
 assert.ok(place(back,hit(b),mall)&&place(back,hit(a),mall))
 assert.equal(digest(compile(back.entries().reverse(),[...cells].reverse())),signature)
 assert.equal(digest(compile(make(storage).entries())),signature)
 assert.ok(p.undo());assert.equal(digest(compile(p.entries())),single)
 assert.ok(p.redo());assert.equal(digest(compile(p.entries())),signature)
})

test('Shop, Residence, level mismatch, and a turned or missing front do not inherit the joined Mall band',()=>{
 const p=make(),edge=a.cornerIds.findIndex((id,i)=>b.cornerIds.includes(id)&&b.cornerIds.includes(a.cornerIds[(i+1)%4]))
 const seam=a.corners.find((_,i)=>a.cornerIds[i]===b.cornerIds[(face+1)%4])
 for(const k of [shop,residence]){
  assert.ok(place(p,hit(a),mall)&&place(p,hit(a,'side',edge),k))
  const av=vertices(compile(p.entries()),a,face,0,true)
  assert.equal(fascia(av,seam).length,0,`planted second Mall → ${k} must not carry the first Mall band to the seam`)
  assert.ok(p.undo()&&p.undo())
 }
 const tap=(c,level,swatch='mall')=>({cellId:c.id,level,swatch})
 const rows=[tap(a,0),tap(b,1)]
 const turned={...b,corners:b.corners.map((p,i)=>i===face?[p[0]+5,p[1]]:p)}
 for(const [grid,data,opts] of [
  [[a,b],rows,{}],
  [[a,b],[tap(a,0),tap(b,0)],{frontEdges:new Map([[a.id,[face]],[b.id,[]]])}],
  [[a,b],[tap(a,0),tap(b,0)],{frontEdges:new Map([[a.id,[face]],[b.id,[2]]])}],
  [[a,{...b,mappedId:'w42'}],[tap(a,0),tap(b,0)],{}],
  [[a,turned],[tap(a,0),tap(b,0)],{}],
 ])assert.equal(fascia(vertices(compile(data,grid,opts),a,face,0,true),seam).length,0)
 const tall=compile([tap(a,0),tap(a,1),tap(b,0),tap(b,1)],[a,b])
 assert.ok(fascia(vertices(tall,a,face,1,true),seam,3.2).length>0,'same-level upper Mall front can join')
 const changed=compile([tap(a,0),tap(a,1),tap(b,0),tap(b,1,'shop')],[a,b])
 assert.equal(fascia(vertices(changed,a,face,1,true),seam,3.2).length,0,'the upper slot must not join across a Shop')
})

test('the commercial shell and its attached band stay closed across Mall and mixed boundaries',()=>{
 for(const k of [mall,shop]){
  const p=make()
  assert.ok(place(p,hit(a),mall)&&place(p,hit(b),k))
  const scene=compile(p.entries().filter(v=>v.cellId===a.id||v.cellId===b.id),[a,b])
  closed(scene,[...scene.parts.filter(r=>!r.accessory),...scene.occluders])
  closed(scene,scene.parts.filter(r=>r.accessory&&r.edge===face&&(r.cellId===a.id||k===mall&&r.cellId===b.id)))
 }
})

test('the paired Road 15 mall has one glazed public portal with a graded entry and two smaller tenant bays',()=>{
 const scene=compile([{cellId:a.id,level:0,swatch:mall},{cellId:b.id,level:0,swatch:mall}],[a,b])
 const fitouts=scene.parts.filter(r=>r.fitout)
 assert.deepEqual(fitouts.map(r=>r.fitout).sort(),['portal','tenant'])
 const [portal,tenant]=['portal','tenant'].map(name=>fitouts.find(r=>r.fitout===name))
 const cell=r=>r.cellId===a.id?a:b
 const verts=r=>scene.mesh.i.slice(r.start,r.end).map(i=>{
  const [x,y,z,,,,mat]=scene.mesh.v.slice(i*11,i*11+7)
  return [x,y,-z,mat]
 })
 const along=(c,[x,,z])=>{
  const [[l,d],[r,t]]=[c.corners[face],c.corners[(face+1)%4]]
  return ((x-l)*(r-l)+(z-d)*(t-d))/Math.hypot(r-l,t-d)
 }
 const runs=(r,k,y)=>{
  const points=verts(r),rows=[],mat=swatch(k)
  for(let i=0;i<points.length;i+=3){
   const tri=points.slice(i,i+3)
   if(tri[0][3]!==mat||Math.min(...tri.map(p=>p[1]))>=y||Math.max(...tri.map(p=>p[1]))<=y)continue
   const cut=[]
   for(let j=0;j<3;j++){
    const p=tri[j],q=tri[(j+1)%3]
    if((p[1]<y)===(q[1]<y))continue
    const width=along(cell(r),p)+(along(cell(r),q)-along(cell(r),p))*(y-p[1])/(q[1]-p[1])
    cut.push(width)
   }
   if(cut.length===2)rows.push(cut.sort((x,z)=>x-z))
  }
  const merged=[]
  for(const [l,r] of rows.sort((a,b)=>a[0]-b[0])){
   const last=merged.at(-1)
   if(last&&l-last[1]<.019)last[1]=Math.max(r,last[1]);else merged.push([l,r])
  }
  return merged
 }
 const door=runs(portal,'glass',1.21),jambs=runs(portal,'cream',1.21),glazing=runs(tenant,'glass',1.21),shutter=runs(tenant,'shutter',1.21)
 assert.equal(door.length,4,'one public portal must read as four separately framed dark glass panes')
 assert.ok(door.at(-1)[1]-door[0][0]>5,'the four panes together are a broad entrance')
 assert.equal(jambs.length,2,'there must be two thick physical jambs at doorway height')
 assert.ok(jambs[0][1]<door[0][0]&&jambs[1][0]>door.at(-1)[1])
 assert.equal(runs(portal,'grille',1.21).length,5,'five visible mullions divide the public glazing')
 assert.equal(glazing.length,1);assert.equal(shutter.length,1)
 assert.ok(glazing[0][1]-glazing[0][0]<3.1&&shutter[0][1]-shutter[0][0]<3.1&&shutter[0][0]-glazing[0][1]>.66,'the second lot is two small retail units, not a second portal')
 const sill=material(verts(portal),'concrete')
 assert.ok(sill.some(p=>p[1]<.025&&distance(p,cell(portal))<.03),'graded threshold reaches near the front ground')
 assert.ok(sill.some(p=>p[1]>.23&&distance(p,cell(portal))>.70),'graded threshold meets the recessed sill')
 assert.ok(new Set(material(verts(tenant),'grille').map(v=>v[1])).size>=18,'shutter needs physical slats, not a color patch')
 for(const part of fitouts)closed(scene,[part])
})
