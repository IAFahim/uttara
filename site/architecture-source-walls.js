import {buildingMeasures,polygonArea} from './render-geometry.js'
import {denseWallCorridorClear} from './architecture-dense-block.js'
import {localNotchStripAreas,matchingNotchOutline} from './architecture-central-11-notch.js'
import {game6N3UtilitiesClear} from './architecture-game-6-n3.js'
import earcut from './vendor/earcut.js'

const pins=new Map([
 ['w1127330917',[1,.5,5,'-2633.4,-1137.3,-2607.7,-1108.9,-2573.1,-1131.2,-2579.5,-1135.5,-2630.5,-1142.3']],
 ['w1443463283',[0,.5,12,'-2828.7,985.4,-2807.5,987.5,-2804.2,955.6,-2822.2,953.8,-2821.6,947.8,-2804.9,949.5,-2802,920.8,-2824.2,918.6,-2826.7,942.8,-2829.7,942.5,-2830.9,954.1,-2825.5,954.6']],
 ['w593598003',[1,.5,4,'-2817.8,884.5,-2787.5,887.7,-2786.8,881.1,-2817.2,877.9']],
 ['w1127348265',[0,0.5,6,"-1783.3,2054.5,-1686.6,2056.2,-1685.5,1993.7,-1700.1,1993.5,-1701,2042.8,-1783.1,2041.4"]],
 ['w1127348266',[0,0.5,4,"-1781.7,1961.9,-1781.8,1945.9,-1679.4,1945,-1679.3,1960.9"]],
 ['w1127348267',[0,0.5,4,"-1565.1,1825.8,-1560.4,1814.4,-1515.9,1831.2,-1525.7,1842.1"]],
 ['w493759039',[0,0.5,4,"-1754.7,-1494.2,-1764.8,-1492.1,-1763.9,-1487.5,-1753.8,-1489.5"]],
 ['w875706243',[0,0.5,5,"-1696.6,-1475.4,-1684.8,-1476.2,-1686,-1494,-1700.5,-1493,-1699.7,-1481.7"]],
 ['w876034326',[0,0.5,4,"-1600.8,-1397.3,-1598.8,-1398.8,-1600.6,-1401.4,-1602.7,-1399.9"]],
 ['w1127330939',[0,.5,4,'-2395,1366.1,-2391.6,1392.5,-2364.6,1389,-2368,1362.6']],
 ['w502023375',[0,.5,4,'-2390.2,1398,-2385.7,1424.2,-2358.9,1419.7,-2363.4,1393.5']],
 ['w988155549',[0,.5,6,'-2498.7,1464.1,-2499.5,1458.8,-2504.5,1459.5,-2509.2,1429.6,-2488.5,1426.4,-2482.9,1461.6']],
 ['w1210986742',[0,.5,5,'-1818.7,-3210.8,-1813,-3210.5,-1811.1,-3216.7,-1814.4,-3218.3,-1818.2,-3219.9']],
 ['w449477281',[0,.5,8,'-1918.5,-3075.4,-1892.9,-3096.1,-1907.7,-3114.1,-1905.2,-3118.4,-1920.5,-3136.9,-1933.2,-3126.6,-1922.3,-3113.3,-1938.7,-3100']],
 ['w754217612',[0,.5,4,'-1984.7,-3083.5,-1956.2,-3048.9,-1937,-3064.6,-1965.5,-3099.1']],
 ['w449478496',[0,.5,12,'-1627.7,-3354.9,-1610.4,-3355,-1610.4,-3358,-1607.8,-3358,-1607.8,-3363.6,-1613,-3363.5,-1613,-3370.3,-1618.4,-3370.3,-1618.4,-3366.6,-1623.7,-3366.6,-1623.7,-3362.8,-1627.8,-3362.8']],
 ['w449478524',[0,.5,8,'-1764.8,-3378.3,-1705.9,-3373.8,-1705.4,-3380.8,-1703.7,-3380.6,-1702.2,-3404,-1704,-3404.1,-1703.2,-3416.2,-1762.1,-3420.6']],
 ['w968886206',[0,.5,4,'-1620.6,-3339.4,-1620.6,-3335.6,-1613.2,-3335.6,-1613.2,-3339.4']],
 ['w1046695637',[0,.5,4,'-2027.4,-2021,-2017.2,-2085.5,-2041,-2089.2,-2051.2,-2024.7']],
 ['w876012892',[0,.5,4,'-2046.6,-1870.1,-2039,-1869.8,-2038.8,-1875.3,-2046.4,-1875.6']],
 ['w979379776',[3,.5,6,'-2045.9,-1876.9,-2041.1,-1876.6,-2041,-1878.8,-2039.7,-1878.7,-2039.5,-1881.7,-2045.5,-1882.1']],
 ['w979379783',[0,.5,4,'-2049.3,-1890.7,-2032.9,-1888.5,-2030.5,-1906.8,-2046.9,-1908.9']],
 ['w592298882',[0,.5,4,'-4467.5,-298.6,-4464.3,-303,-4467,-305,-4470.2,-300.6']],
 ['w592298883',[0,.5,4,'-4477.3,-299.5,-4470.8,-296.3,-4469.3,-299.3,-4475.9,-302.5']],
 ['w592298884',[2,.5,4,'-4475.4,-303.2,-4470.6,-300.5,-4468.7,-304,-4473.4,-306.7']],
 ['w592298885',[0,.5,4,'-4476.8,-304.6,-4481.8,-305.8,-4481.8,-297.7,-4478.8,-296.9']]
])
export const hasSourceWall=id=>pins.has(id)
export const sourceWallBasis='source-mapped-opaque-relief'
export function sourceWallPlan(model,o,{context=false,shops,priorParts,neighborParts,streetEvidence}={}){
 const id=o?.id,pin=pins.get(id),f=o?.f
 if(!pin||!context||priorParts!==0||!model?.grid||!Array.isArray(model.groups)||typeof neighborParts!=='function'||
  f?.id!==id||f.osmId!==id||f.type!=='yes'||f.height!==9.3||f.heightSource!=='type-estimate'||f.levels!=null||
  Object.keys(f).some(k=>!['id','osmId','type','height','heightSource','levels','pts'].includes(k))||
  o.source||shops?.length||o.gameFootprintEstimate||o.art?.reference||o.art?.photoPlaced||o.art?.retailBuilding||
  !matchingNotchOutline(o.rr,pin[2],pin[3])||!matchingNotchOutline([f.pts],pin[2],pin[3]))return null
 const r=o.rr[0],[edge,t]=pin,a=r[edge],b=r[(edge+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz),u=width*t
 const {min,h}=buildingMeasures(o),half=Math.min(1.48,width*.24,u-.38,width-u-.38),depth=.16
 if(min!==0||h!==9.3||half<.58||!localNotchStripAreas(r,edge,t,half+.28,depth+.045,5.6)?.safe)return null
 const ux=dx/width,uz=dz/width,sign=Math.sign(polygonArea(r)),nx=uz*sign,nz=-ux*sign,x=a[0]+ux*u,z=a[1]+uz*u
 const at=(u,d)=>[x+u*ux+d*nx,z+u*uz+d*nz],k=half+.28,strip=[at(-k,-.205),at(k,-.205),at(k,5.6),at(-k,5.6)]
 if(!denseWallCorridorClear(model,o,strip.slice(),neighborParts)||!game6N3UtilitiesClear(streetEvidence,strip))return null
 const ix=earcut(r.flat()),area=p=>Math.abs(polygonArea(p))
 let covered=0
 for(let i=0;i<ix.length;i+=3){
   const q=ix.slice(i,i+3).map(j=>r[j])
   covered+=area(q)
   if(!denseWallCorridorClear(model,o,[...q,q[0]],neighborParts))return null
 }
 if(Math.abs(covered-area(r))>1e-7)return null
 return {id,a,b,min,h,x,z,ux,uz,nx,nz,width,u,half,depth,edge,t,window:null,mode:'style-estimate',basis:sourceWallBasis}
}
