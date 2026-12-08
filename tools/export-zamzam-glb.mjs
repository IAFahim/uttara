import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { dirname,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { makeUniversity,sourceId } from '../site/uu-study/model.js'
import { makeTower,storeys } from '../site/landmark-study/model.js'

const textureKeys=['base','emission','attributes']
const four=x=>(x+3)&~3
export async function exportLandmarkGlb(textureUrl=new URL('../site/textures/',import.meta.url),kind='zamzam'){
  const models={zamzam:()=>[makeTower(),{storeys,noParcelPlacement:true}],
    university:()=>[makeUniversity(),{osmFootprintReference:sourceId,noAutomaticMapPlacement:true}]}
  if(!Object.hasOwn(models,kind))throw Error('Choose zamzam or university.')
  const [parts,modelExtras]=models[kind]()
  const images=await Promise.all(textureKeys.map(k=>readFile(new URL(k+'.png',textureUrl))))
  const b=[], views=[], accessors=[], nodes=[], meshes=[]
  let offset=0
  function view(buf,target){
    const i=views.length,length=buf.length
    const p=Buffer.alloc(four(length))
    buf.copy(p)
    views.push({buffer:0,byteOffset:offset,byteLength:length,...(target?{target}:{})})
    offset+=p.length
    b.push(p)
    return i
  }
  function accessor(values,n,name, bounds=false){
    if(values.length%n)throw Error('Attribute stride mismatch: '+name)
    const data=Buffer.alloc(values.length*4)
    const low=Array(n).fill(Infinity),high=Array(n).fill(-Infinity)
    for(let i=0;i<values.length;i++){
      if(!Number.isFinite(values[i]))throw Error('Non-finite '+name)
      const v=Math.fround(values[i]);data.writeFloatLE(v,4*i)
      low[i%n]=Math.min(low[i%n],v);high[i%n]=Math.max(high[i%n],v)
    }
    const bufferView=view(data,34962), index=accessors.length
    accessors.push({bufferView,componentType:5126,count:values.length/n,type:'VEC'+n,...(bounds?{min:low,max:high}:{})})
    return index
  }
  for(const part of parts){
    const a=part.vertices, pos=[],normal=[],uv=[]
    for(let i=0;i<a.length;i+=10){
      pos.push(a[i],a[i+1],a[i+2])
      normal.push(a[i+3],a[i+4],a[i+5])
      uv.push(a[i+6],a[i+7])
    }
    const attrs={POSITION:accessor(pos,3,'position',true),NORMAL:accessor(normal,3,'normal'),TEXCOORD_0:accessor(uv,2,'UV')}
    const mesh=meshes.length
    meshes.push({name:part.id,primitives:[{attributes:attrs,material:0,mode:4}]})
    nodes.push({name:part.id,mesh})
  }
  const describedImages=images.map((buf,i)=>({name:'PixPal '+textureKeys[i],mimeType:'image/png',bufferView:view(buf)}))
  const j={asset:{version:'2.0',generator:'Uttara landmark exporter',extras:{unit:'nominal metre; not surveyed',approximate:true,...modelExtras}},
    scene:0,scenes:[{name:'Detached landmark components',nodes:nodes.map((_,i)=>i)}],nodes,meshes,accessors,bufferViews:views,buffers:[{byteLength:offset}],
    samplers:[{magFilter:9728,minFilter:9728,wrapS:33071,wrapT:33071}],images:describedImages,
    textures:images.map((_,source)=>({sampler:0,source})),
    materials:[{name:'Original PixPal swatches',doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.77},emissiveTexture:{index:1},emissiveFactor:[1,1,1],
      extras:{pixPalAttributesTextureIndex:2,channelContract:'R metallic, G smoothness; original unconverted map for custom shaders'}}]}
  const raw=Buffer.from(JSON.stringify(j),'utf8'),json=Buffer.alloc(four(raw.length),32)
  raw.copy(json)
  const header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8)
  header.write('glTF',0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+offset,8)
  jh.writeUInt32LE(json.length,0);jh.write('JSON',4)
  bh.writeUInt32LE(offset,0);bh.write('BIN\0',4)
  return Buffer.concat([header,jh,json,bh,...b])
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const model=process.argv[3]??'zamzam',path=resolve(process.argv[2]??'dist/zam-zam-study.glb'),bytes=await exportLandmarkGlb(undefined,model)
  await mkdir(dirname(path),{recursive:true})
  await writeFile(path,bytes)
  console.log(path,bytes.length+' bytes')
}
