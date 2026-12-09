import assert from 'node:assert/strict'
import test from 'node:test'
import {makeVoxelOccluder} from '../site/painter-voxel-pick.js'

test('visible raw roof stops editing of ground behind it, not an unobstructed or closer hit',()=>{
 const v=[[0,4,0],[0,4,8],[8,4,0]].flatMap(p=>[...p,0,0,0,0,0,0,0,0])
 const blocks=makeVoxelOccluder({v,i:[0,1,2]},[-20,-20,20,20])
 assert.equal(blocks([2,8,2],[0,-1,0],8),true)
 assert.equal(blocks([2,8,2],[0,-1,0],3),false)
 assert.equal(blocks([7,8,7],[0,-1,0],8),false)
})
