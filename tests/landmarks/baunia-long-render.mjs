import {cityProfile} from '../../site/city-building.js'
import {makeFeatures,geometry,Mesh,swatch} from '../../site/render-geometry.js'
import {planBauniaLongFacade,bauniaLongWalls} from '../../site/architecture-baunia-long.js'
import {program,loadPalette} from '../../site/render-program.js'

const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)}, xyz=([x,y,z])=>[x,y,-z]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const angles=[
 [[247,4.1,-527],[288,4.75,-532],3.53],
 [[268,5.4,-547],[289,4.65,-529],2.4],
 [[252,31,-574],[310,3.5,-532],2.32],
 [[271,7.9,-516],[292,4.9,-533],2.19]
]
export async function createUttaraRenderer(canvas,{data:world}){
 const model=makeFeatures(world,cityProfile),o=model.registry.get('w1127330897'),r=model.registry.get('w498147126:4896302819:4896302776')
 const plan=planBauniaLongFacade(model,o,{context:true,priorParts:0})
 if(!plan)throw new Error('Baunia reference guard changed')
 const flags=process.env.BAUNIA_TRIANGLES
 const building=geometry({features:[o]},[],new Map,undefined,undefined,m=>flags==='baseline'?m:bauniaLongWalls(m,plan)).main
 const road=geometry({features:[r]},[],new Map).main
 const mesh=new Mesh()
 mesh.face([[[211,-617],[430,-617],[430,-475],[211,-475]]],-.08,swatch('ground'))
 for(const m of [road,building]){
  const offset=mesh.v.length/11
  mesh.v.push(...m.v);mesh.i.push(...m.i.map(i=>offset+i))
 }
 const tri=[]
 for(let i=0;i<mesh.i.length;i+=3)tri.push(mesh.i.slice(i,i+3))
 const gl=canvas.getContext('webgl'),p=program(gl),{at,un}=p
 await loadPalette(gl,p,{base:'textures/base.png',emission:'textures/emission.png',attributes:'textures/attributes.png'})
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.v),gl.STATIC_DRAW)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array((flags==='reverse'?tri.reverse():tri).flat()),gl.STATIC_DRAW)
 for(const [k,n,off] of [['Position',3,0],['Normal',3,3],['Mat',1,6],['Local',2,7],['Kind',1,9],['Misc',1,10]]){
  if(at[k]<0)continue
  gl.enableVertexAttribArray(at[k]);gl.vertexAttribPointer(at[k],n,gl.FLOAT,false,44,off*4)
 }
 for(const e of ['pointerdown','pointermove','pointercancel'])canvas.addEventListener(e,()=>{})
 let pose=null
 function draw([v,q,focal]){
  const eye=xyz(v),aim=xyz(q),f=unit(aim.map((x,i)=>x-eye[i])),right=unit(cross(f,[0,1,0])),up=cross(right,f)
  const w=canvas.width,h=canvas.height,near=2,far=200
  gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  for(const [key,val] of Object.entries({Eye:eye,Forward:f,Right:right,Up:up,Fog:[.82,.84,.83],Sun:[-.63,.57,-.53],SunColor:[1.03,1,.96]}))gl.uniform3fv(un[key],val)
  gl.uniform4fv(un.Frustum,[focal*h/w,focal,(far+near)/(far-near),-2*far*near/(far-near)])
  gl.uniform1f(un.Night,0);gl.uniform1f(un.Haze,.00005);gl.uniform1f(un.Shade,0);gl.uniform1f(un.DepthPass,0)
  gl.drawElements(gl.TRIANGLES,mesh.i.length,gl.UNSIGNED_SHORT,0)
  pose={x:v[0],y:v[1],z:v[2],heading:Math.atan2(f[0],-f[2])*180/Math.PI}
 }
 let chosen=0
 return {focus(x,z,opt){if(opt.street)chosen=x>285?1:0;draw(angles[chosen+(opt.street?0:2)])},
  getPose:()=>pose,setMode(){},stats:{triangles:mesh.i.length/3,drawCalls:1}}
}
