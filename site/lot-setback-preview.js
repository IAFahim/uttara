import {polygonArea} from './render-geometry.js'

const insideBounds=([x,z],[l,n,r,s])=>x>=l-.001&&x<=r+.001&&z>=n-.001&&z<=s+.001
const intersects=([l,n,r,s],b)=>l<=b[2]&&r>=b[0]&&n<=b[3]&&s>=b[1]
const same=(a,b)=>a.length===b.length&&a.every((p,i)=>Array.isArray(b[i])&&b[i].length===2&&p.every((v,j)=>v===b[i][j]))

export function applyLotSetbacks(model,world,preview,painterBounds){
 if(preview?.schema!=='uttara-road-edge-lots-v1'||!preview.source||preview.source!==world.metadata?.regionalInputSha256||!Array.isArray(preview.rows))return 0
 let changed=0
 for(const row of preview.rows){
  if(!Array.isArray(row)||row.length!==3)continue
  const [id,source,result]=row
  const o=model.registry.get('buildings:'+id)
  if(!o||o.source||o.lotSetback||o.art?.photoPlaced||o.art?.reference||o.rr.length!==1||painterBounds&&intersects(o.b,painterBounds))continue
  if(!Array.isArray(source)||!same(o.rr[0],source)||!Array.isArray(result)||result.length<3||result.length>12)continue
  if(!result.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&insideBounds(p,o.b)))continue
  const area=Math.abs(polygonArea(result))
  if(area<Math.max(18,o.area*.75)||area>=o.area)continue
  o.lotSetback={mode:'road-edge-lot-estimate',rings:[result]}
  changed++
 }
 return changed
}

export async function previewLotSetbacks(model,world,painterBounds){
 const response=await fetch(new URL('./data/lot-setback-preview.json',import.meta.url))
 if(!response.ok)throw new Error('Road-edge lot preview is unavailable')
 return applyLotSetbacks(model,world,await response.json(),painterBounds)
}
