import {architectureProfile} from './architecture.js'
import {civicMassing} from './roof-massing.js'
import {findRoad,facadeClearance,polygonArea} from './render-geometry.js'
import {matchesSmuct,smuctEvidence} from './landmarks/smuct.js'
import {iubatStudy,isIubatStudy} from './iubat-study.js'

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function cityProfile(f,c={},context=true){
  const art=architectureProfile(f,c)
  if(matchesSmuct(f))return {...art,preferredHeight:smuctEvidence.nominalMaximumHeightMetres,wall:'white',photoPlaced:true}
  if(isIubatStudy(f))return {...art,wall:iubatStudy.baseWall,roof:iubatStudy.baseRoof,preferredHeight:iubatStudy.illustrativeHeightMetres,photoPlaced:true}
  return {...art,cityMassing:civicMassing(f,c.area??art.area,context),cityContext:context&&art.kind==='mapped-shell'&&!f.name}
}
export function cityFacadeEdges(model,o){
  const p=o.rr[0],out=polygonArea(p)>0?1:-1,edges=[]
  for(let j=0;j<p.length;j++){
    const a=p[j],b=p[(j+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
    if(len<3.6||len>140)continue
    const x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5,nx=dz/len*out,nn=-dx/len*out
    const road=findRoad(model,x,z,{radius:36,paved:true,elevation:0}),faceDistance=road?Math.hypot(road.x-x,road.z-z):Infinity
    const facing=road&&Math.abs(road.y)<1.2&&((road.x-x)*nx+(road.z-z)*nn)>Math.max(1,faceDistance*.35)
    const wanted=facing?clamp(faceDistance-road.width*.5-.85,0,1.6):.22
    const clearance=facadeClearance(model,o,x,z,nx,nn,len,wanted)
    if(clearance===0&&wanted>0)continue
    edges.push({x,z,len,yaw:Math.atan2(nx,nn),j,clear:facing?clearance:0,faceDistance,roadClass:facing?road.road.f.highway:null,rank:len+(facing?25:0)})
  }
  return edges
}
