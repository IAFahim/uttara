import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeFeatures,polygonArea,geometry} from '../site/render-geometry.js'
import {cityInsetWalls,cityProfile,emitCityFacades} from '../site/city-building.js'
import {gameFootprintFor} from '../site/game-footprints.js'
import {indexStreetEvidence} from '../site/street-evidence.js'
const data=p=>JSON.parse(readFileSync(new URL('../site/data/'+p+'.json',import.meta.url)))
const w=data('world'),a=data('block-audit'),e=indexStreetEvidence(data('street-evidence'),w),b=a.tiles.find(t=>t.tile.join(',')==='3,-1').bounds
const source=makeFeatures(w,cityProfile),game=makeFeatures(w,cityProfile,gameFootprintFor)
function clip(p,i,v,s){
 const q=[]
 for(let j=0,k=p.length-1;j<p.length;k=j++){
  const a=p[k],b=p[j],x=(a[i]-v)*s,y=(b[i]-v)*s
  if((x>=0)!==(y>=0)){const t=x/(x-y),r=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];r[i]=v;q.push(r)}
  if(y>=0)q.push(b)
 }
 return q
}
const area=o=>o.rr.reduce((n,r,i)=>n+(i?-1:1)*Math.abs(polygonArea(clip(clip(clip(clip(r,0,b[0],1),0,b[2],-1),1,b[1],1),1,b[3],-1))),0)
const raw=source.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features).filter(o=>o.b[0]<=b[2]&&o.b[2]>=b[0]&&o.b[1]<=b[3]&&o.b[3]>=b[1]&&area(o)>1e-7)
assert.equal(raw.length,222)
const chosen=new Set(raw.map(o=>o.id)),rSource=[],rGame=[]
const old=cityInsetWalls(source,e.byBuilding,true,r=>rSource.push(r))
const next=cityInsetWalls(game,e.byBuilding,true,r=>rGame.push(r),true,true,e)
let before=0,after=0
const changed=[]
for(const rawBuilding of raw){
 const o=game.registry.get('buildings:'+rawBuilding.id)
 assert.ok(o&&area(o)>1e-7,rawBuilding.id+' lost source tile coverage')
 const prev=emitCityFacades(source,rawBuilding,{context:true,detailed:true,shops:e.byBuilding.get(o.id)},()=>{}).parts
 const curr=emitCityFacades(game,o,{context:true,detailed:true,shops:e.byBuilding.get(o.id)},()=>{}).parts
 rSource.length=0
 rGame.length=0
 geometry({features:[rawBuilding]},null,new Map(),null,null,old)
 geometry({features:[o]},null,new Map(),null,null,next)
 const was=Boolean(prev||rSource.length||rawBuilding.art.photoPlaced),now=Boolean(curr||rGame.length||o.art.photoPlaced)
 before+=Number(was)
 after+=Number(now)
 assert.ok(now,o.id+' missing actual rendered facade')
 if(!was&&now){assert.ok(rGame.some(r=>r.id===o.id&&r.mode==='style-estimate'),o.id);changed.push(o.id)}
}
const newMembership=game.groups.filter(g=>g.layer==='buildings').flatMap(g=>g.features).filter(o=>o.b[0]<=b[2]&&o.b[2]>=b[0]&&o.b[1]<=b[3]&&o.b[3]>=b[1]&&area(o)>1e-7)
assert.deepEqual(new Set(newMembership.map(o=>o.id)),chosen)
assert.equal(before,206)
assert.equal(after,222)
assert.equal(changed.length,16)
assert.ok(changed.includes('w502283581'))
console.log('Verified [3,-1] actual labeled game façades: 222/222; source 206/222; same mapped membership.')
