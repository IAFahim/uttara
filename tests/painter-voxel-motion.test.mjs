import assert from 'node:assert/strict'
import test from 'node:test'
import {Mesh} from '../site/render-geometry.js'
import {emitPainterVoxels} from '../site/painter-voxel-mesh.js'
import {painterMotionBounds,rayBlockedByMotion} from '../site/painter-voxel-motion.js'

test('animated overhang guards the actual lower support and leaves unrelated rays free',()=>{
 const cell={id:'a',blockId:'sector',row:0,col:0,corners:[[0,0],[12,0],[12,12],[0,12]],cornerIds:['a','b','c','d'],centroid:[6,6]}
 const mesh=new Mesh(),{parts,occluders}=emitPainterVoxels(mesh,[cell],[{cellId:'a',level:1,swatch:'residence'}])
 const box=painterMotionBounds(mesh,[...parts,...occluders],3.4)
 assert.ok(box.lo[1]<.25,'the real support should extend down to the empty level')
 assert.ok(rayBlockedByMotion([1.5,.7,15],[0,0,-1],box,30))
 assert.equal(rayBlockedByMotion([1.5,.7,15],[0,0,-1],{...box,lo:[box.lo[0],3.35,box.lo[2]]},30),false,'the planted nominal-only box leaks the same support ray')
 assert.equal(rayBlockedByMotion([16,.7,15],[0,0,-1],box,30),false)
 assert.equal(rayBlockedByMotion([1.5,.7,15],[0,0,-1],box,10),false)
})
