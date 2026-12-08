import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,geometry} from '../site/render-geometry.js'
import {roundStreetPath} from '../site/road-junctions.js'
const mk=(id,pts,opt)=>({id,osmId:id,pts,width:6,highway:'residential',layer:0,startNode:null,endNode:null,...opt})
const at=(m,id)=>m.registry.get('roads:'+id)
const n=33,A=mk('A',[[0,0],[20,0]],{startNode:n}),B=mk('B',[[0,20],[0,0]],{endNode:n})
const corners=m=>m.groups.filter(g=>g.layer==='roads').flatMap(g=>g.features.flatMap(o=>o.streetCorners||[]))
const build=(roads,extra={})=>makeFeatures({roads,...extra})
const right=build([A,B]);assert.equal(corners(right).length,4)
const reversed=build([B,A].map(r=>({...r,pts:[...r.pts].reverse(),startNode:r.endNode,endNode:r.startNode})))
for(const id of ['A','B'])assert.deepEqual(at(right,id).streetCorners,at(reversed,id).streetCorners)
for(const bad of [{endNode:null},{endNode:44},{endNode:n,layer:1,bridge:true},{endNode:n,layer:-1,tunnel:true},{endNode:n,pts:[[2,20],[2,0]]},{endNode:n,highway:'footway'}])assert.equal(corners(build([A,{...B,...bad}])).length,0)
const crossing=build([mk('x',[[-10,0],[10,0]],{}),mk('z',[[0,-10],[0,10]],{})])
assert.equal(corners(crossing).length,0)
const footprint={id:'fixed',pts:[[-4,-4],[8,-4],[8,8],[-4,8]],height:5}
assert.equal(corners(build([A,B],{buildings:[footprint]})).length,0)
const path=[[0,0],[10,0],[20,2.5],[30,6.1],[40,8]],orig=JSON.stringify(path)
let pathCount=0,total=0,seed=93811
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const dseg=(p,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v)));return Math.hypot(p[0]-a[0]-u*t,p[1]-a[1]-v*t)}
const toLine=(p,line)=>Math.min(...line.slice(1).map((b,j)=>dseg(p,line[j],b)))
for(let i=0;i<1000;i++){
 const sign=i%2?1:-1,x=7+rnd()*90,y=(.5+rnd()*30)*sign,w=2+rnd()*12,src=[[0,0],[x,0],[x+8+rnd()*70,y],[x+100,y*1.5]],dst=roundStreetPath(src,w),rev=roundStreetPath([...src].reverse(),w).reverse()
 assert.deepEqual(dst[0],src[0]);assert.deepEqual(dst.at(-1),src.at(-1));assert.equal(dst.length,rev.length)
 for(let j=0;j<dst.length;j++){assert.ok(Math.hypot(dst[j][0]-rev[j][0],dst[j][1]-rev[j][1])<1e-8);assert.ok(toLine(dst[j],src)<=.401);total++}
 for(const p of src)assert.ok(toLine(p,dst)<=.401)
 if(dst!==src)pathCount++
}
assert.ok(pathCount>600);assert.equal(JSON.stringify(path),orig)
const hairpin=[[0,0],[10,0],[.1,.001]],line=[[0,0],[9,0],[20,0]],duplicate=[[0,0],[0,0],[1,0]]
assert.equal(roundStreetPath(hairpin,6),hairpin);assert.equal(roundStreetPath(line,6),line);assert.equal(roundStreetPath(duplicate,6),duplicate)
for(const f of [{bridge:true,layer:1},{tunnel:true,layer:-1},{highway:'steps'}])assert.equal(at(build([mk('p',path,f)]),'p').streetPath,undefined)
const w=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url))),dataBefore=JSON.stringify(w.roads),m=makeFeatures(w)
const roads=m.groups.filter(g=>g.layer==='roads').flatMap(g=>g.features)
assert.equal(JSON.stringify(w.roads),dataBefore)
let touched=0,pads=0,maxSourceDrift=0,maxRenderDrift=0;for(const o of roads){if(o.streetPath){assert.deepEqual(o.streetPath[0],o.f.pts[0]);assert.deepEqual(o.streetPath.at(-1),o.f.pts.at(-1));for(const p of o.f.pts)maxSourceDrift=Math.max(maxSourceDrift,toLine(p,o.streetPath));for(const p of o.streetPath)maxRenderDrift=Math.max(maxRenderDrift,toLine(p,o.f.pts));touched++}pads+=o.streetCorners?.length||0;if(o.f.bridge||o.f.tunnel||o.f.layer){assert.equal(o.streetPath,undefined);assert.equal(o.streetCorners,undefined)}}
assert.ok(touched>2000&&pads>4000);assert.ok(maxSourceDrift<=.400001&&maxRenderDrift<=.400001)
if(process.argv[2]==='--triangles'){
 const tris=[],pads=[]
 for(const o of roads){if(o.f.bridge||o.f.tunnel||o.f.layer)continue
  if(o.streetCorners)for(const r of o.streetCorners)pads.push([o.id,r])
  const bare={...o,streetCorners:undefined},mesh=geometry({features:[bare]},null,new Map,null).main
  for(let j=0;j<mesh.i.length;j+=3)tris.push([o.id,mesh.i.slice(j,j+3).map(k=>[mesh.v[k*11],-mesh.v[k*11+2]])])
 }
 process.stdout.write(JSON.stringify({tris,pads}))
}else console.log(JSON.stringify({controlPaths:1000,smoothedControls:pathCount,controlSamples:total,sourceRoads:roads.length,smoothedSourcePieces:touched,maxSourceDrift,maxRenderDrift,roadEdgeHalfFillets:pads,taggedRoundabouts:w.roads.filter(r=>r.junction==='roundabout').length}))
