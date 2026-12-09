import {matchingNotchOutline} from './architecture-central-11-notch.js'

const exact=Object.freeze(['w502035277',6,.5,0,'1717.2,-502.4,1726.7,-495.7,1731.2,-501.9,1747.3,-490.5,1754.2,-500,1738.2,-511.5,1738.3,-511.7,1728.8,-518.4'])
export const game6N3Id=exact[0]
export const game6N3Basis='game-only-map-opaque-relief'
export function game6N3Pin(o,opt){
 return opt?.gameOnly===true&&o?.id===game6N3Id&&!o.gameFootprintEstimate&&
  matchingNotchOutline(o.rr,8,exact[4])&&matchingNotchOutline([o.f?.pts],8,exact[4])?exact:null
}
function touches(a,b){
 return Math.min(...a.map(v=>v[0]))<=Math.max(...b.map(v=>v[0]))&&Math.max(...a.map(v=>v[0]))>=Math.min(...b.map(v=>v[0]))&&
  Math.min(...a.map(v=>v[1]))<=Math.max(...b.map(v=>v[1]))&&Math.max(...a.map(v=>v[1]))>=Math.min(...b.map(v=>v[1]))
}
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
export function game6N3UtilitiesClear(street,box){
 return Array.isArray(street?.poles)&&Array.isArray(street?.lines)&&
  !street.poles.some(p=>!point(p?.pt)||touches([p.pt],box))&&
  !street.lines.some(l=>!Array.isArray(l?.pts)||l.pts.length<2||!l.pts.every(point)||l.pts.slice(1).some((p,i)=>touches([l.pts[i],p],box)))
}
