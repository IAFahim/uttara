const codes=new Map(['residence','shop','apartment','mall','green','open'].map((value,i)=>[value,i+1]))
const levels=10

export async function startStructurePreview(cells,revision){
 const [{dotnet},response]=await Promise.all([
  import('./structure-preview/_framework/dotnet.js'),
  fetch(new URL('./structure-preview/topology.json',import.meta.url))
 ])
 if(!response.ok)throw Error('Preview topology unavailable')
 const {vertices,lots,registry,revision:sourceRevision}=await response.json()
 if(sourceRevision!==revision)throw Error('Preview topology revision mismatch')
 const lotIds=new Map(registry)
 const indexes=new Map(cells.map((c,i)=>[c.id,i]))
 if(cells.length!==lotIds.size||cells.some(c=>!lotIds.has(c.id)))throw Error('Preview topology does not match this map')
 const runtime=await dotnet.create()
 const {Adapter}=await runtime.getAssemblyExports(runtime.getConfig().mainAssemblyName)
 Adapter.Setup(Int32Array.from(vertices),Int32Array.from(lots),Int32Array.from(cells,c=>lotIds.get(c.id)))
 function permits(current,{cellId,level},swatch){
  const before=new Int32Array(levels*cells.length)
  for(const row of current)before[levels*indexes.get(row.cellId)+row.level]=codes.get(row.swatch)
  return Adapter.Permits(before,levels*indexes.get(cellId)+level,swatch==null?0:codes.get(swatch))
 }
 return permits
}
