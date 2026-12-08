import {cityProfile} from '../../site/city-building.js'
import {makeFeatures,geometry,Mesh,swatch} from '../../site/render-geometry.js'
import {sector18EastPlan,sector18EastWalls} from '../../site/architecture-sector18-east.js'
import {program,loadPalette} from '../../site/render-program.js'

const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)}, xyz=([x,y,z])=>[x,y,-z]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const angles=[
 [[-2279,6,-1042],[-2274,4.5,-1005],1.22],
 [[-2226,16,-1042],[-2267,4,-1001],1.65],
 [[-2300,35,-1041],[-2273,4,-991],1.6],
 [[-2307,5,-1026],[-2276,4.5,-1005],1.5]
]
export async function createUttaraRenderer(canvas,{data:world,streetEvidence}){
 const model=makeFeatures(world,cityProfile),o=model.registry.get('w988076682'),r=model.registry.get('w1049527248:12848270000:9644990443')
 const flags=process.env.SECTOR18_EAST_TRIANGLES, context=flags!=='evidence-only', shops=streetEvidence?.byBuilding.get(o.id)
 const plan=sector18EastPlan(model,o,{context,priorParts:0,shops})
 if(context!==!!plan)throw new Error('Sector 18 east production attachment guard changed')
 const building=geometry({features:[o]},[],new Map,undefined,undefined,m=>flags==='baseline'?m:sector18EastWalls(m,plan)).main
 const road=geometry({features:[r]},[],new Map).main
 const mesh=new Mesh()
 mesh.face([[[-2362,-1092],[-2148,-1092],[-2148,-875],[-2362,-875]]],-.08,swatch('ground'))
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
 return {focus(x,z,opt){if(opt.street)chosen=x> -2274?1:0;draw(angles[chosen+(opt.street?0:2)])},
  getPose:()=>pose,setMode(){},stats:{triangles:mesh.i.length/3,drawCalls:1}}
}
