import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh,swatch} from '../site/render-geometry.js'
import {emitPainterVoxels} from '../site/painter-voxel-mesh.js'
import {makeVoxelPicker} from '../site/painter-voxel-pick.js'
import {emitBangladeshRoof} from '../site/painter-bangladesh-roofs.js'

const cell={id:'lot-5',blockId:'block',corners:[[0,0],[10,.2],[9.6,10],[.2,9.8]],frontEdges:[0]}
const center=[4.95,5]
const entries=[{cellId:cell.id,level:0,swatch:'shop'},{cellId:cell.id,level:1,swatch:'apartment'}]
const build=(entries,options)=>{
 const mesh=new Mesh(),result=emitPainterVoxels(mesh,[cell],entries,options)
 return {mesh,...result}
}
const inside=([x,,z])=>cell.corners.every(([a,b],i)=>{
 const [c,d]=cell.corners[(i+1)%4]
 return (c-a)*(-z-b)-(d-b)*(x-a)>=-1e-6
})
const vertices=(m,i)=>m.i.slice(i,i+3).map(k=>m.v.slice(k*11,k*11+3))
const average=(v,k)=>v.reduce((s,p)=>s+p[k]/3,0)

test('real decoration triangles stay inside the lot and keep their rendered voxel face',()=>{
 const {mesh,parts,occluders}=build(entries)
 const props=parts.filter(p=>p.accessory)
 assert.ok(props.some(p=>p.level===0&&p.face==='side'))
 assert.ok(props.some(p=>p.level===1&&p.face==='side'))
 assert.ok(props.some(p=>p.level===1&&p.face==='top'))
 assert.equal(parts.some(p=>p.accessory&&p.face==='side'&&p.edge!==0),false)
 assert.deepEqual(mesh.v,build([...entries].reverse()).mesh.v)
 const pick=makeVoxelPicker(mesh,[...parts,...occluders],[cell])
 for(const prop of props){
  let witnesses=0
  for(let i=prop.start;i<prop.end;i+=3){
   const v=vertices(mesh,i)
   assert.ok(v.every(inside))
   const p=[0,1,2].map(k=>average(v,k))
   const ray=prop.face==='top'?[0,-1,0]:[-.02,0,-1]
   const eye=p.map((x,k)=>x-ray[k]*.013)
   const hit=pick(eye,ray,.016)
   if(hit?.cellId===cell.id&&hit.level===prop.level&&hit.face===prop.face&&hit.edge===prop.edge&&Math.abs(hit.t-.013)<1e-6)witnesses++
  }
  assert.ok(witnesses>0,`No visible pick on ${prop.face} at level ${prop.level}`)
 }
 const gap=build([entries[0],{...entries[1],level:2}])
 assert.equal(gap.parts.some(p=>p.accessory&&p.face==='top'&&p.level===0),false)
})

test('each rooftop family has six distinct meshes before material choices',()=>{
 for(const slot of [0,2,6]){
  const signatures=new Set()
  for(let variant=0;variant<6;variant++){
   const triangles=[]
   const hi=3.4
   const top=emitBangladeshRoof((a,b,c,m)=>{
    assert.ok([a,b,c].every(([x,y,z])=>inside([x,y,-z])))
    assert.ok(swatch(m)>0)
    triangles.push([a,b,c])
   },{...cell,center},{seed:(variant<<24)|(slot<<16),kind:'apartment',level:0,hi,tower:false})
   assert.ok(triangles.length>30)
   assert.equal(top,Math.max(...triangles.flatMap(t=>t.map(v=>v[1]))))
   signatures.add(JSON.stringify(triangles))
  }
  assert.equal(signatures.size,6)
 }
})
