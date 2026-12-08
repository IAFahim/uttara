import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'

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
export function exportTiles(world,size=256){
  if(!Number.isFinite(size)||size<16||size>4096)throw new Error('Tile size must be 16–4096 metres.')
  const tiles=new Map()
  const bucket=(x,z)=>{const k=key(x,z);if(!tiles.has(k))tiles.set(k,{tile:[x,z],roads:[],buildings:[],water:[]});return tiles.get(k)}
  const roads=world.roads??[],buildings=world.buildings??[],water=world.water??[]
  roads.forEach((r,i)=>{
    const line=geom(r);const id=source(r,i,'road')
    for(let j=1;j<line.length;j++){
      const a=line[j-1], b=line[j]
      if(!local(a)||!local(b)||a[0]===b[0]&&a[1]===b[1])continue
      partition(a,b,size).forEach((p,k)=>{
        bucket(...p.tile).roads.push({id:id+':'+(j-1)+':'+k,sourceId:id,pts:p.pts,
          highway:r.highway??r.kind??r.class??'road',width:r.width??null,layer:r.layer??0,bridge:!!r.bridge})
      })
    }
  })
  for(const [type,list] of [['buildings',buildings],['water',water]]) list.forEach((f,i)=>{
    const p=coord(f)
    if(!local(p)||geom(f).length<2)return
    const id=source(f,i,type)
    bucket(Math.floor(p[0]/size),Math.floor(p[1]/size))[type].push({id,pts:geom(f),holes:f.holes??[],height:f.height??null,kind:f.kind??null})
  })
  return { format:'uttara-grid-v1', tileSizeMeters:size, axes:'x east, z north; local metres', origin:world.origin??null,
    attribution:'© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright',
    tiles:[...tiles.values()].sort((a,b)=>a.tile[0]-b.tile[0]||a.tile[1]-b.tile[1]) }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [, ,input='site/data/world.json',out='dist/uttara-tiles.json',size='256']=process.argv
  const result=exportTiles(JSON.parse(await readFile(resolve(input),'utf8')),Number(size))
  await mkdir(dirname(resolve(out)),{recursive:true})
  await writeFile(resolve(out),JSON.stringify(result))
  const pieces=result.tiles.reduce((n,t)=>n+t.roads.length,0)
  process.stdout.write(JSON.stringify({tiles:result.tiles.length,roadPieces:pieces,output:out})+'\n')
}
