import {buildCommunityStudy} from './scene.js'
import {sector18CommunityStudyCameras as cameras} from '../landmarks/sector18-community.js'

const canvas=document.querySelector('canvas'),status=document.querySelector('[role=status]'),buttons=[...document.querySelectorAll('[data-view]')]
async function start(){
 const textures=Object.fromEntries(['base','emission','attributes'].map(name=>[name,'../textures/'+name+'.png']))
 const study=await buildCommunityStudy(canvas,{textures})
 let view=cameras.southwest
 function draw(){
  const scale=Math.min(1.8,devicePixelRatio||1),width=Math.max(1,Math.round(canvas.clientWidth*scale)),height=Math.max(1,Math.round(canvas.clientHeight*scale))
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  study.draw({...view,focal:view.focal*Math.min(1,width/height)})
 }
 for(const button of buttons)button.addEventListener('click',()=>{
  view=cameras[button.dataset.view]
  for(const b of buttons)b.setAttribute('aria-pressed',String(b===button))
  draw()
 })
 new ResizeObserver(draw).observe(canvas);draw()
 status.textContent='Choose one of the three views to inspect the modeled corner.'
}
start().catch(error=>{status.textContent='The 3D view could not load: '+error.message})
