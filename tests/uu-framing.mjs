import assert from 'node:assert/strict'
import { makeUniversity,featuredViews } from '../site/uu-study/model.js'
import { camera } from '../site/uu-study/scene.js'
const dot=(a,b)=>a.reduce((t,x,j)=>t+x*b[j],0)
const parts=makeUniversity()
for(const [name,pose] of Object.entries(featuredViews))for(const [w,h] of [[280,760],[360,640],[512,512],[864,624],[1280,720]]){
  const c=camera(pose,w,h)
  for(const p of parts)for(let i=0;i<p.vertices.length;i+=10){
    const d=p.vertices.slice(i,i+3).map((x,j)=>x-c.eye[j])
    const depth=dot(d,c.front)
    assert.ok(depth>c.near&&depth<c.far)
    assert.ok(Math.abs(dot(d,c.side)*c.scale[0]/depth)<.97,name+' '+w+'x'+h+' clipped '+p.id)
    assert.ok(Math.abs(dot(d,c.up)*c.scale[1]/depth)<.97,name+' '+w+'x'+h+' clipped '+p.id)
  }
}
for(const dist of [59,155])for(const [w,h] of [[280,760],[1560,620]])for(const pitch of [-.16,1.18])for(let k=0;k<8;k++){
  const c=camera({dist,yaw:k*Math.PI/4,pitch},w,h)
  for(const p of parts)for(let i=0;i<p.vertices.length;i+=10){
    const depth=dot(p.vertices.slice(i,i+3).map((x,j)=>x-c.eye[j]),c.front)
    assert.ok(c.near<depth&&depth<c.far,'asset outside camera-tracking depth range')
  }
}
console.log('PASS both campus presets fit five phone, square, and landscape aspect ratios.')
