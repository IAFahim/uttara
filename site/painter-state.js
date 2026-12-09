const brushes=Object.freeze(['residence','shop','apartment','clear'])
const limits=Object.freeze({residence:[3,4],shop:[1,2],apartment:[6,10]})
const own=(k)=>Object.hasOwn(limits,k)
const pickInside=(ring,[x,z])=>{
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
 }
 return inside
}
export const painterBrushes=brushes
export function createPainter(cells,onChange=()=>{}){
 const marks=new Map(),byId=new Map(cells.map(c=>[c.id,c]))
 let chosen='residence',focused=cells[0]?.id
 function write(cell,kind,d=0){
  if(!cell)return false
  let changed=false,previous=marks.get(cell.cornerIds[0]),levels=previous?.kind===kind?previous.floors:kind==='apartment'?7:kind==='shop'?2:3
  const [min,max]=limits[kind]??[1,10]
  levels=Math.max(min,Math.min(max,levels+d))
  for(const id of cell.cornerIds){
   const before=marks.get(id)
   if(kind==='clear'){if(marks.delete(id))changed=true;continue}
   const next={kind,floors:levels}
   if(before?.kind===next.kind&&before?.floors===next.floors)continue
   marks.set(id,next);changed=true
  }
  return changed
 }
 for(const c of cells){
  if(c.row===0&&c.col%3!==2)write(c,'shop')
  else if(c.row<2&&c.col%3===2||c.row===3&&c.col<2)write(c,'apartment')
  else if((c.row+c.col)%5!==1)write(c,'residence')
 }
 const lookup=p=>cells.find(c=>pickInside(c.corners,p))
 return {
  brush:()=>chosen,
  select(v){if(!brushes.includes(v))return false;chosen=v;return true},
  focused:()=>byId.get(focused),
  at(p){return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)?lookup(p):null},
  focus(id){if(!byId.has(id))return null;focused=id;return byId.get(id)},
  step(dx,dz){
   const o=byId.get(focused);if(!o)return null
   const next=cells.find(c=>c.blockId===o.blockId&&c.row===o.row+dz&&c.col===o.col+dx)
   if(next)focused=next.id
   return byId.get(focused)
  },
  paint(id,d=0){
   const c=byId.get(id);if(!c)return false
   focused=id
   const k=d===0?chosen:marks.get(c.cornerIds[0])?.kind??chosen
   if(!own(k)&&k!=='clear')return false
   const changed=write(c,k,d);if(changed)onChange();return changed
  },
  getMarks(c){return c.cornerIds.map(id=>marks.get(id)??null)}
 }
}
