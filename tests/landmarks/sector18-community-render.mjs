import {buildCommunityStudy} from '../../site/sector18-study/scene.js'
import {sector18CommunityStudyCameras as cameras} from '../../site/landmarks/sector18-community.js'

export async function createUttaraRenderer(canvas){
  const scene=await buildCommunityStudy(canvas,{
    reverse:process.env.SECTOR18_TRIANGLES==='reverse',
    textures:{base:'textures/base.png',emission:'textures/emission.png',attributes:'textures/attributes.png'}
  })
  for(const e of ['pointerdown','pointermove','pointercancel'])canvas.addEventListener(e,()=>{})
  let chosen=0
  return {
    focus(x,z,opt){
      if(opt.street){chosen=x===0?0:1;scene.draw(chosen?cameras.southwestClose:cameras.southwest)}
      else if(chosen)scene.draw({...cameras.south,eye:[-28,25,100],target:[12,8,31],focal:2.54})
      else scene.draw(cameras.south)
    },getPose:scene.getPose,setMode(){},stats:scene.stats
  }
}
