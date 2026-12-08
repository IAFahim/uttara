import {makeTropical,featuredViews} from './model.js'
import {vertex,fragment,camera} from './scene.js'
const canvas=document.querySelector('canvas'),status=document.querySelector('[role=status]')
const gl=canvas.getContext('webgl',{alpha:true,antialias:true})
const view={...featuredViews.street}
function shader(type,source){const id=gl.createShader(type);gl.shaderSource(id,source);gl.compileShader(id);if(!gl.getShaderParameter(id,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(id));return id}
async function start(){
 if(!gl)throw Error('WebGL is unavailable on this device.')
 const prog=gl.createProgram()
 gl.attachShader(prog,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(prog)
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.useProgram(prog);const u=k=>gl.getUniformLocation(prog,'u'+k)
 const textures=await Promise.all(['base','emission','attributes'].map(async k=>{const im=new Image();im.src='../textures/'+k+'.png';await im.decode();return im}))
 textures.forEach((im,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.uniform1i(u(['Base','Emission','Attributes'][i]),i)})
 const vertices=new Float32Array(makeTropical().flatMap(p=>p.vertices))
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
 for(const [name,size,off] of [['Position',3,0],['Normal',3,3],['UV',2,6],['Surface',2,8]]){const i=gl.getAttribLocation(prog,'a'+name);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,off*4)}
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0)
 const draw=()=>{const s=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(canvas.clientWidth*s)),h=Math.max(1,Math.round(canvas.clientHeight*s))
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
 const c=camera(view,w,h);for(const k of ['eye','front','side','up'])gl.uniform3fv(u(k[0].toUpperCase()+k.slice(1)),c[k]);gl.uniform2fv(u('Scale'),c.scale);gl.uniform2fv(u('Clip'),c.clip)
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,vertices.length/10)}
 const limit=(x,min,max)=>Math.max(min,Math.min(max,x))
 let drag=null
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY]})
 canvas.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag[0])return;view.yaw=limit(view.yaw-(e.clientX-drag[1])*.007,-1.12,1.12);view.pitch=limit(view.pitch+(e.clientY-drag[2])*.006,-.38,.54);drag=[e.pointerId,e.clientX,e.clientY];draw()})
 for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,()=>drag=null)
 canvas.addEventListener('wheel',e=>{e.preventDefault();view.dist=limit(view.dist*Math.exp(limit(e.deltaY*.001,-.4,.4)),19,56);draw()},{passive:false})
 for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{Object.assign(view,featuredViews[b.dataset.view]);draw()}
 canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')view.yaw=limit(view.yaw-.12,-1.12,1.12);if(e.key==='ArrowRight')view.yaw=limit(view.yaw+.12,-1.12,1.12);if(e.key==='ArrowUp')view.pitch=limit(view.pitch+.08,-.38,.54);if(e.key==='ArrowDown')view.pitch=limit(view.pitch-.08,-.38,.54);if(e.key==='+')view.dist=limit(view.dist-5,19,56);if(e.key==='-')view.dist=limit(view.dist+5,19,56);draw()})
 new ResizeObserver(draw).observe(canvas);draw();status.textContent='Drag to inspect the frontage · scroll to zoom'
}
start().catch(e=>{status.textContent=e.message})
