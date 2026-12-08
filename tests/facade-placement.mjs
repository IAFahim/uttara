import assert from 'node:assert/strict'
import {stableFacadeEdges} from '../site/facade-placement.js'
const rear={j:0,rank:25,roadClass:null,faceDistance:Infinity,clear:0}
const frontage={j:2,rank:19,roadClass:'residential',faceDistance:8,clear:.7}
const side={j:3,rank:19,roadClass:'residential',faceDistance:13,clear:0}
const input=[rear,frontage,side]
assert.deepEqual(stableFacadeEdges(input,true),[frontage,rear])
assert.deepEqual(stableFacadeEdges([...input].reverse(),true),[frontage,rear])
assert.deepEqual(stableFacadeEdges(input,false),[rear,frontage])
assert.deepEqual(stableFacadeEdges(input,true,1),[frontage])
assert.deepEqual(stableFacadeEdges([rear],true),[rear])
assert.deepEqual(stableFacadeEdges([],true),[])
console.log('PASS source wall placement independent of iteration order; one fixed confirmed shop front.')
