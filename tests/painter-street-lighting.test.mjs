import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh,swatch} from '../site/render-geometry.js'
import {emitPainterVoxels} from '../site/painter-voxel-mesh.js'

test('a stable subset of upper road-facing glass can light at night without changing its geometry',()=>{
 const cells=Array.from({length:18},(_,i)=>({
  id:'light-lot-'+i,blockId:'street-lighting',corners:[[i*15,0],[i*15+10,0],[i*15+10,10],[i*15,10]],frontEdges:[0]
 }))
 const voxels=cells.flatMap(c=>[0,1].map(level=>({cellId:c.id,level,swatch:'apartment'})))
 const emit=list=>{
  const mesh=new Mesh()
  emitPainterVoxels(mesh,cells,list)
  return mesh
 }
 const mesh=emit(voxels), reversed=emit(voxels.slice().reverse())
 assert.deepEqual(mesh.v,reversed.v)
 assert.deepEqual(mesh.i,reversed.i)
 let lit=0,off=0
 for(let i=0;i<mesh.v.length;i+=11){
  if(mesh.v[i+9]===16){
   assert.equal(mesh.v[i+6],swatch('glass'))
   assert.ok(mesh.v[i+1]>.2+3.2)
   assert.ok(-mesh.v[i+2]>=0&&-mesh.v[i+2]<1)
   lit++
  }else if(mesh.v[i+6]===swatch('glass')&&mesh.v[i+1]>.2+3.2&&-mesh.v[i+2]<1)off++
 }
 assert.ok(lit>0&&off>0)
})
