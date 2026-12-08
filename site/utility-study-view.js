import {makeUtilityStudy} from './utility-study.js'
import {program,loadPalette} from './render-program.js'
const canvas=document.querySelector('canvas'),wire=document.querySelector('#wires')
async function start(){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true})
  if(!gl)throw Error('WebGL unavailable. The main map still works without this asset preview.')
  const p=program(gl),{un,at}=p
  await loadPalette(gl,p,{base:'./textures/base.png',emission:'./textures/emission.png',attributes:'./textures/attributes.png'})
  const vb=gl.createBuffer(),ib=gl.createBuffer();let count=0,yaw=-.24,elevation=.13,distance=19.0,target=[-3.5,3.05,-2.0]
  function geometry(){const {mesh}=makeUtilityStudy(wire.checked)
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.v),gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(mesh.i),gl.STATIC_DRAW);count=mesh.i.length
    for(const [name,n,o] of [['Position',3,0],['Normal',3,3],['Mat',1,6],['Local',2,7],['Kind',1,9],['Misc',1,10]])if(at[name]>=0){gl.enableVertexAttribArray(at[name]);gl.vertexAttribPointer(at[name],n,gl.FLOAT,false,44,o*4)}
  }
  function draw(){
    const rect=canvas.getBoundingClientRect(),r=Math.min(2,window.devicePixelRatio||1),w=Math.max(1,Math.round(rect.width*r)),h=Math.max(1,Math.round(rect.height*r))
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const sn=Math.sin(yaw),cs=Math.cos(yaw),sp=Math.sin(elevation),cp=Math.cos(elevation),f=[sn*cp,-sp,-cs*cp],eye=target.map((x,i)=>x-f[i]*distance)
    gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.clearColor(.67,.77,.80,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const uni=(k,v)=>gl.uniform3fv(un[k],v)
    uni('Eye',eye);uni('Forward',f);uni('Right',[cs,0,sn]);uni('Up',[sn*sp,cp,-cs*sp]);uni('Fog',[.78,.83,.80]);uni('Sun',[-.54,.76,.36]);uni('SunColor',[1,.98,.89])
    gl.uniform4fv(un.Frustum,[1.74*h/w,1.74,1.0017,-.2402]);gl.uniform1f(un.Night,0);gl.uniform1f(un.Haze,.001);gl.uniform1f(un.Shade,0);gl.uniform1f(un.DepthPass,0)
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0)
  }
  const set=(a,b,c,d)=>{yaw=a;elevation=b;distance=c;target=d;draw()}
  document.querySelector('#street').onclick=()=>set(-.24,-.08,19,[-3.5,3.05,-2])
  document.querySelector('#overview').onclick=()=>set(-.59,.55,49,[0,1.85,0])
  let active
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);active=[e.clientX,e.clientY,e.pointerId]}
  canvas.onpointermove=e=>{if(active?.[2]!==e.pointerId)return;yaw+=(e.clientX-active[0])*.007;elevation=Math.min(1.15,Math.max(-.08,elevation+(e.clientY-active[1])*.006));active=[e.clientX,e.clientY,e.pointerId];draw()}
  canvas.onpointerup=canvas.onpointercancel=()=>{active=null}
  wire.onchange=()=>{geometry();draw();document.querySelector('#status').textContent=wire.checked?'Three illustrative posts, two overhead traces. The map is unchanged.':'Three illustrative posts, overhead traces hidden. The map is unchanged.'}
  geometry();new ResizeObserver(draw).observe(canvas);document.querySelector('#street').click()
}
start().catch(e=>{document.querySelector('#failure').textContent=String(e.message||e)})
