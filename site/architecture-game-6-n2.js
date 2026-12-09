import {buildingMeasures,polygonArea} from './render-geometry.js'
import {denseWallCorridorClear} from './architecture-dense-block.js'
import {localNotchStripAreas,matchingNotchOutline} from './architecture-central-11-notch.js'
import {game6N3UtilitiesClear} from './architecture-game-6-n3.js'

const pins=new Map([
 ['w1184738625',[0,'1541.2,-264.4,1568.1,-301.6,1609.4,-272.1,1582.5,-234.9']],
 ['w1184738626',[0,'1573.7,-306.3,1600.6,-343.6,1642,-314,1615.1,-276.8']],
 ['w1184738627',[3,'1698,-379.8,1909.6,-672.5,1969.6,-629.8,1755.2,-339.6']]
])
export const hasGame6N2Cladding=id=>pins.has(id)
export const game6N2CladdingBasis='game-only-map-hangar-cladding'
export function game6N2CladdingPlan(model,o,{gameOnly=false,context=false,priorParts,shops,neighborParts,streetEvidence}={}){
 const id=o?.id,pin=pins.get(id),f=o?.f
 if(!pin||gameOnly!==true||!context||priorParts!==0||!model?.grid||!Array.isArray(model.groups)||typeof neighborParts!=='function'||
  f?.id!==id||f.osmId!==id||f.type!=='hangar'||f.height!==9.3||f.heightSource!=='type-estimate'||f.levels!=null||
  Object.keys(f).some(k=>!['id','osmId','type','height','heightSource','levels','pts'].includes(k))||
  shops?.length||o.gameFootprintEstimate||o.art?.reference||o.art?.photoPlaced||o.art?.retailBuilding||
  !matchingNotchOutline(o.rr,4,pin[1])||!matchingNotchOutline([f.pts],4,pin[1]))return null
 const r=o.rr[0],edge=pin[0],a=r[edge],b=r[(edge+1)%4],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz),sgn=Math.sign(polygonArea(r))
 const {min,h,levels}=buildingMeasures(o),ux=dx/width,uz=dz/width,nx=uz*sgn,nz=-ux*sgn,half=6.4,depth=.16,pad=half+.28,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
 if(min!==0||h!==9.3||levels!==3||width<=2*pad||!localNotchStripAreas(r,edge,.5,pad,depth+.045,6.18)?.safe)return null
 const at=(u,d)=>[x+u*ux+d*nx,z+u*uz+d*nz],box=[at(-pad,-.205),at(pad,-.205),at(pad,6.18),at(-pad,6.18)]
 if(!box.every(([x,z])=>x>1536&&x<1792&&z>-512&&z<-256)||
  !game6N3UtilitiesClear(streetEvidence,[at(-pad-.37,-.65),at(pad+.37,-.65),at(pad+.37,6.65),at(-pad-.37,6.65)])||
  !denseWallCorridorClear(model,o,r.slice(),neighborParts)||!denseWallCorridorClear(model,o,box,neighborParts))return null
 return {id,a,b,width,ux,uz,nx,nz,min,h,l:width/2-half,r:width/2+half,depth,mode:'style-estimate',basis:game6N2CladdingBasis}
}
