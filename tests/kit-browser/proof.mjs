import {createUttaraRenderer} from '/site/renderer.js'
import {road10LotFor} from '/site/road10-lots.js'
import {indexStreetEvidence} from '/site/street-evidence.js'

const fail=why=>{throw Error(why)}
const require=(ok,why)=>{if(!ok)fail(why)}
const fetchJSON=async url=>{const r=await fetch(url);require(r.ok,'GET '+url+' '+r.status);return await r.json()}
const aim=[-1451.85,-2795.55], anchor={x:-1439.5,z:-2797.343588417787,heading:278.26328401320575}
const [world, evidence]=await Promise.all(['/world.json','/evidence.json'].map(fetchJSON))
const source=world.buildings.find(x=>x.id==='w904367954')
const lot=road10LotFor(source,world.metadata.regionalInputSha256)
require(lot&&JSON.stringify(lot.result)!==JSON.stringify(source.pts),'Missing target plot replacement')
const streetEvidence=indexStreetEvidence(evidence,world)
require(streetEvidence,'Invalid pinned street evidence')
const stable=(a,b,d=1e-8)=>Math.abs(a-b)<d
let canvas,controller,pending,error
const origin=()=>canvas.getBoundingClientRect()
const wait=(action)=>new Promise((resolve,reject)=>{
 require(controller,'Renderer not initialized')
 require(!error,error)
 require(!pending,'Another capture is active')
 const timer=setTimeout(()=>{pending=null;reject(Error('Missing V3 draw callback after 12 s'))},12000)
 pending={resolve,reject,timer}
 try{action()}catch(e){clearTimeout(timer);pending=null;reject(e)}
})
function appeared(pose){
 if(!pending)return
 const {resolve,reject,timer}=pending
 clearTimeout(timer)
 pending=null
 try{
  require(!error,error)
  const gl=canvas.getContext('webgl'),w=canvas.width,h=canvas.height
  require(gl&&!gl.isContextLost()&&gl.getParameter(gl.STENCIL_BITS)>=2,'Unavailable real WebGL/stencil')
  require(w===864&&h===486,'Unexpected canvas size '+w+'x'+h)
  require(controller.stats.drawCalls>0&&controller.stats.triangles>0&&controller.stats.gpuBytes>0,'Renderer drew no geometry')
  const rgba=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
  const eye=Array.from(gl.getUniform(gl.getParameter(gl.CURRENT_PROGRAM),gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM),'uEye')))
  require(gl.getError()===gl.NO_ERROR,'WebGL render/readback error')
  let covered=0
  const colors=new Set()
  for(let i=0;i<rgba.length;i+=4){if(!rgba[i+3])continue;covered++;if(colors.size<=50)colors.add((rgba[i]<<16)|(rgba[i+1]<<8)|rgba[i+2])}
  require(covered>w*h*.15&&colors.size>50,'Blank or uniform WebGL frame')
  const result={pose,eye,coverage:covered/(w*h),stats:{...controller.stats},version:gl.getParameter(gl.VERSION),renderer:gl.getParameter(gl.RENDERER)}
  crypto.subtle.digest('SHA-256',rgba).then(d=>resolve({...result,rgbaSHA256:[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('')}),reject)
 }catch(e){reject(e)}
}
async function start(active){
 controller?.dispose()
 canvas?.remove()
 error=null
 canvas=document.body.appendChild(document.createElement('canvas'))
 const realCapture=canvas.setPointerCapture.bind(canvas)
 canvas.setPointerCapture=id=>{if(id!==701)realCapture(id)}
 controller=await createUttaraRenderer(canvas,{
  data:world,streetEvidence,road10Prototype:active,onView:appeared,onError:reason=>{error=reason},
  textures:Object.fromEntries(['base','emission','attributes'].map(k=>[k,'/site/textures/'+k+'.png']))
 })
 const selected=controller.select('buildings:'+source.id)
 require(selected&&JSON.stringify(selected.pts)===JSON.stringify(active?lot.result:source.pts),'Target footprint did not select expected '+(active?'kit':'source'))
}
function drag(button,dx,dy){
 const {left,top}=origin(), init={pointerId:701,pointerType:'mouse',button,clientX:left+400,clientY:top+225}
 const moved={...init,clientX:init.clientX+dx,clientY:init.clientY+dy}
 for(const [name,props] of [['pointerdown',init],['pointermove',moved],['pointercancel',moved]]){
  const event=new PointerEvent(name,props)
  Object.defineProperties(event,{clientX:{value:props.clientX},clientY:{value:props.clientY}})
  canvas.dispatchEvent(event)
 }
}
function street(){
 controller.reset()
 controller.setLighting('gold')
 controller.focus(anchor.x,anchor.z,{street:true})
 let p=controller.getPose(),h=p.heading*Math.PI/180,ex=anchor.x-p.x,ez=anchor.z-p.z
 if(Math.hypot(ex,ez)>1e-10)drag(2,-(ex*Math.cos(h)-ez*Math.sin(h))/.04,(ex*Math.sin(h)+ez*Math.cos(h))/.04)
 p=controller.getPose()
 const look=anchor.heading*Math.PI/180-p.heading*Math.PI/180
 drag(0,Math.atan2(Math.sin(look),Math.cos(look))/.0055,0)
}
async function stage(kind,dist){
 let result
 if(kind==='street')result=await wait(street)
 else if(kind==='repeat')result=await wait(()=>controller.setLighting('gold'))
 else if(kind==='orbit')result=await wait(()=>{controller.setMode('orbit');controller.focus(...aim,{distance:dist})})
 else fail('Unknown stage')
 const {pose:p,eye}=result
 if(kind==='street')require(p.mode==='street'&&p.lighting==='gold'&&['x','z','heading'].every(k=>stable(p[k],anchor[k]))&&stable(eye[1],1.85,1e-5),'Pinned street camera drift: '+JSON.stringify(result))
 if(kind==='orbit')require(p.mode==='orbit'&&p.lighting==='gold'&&stable(p.x,aim[0])&&stable(p.z,aim[1])&&stable(p.distance,dist)&&stable(p.heading,anchor.heading),'Pinned orbit camera drift')
 return result
}
window.proof={start,stage}
