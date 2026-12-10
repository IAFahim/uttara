import {isGroundPlace} from './painter-voxels.js'

const labels={residence:'Residence',shop:'Shop',apartment:'Apartment',mall:'Mall',green:'Green',open:'Open Ground'}
const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
const entryKey=({cellId,level})=>JSON.stringify([cellId,level])
const editingText='Arrow keys aim; Enter builds; Delete erases. Shift-drag or middle-drag moves; scroll zooms.'

export function mountPainterVoxelControls(ctl,{tools,reticle,focusBlock}){
  const {canvas,painter:model}=ctl,doc=canvas.ownerDocument,win=doc.defaultView
  const byId=id=>tools.querySelector('#'+id)
  const [status,undo,redo,reset,erase,move,sound,next]=['painterStatus','painterUndo','painterRedo','painterReset','painterErase','painterMove','painterSound','painterNextBlock'].map(byId)
  const brushes=[...tools.querySelectorAll('[data-painter-brush]')]
  const blocks=new Map()
  for(const cell of ctl.painterCells){
    const c=blocks.get(cell.blockId)??[0,0,0]
    c[0]+=cell.centroid[0];c[1]+=cell.centroid[1];c[2]++
    blocks.set(cell.blockId,c)
  }
  const centers=[...blocks.values()].map(([x,z,n])=>[x/n,z/n])
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)')
  let enabled=false,brush='residence',tool='paint',audio=null,nextTone=0,muted=true,stroke=null,aim=null,hover=null,shown='',block=-1,previewFrame=null,refused=false
  const mountedLabel=canvas.getAttribute('aria-label')
  function mark(action){
    const count=model.entries().length,save=model.storageStatus()
    const saved=save==='saved'?'Saved in this browser':save==='restored'?'Browser draft restored':save==='invalid'?'Saved draft could not be read':save==='disabled'||save==='unavailable'?'Not saved: browser storage unavailable':'Browser autosave'
    tools.dataset.voxelCount=String(count)
    undo.disabled=!model.canUndo();redo.disabled=!model.canRedo()
    const prefix=model.structurePreview==='unavailable'&&!action.startsWith('C# preview unavailable')?'C# preview unavailable · read-only · ':''
    status.textContent=prefix+action+' · '+count+' '+(count===1?'piece':'pieces')+' · '+saved
  }
  function tone(remove){
    if(muted)return
    const Audio=win.AudioContext??win.webkitAudioContext
    if(!Audio)return
    try{
      audio??=new Audio()
      if(audio.state==='suspended')audio.resume().catch(()=>{})
      const t=audio.currentTime
      if(t<nextTone)return
      nextTone=t+.055
      const signal=audio.createOscillator(),gain=audio.createGain()
      signal.frequency.setValueAtTime(remove?310:480,t)
      signal.frequency.exponentialRampToValueAtTime(remove?190:330,t+.032)
      gain.gain.setValueAtTime(.04,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.043)
      signal.connect(gain);gain.connect(audio.destination);signal.start(t);signal.stop(t+.045)
    }catch{}
  }
  function setTool(value){
    tool=value
    if(value==='move'){cancelPreviewFrame();hover=null;hideAim()}
    erase.setAttribute('aria-pressed',String(value==='erase'))
    move.setAttribute('aria-pressed',String(value==='move'))
    ctl.setPainterNavigation?.(enabled&&value==='move')
    canvas.classList.toggle('painter-erasing',enabled&&value==='erase')
  }
  function pick(pos){
    if(!pos)return null
    const rect=canvas.getBoundingClientRect(),{clientX:x,clientY:y}=pos
    if(x<rect.left||x>=rect.right||y<rect.top||y>=rect.bottom||doc.elementFromPoint(x,y)!==canvas)return null
    return ctl.painterAt(pos)
  }
  const animating=()=>!reduced.matches&&ctl.isPainterAnimating?.()===true
  function preview(pos,remove=tool==='erase'||!!pos?.altKey){
    const eligible=model.structurePreview!=='unavailable'&&enabled&&tool!=='move'&&!!pos
    const hit=eligible?pick(pos):null,target=hit?model.target(hit,remove,brush):null
    if(eligible&&!hit&&animating())afterFrame()
    const id=hit?JSON.stringify([hit.cellId,hit.level,hit.face,hit.edge,target?.cellId,target?.level,remove,brush]):''
    if(id===shown)return
    shown=id
    tools.dataset.hoverFace=hit?.face??''
    tools.dataset.hoverCell=hit?.cellId??''
    tools.dataset.previewCell=target?.cellId??''
    tools.dataset.previewLevel=target?String(target.level):''
    tools.dataset.previewAction=target?(remove?'remove':'add'):''
    ctl.setPainterPreview(hit,target,remove,brush)
  }
  function cancelPreviewFrame(){
    if(previewFrame!==null){win.cancelAnimationFrame(previewFrame);previewFrame=null}
  }
  function afterFrame(){
    if(previewFrame!==null||!enabled||tool==='move'||stroke||!(aim??hover))return
    previewFrame=win.requestAnimationFrame(()=>{
      previewFrame=null
      const here=aim??hover
      if(!enabled||tool==='move'||stroke||!here)return
      if(animating())afterFrame()
      else preview(here)
    })
  }
  function edit(pos,remove){
    refused=false
    if(model.structurePreview==='unavailable')return false
    const hit=pick(pos),target=hit?model.target(hit,remove,brush):null
    if(!target)return false
    const key=entryKey(target)
    if(stroke&&(stroke.seen.has(key)||remove&&stroke.changed>0||!remove&&stroke.level!==null&&target.level!==stroke.level))return false
    const previous=model.get(target.cellId,target.level)
    if(!model.apply(target,remove?null:brush)){
      if(model.takeRefusal?.()){refused=true;if(stroke)stroke.refused=true;mark('Edit refused: connect the floors to ground first')}
      return false
    }
    if(stroke){stroke.seen.add(key);stroke.level??=target.level;stroke.changed++}
    ctl.redrawPainter()
    if(!reduced.matches&&!isGroundPlace(previous)&&(remove||!isGroundPlace(brush)))ctl.painterAnimate?.(target,remove)
    tone(remove)
    return true
  }
  function pos(e){return {clientX:e.clientX,clientY:e.clientY,altKey:e.altKey}}
  function hideAim(){aim=null;reticle.hidden=true}
  function sweep(to){
    const from=stroke.point,dx=to.clientX-from.clientX,dy=to.clientY-from.clientY
    const steps=Math.min(24,Math.ceil(Math.hypot(dx,dy)/9))
    for(let i=1;i<=steps;i++)edit({clientX:from.clientX+dx*i/steps,clientY:from.clientY+dy*i/steps},stroke.remove)
    stroke.point=to
  }
  function finish(commit){
    if(!stroke)return
    const group=stroke;stroke=null
    if(commit){model.commit();if(group.changed)mark(group.remove?'Removed':'Built '+labels[brush]);else if(!group.refused)mark('No piece changed')}
    else{model.cancel();if(group.changed){ctl.clearPainterAnimations?.();ctl.redrawPainter();mark('Stroke canceled')}}
    if(canvas.hasPointerCapture(group.id))canvas.releasePointerCapture(group.id)
  }
  function action(fn,result){
    if(!enabled)return
    finish(false)
    if(fn.call(model)){ctl.clearPainterAnimations?.();ctl.redrawPainter();mark(result);preview(null);afterFrame()}
  }
  function setEditing(value){
    if(value===enabled)return
    enabled=value
    cancelPreviewFrame();hover=null;hideAim()
    setTool('paint')
    if(value){
      canvas.setAttribute('aria-label','Uttara voxel painter. '+editingText)
      canvas.setAttribute('aria-describedby','painterHelp')
      mark(model.structurePreview==='ready'?'C# structure preview · separate draft':model.structurePreview==='unavailable'?'C# preview unavailable · read-only':labels[brush]+' selected')
    }else{
      finish(false);preview(null)
      if(mountedLabel!==null)canvas.setAttribute('aria-label',mountedLabel)
      else canvas.removeAttribute('aria-label')
      canvas.removeAttribute('aria-describedby')
    }
  }
  for(const b of brushes)b.addEventListener('click',()=>{
    finish(false);brush=b.dataset.painterBrush;setTool('paint')
    for(const q of brushes)q.setAttribute('aria-pressed',String(b===q))
    mark(brush==='green'?'Green: click neighboring empty plots to join a park':brush==='open'?'Open Ground: click an empty plot to leave it flat':labels[brush]+' selected');preview(aim??hover)
  })
  erase.addEventListener('click',()=>{
    finish(false);setTool(tool==='erase'?'paint':'erase')
    mark(tool==='erase'?'Erase selected':labels[brush]+' selected');preview(aim??hover)
  })
  move.addEventListener('click',()=>{
    finish(false);setTool(tool==='move'?'paint':'move')
    mark(tool==='move'?'Move view: drag or pinch':labels[brush]+' selected');preview(aim??hover)
  })
  sound.addEventListener('click',()=>{
    muted=!muted;sound.setAttribute('aria-pressed',String(!muted))
    if(!muted)tone(false)
  })
  undo.addEventListener('click',()=>action(model.undo,'Undone'))
  redo.addEventListener('click',()=>action(model.redo,'Redone'))
  reset.addEventListener('click',()=>action(model.reset,'Starting layout restored; Undo restores your edits'))
  next.disabled=centers.length<2
  next.addEventListener('click',()=>{
    if(!enabled||!centers.length)return
    finish(false);cancelPreviewFrame();hover=null;hideAim();preview(null)
    block=(block+1)%centers.length;focusBlock(centers[block])
    mark('Block '+(block+1)+' of '+centers.length)
  })
  canvas.addEventListener('contextmenu',e=>{if(enabled)e.preventDefault()})
  canvas.addEventListener('pointerdown',e=>{
    if(!enabled||model.structurePreview==='unavailable'||tool==='move'||e.button>2||e.button===1||e.button===0&&e.shiftKey&&!e.altKey)return
    if(stroke){if(stroke.touch&&stroke.id!==e.pointerId){finish(false);preview(null)}return}
    if(e.isPrimary===false)return
    const remove=e.button===2||e.altKey||tool==='erase',point=pos(e)
    e.preventDefault();cancelPreviewFrame();hideAim();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)
    stroke={id:e.pointerId,point,origin:point,remove,touch:e.pointerType==='touch',drag:false,level:null,seen:new Set(),changed:0}
    model.begin()
    preview(point,remove)
    if(!stroke.touch)edit(point,remove)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!enabled||tool==='move')return
    if(aim)hideAim()
    const here=pos(e)
    if(stroke?.id===e.pointerId){
      const start=stroke.origin
      if(!stroke.drag&&Math.hypot(here.clientX-start.clientX,here.clientY-start.clientY)>=5){
        stroke.drag=true
        if(stroke.touch)edit(start,stroke.remove)
      }
      if(stroke.drag&&!stroke.remove)sweep(here)
      preview(here,stroke.remove)
    }else if(!stroke&&!e.buttons&&e.pointerType!=='touch'){
      hover=here;preview(here)
    }else if(!stroke)preview(null)
  })
  canvas.addEventListener('pointerup',e=>{
    if(stroke?.id!==e.pointerId)return
    const here=pos(e)
    if(stroke.drag)sweep(here)
    else if(stroke.touch)edit(here,stroke.remove)
    finish(true)
    if(e.pointerType==='touch'){cancelPreviewFrame();hover=null;preview(null)}
    else{hover=here;preview(here);afterFrame()}
  })
  const lost=e=>{if(stroke?.id===e.pointerId){finish(false);cancelPreviewFrame();hover=null;preview(null)}}
  canvas.addEventListener('pointercancel',lost)
  canvas.addEventListener('lostpointercapture',lost)
  canvas.addEventListener('pointerleave',()=>{hover=null;if(!stroke&&!aim){cancelPreviewFrame();preview(null)}})
  canvas.addEventListener('wheel',e=>{if(enabled){finish(false);hover=pos(e);preview(null);afterFrame()}},{passive:true})
  win.addEventListener('blur',()=>{finish(false);cancelPreviewFrame();hover=null;hideAim();preview(null)})
  reduced.addEventListener?.('change',e=>{if(e.matches){cancelPreviewFrame();ctl.clearPainterAnimations?.();afterFrame()}})
  function keyAim(key,alt,step){
    const r=canvas.getBoundingClientRect(),a=aim??hover??{clientX:r.left+r.width/2,clientY:r.top+r.height/2}
    const [x,y]=arrows[key]??[0,0],clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
    aim={clientX:clamp(a.clientX+x*step,r.left+8,r.right-8),clientY:clamp(a.clientY+y*step,r.top+8,r.bottom-8),altKey:alt}
    const frame=reticle.offsetParent?.getBoundingClientRect()??r
    reticle.style.left=aim.clientX-frame.left+'px';reticle.style.top=aim.clientY-frame.top+'px';reticle.hidden=false
    return aim
  }
  canvas.addEventListener('keydown',e=>{
    if(!enabled||stroke||e.ctrlKey||e.metaKey)return
    if(e.key==='Escape'){cancelPreviewFrame();hideAim();hover=null;preview(null);return}
    if(tool==='move'){if(e.key==='Enter'){e.preventDefault();setTool('paint');mark(labels[brush]+' selected')}return}
    if(arrows[e.key]){e.preventDefault();preview(keyAim(e.key,e.altKey,e.shiftKey?5:18));return}
    if(!['Enter',' ','Delete','Backspace'].includes(e.key))return
    e.preventDefault()
    if(e.repeat)return
    const remove=tool==='erase'||e.altKey||e.key==='Delete'||e.key==='Backspace'
    const here=keyAim(null,e.altKey,0)
    if(edit(here,remove)){mark(remove?'Removed':'Built '+labels[brush]);preview(here,remove);afterFrame()}
    else{if(!refused&&model.structurePreview!=='unavailable')mark('Nothing to '+(remove?'erase':'build')+' here');preview(here,remove)}
  })
  win.addEventListener('keydown',e=>{
    if(!enabled||e.defaultPrevented||e.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable=false])'))return
    const key=e.key.toLowerCase()
    if(e.key==='Alt'&&!stroke){if(aim)aim.altKey=true;if(hover)hover.altKey=true;preview(aim??hover,true);return}
    if(!(e.ctrlKey||e.metaKey)||e.altKey||key!=='z'&&key!=='y')return
    e.preventDefault()
    if(e.repeat)return
    if(key==='y'||e.shiftKey)action(model.redo,'Redone')
    else action(model.undo,'Undone')
  })
  win.addEventListener('keyup',e=>{if(enabled&&e.key==='Alt'&&!stroke){if(aim)aim.altKey=false;if(hover)hover.altKey=false;preview(aim??hover,tool==='erase')}})
  return {setEditing}
}
