import {matchingNotchOutline} from './architecture-central-11-notch.js'

const rows=Object.freeze([
 Object.freeze(['w1207086859',0,.5,0,'2011.7,-809.9,2062.1,-772.9,2150.6,-890.1,2098.5,-927.6',4,'hangar']),
 Object.freeze(['w487025123',3,.5,0,'1871.2,-703,1961.8,-638.3,1971.1,-651.3,2044.8,-753.4,1954.2,-818',5,'yes'])
])
const pins=new Map(rows.map(r=>[r[0],r]))
export const game7N4Ids=Object.freeze(rows.map(r=>r[0]))
export const hasGame7N4Pin=id=>pins.has(id)
export function game7N4Pin(o,opt){
 if(opt?.gameOnly!==true||o?.gameFootprintEstimate)return null
 const r=pins.get(o?.id),f=o?.f
 return r&&f?.id===r[0]&&f.osmId===r[0]&&f.type===r[6]&&
  matchingNotchOutline(o.rr,r[5],r[4])&&matchingNotchOutline([f.pts],r[5],r[4])?r:null
}
