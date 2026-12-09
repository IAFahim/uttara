import assert from 'node:assert/strict'
import test from 'node:test'
import {makeFeatures} from '../site/render-geometry.js'
import {planSector3MapSeed} from '../site/painter-sector3-seed.js'

const rect=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]
const cell=(id,x,z)=>({id,corners:rect(x,z,8,8)})
const building=(n,x,z,attrs={})=>({id:'w'+n,osmId:'w'+n,type:'residential',height:9.3,levels:3,heightSource:'levels-estimate',pts:rect(x,z,8,8),...attrs})
const plan=(buildings,cells)=>planSector3MapSeed(makeFeatures({buildings}),cells)

test('cell fit and source level tag produce a deterministic aggregate, independent of input order',()=>{
 const sites=[building(1,0,0),building(2,16,0,{type:'shop',height:3.2,levels:1,heightSource:'height'})],cells=[cell('left',0,0),cell('right',16,0),cell('empty',32,0)]
 const r=plan(sites,cells)
 assert.deepEqual(r,plan([...sites].reverse(),[...cells].reverse()))
 assert.deepEqual([...r.replacedIds],['w1','w2'])
 assert.deepEqual(r.entries,[
  {cellId:'left',level:0,swatch:'residence'},{cellId:'left',level:1,swatch:'residence'},
  {cellId:'left',level:2,swatch:'residence'},{cellId:'right',level:0,swatch:'shop'}
 ])
 assert.deepEqual(r.sources.map(x=>x.heightSource),['levels','height'])
 assert.deepEqual([...r.blockedCellIds],[])
})

test('unknown, named and insufficiently covered map geometry remain original',()=>{
 const sites=[
  building(1,0,0,{heightSource:'type-estimate',levels:null}),
  building(2,16,0,{name:'Mapped name'}),
  building(3,32,0,{pts:rect(32,0,10,8)}),
  building(4,48,0,{type:'yes'})],cells=[cell('a',0,0),cell('b',16,0),cell('c',32,0),cell('d',48,0)]
 const r=plan(sites,cells)
 assert.deepEqual(r.entries,[])
 assert.deepEqual([...r.replacedIds],[])
 assert.deepEqual([...r.blockedCellIds],['a','b','c','d'])
 assert.equal(r.coverage.retained,4)
})

test('a retained footprint inside one candidate rejects that candidate and neighbors that would touch it',()=>{
 const cells=[cell('a',0,0),cell('b',8,0)]
 const r=plan([building(1,0,0),building(2,8,0),building(3,-2,2,{name:'keep'})],cells)
 assert.deepEqual(r.entries,[])
 assert.deepEqual([...r.replacedIds],[])
 assert.deepEqual([...r.blockedCellIds],['a','b'])
})

test('a verified shop stays original even if the ordinary grid fits it exactly',()=>{
 const shop=building(7,0,0,{type:'shop',height:3.1,levels:1,heightSource:'height'})
 const r=planSector3MapSeed(makeFeatures({buildings:[shop]}),[cell('fit',0,0)],new Set([shop.id]))
 assert.deepEqual(r.entries,[])
 assert.deepEqual([...r.blockedCellIds],['fit'])
 assert.equal(r.coverage.retained,1)
})
