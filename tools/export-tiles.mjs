import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readOverrides } from '../site/world-contract.js'

const key = (x,z) => x+','+z
const local = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])
const geom = (a)=>a?.pts??a?.points??[]
const coord = (a)=>a?.center??geom(a)[Math.floor(geom(a).length/2)]
const quant = (n)=>Math.round(n*1000)/1000
const source = (f,i,k)=>String(f?.id??f?.osmId??(k+':'+i))
function partition(a,b,d){
  const t=[0,1]
  for(let k=0;k<2;k++){
    const delta=b[k]-a[k]
    if(!delta)continue
    const low=Math.min(a[k],b[k]),hi=Math.max(a[k],b[k])
    for(let c=(Math.floor(low/d)+1)*d;c<hi;c+=d) t.push((c-a[k])/delta)
  }
  t.sort((x,y)=>x-y)
  const out=[]
  for(let i=1;i<t.length;i++){
    const l=t[i-1],h=t[i]
    if(h-l<1e-10)continue
    const mid=(l+h)/2, at=(q)=>a.map((x,k)=>quant(x+(b[k]-x)*q)).slice(0,2)
    out.push({ tile:a.map((x,k)=>Math.floor((x+(b[k]-x)*mid)/d)).slice(0,2),pts:[at(l),at(h)] })
  }
  return out
}
export function exportTiles(world,size=256,edits=null){
  if(!Number.isFinite(size)||size<16||size>4096)throw new Error('Tile size must be 16–4096 metres.')
  const overrides=edits?readOverrides(edits,world):{surfaces:Object.create(null),ignored:0}
  const tiles=new Map()
  const bucket=(x,z)=>{const k=key(x,z);if(!tiles.has(k))tiles.set(k,{tile:[x,z],roads:[],buildings:[],water:[],green:[],waterways:[],sectors:[],landmarks:[],refs:[]});return tiles.get(k)}
  const roads=world.roads??[]
  roads.forEach((r,i)=>{
    const line=geom(r);const id=source(r,i,'road')
    for(let j=1;j<line.length;j++){
      const a=line[j-1], b=line[j]
      if(!local(a)||!local(b)||a[0]===b[0]&&a[1]===b[1])continue
      partition(a,b,size).forEach((p,k)=>{
        bucket(...p.tile).roads.push({id:id+':'+(j-1)+':'+k,sourceId:id,osmId:r.osmId??null,pts:p.pts,
          name:r.name??null,highway:r.highway??r.kind??r.class??'road',width:r.width??null,widthSource:r.widthSource??null,
          layer:r.layer??0,bridge:!!r.bridge,tunnel:r.tunnel??null,surface:overrides.surfaces[id]??r.surface??null,
          access:r.access??null,oneway:r.oneway??null,lanes:r.lanes??null,
          startNode:j===1&&k===0?r.startNode??null:null,
          endNode:j===line.length-1&&p.pts[1][0]===quant(b[0])&&p.pts[1][1]===quant(b[1])?r.endNode??null:null})
      })
    }
  })
  for(const type of ['buildings','water','green','waterways','sectors','landmarks']) (world[type]??[]).forEach((f,i)=>{
    const p=coord(f)
    if(!local(p))return
    const id=source(f,i,type)
    const shape=geom(f), item={...f,id}
    if(shape.length)item.pts=shape
    const ownX=Math.floor(p[0]/size),ownZ=Math.floor(p[1]/size)
    bucket(ownX,ownZ)[type].push(item)
    if(shape.length){
      let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity
      for(const q of shape)if(local(q)){x=Math.min(x,q[0]);z=Math.min(z,q[1]);X=Math.max(X,q[0]);Z=Math.max(Z,q[1])}
      if(Number.isFinite(x)){
        item.bounds=[x,z,X,Z]
        for(let i=Math.floor(x/size);i<=Math.floor(X/size);i++)for(let j=Math.floor(z/size);j<=Math.floor(Z/size);j++){
          if(i!==ownX||j!==ownZ)bucket(i,j).refs.push({type,id,owner:[ownX,ownZ]})
        }
      }
    }
  })
  return { format:'uttara-grid-v1', tileSizeMeters:size, axes:'x east, z north; local metres', origin:world.origin??null, metersPerDegree:world.metersPerDegree??null, bounds:world.bounds??null, ignoredSurfaceOverrides:overrides.ignored,
    attribution:'© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright',
    tiles:[...tiles.values()].sort((a,b)=>a.tile[0]-b.tile[0]||a.tile[1]-b.tile[1]) }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [, ,input='site/data/world.json',out='dist/uttara-tiles.json',size='256',editsFile]=process.argv
  const edits=editsFile?JSON.parse(await readFile(resolve(editsFile),'utf8')):null
  const result=exportTiles(JSON.parse(await readFile(resolve(input),'utf8')),Number(size),edits)
  await mkdir(dirname(resolve(out)),{recursive:true})
  await writeFile(resolve(out),JSON.stringify(result))
  const pieces=result.tiles.reduce((n,t)=>n+t.roads.length,0)
  process.stdout.write(JSON.stringify({tiles:result.tiles.length,roadPieces:pieces,output:out})+'\n')
}
