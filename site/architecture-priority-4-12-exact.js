import {matchingNotchOutline,localNotchStripAreas} from './architecture-central-11-notch.js'
import {denseBlockPriority4_12Exact} from './data/dense-block-priority-4-12-exact.js'

const exact=new Map(denseBlockPriority4_12Exact.filter(r=>r[5]!==4).map(r=>[r[0],Object.freeze(r.slice())]))
export const isPriority4ExactOutline=id=>exact.has(id)
export function priority4ExactPin(o){
 const id=o?.id,r=exact.get(id)
 return r&&o.f?.id===id&&o.f.osmId===id&&matchingNotchOutline(o.rr,r[5],r[4])&&matchingNotchOutline([o.f.pts],r[5],r[4])?r:null
}
export function priority4ExactFits(o,edge,t,half,depth){
 const r=priority4ExactPin(o)
 return !!r&&edge===r[1]&&t===r[2]&&Number.isFinite(half)&&Math.abs(half-r[6])<1e-10&&depth===.16&&
  localNotchStripAreas(o.rr[0],edge,t,half+.10,depth+.045)?.safe===true
}
