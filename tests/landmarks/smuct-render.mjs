import {Mesh} from '../../site/render-geometry.js'
import {program,loadPalette} from '../../site/render-program.js'
import {matchesSmuct,appendSmuct,appendSmuctStudyContext,smuctPoint} from '../../site/landmarks/smuct.js'

export async function createUttaraRenderer(canvas,{data}){
  const m=new Mesh(),f=data.buildings.find(matchesSmuct)
  if(!appendSmuct(m,f))throw Error('No exact mapped footprint in scene')
  appendSmuctStudyContext(m)
  for(const k of ["pointerdown","pointermove","pointercancel"])canvas.addEventListener(k,()=>{})
  const gl=canvas.getContext('webgl'),p=program(gl),{at,un}=p
  await loadPalette(gl,p,{base:'textures/base.png',emission:'textures/emission.png',attributes:'textures/attributes.png'})
  const vertices=new Float32Array(m.v),indices=new Uint16Array(m.i)
  if(vertices.length/11>=65536)throw Error('Unexpected landmark index width')
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  for(const [k,n,off] of [['Position',3,0],['Normal',3,3],['Mat',1,6],['Local',2,7],['Kind',1,9],['Misc',1,10]]){gl.enableVertexAttribArray(at[k]);gl.vertexAttribPointer(at[k],n,gl.FLOAT,false,44,off*4)}
  const point=([s,t,h])=>{const [x,n]=smuctPoint(s,t);return [x,h,-n]},unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  let pose={}
  const draw=(eye,target,focal)=>{
    eye=point(eye);target=point(target);const f=unit(target.map((y,i)=>y-eye[i])),r=unit(cross(f,[0,1,0])),up=cross(r,f),w=canvas.width,h=canvas.height
    gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    for(const [k,v] of Object.entries({Eye:eye,Forward:f,Right:r,Up:up,Fog:[.78,.83,.85],Sun:[.76,.64,.05],SunColor:[1,.99,.93]}))gl.uniform3fv(un[k],v)
    gl.uniform4fv(un.Frustum,[focal*h/w,focal,1.0017,-.2402]);gl.uniform1f(un.Night,0);gl.uniform1f(un.Haze,.0005);gl.uniform1f(un.Shade,0);gl.uniform1f(un.DepthPass,0)
    gl.drawElements(gl.TRIANGLES,m.i.length,gl.UNSIGNED_SHORT,0)
    pose={x:eye[0],y:eye[1],z:-eye[2],heading:Math.atan2(f[0],-f[2])*180/Math.PI}
  }
  return {focus(x,y,opt){
    if(process.env.SMUCT_CAPTURE==='close'){
      if(opt.street)draw([83.3,-8.1,2.1],[47.3,-2.8,8.2],2.12)
      else draw([75,-25,2.3],[45.8,-.45,8.25],2.12)
    }else if(opt.street)draw([75.5,-36.8,2.1],[29.5,-.4,15.5],1.92)
    else draw([76.8,34.5,2.3],[29.5,.4,15.5],1.92)
  },getPose:()=>pose,setMode(){},stats:{triangles:m.i.length/3,drawCalls:1}}
}
