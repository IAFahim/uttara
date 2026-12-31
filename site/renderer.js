import {sourceWallBasis} from './architecture-source-walls.js'
import {riversEdgeBasis} from './architecture-rivers-edge-estimate.js'
import {gameFootprintFor} from './game-footprints.js'
import { appendSmuct, matchesSmuct } from './landmarks/smuct.js';
import { iubatStudy, isIubatStudy, emitIubatStudy } from './iubat-study.js';
import {cityProfile,emitCityFacades,cityInsetWalls} from './city-building.js'
import {createUtilityLayer,emitUtilityDetail} from './utility-streets.js'
import {Mesh,makeFeatures,geometry,nearestFeature,swatch,findRoad} from './render-geometry.js';
import {program,loadPalette,opaqueColorPass} from './render-program.js';
import {buildPainterGrid,PAINTER_AERIAL_CENTER,PAINTER_ROAD_ANCHOR} from './painter-grid.js'
import {createGroundPlaceCompiler,emitPainterVoxels,PAINTER_TERRAIN_Y} from './painter-voxel-mesh.js'
import {createVoxelPainter,isGroundPlace,VOXEL_HEIGHT} from './painter-voxels.js'
import {makeVoxelPicker,makeVoxelOccluder,pickPainterLayers} from './painter-voxel-pick.js'
import {painterMotionBounds,rayBlockedByMotion} from './painter-voxel-motion.js'
import {emitPainterStreetFurniture} from './painter-street-furniture.js'
import {createPilotTraffic,emitTrafficActor} from './painter-street-traffic.js'
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),radians=Math.PI/180,tan=Math.tan(54*radians/2),pause=()=>new Promise(r=>setTimeout(r,0));
const LIGHTS={
 day:{fog:[.78,.83,.80],sun:[-.54,.76,.36],sunColor:[1,.98,.89],sky:'linear-gradient(#72a4bb,#bee1e2 56%,#e3d4b5 80%,#bdc0a2)',night:0,haze:.000083,shade:.17},
 gold:{fog:[.77,.70,.56],sun:[-.72,.56,.41],sunColor:[1.12,.91,.67],sky:'radial-gradient(ellipse at 18% 52%,#ffdfa0 0%,#f7c87f72 16%,transparent 47%),linear-gradient(#608caa,#b6b4a7 51%,#d9b889 75%,#c5be99)',night:0,haze:.000109,shade:.27},
 night:{fog:[.13,.19,.24],sun:[-.50,.77,.39],sunColor:[.51,.67,.90],sky:'linear-gradient(#0a142a,#253950 55%,#5b5156 82%)',night:1,haze:.00013,shade:0}
};
function surfaceGL(gl,mesh,can32,shadow=false){let out=[];if(!mesh.i.length)return out;
 function buffer(v,idx){const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);const count=v.length/11, stride=shadow?12:28,bytes=new ArrayBuffer(count*stride),floats=new Float32Array(bytes),signed=new Int8Array(bytes),u8=new Uint8Array(bytes),u16=new Uint16Array(bytes);for(let i=0,j=0;i<count;i++,j+=11){const n=i*stride,f=n>>2;floats[f]=v[j];floats[f+1]=v[j+1];floats[f+2]=v[j+2];if(shadow)continue;for(let k=0;k<3;k++)signed[n+12+k]=Math.round(clamp(v[j+3+k],-1,1)*127);u8[n+15]=v[j+6];floats[f+4]=v[j+7];floats[f+5]=v[j+8];u8[n+24]=v[j+9];u16[(n+26)>>1]=Math.round(clamp(v[j+10],0,1023)*64)}gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);const large=v.length/11>65535;const inds=large?new Uint32Array(idx):new Uint16Array(idx);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,inds,gl.STATIC_DRAW);out.push({vb,ib,count:idx.length,type:large?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,bytes:bytes.byteLength+inds.byteLength,shadow})}
 if(mesh.v.length/11<=65535||can32)buffer(mesh.v,mesh.i);else {let map=new Map,v=[],ind=[];for(let i=0;i<mesh.i.length;i+=3){if(map.size>65530){buffer(v,ind);map.clear();v=[];ind=[]}for(let j=0;j<3;j++){const k=mesh.i[i+j];if(!map.has(k)){map.set(k,map.size);v.push(...mesh.v.slice(k*11,k*11+11))}ind.push(map.get(k))}}if(ind.length)buffer(v,ind)}
 return out
}
function bbox(data){if(Array.isArray(data.bounds)&&data.bounds.length===4&&data.bounds.every(Number.isFinite))return data.bounds;let b=[Infinity,Infinity,-Infinity,-Infinity];for(const f of [...(data.roads||[]),...(data.buildings||[])])for(const q of f.pts||[]){b[0]=Math.min(b[0],q[0]);b[1]=Math.min(b[1],q[1]);b[2]=Math.max(b[2],q[0]);b[3]=Math.max(b[3],q[1])}if(!b.every(Number.isFinite))throw Error('Missing projected map extent');return b}
const clearSurface=(gl,g)=>{for(const q of g){gl.deleteBuffer(q.vb);gl.deleteBuffer(q.ib)}};
// Only the drawing pass follows a fitted lot. Keep source audits and the spatial index on the mapped feature.
export function emitRenderedFacades(model,o,options,emitBox,emit=emitCityFacades){
 // A moved or cut lot is not covered by the service-bay road check, so it keeps the plain facades.
 if(o.lotSetback)emit=emitCityFacades
 const shift=o.lotSetback?.offset
 if(shift)return emit(model,o,options,q=>emitBox({...q,x:q.x+shift[0],z:q.z+shift[1]}))
 const front=o.lotSetback?.fitFront?{...o,rr:o.lotSetback.rings,frontOwner:o}:o
 return emit(model,front,options,emitBox)
}
export async function createUttaraRenderer(canvas,options){
 const world=options.data||options.world;const gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance',depth:true,stencil:true});if(!gl||gl.getParameter(gl.STENCIL_BITS)<2)throw Error('WebGL is unavailable');
 const p=program(gl),{un,at}=p,can32=!!gl.getExtension('OES_element_index_uint'),tex=await loadPalette(gl,p,options.textures||world.textures||{base:'./textures/base.png',emission:'./textures/emission.png',attributes:'./textures/attributes.png'});
 const mod=await import('./modules.js').catch(()=>null),cityStyle=options.cityStyle!==false,profile=(f,c)=>cityProfile(f,c,cityStyle);
 const model=makeFeatures(world,profile,gameFootprintFor),bounds=bbox(world),[x0,n0,x1,n1]=bounds,cx=(x0+x1)/2,cn=(n0+n1)/2,span=Math.max(x1-x0,n1-n0,50);
 const realShops=options.streetEvidence?.byBuilding??new Map(), utilities=createUtilityLayer(options.streetEvidence,bounds);
 const servicePreview=cityStyle&&new URLSearchParams(globalThis.location?.search??'').get('service-bays')==='1'
 const emitCloseFacades=servicePreview?(await import('./service-bays.js')).emitServiceBayFacades:emitCityFacades
 const starterCells=cityStyle?buildPainterGrid(world,model):[]
 const ap=new URLSearchParams(globalThis.location?.search??'')
 const roadFrameRequested=ap.get('painter-area')==='sector3-road-frame'
 let roadFrame=null,seedPlan=null,framedCells=null
 if(cityStyle&&roadFrameRequested){
  const [{buildSector3Topology},{buildSector3Cells,alignSector3Footprints},{planSector3MapSeed}]=await Promise.all([
   import('./painter-sector3-topology.js'),import('./painter-sector3-cells.js'),import('./painter-sector3-seed.js')])
  roadFrame=buildSector3Topology(world)
  const widerCells=roadFrame?buildSector3Cells(model,roadFrame,starterCells):null
  if(widerCells?.cells.length){
   const eligibleCells=alignSector3Footprints(model,roadFrame,[...starterCells,...widerCells.cells],realShops)
   seedPlan=planSector3MapSeed(model,eligibleCells,realShops)
   framedCells=eligibleCells.filter(c=>!seedPlan.blockedCellIds.has(c.id)&&(c.mappedId==null||seedPlan.replacedIds.has(c.mappedId)))
  }
 }
 const mapDraft=!!framedCells?.length&&!!seedPlan.entries.length
 const facadeStreet=new URLSearchParams(globalThis.location?.search??'').get('facade')!=='legacy'
 const painterCells=mapDraft?framedCells:starterCells
 const streetProof=new URLSearchParams(globalThis.location?.search??'').get('voxel-proof')==='1'
 const road16Study=mapDraft&&(!streetProof||new URLSearchParams(globalThis.location?.search??'').get('road16-detail')!=='off')
 const road16Detail=road16Study?new Set(painterCells.filter(c=>['w167772873','w167772861','w167772865'].includes(c.mappedId)).map(c=>c.id)):undefined
 const painterHome=mapDraft?[(roadFrame.bounds[0]+roadFrame.bounds[2])*.5,(roadFrame.bounds[1]+roadFrame.bounds[3])*.5]:PAINTER_AERIAL_CENTER
 const painterDistance=mapDraft?Math.max(340,(roadFrame.bounds[3]-roadFrame.bounds[1])*.75):148
 const isInPaint=(o)=>{
  if(!painterCells.length||o.art?.photoPlaced||matchesSmuct(o.f)||isIubatStudy(o.f))return false
  if(o.b[0]>PAINTER_AERIAL_CENTER[0]+85||o.b[2]<PAINTER_AERIAL_CENTER[0]-85||o.b[1]>PAINTER_AERIAL_CENTER[1]+45||o.b[3]<PAINTER_AERIAL_CENTER[1]-45)return false
  return inPainter([o.cx,o.cn])||o.rr[0].some(inPainter)
 }
 let painterSurface,ghost,picker,painterSource,painterRanges=new Map(),preview=null,previewKey='',painterDirty=true,painterSurfaceDirty=false,painterMeshBuilds=0,painterEdit=false,painterMove=false
 const cellById=new Map(painterCells.map(c=>[c.id,c])),motions=new Map(),overlays=[]
 const inPainter=([x,z])=>painterCells.some(c=>{
  let inside=false
  for(let i=0,j=3;i<4;j=i++){const [ax,az]=c.corners[i],[bx,bz]=c.corners[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside}
  return inside
 })
 let storage
 try{storage=window.localStorage}catch{}
 const legacyStorageKey=mapDraft?'uttara-painter-sector3-road-frame-v1':'uttara-painter-m2'
 const previewRequested=mapDraft&&new URLSearchParams(location.search).get('structure-preview')==='1'
 let permits,structurePreview
 if(previewRequested){
  try{permits=await (await import('./painter-structure-preview.js')).startStructurePreview(painterCells,createVoxelPainter(painterCells,{seed:false}).revision);structurePreview='ready'}
  catch(e){console.error('C# preview unavailable',e);structurePreview='unavailable'}
 }
 const painter=createVoxelPainter(painterCells,{storage:painterCells.length&&(!roadFrameRequested||mapDraft)?storage:undefined,
  storageKey:legacyStorageKey+(previewRequested?'-structure-preview-v1':'-ground-v2'),
  legacyStorageKey:previewRequested?undefined:legacyStorageKey,
  readFallback:previewRequested?()=>storage.getItem(legacyStorageKey+'-ground-v2')??storage.getItem(legacyStorageKey):undefined,
  permits,readOnly:structurePreview==='unavailable',structurePreview,
  seed:mapDraft?seedPlan.entries:undefined,onChange:()=>{painterDirty=true;queueMicrotask(invalidate)}})
 const painterBounds=painterCells.length?[
  Math.min(...painterCells.flatMap(c=>c.corners.map(p=>p[0]))),Math.min(...painterCells.flatMap(c=>c.corners.map(p=>p[1]))),
  Math.max(...painterCells.flatMap(c=>c.corners.map(p=>p[0]))),Math.max(...painterCells.flatMap(c=>c.corners.map(p=>p[1])))
 ]:null;
 let insetBuilder=cityInsetWalls
 const pickWalls=new Map(),wallMargin=180
 if(cityStyle&&!roadFrameRequested&&ap.get('road-edge-lots')==='1'){
  try{
   const lots=await import('./lot-setback-preview.js')
   if(await lots.previewLotSetbacks(model,world,painterBounds))insetBuilder=lots.lotInsetWalls
  }
  catch(e){console.warn('Road-edge lot preview not loaded:',e.message)}
 }
 const replaced=new Set()
 if(painterCells.length)for(const g of model.groups)if(g.layer==='buildings')g.features=g.features.filter(o=>{if(!(mapDraft?seedPlan.replacedIds.has(o.id):isInPaint(o)))return true;replaced.add(o.id);return false})
 const gameWallSelections=new Map();
 const sourceInsetWalls=insetBuilder(model,realShops,cityStyle,r=>{if(r.basis===riversEdgeBasis||r.basis===sourceWallBasis)gameWallSelections.set(r.id,{mode:'modeled-facade-estimate'});else if(r.basis?.startsWith('game-only-'))gameWallSelections.set(r.id,{mode:'game-only-facade-estimate'})},true,true,options.streetEvidence)
 let insetWalls=sourceInsetWalls
 if(cityStyle&&!roadFrameRequested&&new URLSearchParams(globalThis.location?.search??'').get('small-insets')==='1'){
  const {makeSmallInsetPreview}=await import('./small-inset-preview.js')
  const inset=makeSmallInsetPreview(model,realShops,sourceInsetWalls,r=>gameWallSelections.set(r.id,{mode:'modeled-facade-estimate'}))
  // The insets are planned on mapped walls, so a moved or cut lot keeps the walls that match it.
  insetWalls=(mesh,o)=>o.lotSetback?sourceInsetWalls(mesh,o):inset(mesh,o)
 }

 const overrides=new Map(),byGroup=new Map(),surfaces=[],layers={roads:true,buildings:true,water:true,channels:true,land:true,props:true,shadows:true},stats={triangles:0,drawCalls:0,tiles:model.groups.length,gpuBytes:0,textureFiles:3};
 const inv=1/Math.sqrt(2);let mode='orbit',light='gold',x=cx,n=cn,heading=.18,pitch=.82,distance=span,streetPitch=.04,streetElevation=1.74,lens=tan,disposed=false,last=performance.now(),frame=0,viewDirty=true,selected=null;
 let eye=[0,0,0],fwd=[0,0,-1],right=[1,0,0],up=[0,1,0],aspect=1;
 const listeners=[],keys=new Set(),pointers=new Map();let pinch=null,drag=false,streetFrame=-1,viewportVisible=false;
 const streetMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
 const traffic=createPilotTraffic(model,painterCells)
 const streetSurfaces=[]
 const birdFlight=(actor,t)=>{
  const phase=t*.27+actor.phase,side=Math.cos(phase),along=Math.sin(phase)
  return {x:PAINTER_ROAD_ANCHOR[0]+.95*side-.49*along,n:PAINTER_ROAD_ANCHOR[1]+24*along,
   y:13.5+actor.height+.7*Math.sin(phase*2),yaw:Math.atan2(-.95*along-.49*side,24*side)}
 }
 let streetFrameProof=null,streetFurniture=null
 const streetLamps=new Float32Array(6).fill(1e6),unlitStreet=new Float32Array(6).fill(1e6)
 function add(el,ev,fn,opt){el.addEventListener(ev,fn,opt);listeners.push(()=>el.removeEventListener(ev,fn,opt))}
 function stage(mesh,layer,b,kind='main',key=''){const gpu=surfaceGL(gl,mesh,can32,kind==='shadow');if(!gpu.length)return null;const s={gpu,layer,b,kind,key};surfaces.push(s);for(const q of gpu){stats.triangles+=q.count/3;stats.gpuBytes+=q.bytes}return s}
 function retire(s){if(!s)return;const i=surfaces.indexOf(s);if(i>=0)surfaces.splice(i,1);for(const q of s.gpu){stats.triangles-=q.count/3;stats.gpuBytes-=q.bytes}clearSurface(gl,s.gpu)}
 const ground=new Mesh(),pad=Math.max(650,span*.1);ground.face([[[x0-pad,n0-pad],[x1+pad,n0-pad],[x1+pad,n1+pad],[x0-pad,n1+pad]]],PAINTER_TERRAIN_Y,swatch('ground'));stage(ground,'ground',[x0-pad,n0-pad,x1+pad,n1+pad]);
 if(mapDraft){
  const lots=new Mesh(),mat=swatch('light')
  for(const c of painterCells){
   if(c.mappedId)continue
   for(const i of [0,2]){
    const p=c.corners[i],a=c.corners[(i+1)%4],b=c.corners[(i+3)%4]
    const center=c.centroid,near=[p[0]+.07*(center[0]-p[0]),p[1]+.07*(center[1]-p[1])]
    for(const q of [a,b]){
     const line=[near[0]+.24*(q[0]-p[0]),near[1]+.24*(q[1]-p[1])]
     const inset=v=>[v[0]+.08*(center[0]-v[0]),v[1]+.08*(center[1]-v[1])]
     lots.face([[near,line,inset(line),inset(near)]],.13,mat)
    }
   }
  }
  const lotGuide=stage(lots,'buildings',painterBounds,'painter-overlay','painter-lot-guide')
  if(lotGuide)lotGuide.tint=[.31,.88,.73,.56]
 }
 const groundPatches=new Map(),compileGround=createGroundPlaceCompiler(painterCells)
 let buildingEntries=[],groundBuilds=0,buildingUploads=0,visibleGround=0
 const sameBuildings=(a,b)=>a.length===b.length&&a.every((v,i)=>v.cellId===b[i].cellId&&v.level===b[i].level&&v.swatch===b[i].swatch)
 function groundPatch(mesh,c){
  const ranges=[{cellId:c.id,level:0,face:'top',start:0,end:mesh.i.length}]
  const xs=c.corners.map(p=>p[0]),zs=c.corners.map(p=>p[1])
  const surface=stage(mesh,'buildings',[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],'painter-ground','painter-ground-'+c.id)
  groundBuilds++
  return {mesh,ranges,surface,pick:makeVoxelPicker(mesh,ranges,[c],{solidsOnly:true})}
 }
 const voxelKey=({cellId,level})=>JSON.stringify([cellId,level])
 const voxelY=level=>.2+VOXEL_HEIGHT*level
 function submesh(source,ranges){
  const v=[],i=[],map=new Map()
  for(const p of ranges)for(let j=p.start;j<p.end;j++){
   const k=source.i[j]
   if(!map.has(k)){map.set(k,v.length/11);v.push(...source.v.slice(k*11,k*11+11))}
   i.push(map.get(k))
  }
  return {v,i}
 }
 function buildPainter(){
  const dirty=painterDirty||!painterSource,restage=painterSurfaceDirty
  painterDirty=false;painterSurfaceDirty=false
  if(!painterBounds)return
  let changed=false
  if(dirty){
   const entries=painter.entries(),buildings=entries.filter(e=>!isGroundPlace(e.swatch))
   changed=!painterSource||!sameBuildings(buildings,buildingEntries)
   compileGround(entries,groundPatches,groundPatch,p=>retire(p.surface))
   if(changed){
    buildingEntries=buildings
    const mesh=new Mesh(),{parts,occluders=[]}=emitPainterVoxels(mesh,painterCells,buildings,{detail:!mapDraft,detailCells:road16Detail,widePalette:mapDraft,facadeStreet}),all=[...parts,...occluders]
    picker=makeVoxelPicker(mesh,all,painterCells,{blockers:true});painterSource=mesh;painterRanges=new Map();painterMeshBuilds++
    for(const p of all){if(p.cellId===undefined)continue;const k=voxelKey(p),arr=painterRanges.get(k)||[];arr.push(p);painterRanges.set(k,arr)}
   }
  }
  if(changed||restage){
   retire(painterSurface)
   const mesh=painterSource
   const hidden=new Uint8Array(mesh.i.length)
   for(const [key,fx] of motions){
    if(fx.remove)continue
    const ranges=painterRanges.get(key)
    if(!ranges?.length){retire(fx.surface);motions.delete(key);continue}
    if(changed||!fx.surface){
     retire(fx.surface)
     Object.assign(fx,painterMotionBounds(mesh,ranges,fx.base))
     fx.surface=stage(submesh(mesh,ranges),'buildings',painterBounds,'painter-motion','painter-'+key)
    }
    if(fx.surface){if(!Number.isFinite(fx.started))fx.started=performance.now();fx.surface.motion=fx;for(const p of ranges)hidden.fill(1,p.start,p.end)}
   }
   painterSurface=stage({v:mesh.v,i:motions.size?mesh.i.filter((_,i)=>!hidden[i]):mesh.i},'buildings',painterBounds,'main','sector3-painter')
   buildingUploads++
  }
  refreshPreview()
 }
 function refreshPreview(){
  retire(ghost);ghost=null
  for(const s of overlays)retire(s)
  overlays.length=0
  if(!painterEdit||!preview||!painterBounds)return
  const {hit,target,remove,brush}=preview
  if(hit.face!=='ground'&&(!isGroundPlace(brush)||target||remove)&&painterSource){
   const patch=hit.level===0?groundPatches.get(hit.cellId):null
   const ranges=(patch?.ranges??painterRanges.get(voxelKey(hit))??[]).filter(p=>p.face===hit.face&&(p.face!=='side'||p.edge===hit.edge))
   const s=stage(submesh(patch?.mesh??painterSource,ranges),'buildings',painterBounds,'painter-overlay','painter-face')
   if(s){s.tint=remove?[1,.30,.26,.51]:[.98,.80,.38,.43];overlays.push(s)}
  }
  const c=target&&cellById.get(target.cellId)
  if(c&&!remove){
   const mesh=new Mesh(),ring=c.corners.map(([x,z])=>[x+(c.centroid[0]-x)*.055,z+(c.centroid[1]-z)*.055]),lo=voxelY(target.level)+.035,hi=isGroundPlace(brush)?lo+.12:voxelY(target.level+1)-.035,mat=swatch('light')
   mesh.face([ring],hi,mat)
   for(let i=0;i<4;i++)mesh.wall(ring[i],ring[(i+1)%4],lo,hi,mat)
   ghost=stage(mesh,'buildings',painterBounds,'painter-overlay','painter-ghost')
   if(ghost)ghost.tint=brush==='green'?[.42,.95,.48,.65]:brush==='open'?[.93,.80,.61,.62]:[.45,.99,.83,.52]
   for(const [inner,outer,dy,tint,key] of [[.105,0,.015,[.045,.19,.17,.91],'outer'],[.070,.025,.027,[.72,1,.93,.96],'inner']]){
    const border=new Mesh(),make=(k,t)=>ring.map(([x,z])=>border.vert(x+(c.centroid[0]-x)*k,hi+dy,z+(c.centroid[1]-z)*k,0,1,0,mat,t,t,0,0)),a=make(outer,0),b=make(inner,1)
    for(let i=0;i<4;i++){const j=(i+1)%4;border.quad(a[i],a[j],b[j],b[i])}
    const line=stage(border,'buildings',painterBounds,'painter-overlay','painter-rim-'+(key==='outer'?'a-':'b-')+key)
    if(line){line.tint=tint;overlays.push(line)}
   }
  }
 }
 function painterAnimate(target,remove){
  if(!target||motions.size>=14||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return
  const key=voxelKey(target),old=motions.get(key)
  if(old)retire(old.surface)
  const c=cellById.get(target.cellId);if(!c)return
  const xs=c.corners.map(p=>p[0]),zs=c.corners.map(p=>-p[1]),y=voxelY(target.level)
  const fx={started:mapDraft&&!remove?Infinity:performance.now(),base:y,remove:!!remove,surface:null,lo:[Math.min(...xs),Math.max(.15,y-VOXEL_HEIGHT-.05),Math.min(...zs)],hi:[Math.max(...xs),y+VOXEL_HEIGHT+2.5,Math.max(...zs)]}
  if(remove){
   const range=painterRanges.get(key)
   if(!range?.length||!painterSource){motions.delete(key);return}
   Object.assign(fx,painterMotionBounds(painterSource,range,fx.base))
   fx.surface=stage(submesh(painterSource,range),'buildings',painterBounds,'painter-motion','painter-remove-'+key)
   if(!fx.surface){motions.delete(key);return}
   fx.surface.motion=fx
  }
  motions.set(key,fx);painterSurfaceDirty=true;invalidate()
 }
 function build(g){const old=byGroup.get(g);if(old)old.forEach(retire);const s=geometry(g,null,overrides,null,appendSmuct,insetWalls)
  if(mapDraft&&g.layer==='buildings'&&g.b[2]>=painterBounds[0]-wallMargin&&g.b[0]<=painterBounds[2]+wallMargin&&
   g.b[3]>=painterBounds[1]-wallMargin&&g.b[1]<=painterBounds[3]+wallMargin){
   const [l,d,h,u]=painterBounds
   pickWalls.set(g,makeVoxelOccluder(s.main,[l-wallMargin,-u-wallMargin,h+wallMargin,-d+wallMargin]))
  }
  const newG=[stage(s.main,g.layer,g.b,'main',g.tx+','+g.tz),stage(s.shadows,'shadows',g.b,'shadow',g.tx+','+g.tz)];byGroup.set(g,newG)}
 function makeProps(){if(!mod?.emitDetail)return;let clusters=new Map();
  const list=[...(world.props||[]),...(world.landmarks||[]),...(world.trees||[])];
  const allowed={street_lamp:'lamp',lamp:'lamp',tree:'tree',bus_stop:'bus-stop','bus-stop':'bus-stop',bench:'bench',railing:'railing',kerb:'curb',curb:'curb',median:'median'};
  for(const a of list){const k=allowed[a.kind||a.highway||a.natural||a.type];if(!k)continue;const px=Number(a.x??a.pt?.[0]),pz=Number(a.z??a.pt?.[1]);if(!Number.isFinite(px+pz))continue;const key=Math.floor(px/512)+','+Math.floor(pz/512),v=clusters.get(key)||{m:new Mesh(),b:[px,pz,px,pz]};mod.emitDetail(k,{...a,x:px,y:+a.y||0,z:pz,lod:1},box=>v.m.box(box));v.b=[Math.min(v.b[0],px),Math.min(v.b[1],pz),Math.max(v.b[2],px),Math.max(v.b[3],pz)];clusters.set(key,v)}
  for(const j of clusters.values())stage(j.m,'props',j.b)
  const study=model.registry.get('buildings:'+iubatStudy.id);
  if(study&&isIubatStudy(study.f)){
    const m=new Mesh();
    emitIubatStudy(study.f,q=>m.box(q));
    stage(m,'buildings',[study.b[0]-9,study.b[1]-9,study.b[2]+9,study.b[3]+9],'main','observed-iubat');
  }
 }
 let facadeMesh=null,facadeCell='',detailAnchor=null;
 function updateCloseDetail(){const enabled=layers.props&&layers.buildings;
  const showServiceBays=servicePreview&&!painterEdit;
  if(enabled&&detailAnchor?.showServiceBays===showServiceBays&&detailAnchor?.mode===mode&&Math.hypot(x-detailAnchor.x,n-detailAnchor.n)<44)return;
  const key=enabled?mode+','+Math.floor(x/35)+','+Math.floor(n/35)+','+showServiceBays:'-';if(key===facadeCell)return;facadeCell=key;retire(facadeMesh);facadeMesh=null;if(!enabled||!mod?.emitDetail){detailAnchor=null;return}
  const candidates=new Set(),inStreet=mode==='street',radius=inStreet?118:145,px0=(Math.floor(x/35)+.5)*35,pz0=(Math.floor(n/35)+.5)*35;
  detailAnchor={x:px0,n:pz0,mode,showServiceBays};
  for(let i=Math.floor((px0-radius)/512);i<=Math.floor((px0+radius)/512);i++)for(let j=Math.floor((pz0-radius)/512);j<=Math.floor((pz0+radius)/512);j++)for(const o of model.grid.get(i+','+j)||[])if(o.layer==='buildings'&&Math.hypot(o.cx-px0,o.cn-pz0)<radius)candidates.add(o);
  const m=new Mesh(),sorted=[...candidates].sort((a,b)=>(a.cx-px0)**2+(a.cn-pz0)**2-(b.cx-px0)**2-(b.cn-pz0)**2||(a.id<b.id?-1:a.id>b.id?1:0));
  let placed=0,attempts=0,serviceBays=0
  for(const o of sorted){
   if(replaced.has(o.id)||o.art?.photoPlaced||(!cityStyle&&o.art?.kind==='mapped-shell'&&!realShops.has(o.id)))continue
   if(++attempts>128||placed>=(inStreet?45:37))break
   const r=emitRenderedFacades(model,o,{context:cityStyle,shops:realShops.get(o.id),detailed:inStreet,serviceBays:showServiceBays&&serviceBays<4},q=>m.box(q),emitCloseFacades)
   if(r.serviceBays)serviceBays++
   else if(r.parts>0)placed++
  }
  emitUtilityDetail(utilities,{x:px0,z:pz0,radius,lod:inStreet?2:1},m);
  facadeMesh=stage(m,'props',[px0-radius-70,pz0-radius-70,px0+radius+70,pz0+radius+70])
 }
 if(painterCells.length){
  const furniture=new Mesh()
  const detail=emitPainterStreetFurniture(furniture,model,painterCells,mod?.emitDetail)
  for(const [i,[east,,north]] of (detail.lightPoints??[]).slice(0,3).entries()){
   streetLamps[2*i]=east;streetLamps[2*i+1]=-north
  }
  if(detail.bounds){
   const surface=stage(furniture,'props',detail.bounds,'street-static','road6-furniture')
   if(surface)streetFurniture={surface,props:{sidewalks:detail.sidewalks,trees:detail.trees,poles:detail.poles,lamps:detail.lamps,wires:detail.wires}}
  }
  if(traffic.bounds)for(const actor of traffic.actors){
   if(actor.kind==='walker'&&detail.sidewalks!==2)continue
   const mesh=new Mesh()
   emitTrafficActor(mesh,actor,swatch)
   const surface=stage(mesh,'props',traffic.bounds,'street-actor','road6-moving')
   if(surface){surface.actor=actor;streetSurfaces.push(surface)}
  }
  if(traffic.bounds)for(let i=0;i<3;i++){
   const bird=new Mesh(),mat=swatch('dark')
   const v=(x,y,n)=>bird.vert(x,y,n,0,1,0,mat,0,0,0,0)
   const chest=v(0,.035,.21),tail=v(0,0,-.23)
   for(const side of [-1,1]){
    const root=v(.08*side,.04,-.12),tip=v(.36*side,.09,-.02),front=v(.19*side,.035,.085)
    bird.i.push(chest,front,tip,chest,tip,root,chest,root,tail)
   }
   const surface=stage(bird,'props',traffic.bounds,'street-actor','road6-bird-'+i)
   if(surface){surface.actor={kind:'bird',phase:.25+i*.12,height:i*.67};streetSurfaces.push(surface)}
  }
 }
 if(typeof document.addEventListener==='function')add(document,'visibilitychange',()=>{if(!document.hidden)invalidate()})
 if(streetMotion?.addEventListener)add(streetMotion,'change',invalidate)
 const showStreet=()=>viewportVisible&&layers.props&&!painterEdit&&(mode==='street'||distance<200)&&
  Math.hypot(x-PAINTER_ROAD_ANCHOR[0],n-PAINTER_ROAD_ANCHOR[1])<140
 let t=performance.now();for(const g of model.groups){build(g);if(performance.now()-t>18){await pause();t=performance.now()}}makeProps();
 canvas.style.cssText+=';display:block;width:100%;height:100%;outline:0;touch-action:none;cursor:grab';canvas.tabIndex=0;canvas.setAttribute('aria-label','3D Uttara map. Drag to look, scroll to zoom. Arrow keys or WASD to move.');
 function getPose(){return {x,z:n,north:n,heading:((heading/radians)%360+360)%360,distance,mode,lighting:light}}
 function invalidate(){viewDirty=true;if(!frame&&!disposed)frame=requestAnimationFrame(render)}
 function camera(){lens=mode==='street'?Math.tan(31*radians):tan;let elev=mode==='street'?streetPitch:-pitch;const sh=Math.sin(heading),ch=Math.cos(heading),se=Math.sin(elev),ce=Math.cos(elev);
 fwd=[sh*ce,se,-ch*ce];right=[ch,0,sh];up=[-sh*se,ce,ch*se];eye=mode==='street'?[x,streetElevation,-n]:[x-fwd[0]*distance,5-fwd[1]*distance,-n-fwd[2]*distance];}
 function move(forward,side,amount){const s=Math.sin(heading),c=Math.cos(heading);x=clamp(x+(s*forward+c*side)*amount,x0-pad,x1+pad);n=clamp(n+(c*forward-s*side)*amount,n0-pad,n1+pad);if(mode==='street'){const cur=streetElevation-1.74,q=findRoad(model,x,n,{radius:24,elevation:cur,renderedPavement:true});const target=1.74+(q&&q.dist<q.width*.5+1.4?q.y:0);streetElevation+=clamp(target-streetElevation,-Math.max(.15,amount*.18),Math.max(.15,amount*.18))}}
 function resize(){const client=canvas.getBoundingClientRect();viewportVisible=client.width>0&&client.height>0;const dpr=Math.min(window.devicePixelRatio||1,1.65,2300/Math.max(client.width,client.height,1));const w=Math.max(1,Math.round(client.width*dpr)),h=Math.max(1,Math.round(client.height*dpr));if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}aspect=w/h;invalidate()}
 const renderable=(s)=>{if(s.key==='painter-lot-guide'&&!painterEdit)return false;if(s.layer==='channels'&&!layers.water)return false;if(!layers[s.layer]&&s.layer!=='ground'&&!(painterEdit&&(s.key==='sector3-painter'||s.kind.startsWith('painter-'))))return false;if(s.layer==='shadows'&&(!layers.buildings||light==='night'))return false;if(s.kind==='shadow'&&mode==='orbit'&&distance>span*1.5)return false;if(s.kind==='street-actor'&&!s.streetPose)return false;const b=s.b,dx=(b[0]+b[2])*.5-eye[0],dz=-(b[1]+b[3])*.5-eye[2],dy=48-eye[1];const r=Math.hypot(b[2]-b[0],b[3]-b[1])*.5+190,z=dx*fwd[0]+dy*fwd[1]+dz*fwd[2];if(z+r<0)return false;if(mode==='street'&&z-r>2300)return false;return Math.abs(dx*right[0]+dz*right[2])<Math.max(0,z)*lens*aspect+r*1.7&&Math.abs(dx*up[0]+dy*up[1]+dz*up[2])<Math.max(0,z)*lens+r*1.7};
 function render(now){frame=0;if(disposed||gl.isContextLost())return;for(const [k,fx] of motions)if(now-fx.started>=180){retire(fx.surface);motions.delete(k);if(!fx.remove)painterSurfaceDirty=true}if(painterDirty||painterSurfaceDirty)buildPainter();const dt=clamp((now-last)/1000,0,.05);last=now;const fw=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0),sd=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
 if(fw||sd){move(fw,sd,dt*(mode==='street'?(keys.has('shift')?13:4.8):Math.max(12,distance*.52))*(fw&&sd?inv:1));viewDirty=true}
 const trafficVisible=streetSurfaces.length>0&&showStreet()
 const trafficMoving=trafficVisible&&!document.hidden&&streetMotion?.matches===false
 const nextStreetFrame=trafficVisible?(trafficMoving?Math.floor(now*.03):0):-1
 if(nextStreetFrame!==streetFrame){streetFrame=nextStreetFrame;viewDirty=true}
 if(!viewDirty){if(trafficMoving)frame=requestAnimationFrame(render);return}
 for(const surface of streetSurfaces)surface.streetPose=trafficVisible?(surface.actor.kind==='bird'?birdFlight(surface.actor,streetFrame/30):traffic.pose(surface.actor,streetFrame/30)):null
 viewDirty=false;camera();updateCloseDetail();const l=LIGHTS[light];canvas.style.background=l.sky;
 gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.stencilMask(255);gl.clearStencil(0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);gl.useProgram(p.p);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
 const near=mode==='street'?.16:Math.max(.2,distance*.02),far=mode==='street'?4000:Math.max(span*2.7,near+distance*3),A=(far+near)/(far-near),B=-2*far*near/(far-near);
 gl.uniform3f(un.StreetOffset,0,0,0);gl.uniform2f(un.StreetTurn,1,0);
 const lamp=layers.props?streetLamps:unlitStreet
 gl.uniform4f(un.StreetLampAB,lamp[0],lamp[1],lamp[2],lamp[3]);gl.uniform2f(un.StreetLampC,lamp[4],lamp[5]);
 gl.uniform4fv(un.Frustum,[1/lens/aspect,1/lens,A,B]);for(const [k,v] of [['Eye',eye],['Right',right],['Up',up],['Forward',fwd],['Fog',l.fog],['Sun',l.sun],['SunColor',l.sunColor]])gl.uniform3fv(un[k],v);gl.uniform1f(un.Night,l.night);gl.uniform1f(un.Shade,l.shade);gl.uniform1f(un.Haze,l.haze);
 stats.drawCalls=0;const priority={props:0,buildings:1,roads:2,water:3,channels:4,land:5,ground:6,shadows:7},visible=surfaces.filter(renderable).sort((a,b)=>priority[a.layer]-priority[b.layer]||(a.key<b.key?-1:a.key>b.key?1:0));
 if(streetProof)visibleGround=visible.reduce((n,s)=>n+(s.kind==='painter-ground'),0)
 if(streetProof)streetFrameProof={
  props:streetFurniture&&visible.includes(streetFurniture.surface)?streetFurniture.props:null,
  actors:visible.filter(s=>s.streetPose).map(({actor,streetPose:{x,n}})=>({kind:actor.kind,x,n})),
  reduced:!!streetMotion?.matches
 }
 for(const pass of [0,1,2]){gl.uniform1f(un.DepthPass,pass===0?1:0);
 if(pass===0){gl.colorMask(false,false,false,false);gl.depthMask(true);gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.STENCIL_TEST)}
 if(pass===1)opaqueColorPass(gl)
 if(pass===2){gl.disable(gl.POLYGON_OFFSET_FILL);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.stencilMask(2);gl.stencilFunc(gl.NOTEQUAL,2,2);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE)}
 for(const s of visible)if((s.kind==='shadow')===(pass===2)&&s.kind!=='painter-overlay')drawSurface(s,now)}
 gl.disable(gl.STENCIL_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-4)
 gl.uniform1f(un.DepthPass,0)
 for(const s of visible)if(s.kind==='painter-overlay')drawSurface(s,now)
 gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.BLEND);gl.depthMask(true);gl.stencilMask(255);options.onView?.(getPose());if(fw||sd||motions.size)invalidate();else if(trafficMoving&&!frame&&!disposed)frame=requestAnimationFrame(render)}
 function drawSurface(s,now){
  const fx=s.motion,f=fx?clamp((now-fx.started)/180,0,1):1
  const scale=fx?(fx.remove?Math.max(.015,(1-f)**2):1-.42*(1-f)**3):1
  gl.uniform2f(un.PainterTransform,fx?.base??0,scale)
  gl.uniform4fv(un.PainterTint,s.tint??(mapDraft&&fx&&!fx.remove?[.97,.73,.34,-(1-f)*.43]:[0,0,0,0]))
  const actor=s.streetPose
  if(actor){gl.uniform3f(un.StreetOffset,actor.x,actor.y,-actor.n);gl.uniform2f(un.StreetTurn,Math.cos(actor.yaw),Math.sin(actor.yaw))}
  for(const q of s.gpu){gl.bindBuffer(gl.ARRAY_BUFFER,q.vb);for(const [name,size,offset,type,norm,def] of [['Position',3,0,gl.FLOAT,false,0],['Normal',3,12,gl.BYTE,true,0],['Mat',1,15,gl.UNSIGNED_BYTE,false,0],['Local',2,16,gl.FLOAT,false,0],['Kind',1,24,gl.UNSIGNED_BYTE,false,8],['Misc',1,26,gl.UNSIGNED_SHORT,false,0]]){const loc=at[name];if(loc<0)continue;if(q.shadow&&name!=='Position'){gl.disableVertexAttribArray(loc);gl.vertexAttrib1f(loc,def)}else{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,type,norm,q.shadow?12:28,offset)}}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,q.ib);gl.drawElements(gl.TRIANGLES,q.count,q.type,0);stats.drawCalls++}
  if(actor){gl.uniform3f(un.StreetOffset,0,0,0);gl.uniform2f(un.StreetTurn,1,0)}
 }
 function viewRay(e){camera();const box=canvas.getBoundingClientRect(),sx=((e.clientX-box.left)/box.width*2-1)*lens*aspect,sy=(1-(e.clientY-box.top)/box.height*2)*lens;return fwd.map((v,i)=>v+sx*right[i]+sy*up[i])}
 function groundPoint(e){const ray=viewRay(e);if(ray[1]>=-.001)return null;const t=-eye[1]/ray[1];return [eye[0]+ray[0]*t,-eye[2]-ray[2]*t,t,ray]}
 function pick(e){const q=groundPoint(e);if(!q)return null;const target=nearestFeature(model,q[0],q[1],clamp(q[2]*.009,5,70),mode==='street');return target&&!replaced.has(target.id)?target:null}
 function reset(){mode='orbit';x=cx;n=cn;heading=.15;pitch=.98;const side=(x1-x0)/Math.max(.55,aspect),deep=(n1-n0)*.94;distance=clamp(Math.max(side,deep)/(2*tan)*1.20,35,span*3.8);invalidate()}
 function streetStart(tx,tn,laneHeading=heading){const q=findRoad(model,tx,tn,{paved:true,radius:135,renderedPavement:true})||findRoad(model,tx,tn,{paved:true,radius:430,renderedPavement:true});if(q){
  let direction=Math.cos(laneHeading-q.heading)>=0?1:-1;const flow=q.road.f.oneway;if(['yes','true','1',1,true].includes(flow))direction=1;if(flow==='-1'||flow===-1)direction=-1;
  const next=q.heading+(direction<0?Math.PI:0),side=Math.min(.18*q.width,1.5),px=q.x-Math.cos(next)*side,pz=q.z+Math.sin(next)*side;
  if(nearestFeature(model,px,pz,1,true)?.layer!=='buildings'){x=px;n=pz}else{x=q.x;n=q.z}heading=next;streetElevation=1.74+q.y;
 }else{x=tx;n=tn;streetElevation=1.74}mode='street';streetPitch=.045;invalidate()}
 function focus(tx,tz,o={}){if(!Number.isFinite(tx+tz))return;if(typeof o==='number')o={distance:o};if(o.street||mode==='street'){if(o.walkway){x=tx;n=tz;streetElevation=1.85;mode='street';streetPitch=-.105;invalidate()}else streetStart(tx,tz,o.laneHeading);if(Number.isFinite(o.streetPitch))streetPitch=clamp(o.streetPitch,-1.1,1.15);if(Array.isArray(o.lookAt)&&o.lookAt.length===2&&o.lookAt.every(Number.isFinite))heading=Math.atan2(o.lookAt[0]-x,o.lookAt[1]-n)}else{x=tx;n=tz;distance=clamp(o.distance||310,10,span*4);pitch=clamp(o.pitch??.66,.12,1.52);if(Number.isFinite(o.heading))heading=o.heading;invalidate()}}
 function zoom(f){if(mode==='street')move(1,0,clamp(-Math.log(f)*12,-10,10));else distance=clamp(distance*f,9,span*4);invalidate()}
 add(canvas,'contextmenu',e=>e.preventDefault());
 add(canvas,'pointerdown',e=>{if(painterEdit&&!painterMove&&!(e.button===1||e.button===0&&e.shiftKey&&!e.altKey))return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,btn:e.button,shift:e.shiftKey});if(pointers.size===1)drag=false;if(pointers.size===2){const a=[...pointers.values()];pinch={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};drag=true}canvas.style.cursor='grabbing'});
 add(canvas,'pointermove',e=>{const a=pointers.get(e.pointerId);if(!a)return;const dx=e.clientX-a.x,dy=e.clientY-a.y;a.x=e.clientX;a.y=e.clientY;if(Math.hypot(a.x-a.ox,a.y-a.oy)>4)drag=true;if(pointers.size===2&&pinch){const q=[...pointers.values()],d=Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y),px=(q[0].x+q[1].x)/2,py=(q[0].y+q[1].y)/2;if(d>5&&pinch.d>5)zoom(pinch.d/d);move(py-pinch.y,-(px-pinch.x),mode==='street'?.05:distance*.0015);pinch={d,x:px,y:py}}
 else if(pointers.size===1){if(a.btn===1||a.btn===2||a.shift)move(dy,-dx,mode==='street'?.04:distance*.00135);else{heading+=(mode==='street'?1:-1)*dx*.0055;if(mode==='street')streetPitch=clamp(streetPitch-dy*.0045,-1.1,1.15);else pitch=clamp(pitch+dy*.006,.12,1.52)}}invalidate()});
 function upPointer(e){const a=pointers.get(e.pointerId);if(!a)return;if(!drag&&e.type==='pointerup'&&a.btn!==2&&!painterEdit){selected=pick(e);if(selected)options.onSelect?.(selected.source??selected.f,selected.gameFootprintEstimate??selected.lotSetback??selected.pavementPreview??selected.inventoryPavement??gameWallSelections.get(selected.id)??null)}pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;canvas.style.cursor='grab';invalidate()}
 add(canvas,'pointerup',upPointer);add(canvas,'pointercancel',upPointer);add(canvas,'wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.0014,-.65,.65)))},{passive:false});
 add(window,'keydown',e=>{if(painterEdit||e.target?.matches?.('input,textarea,select,button')||e.altKey||e.ctrlKey||e.metaKey||!canvas.offsetParent)return;const k=e.key.toLowerCase();if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','+','-','='].includes(k))return;e.preventDefault();if(k==='+'||k==='=')zoom(.8);else if(k==='-')zoom(1.25);else keys.add(k);invalidate()});add(window,'keyup',e=>keys.delete(e.key.toLowerCase()));add(window,'blur',()=>keys.clear());add(canvas,'webglcontextlost',e=>{e.preventDefault();options.onError?.('Graphics context lost. Reload the 3D view or use the street atlas.')});
 const ro=new ResizeObserver(resize);ro.observe(canvas);resize();reset();
 const result={focus,street:streetStart,overview:reset,reset,resize,getPose,getView:getPose,stats,
  painter,canvas,painterCells,painterCenter:painterHome,painterDistance,painterScope:mapDraft?'sector3-road-frame':'starter',painterMappedBuildings:mapDraft?seedPlan.coverage.replaced:0,painterRoad:PAINTER_ROAD_ANCHOR,
  setPainterEdit(value){painterEdit=!!value;painterMove=false;keys.clear();if(painterEdit){mode='orbit';focus(...painterHome,{distance:mapDraft?painterDistance:145,pitch:.88});canvas.style.cursor='crosshair'}else{preview=null;previewKey='';refreshPreview();canvas.style.cursor='grab';invalidate()}},
  setPainterNavigation(value){painterMove=!!value;if(painterMove)result.setPainterPreview(null,null,false);canvas.style.cursor=painterMove?'grab':'crosshair'},
  painterAt(e){
   const ray=viewRay(e),hit=pickPainterLayers(picker,groundPatches,eye,ray)
   if(!hit)return null
   if(mapDraft&&layers.buildings)for(const blocks of pickWalls.values())if(blocks(eye,ray,hit.t))return null
   if(!motions.size)return hit
   for(const fx of motions.values())if(rayBlockedByMotion(eye,ray,fx,hit.t))return null
   return hit
  },
  setPainterPreview(hit,target,remove=false,brush){
   const tag=hit?[hit.cellId,hit.level,hit.face,hit.edge,target?.cellId,target?.level,!!remove,brush].join('|'):''
   if(tag===previewKey)return
   previewKey=tag;preview=hit?{hit,target,remove:!!remove,brush}:null;refreshPreview();invalidate()
  },
  painterAnimate,isPainterAnimating:()=>motions.size>0,clearPainterAnimations(){if(!motions.size)return;for(const fx of motions.values())retire(fx.surface);motions.clear();painterSurfaceDirty=true;invalidate()},redrawPainter(){painterDirty=true;invalidate()},
  setMode(v){if(v==='street'&&mode!=='street')streetStart(x,n);else if(v==='orbit'&&mode!=='orbit'){mode='orbit';distance=260;pitch=.67;invalidate()}},
  setLayer(k,v){if(k in layers)layers[k]=!!v;invalidate()},setLighting(k){if(k==='sunset')k='gold';if(k in LIGHTS){light=k;invalidate()}},
  select(id){selected=model.registry.get(String(id));if(selected)options.onSelect?.(selected.source??selected.f,selected.gameFootprintEstimate??selected.lotSetback??selected.pavementPreview??selected.inventoryPavement??gameWallSelections.get(selected.id)??null);return selected?.f},
  setSurface(id,value){return result.setSurfaces({[id]:value})>0},
  setSurfaces(values){const dirty=new Set;let count=0;for(const [raw,val] of Object.entries(values||{})){const id=String(raw);if(!['mud','asphalt','concrete',undefined,null,''].includes(val))continue;const a=model.registry.get('roads:'+id);if(!a)continue;count++;if(val===(overrides.get(id)??null))continue;if(val)overrides.set(id,val);else overrides.delete(id);dirty.add(a)}if(dirty.size)for(const g of model.groups)if(g.layer==='roads'&&g.features.some(f=>dirty.has(f)))build(g);if(dirty.size)invalidate();return count},
  dispose(){disposed=true;cancelAnimationFrame(frame);ro.disconnect();listeners.forEach(f=>f());surfaces.forEach(s=>clearSurface(gl,s.gpu));tex.forEach(t=>gl.deleteTexture(t));gl.deleteProgram(p.p)}};
 if(globalThis.window&&streetProof&&painterCells.length)window.__voxelProof=Object.freeze({
  streetLife(){return structuredClone(streetFrameProof)},
  mapAuto(){return mapDraft?{scope:'sector3-road-frame',faces:roadFrame.faces.length,editableBlocks:new Set(painterCells.map(c=>c.blockId)).size,
   cells:painterCells.length,seedVoxels:seedPlan.entries.length,replaced:seedPlan.replacedIds.size,coverage:{...seedPlan.coverage}}:null},
  snapshot(){return structuredClone({cells:painterCells,voxels:painter.entries(),preview,animation:motions.size>0,meshBuilds:painterMeshBuilds,groundBuilds,buildingUploads,visibleGround,pose:getPose()})},
  pick(clientX,clientY){const hit=result.painterAt({clientX,clientY});return hit?{...hit,neighborId:hit.face==='side'?painter.neighbor(hit.cellId,hit.edge)?.id??null:null}:null},
  project([x,y,n]){camera();const d=[x-eye[0],y-eye[1],-n-eye[2]],dot=u=>d.reduce((v,q,i)=>v+q*u[i],0),depth=dot(fwd),box=canvas.getBoundingClientRect();if(depth<=0)return null;return {x:box.left+box.width*(.5+.5*dot(right)/(depth*lens*aspect)),y:box.top+box.height*(.5-.5*dot(up)/(depth*lens)),depth}}
 })
 return result
}
export async function mount(container,world,options={}){const owned=container.tagName!=='CANVAS',canvas=owned?document.createElement('canvas'):container;if(owned)container.append(canvas);try{const result=await createUttaraRenderer(canvas,{...options,data:world});if(owned){const dispose=result.dispose;result.dispose=()=>{dispose();canvas.remove()}}return result}catch(e){if(owned)canvas.remove();throw e}}
