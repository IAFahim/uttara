import {program,loadPalette} from '../render-program.js'
import {sector18CommunityStudy} from '../landmarks/sector18-community.js'

const normal=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const xyz=([x,y,z])=>[x,y,-z]
export async function buildCommunityStudy(canvas,{reverse=false,textures}={}){
  const m=sector18CommunityStudy(),tri=[]
  for(let j=0;j<m.i.length;j+=3)tri.push(m.i.slice(j,j+3))
  const vertices=new Float32Array(m.v),indices=new Uint16Array((reverse?tri.reverse():tri).flat())
  const gl=canvas.getContext('webgl'),p=program(gl),{at,un}=p
  await loadPalette(gl,p,textures)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  for(const [k,n,off] of [['Position',3,0],['Normal',3,3],['Mat',1,6],['Local',2,7],['Kind',1,9],['Misc',1,10]]){
    if(at[k]<0)continue
    gl.enableVertexAttribArray(at[k]);gl.vertexAttribPointer(at[k],n,gl.FLOAT,false,44,off*4)
  }
  let pose=null
  function draw(v){
    const eye=xyz(v.eye),target=xyz(v.target),f=normal(target.map((x,i)=>x-eye[i])),r=normal(cross(f,[0,1,0])),up=cross(r,f)
    const w=canvas.width,h=canvas.height,near=Math.max(1,Math.hypot(...target.map((x,i)=>x-eye[i]))-55),far=260
    gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    for(const [key,val] of Object.entries({Eye:eye,Forward:f,Right:r,Up:up,Fog:[.82,.84,.83],Sun:[-.63,.57,-.53],SunColor:[1.03,1,.96]}))gl.uniform3fv(un[key],val)
    gl.uniform4fv(un.Frustum,[v.focal*h/w,v.focal,(far+near)/(far-near),-2*far*near/(far-near)])
    gl.uniform1f(un.Night,0);gl.uniform1f(un.Haze,.00005);gl.uniform1f(un.Shade,0);gl.uniform1f(un.DepthPass,0)
    gl.drawElements(gl.TRIANGLES,m.i.length,gl.UNSIGNED_SHORT,0)
    pose={x:v.eye[0],y:v.eye[1],z:v.eye[2],heading:Math.atan2(f[0],-f[2])*180/Math.PI}
  }
  return {draw,getPose:()=>pose,stats:{triangles:m.i.length/3,drawCalls:1}}
}
