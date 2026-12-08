import {matchingNotchOutline,localNotchStripAreas} from './architecture-central-11-notch.js'
import {denseBlockPriority11_12FinalResidual} from './data/dense-block-priority-11-12-final-residual.js'

const exact=new Map(denseBlockPriority11_12FinalResidual.filter(r=>r[5]!==4).map(r=>[r[0],Object.freeze(r.slice())]))
export const isPriorityFinalResidualOutline=id=>exact.has(id)
export function priorityFinalResidualPin(o){
 const id=o?.id,r=exact.get(id)
 return r&&o.f?.id===id&&o.f.osmId===id&&matchingNotchOutline(o.rr,r[5],r[4])&&matchingNotchOutline([o.f.pts],r[5],r[4])?r:null
}
export function priorityFinalResidualFits(o,edge,t,half,depth){
 const r=priorityFinalResidualPin(o)
 return !!r&&edge===r[1]&&t===r[2]&&Number.isFinite(half)&&Math.abs(half-r[6])<1e-10&&depth===.16&&
  localNotchStripAreas(o.rr[0],edge,t,half+.10,depth+.045)?.safe===true
}
