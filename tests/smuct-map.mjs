import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {appendSmuct,matchesSmuct,smuctMesh} from '../site/landmarks/smuct.js'
import {makeFeatures,geometry} from '../site/render-geometry.js'
const w=JSON.parse(readFileSync('site/data/world.json'))
const f=w.buildings.find(matchesSmuct)
assert.equal(w.buildings.filter(matchesSmuct).length,1)
const input={buildings:[f]}
const art=()=>({preferredHeight:33.283})
const g=makeFeatures(input,art).groups[0]
const before=geometry(g,null,new Map(),null)
const after=geometry(g,null,new Map(),null,appendSmuct)
const want=smuctMesh(f)
assert.deepEqual(after.main.i,want.i)
assert.deepEqual(after.main.v,want.v)
assert.deepEqual(after.shadows,before.shadows)
const impostor={...f, name:'Nearby unnamed building'}
const gi=makeFeatures({buildings:[impostor]},art).groups[0]
assert.deepEqual(geometry(gi,null,new Map(),null,appendSmuct),geometry(gi,null,new Map(),null))
console.log('PASS one exact campus override without double geometry; stable shadows and no name-only override.')
