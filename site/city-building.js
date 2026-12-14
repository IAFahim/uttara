import {emitServiceBays} from './service-bays.js'
import {hasSourceWall,sourceWallPlan} from './architecture-source-walls.js'
import {hasGame6N2Cladding,game6N2CladdingPlan} from './architecture-game-6-n2.js'
import {riversEdgeId,riversEdgePlan} from './architecture-rivers-edge-estimate.js'
import {gameSingleId,singleGameWallPlan} from './architecture-game-w499025852.js'
import {oppositeGameWallPlan,oppositeId} from './architecture-game-opposite-w502283581.js'
import {hasEastNotchedEstimate,eastNotchedPlan} from './architecture-east-notches.js'
import {octagon545Id,octagon545Plan} from './architecture-octagon-545.js'
import {concaveNorthId,concaveNorthPlan} from './architecture-concave-north.js'
import {hasInlandEstimate,inlandWallMesh,inlandWallPlan} from './architecture-inland-bd.js'
import {hasDenseBlockEstimate,denseBlockWalls,denseBlockWallWithPlan} from './architecture-dense-block.js'
import {sector18EastPlan,sector18EastWalls} from './architecture-sector18-east.js'
import {ashuliaSubsectionId,ashuliaSubsectionPlan,ashuliaSubsectionWall} from './architecture-ashulia-subsection.js'
import {sector18FlatPlan,sector18FlatWall} from './architecture-sector18-flat.js'
import {hasSmallWallEstimate,smallWallEstimate,smallWallMesh} from './architecture-small-wall-bd.js'
import {planBauniaLongFacade,bauniaLongWalls} from './architecture-baunia-long.js'
import {hasInsetBuilding,insetFront,insetMesh} from './architecture-inset-bd.js'
import {emitSparseCellFrontage} from './architecture-sparse-cells.js'
import {emitAlternateCityFacade} from './city-facade-alternate.js'
import {emitInferredShallowFrontage} from './architecture-shallow-bd.js'
import {residentialForm,emitResidentialFacade} from './architecture-residential-bd.js'
import {emitDetail} from './modules.js'
import {stableFacadeEdges} from './facade-placement.js'
import {architectureProfile} from './architecture.js'
import {civicMassing} from './roof-massing.js'
import {findRoad,facadeClearance,polygonArea,buildingMeasures} from './render-geometry.js'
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
    edges.push({x,z,len,yaw:Math.atan2(nx,nn),j,clear:facing?clearance:0,faceDistance,roadClass:facing?road.road.f.highway:null,roadGrade:road?.y??null,rank:len+(facing?25:0)})
  }
  return edges
}

function emitBaseCityFacades(model,o,{context=true,shops,detailed=true,shallow=true,alternate=true}={},emitBox){
  if(o.art?.photoPlaced)return {parts:0,estimateParts:0}
  const {min,h,levels}=buildingMeasures(o),height=h-min,edges=cityFacadeEdges(model,o)
  const base=o.art??architectureProfile(o.f),form=residentialForm(o.f,{context,area:o.area,height,levels,profile:base})
  const shallowFallback=()=>{const n=shallow?emitInferredShallowFrontage(model,o,{context,shops,detailed,existingParts:0},emitBox):0;return {parts:n,estimateParts:n}}
  if(!edges.length||(!form&&!shops?.length&&base.kind==='mapped-shell'))return shallowFallback()
  const best=stableFacadeEdges(edges,!!shops?.length||!!form,detailed?2:1)
  let parts=0,estimateParts=0
  for(let j=0;j<best.length;j++){
    const e=best[j],profile=architectureProfile(o.f,{area:o.area,roadClass:e.roadClass,roadDistance:e.faceDistance,shops:j===0?shops:undefined})
    const s={...e,id:o.id+'-'+e.j,width:e.len,height,y:min,levels,lod:detailed?2:1,clearance:e.clear,windows:false,profile,form,primary:j===0,entry:profile.ground==='entry'}
    const n=profile.ground==='shop'?0:emitResidentialFacade(s,emitBox)
    if(n){
      parts+=n
      if(form.mode==='style-estimate')estimateParts+=n
    }else if(!form||form.mode==='mapped-residential'||profile.ground==='shop'){
      parts+=emitDetail('uttara-facade',s,emitBox)
    }
  }
  if(!parts&&context&&alternate){
    const n=emitAlternateCityFacade(o,edges,best[0],{model,form,min,h,levels,shops,detailed,priorParts:parts},emitBox)
    if(n)return {parts:n,estimateParts:n}
  }
  return parts?{parts,estimateParts}:shallowFallback()
}

export function emitCityFacades(model,o,opts={},emitBox){
  if(o.gameFootprintEstimate)return {parts:0,estimateParts:0}
  const base=emitBaseCityFacades(model,o,opts,emitBox)
  if(base.parts||opts.context===false||opts.sparse===false)return base
  const parts=emitSparseCellFrontage(model,o,{context:true,shops:opts.shops,detailed:opts.detailed,priorParts:0},emitBox)
  if(parts)return {parts,estimateParts:parts}
  const bays=opts.serviceBays===false?0:emitServiceBays(model,o,opts,cityFacadeEdges,emitBox)
  return bays?{parts:bays,estimateParts:bays,serviceBays:true}:base
}

export function prepareCityInset(model,o,{context=true,shops}={}){
  if(!context||!hasInsetBuilding(o.id))return
  const priorParts=emitCityFacades(model,o,{context,shops,detailed:true},()=>{}).parts
  return insetFront(model,o,{context,shops,priorParts})
}

export function cityInsetWalls(model,shops,context=true,onApplied,targeted=true,gameOnly=false,streetEvidence){
  const neighborParts=(q,put,detailed)=>emitCityFacades(model,q,{context,shops:shops.get(q.id),detailed},put)
  return (mesh,o)=>{
    const evidence=shops.get(o.id)
    if(gameOnly&&context&&targeted&&o.id===oppositeId&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const projected=(q,put)=>{for(const detailed of [false,true])neighborParts(q,put,detailed)}
      const game=oppositeGameWallPlan(model,o,{context,gameOnly,shops:evidence,priorParts,projected,streetEvidence})
      if(game)return denseBlockWallWithPlan(mesh,game,onApplied)
    }
    if(gameOnly&&context&&targeted&&o.id===gameSingleId&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const game=singleGameWallPlan(model,o,{gameOnly,context,shops:evidence,priorParts,neighborParts,streetEvidence})
      if(game)return denseBlockWallWithPlan(mesh,game,onApplied)
    }
    if(gameOnly&&context&&targeted&&hasGame6N2Cladding(o.id)&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const estimated=game6N2CladdingPlan(model,o,{gameOnly,context,shops:evidence,priorParts,neighborParts,streetEvidence})
      if(estimated)return inlandWallMesh(mesh,estimated,onApplied)
    }
    if(context&&targeted&&o.id===riversEdgeId&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const wall=riversEdgePlan(model,o,{context,shops:evidence,priorParts,neighborParts,streetEvidence})
      if(wall)return denseBlockWallWithPlan(mesh,wall,onApplied)
    }
    if(context&&targeted&&hasSourceWall(o.id)&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const wall=sourceWallPlan(model,o,{context,shops:evidence,priorParts,neighborParts,streetEvidence})
      if(wall)return denseBlockWallWithPlan(mesh,wall,onApplied)
    }
    const generic=prepareCityInset(model,o,{context,shops:evidence})
    if(generic)return insetMesh(mesh,generic,onApplied)
    if(context&&targeted&&o.id===octagon545Id&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const projected=(q,put)=>{for(const detailed of [false,true])neighborParts(q,put,detailed)}
      return inlandWallMesh(mesh,octagon545Plan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
    if(context&&targeted&&hasEastNotchedEstimate(o.id)&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const projected=(q,put)=>{for(const detailed of [false,true])neighborParts(q,put,detailed)}
      return inlandWallMesh(mesh,eastNotchedPlan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
    if(context&&targeted&&hasDenseBlockEstimate(o.id,gameOnly)&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      return denseBlockWalls(mesh,model,o,{context,shops:evidence,priorParts,neighborParts,gameOnly,streetEvidence},onApplied)
    }
    if(context&&targeted&&o.id===concaveNorthId&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const projected=(q,put)=>{for(const detailed of [false,true])neighborParts(q,put,detailed)}
      return inlandWallMesh(mesh,concaveNorthPlan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
    if(context&&targeted&&hasInlandEstimate(o.id)&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const projected=(q,put)=>{for(const detailed of [false,true])neighborParts(q,put,detailed)}
      return inlandWallMesh(mesh,inlandWallPlan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
    if(context&&targeted&&o.id===ashuliaSubsectionId&&(typeof targeted!=='function'||targeted(o.id))){
      const projected=(n,put)=>emitCityFacades(model,n,{context,shops:shops.get(n.id),detailed:true},put)
      const priorParts=projected(o,()=>{}).parts
      return ashuliaSubsectionWall(mesh,ashuliaSubsectionPlan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
    if(context&&targeted&&(o.id==='w1127330897'||o.id==='w988076683'||o.id==='w988076682'||hasSmallWallEstimate(o.id))&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=emitCityFacades(model,o,{context,shops:evidence,detailed:true},()=>{}).parts
      const options={context,shops:evidence,priorParts}
      if(o.id==='w1127330897')return bauniaLongWalls(mesh,planBauniaLongFacade(model,o,options),onApplied)
      if(o.id==='w988076683')return sector18FlatWall(mesh,sector18FlatPlan(model,o,options),onApplied)
      if(o.id==='w988076682')return sector18EastWalls(mesh,sector18EastPlan(model,o,options),onApplied)
      return smallWallMesh(mesh,smallWallEstimate(model,o,options),onApplied)
    }
    return mesh
  }
}
