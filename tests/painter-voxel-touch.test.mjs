import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mountPainterVoxelControls} from '../site/painter-voxel-controls.js'
import {createVoxelPainter} from '../site/painter-voxels.js'

const cells=['a','b','c'].map((id,x)=>({id,blockId:'fixture',row:0,col:x,centroid:[x+.5,.5],
 corners:[[x,0],[x+1,0],[x+1,1],[x,1]],cornerIds:[x+':0',x+1+':0',x+1+':1',x+':1']}))
const grounded=[{cellId:'a',level:0,swatch:'residence'}]
const withB=[...grounded,{cellId:'b',level:0,swatch:'residence'}]
class Element {
 constructor(){
  this.dataset={};this.attrs=new Map();this.events=new Map();this.captures=new Set();this.style={}
  this.classList={toggle(){}}
 }
 addEventListener(type,handle){if(!this.events.has(type))this.events.set(type,[]);this.events.get(type).push(handle)}
 fire(type,data={}){const e={button:0,clientX:100,clientY:100,pointerId:1,pointerType:'touch',buttons:0,isPrimary:true,
    preventDefault(){},...data};for(const f of this.events.get(type)??[])f(e)}
 getAttribute(key){return this.attrs.get(key)??null}
 setAttribute(key,value){this.attrs.set(key,value)}
 removeAttribute(key){this.attrs.delete(key)}
 focus(){}
 getBoundingClientRect(){return {left:0,top:0,right:300,bottom:300,width:300,height:300}}
 hasPointerCapture(id){return this.captures.has(id)}
 setPointerCapture(id){this.captures.add(id)}
 releasePointerCapture(id){this.captures.delete(id)}
}
function setup(){
 const canvas=new Element(),win=new Element(),reticle=new Element(),tools=new Element(),brush=new Element(),registry=new Map()
 win.matchMedia=()=>({matches:true})
 win.cancelAnimationFrame=()=>{}
 win.requestAnimationFrame=()=>1
 canvas.ownerDocument={defaultView:win,elementFromPoint:()=>canvas}
 tools.querySelector=k=>{if(!registry.has(k))registry.set(k,new Element());return registry.get(k)}
 tools.querySelectorAll=()=>[brush]
 brush.dataset.painterBrush='residence'
 const model=createVoxelPainter(cells,{seed:grounded})
 let visible,draws=0
 const ctl={canvas,painter:model,painterCells:cells,
  painterAt:({clientX:x})=>x<100?null:x===100?{cellId:'a',level:0,face:'side',edge:1}:
                           x<105?{cellId:'a',level:0,face:'top'}:{cellId:'c',level:0,face:'ground'},
  setPainterPreview(hit,target,remove){visible={hit,target,remove}},
  redrawPainter(){draws++}}
 mountPainterVoxelControls(ctl,{tools,reticle,focusBlock(){}}).setEditing(true)
 const doEvent=(type,x=100,extra)=>canvas.fire(type,{clientX:x,...extra})
 return {doEvent,model,visible:()=>visible,draws:()=>draws}
}
test('a 3 px touch drift across the actual side/roof decision keeps the wall intent through release',()=>{
 const s=setup()
 s.doEvent('pointerdown')
 assert.equal(s.visible().target.cellId,'b');assert.deepEqual(s.model.entries(),grounded)
 s.doEvent('pointermove',103)
 assert.equal(s.visible().target.cellId,'b')
 s.doEvent('pointerup',103)
 assert.deepEqual(s.model.entries(),withB);assert.equal(s.draws(),1)
})
test('release without a move event below threshold cannot place on the wrong face',()=>{
 const s=setup();s.doEvent('pointerdown');s.doEvent('pointerup',104.9)
 assert.deepEqual(s.model.entries(),withB)
})
test('an exactly 5 px drag still starts with the wall and sweeps through another ground cell as one undo',()=>{
 const s=setup();s.doEvent('pointerdown');s.doEvent('pointermove',105);s.doEvent('pointerup',105)
 assert.deepEqual(s.model.entries(),[...withB,{cellId:'c',level:0,swatch:'residence'}])
 assert.ok(s.model.undo());assert.deepEqual(s.model.entries(),grounded);assert.equal(s.model.canUndo(),false)
})
test('canceled touch, second contact and an invalid initial point do not edit',()=>{
 for (const action of [
  s=>s.doEvent('pointercancel',103),
  s=>s.doEvent('pointerdown',103,{pointerId:2,isPrimary:false}),
 ]){
  const s=setup();s.doEvent('pointerdown');action(s);s.doEvent('pointerup',103)
  assert.deepEqual(s.model.entries(),grounded);assert.equal(s.draws(),0);assert.equal(s.model.canUndo(),false)
 }
 const s=setup();s.doEvent('pointerdown',99);s.doEvent('pointermove',101);s.doEvent('pointerup',101)
 assert.deepEqual(s.model.entries(),grounded);assert.equal(s.draws(),0)
})
test('desktop mouse paints on press as before, and a subthreshold release does not retarget',()=>{
 const s=setup()
 s.doEvent('pointerdown',100,{pointerType:'mouse'})
 assert.deepEqual(s.model.entries(),withB)
 s.doEvent('pointermove',103,{pointerType:'mouse'});s.doEvent('pointerup',103,{pointerType:'mouse'})
 assert.deepEqual(s.model.entries(),withB);assert.equal(s.draws(),1);assert.ok(s.model.canUndo())
})
