import assert from 'node:assert/strict'
import {insetFront} from '../site/architecture-inset-bd.js'
import {emitCityFacades} from '../site/city-building.js'

export function positiveOverlap(r,b){
 const [[x,z]]=r,box=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]
 for(const s of [r,box])for(let i=0;i<s.length;i++){
  const [x0,z0]=s[i],[x1,z1]=s[(i+1)%s.length],dx=x1-x0,dz=z1-z0
  const project=([a,c])=>(a-x)*dz-(c-z)*dx,v=r.map(project),w=box.map(project)
  if(Math.min(...v)>=Math.max(...w)-1e-8||Math.min(...w)>=Math.max(...v)-1e-8)return false
 }
 return true
}
export function selectInsetBatch(model,evidence,audit,prior,isPrior,size=192){
 const bounds=new Map(audit.tiles.map(t=>[t.tile.join(','),t.bounds]))
 const cells=new Map(prior.cells.map(([x,z,parapet,plain])=>[x+','+z,{x,z,missing:parapet+plain,eligible:[]}]))
 const plans=new Map()
 for(const group of model.groups)if(group.layer==='buildings')for(const o of group.features){
  if(isPrior(o.id)||o.art.photoPlaced)continue
  const opts={context:true,shops:evidence.byBuilding.get(o.id),detailed:true}
  const plan=insetFront(model,o,{...opts,priorParts:0})
  if(!plan||emitCityFacades(model,o,opts,()=>{}).parts)continue
  assert.ok(!plans.has(o.id))
  plans.set(o.id,plan)
  const [l,d,r,u]=o.b.map(v=>Math.floor(v/256))
  let n=0
  for(let x=l;x<=r;x++)for(let z=d;z<=u;z++){
   const key=x+','+z,cell=cells.get(key),b=bounds.get(key)
   if(!cell||!b||!positiveOverlap(o.rr[0],b))continue
   cell.eligible.push(o.id);n++
  }
  assert.ok(n>0,o.id)
 }
 for(const c of cells.values())assert.ok(c.eligible.length<=c.missing,c.x+','+c.z)
 const selected=new Set(),rankHistory=[]
 for(;;){
  let best
  for(const c of cells.values()){
   const rest=c.eligible.filter(id=>!selected.has(id)),unsolved=c.missing-c.eligible.length
   if(!rest.length||rest.length>size-selected.size)continue
   if(!best||unsolved<best.unsolved||unsolved===best.unsolved&&(
     rest.length>best.rest.length||rest.length===best.rest.length&&(c.x<best.x||c.x===best.x&&c.z<best.z)))
     best={x:c.x,z:c.z,rest,unsolved}
  }
  if(!best)break
  best.rest.forEach(id=>selected.add(id))
  rankHistory.push([best.x,best.z,best.unsolved,best.rest.length])
 }
 const moved=[...cells].flatMap(([key,c])=>{
  const changed=c.eligible.filter(id=>selected.has(id)).length
  return changed?[[key,changed,c.missing-changed]]:[]
 })
 return {ids:[...selected].sort(),plans,cells,bounds,rankHistory,moved}
}
