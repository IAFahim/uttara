import {localNotchStripAreas,matchingNotchOutline} from '../architecture-central-11-notch.js'

export const denseBlockLargestSouthOdd=Object.freeze([
 Object.freeze(["w968884727",0,0.5,0,"-872.1,-3108.5,-872.1,-3104.9,-870.1,-3104.9,-867.1,-3104.9,-867.1,-3108.5"]),
 Object.freeze(["w968884965",0,0.5,0,"-923.2,-3114.4,-923.2,-3108.7,-918.4,-3108.7,-918.4,-3113.4,-918.4,-3114.4"]),
 Object.freeze(["w968884982",1,0.5,0,"-932.1,-3083.6,-927,-3080.9,-924.2,-3081.4,-925.5,-3088.8,-929.9,-3088.1,-933.5,-3086.1"])
])
const exact=new Map(denseBlockLargestSouthOdd.map(r=>[r[0],r]))
export function largestSouthOddPin(o){
 const pin=exact.get(o?.id)
 return pin&&matchingNotchOutline(o.rr,o.id==='w968884982'?6:5,pin[4])?pin:null
}
export function largestSouthOddFits(o,edge,t,half,depth){
 const pin=largestSouthOddPin(o)
 return !!pin&&edge===pin[1]&&t===pin[2]&&depth===.16&&localNotchStripAreas(o.rr[0],edge,t,half+.28,depth+.045)?.safe===true
}
