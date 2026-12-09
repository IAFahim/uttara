import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const load=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const world=load('world'),evidence=load('street-evidence'),probe=fileURLToPath(new URL('./renderer-capture.mjs',import.meta.url))
const rgba=bytes=>({w:2,h:1,raw:Buffer.from(bytes).toString('base64')})
const pixels={'base.png':rgba([160,160,160,255,255,255,240,255]),'emission.png':rgba([0,0,0,255,100,100,100,255]),'attributes.png':rgba([0,30,0,255,0,30,0,255])}
for(const aim of [[-630,-384],[-665,-445]]){
 const [x,z]=aim,[l,d,r,u]=[x-240,z-240,x+240,z+240],bounds=[l,d,r,u]
 const inside=([a,b])=>l<=a&&a<=r&&d<=b&&b<=u
 const intersects=f=>{
  if(!f.pts?.length)return inside(f.center??[f.x??x,f.z??z])
  const xs=f.pts.map(p=>p[0]),zs=f.pts.map(p=>p[1])
  return Math.min(...xs)<=r&&Math.max(...xs)>=l&&Math.min(...zs)<=u&&Math.max(...zs)>=d
 }
 const local={...world,bounds}
 for(const k of ['roads','buildings','water','green','waterways','props','landmarks','trees'])if(world[k])local[k]=world[k].filter(intersects)
 const ids=new Set(local.buildings.map(f=>f.id))
 const street={...evidence,shops:evidence.shops.filter(s=>inside(s.center)&&(!s.buildingId||ids.has(s.buildingId))),poles:evidence.poles.filter(s=>inside(s.pt)),lines:evidence.lines.filter(s=>s.pts.every(inside)),junctions:evidence.junctions.filter(s=>(s.pts??[s.center]).every(inside))}
 const run=spawnSync(process.execPath,[probe],{encoding:'utf8',input:JSON.stringify({world:local,evidence:street,aim,focus:aim,pixels,size:[640,380],poseProbe:{zoomThreshold:true}}),timeout:25_000})
 assert.equal(run.status,0,run.error?.message??run.stderr)
 const {views}=JSON.parse(run.stdout)
 assert.deepEqual(views.map(v=>v.pose.distance),[419.999,419.999,420.001,419.999])
 assert(views[0].rebuild,'The fixture must actually allocate close-detail geometry.')
 assert(views[0].drawCalls>0&&views[0].triangles>0&&views[0].gpuBytes>0)
 for(const v of views.slice(1)){
  assert.equal(v.rebuild,false,'Zoom alone must not replace the close-detail buffers.')
  for(const k of ['triangles','drawCalls','gpuBytes'])assert.equal(v[k],views[0][k],k)
 }
}
console.log('PASS: close-detail mesh and its memory stay stable across the old zoom boundary.')
