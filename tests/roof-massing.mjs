import assert from 'node:assert/strict'
import {Mesh} from '../site/render-geometry.js'
import {innerParapet,civicMassing,renderParapet} from '../site/roof-massing.js'
const f={type:'yes',heightSource:'type-estimate'},p=[[0,0],[10,0],[10,6],[0,6]]
assert.equal(civicMassing(f,60,false),false)
assert.equal(civicMassing(f,60,true),true)
for(const q of [{...f,name:'Known site'},{...f,type:'warehouse'},{...f,heightSource:'height'},{...f,heightReview:{}}])
 assert.equal(civicMassing(q,60,true),false)
assert.equal(civicMassing({type:'apartments'},60,true),true)
for(const r of [p,[...p].reverse(),[...p.slice(1),p[0]]]){
 const v=innerParapet(r)
 assert.ok(v)
 for(const [x,z] of v.inner)assert.ok(x>=.12499&&x<=9.87501&&z>=.12499&&z<=5.87501)
 const m=new Mesh();assert.ok(renderParapet(m,r,0,12,{wall:0,roof:1,trim:2},13,3))
 assert.ok(m.v.every(Number.isFinite))
 for(let i=1;i<m.v.length;i+=11)assert.ok(m.v[i]>=0&&m.v[i]<=12)
 assert.equal(m.i.length%3,0)
}
for(const r of [[[0,0],[2,0],[2,.1],[0,.1]],[[0,0],[5,5],[5,0],[0,5]],[[0,0],[3,0],[3,1],[1,1],[1,3],[0,3]]])assert.equal(innerParapet(r),null)
console.log('PASS finite massing, in-footprint parapets, preserved source height and negative geometry.')
