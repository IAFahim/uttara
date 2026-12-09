const lakeId='w40212199'
const pathIds=['w957182266:8857292061:9753401441','w957175542:8857232880:8857232899']
const valid=(p)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
function inside(p,ring){
 let hit=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [x,y]=ring[i], [X,Y]=ring[j]
  if((y>p[1])!==(Y>p[1])&&p[0]<(X-x)*(p[1]-y)/(Y-y)+x)hit=!hit
 }
 return hit
}
export const isLakeFootway=f=>pathIds.includes(f.id)&&f.osmId===f.id.split(':')[0]&&f.highway==='footway'&&f.surface==='paved'&&f.layer===0&&!f.bridge&&!f.tunnel
export function lakeWalk(world){
 const lake=world.water?.find(f=>f.id===lakeId&&f.osmId===lakeId&&f.kind==='lake'&&/^uttara lake$/i.test(f.name))
 const paths=pathIds.map(id=>world.roads?.find(f=>f.id===id&&isLakeFootway(f)))
 if(!(lake?.pts?.length>=3)||!lake.pts.every(valid)||(lake.holes??[]).some(r=>r.length<3||!r.every(valid))||paths.some(f=>!(f?.pts?.length>=2)||!f.pts.every(valid)))return null
 const entrance=paths[0].pts.find(([x,z])=>x===1455.5&&z===345.9), target=[1413,349]
 const wet=p=>inside(p,lake.pts)&&!(lake.holes??[]).some(r=>inside(p,r))
 if(!entrance||wet(entrance)||!wet(target))return null
 const bounds=[Infinity,Infinity,-Infinity,-Infinity]
 for(const f of [lake,...paths])for(const [x,z] of f.pts){
  bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z)
  bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z)
 }
 return {lake,paths,entrance,target,bounds}
}
