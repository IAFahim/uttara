import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {makeTower,samples,storeys,featuredViews} from '../site/landmark-study/model.js'
import {camera} from '../site/landmark-study/scene.js'
const first=makeTower(),again=makeTower()
assert.deepEqual(first,again)
assert.deepEqual([storeys.aboveGround,storeys.basementsExcluded],[14,3])
assert.equal(new Set(first.map(x=>x.id)).size,first.length)
const all=[], palette=new Set(Object.values(samples).map(([x,y])=>((x+.5)/128)+','+((y+.5)/128)))
for(const p of first){
 const v=p.vertices
 assert.ok(v.length>0&&v.length%30===0&&v.every(Number.isFinite))
 for(let i=0;i<v.length;i+=10){const n=v.slice(i+3,i+6);assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(palette.has(v.slice(i+6,i+8).join(',')));all.push(v.slice(i,i+3))}
 for(let i=0;i<v.length;i+=30){const a=v.slice(i,i+3),b=v.slice(i+10,i+13),c=v.slice(i+20,i+23),B=b.map((x,j)=>x-a[j]),C=c.map((x,j)=>x-a[j]);assert.ok(Math.hypot(B[1]*C[2]-B[2]*C[1],B[2]*C[0]-B[0]*C[2],B[0]*C[1]-B[1]*C[0])>1e-8,p.id+' degenerate triangle')}
}
const ys=id=>first.find(x=>x.id===id).vertices.filter((x,i)=>i%10===1)
assert.ok(Math.max(...ys('02-shopping-terrace'))<16)
assert.ok(Math.max(...ys('09-red-play-terrace-flourish'))>16&&Math.max(...ys('09-red-play-terrace-flourish'))<17)
assert.ok(Math.min(...ys('07-open-deck-and-parapet'))>43)
assert.ok(Math.max(...ys('08-observed-service-courts'))<47)
const service=first.find(p=>p.id==='08-observed-service-courts').vertices
assert.ok(Math.max(...service.filter((v,i)=>i%10===2))<-7.5)
const glass=first.find(p=>p.id==='03-front-curtain').vertices,mid=[],cap=[]
for(let i=0;i<glass.length;i+=10){if(glass[i+1]>18&&glass[i+1]<26)mid.push(glass[i+2]);if(glass[i+1]>42)cap.push(glass[i+2])}
assert.ok(Math.min(...mid)>Math.max(...cap)+2)
for(const view of Object.values(featuredViews))for(const [w,h] of [[640,640],[1280,720],[360,600]]){
 const c=camera(view,w,h);for(const p of all){const d=p.map((x,j)=>x-c.eye[j]),dot=v=>d.reduce((s,x,i)=>s+x*v[i],0),depth=dot(c.front);
 assert.ok(depth>.32);assert.ok(Math.abs(dot(c.side)*c.scale[0]/depth)<.995&&Math.abs(dot(c.up)*c.scale[1]/depth)<.995,JSON.stringify(view)+' cropped')}
}
const pngs={base:'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',emission:'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',attributes:'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'}
for(const [key,h] of Object.entries(pngs))assert.equal(createHash('sha256').update(readFileSync(new URL('../site/textures/'+key+'.png',import.meta.url))).digest('hex'),h)
console.log('PASS landmark: '+first.length+' detachable components, '+all.length/3+' nondegenerate triangles; three aspect ratios × three views; lower terrace, open deck, bowed front, unchanged source PNGs.')
