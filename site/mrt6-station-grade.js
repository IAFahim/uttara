const stationColumns=new Map([["w1014196019",[[-1181.5168,609.3107],[-1177.0259,608.5797],[-1177.8651,631.7459],[-1173.3742,631.0149],[-1174.2134,654.1811],[-1169.7225,653.4501],[-1170.5618,676.6163],[-1166.0709,675.8853],[-1166.9101,699.0515],[-1162.4192,698.3205],[-1163.2585,721.4867],[-1158.7676,720.7557],[-1159.6068,743.9219],[-1155.1159,743.1909]]],["w1014126002",[[-1397.7475,-292.9341],[-1402.2467,-292.2557],[-1400.7265,-315.0365],[-1405.2256,-314.358],[-1404.0515,-337.0867],[-1408.5506,-336.4082],[-1407.3765,-359.1369],[-1411.8756,-358.4584],[-1410.7015,-381.1871],[-1415.2007,-380.5086],[-1414.0266,-403.2373],[-1418.5257,-402.5588],[-1417.3516,-425.2875],[-1421.8507,-424.609]]],["w1014195292",[[-1617.5705,-1840.3451],[-1608.1226,-1840.1462],[-1617.4368,-1863.3265],[-1607.9889,-1863.1276],[-1617.303,-1886.3079],[-1607.8551,-1886.109],[-1617.1693,-1909.2893],[-1607.7214,-1909.0904],[-1616.3357,-1932.256],[-1606.8878,-1932.0571],[-1615.852,-1955.23],[-1606.4041,-1955.0311],[-1615.0184,-1978.1967],[-1605.5705,-1977.9978]]]])

export const stationDeck=6.2
export const stationColumnWidth=.9
export function elevatedStation(o){return o.f.type==='train_station'?stationColumns.get(o.id):undefined}

export function emitStationShell(mesh,rings,columns,h,materials){
  const {concrete,glass,roof}=materials
  mesh.face(rings,stationDeck,concrete,0,0,true)
  mesh.face(rings,h,roof)
  rings.forEach((ring,i)=>{
    const area=ring.reduce((s,[x,z],j)=>{const [x0,z0]=ring[(j+ring.length-1)%ring.length];return s+x0*z-x*z0},0)
    const sign=(area>0?1:-1)*(i===0?1:-1)
    ring.forEach((a,j)=>{
      const b=ring[(j+1)%ring.length]
      mesh.wall(a,b,stationDeck,stationDeck+1.1,concrete,0,0,sign)
      mesh.wall(a,b,stationDeck+1.1,h-.45,glass,0,0,sign)
      mesh.wall(a,b,h-.45,h,concrete,0,0,sign)
    })
  })
  for(const [x,z] of columns){
    mesh.box({x,z,y:stationDeck/2,w:stationColumnWidth,d:stationColumnWidth,h:stationDeck,swatch:'concrete'})
  }
}
