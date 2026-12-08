import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { exportLandmarkGlb } from '../tools/export-zamzam-glb.mjs'
import { makeTower } from '../site/landmark-study/model.js'
const a=await exportLandmarkGlb(),b=await exportLandmarkGlb()
assert.deepEqual(a,b)
assert.equal(a.toString('ascii',0,4),'glTF')
assert.equal(a.readUInt32LE(4),2)
assert.equal(a.readUInt32LE(8),a.length)
const len=a.readUInt32LE(12),bin=28+len
assert.equal(a.toString('ascii',16,20),'JSON')
assert.equal(a.toString('ascii',bin-4,bin),'BIN\0')
const j=JSON.parse(a.toString('utf8',20,20+len))
assert.equal(a.readUInt32LE(bin-8),j.buffers[0].byteLength)
assert.equal(bin+j.buffers[0].byteLength,a.length)
const original=makeTower()
assert.deepEqual(j.nodes.map(x=>x.name),original.map(x=>x.id))
assert.deepEqual(j.scenes[0].nodes,[0,1,2,3,4,5,6,7,8])
assert.equal(j.images.length,3)
let triangleCount=0
for(const [i,mesh] of j.meshes.entries()){
  const p=mesh.primitives[0]
  assert.equal(p.mode,4)
  const v=j.accessors[p.attributes.POSITION],u=j.accessors[p.attributes.TEXCOORD_0],n=j.accessors[p.attributes.NORMAL]
  assert.equal(v.count,original[i].vertices.length/10)
  assert.equal(u.count,v.count)
  assert.equal(n.count,v.count)
  assert.equal(v.count%3,0)
  const floats=(acc,components)=>{
    const v=j.bufferViews[acc.bufferView]
    assert.equal(v.byteOffset%4,0)
    return Array.from({length:acc.count*components},(_,i)=>a.readFloatLE(bin+v.byteOffset+i*4))
  }
  const pos=floats(v,3), normal=floats(n,3), uv=floats(u,2), source=original[i].vertices
  for(let j=0;j<v.count;j++){
    assert.deepEqual(pos.slice(3*j,3*j+3),source.slice(10*j,10*j+3).map(Math.fround))
    assert.deepEqual(normal.slice(3*j,3*j+3),source.slice(10*j+3,10*j+6).map(Math.fround))
    assert.deepEqual(uv.slice(2*j,2*j+2),source.slice(10*j+6,10*j+8).map(Math.fround))
  }
  triangleCount+=v.count/3
}
for(const [i,k] of ['base','emission','attributes'].entries()){
  const v=j.bufferViews[j.images[i].bufferView]
  assert.deepEqual(a.subarray(bin+v.byteOffset,bin+v.byteOffset+v.byteLength),await readFile(new URL('../site/textures/'+k+'.png',import.meta.url)))
}
assert.equal(triangleCount,2820)
assert.equal(j.materials[0].extras.pixPalAttributesTextureIndex,2)
const other=await exportLandmarkGlb(undefined,'university'), ol=other.readUInt32LE(12)
const u=JSON.parse(other.toString('utf8',20,20+ol))
assert.equal(u.nodes.length,6)
assert.equal(u.asset.extras.osmFootprintReference,'w1457692472')
assert.equal(u.images.length,3)
await assert.rejects(()=>exportLandmarkGlb(undefined,'nonexistent'),/Choose zamzam or university/)
console.log('PASS GLB: nine components, 2,820 source triangles and all original texture bytes round-trip.')
