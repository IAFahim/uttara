import {Mesh,swatch} from './render-geometry.js'
import {emitUtilityDetail} from './utility-streets.js'

export function makeUtilityStudy(wires=true){
  const mesh=new Mesh()
  const slab=(x,z,y,w,h,d,finish)=>mesh.box({x,z,y,w,h,d,swatch:finish})
  slab(0,0,-.36,28,.5,70,'ground');slab(0,0,-.085,7,.10,68,'asphalt')
  for(const side of [-1,1])slab(side*4.36,0,.03,1.48,.19,68,'stone')
  for(let i=0;i<4;i++){
    const x=i%2===0?-8.35:8.35,z=-22+i*11
    slab(x,z,2,5.8,4,7.5,'plaster')
    slab(x-Math.sign(x)*2.95,z,1.35,.12,2.67,3.5,'shutter')
    slab(x-Math.sign(x)*3.22,z,2.85,.7,.14,3.9,'moss')
  }
  const pts=[[-4.8,-22],[-4.8,0],[-4.8,24]]
  const poles=pts.map((pt,i)=>({kind:'pole',id:'study-post-'+(i+1),pt})),spans=[]
  for(let i=1;i<poles.length;i++){
    const a=poles[i-1],b=poles[i];a.neighbor=b;b.neighbor=a
    if(wires)spans.push({kind:'span',id:'study-trace-'+i,a,b,length:Math.hypot(b.pt[0]-a.pt[0],b.pt[1]-a.pt[1])})
  }
  const all=[...poles,...spans],grid=new Map([['-1,-1',all],['-1,0',all]])
  const counts=emitUtilityDetail({grid},{x:0,z:0,radius:80,lod:2},mesh)
  return {mesh,counts,origin:'synthetic-local',sourceFeatures:0}
}
