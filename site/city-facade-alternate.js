import {architectureProfile} from './architecture.js'
import {emitResidentialFacade} from './architecture-residential-bd.js'

export function emitAlternateCityFacade(o,edges,blockedEdge,{form,min,h,levels,shops,detailed=true,priorParts=0}={},emitBox){
  const f=o?.f
  if(priorParts||!f||f.type!=='yes'||f.name||form?.mode!=='style-estimate'||form.id!==o.id||
     o.art?.reference||o.art?.photoPlaced||shops?.length||!Number.isInteger(blockedEdge?.j)||typeof emitBox!=='function')return 0
  const alternatives=edges.filter(e=>e.j!==blockedEdge.j&&e.roadClass&&Number.isFinite(e.roadGrade)&&Math.abs(e.roadGrade)<=.9&&
    e.faceDistance<=24&&e.clear>=.095&&e.len>=4&&e.len<=27).sort((a,b)=>b.rank-a.rank||a.j-b.j)
  for(const e of alternatives){
    const profile=architectureProfile(f,{area:o.area,roadClass:e.roadClass,roadDistance:e.faceDistance})
    const n=emitResidentialFacade({...e,id:o.id+'-'+e.j,width:e.len,height:h-min,y:min,levels,lod:detailed?2:1,
      clearance:e.clear,profile,form,primary:true,entry:false},emitBox)
    if(n)return n
  }
  return 0
}
