import {emitArchitecture} from './architecture.js'
export {architectureProfile} from './architecture.js'
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const finite=Number.isFinite
const kinds=Object.freeze(['facade','lamp','curb','median','railing','tree','bus-stop','uttara-facade','uttara-roof'])
export const detailKinds=kinds
export function detailSeed(id){
  let n=2166136261
  for(const c of String(id)) n=Math.imul(n^c.codePointAt(0),16777619)
  return n>>>0
}
export function emitDetail(kind,s,emitBox){
  if(!s||typeof emitBox!=='function'||!kinds.includes(kind)||!finite(s.x)||!finite(s.z)) return 0
  const {x,z}=s,y=s.y??0,yaw=s.yaw??0,lod=clamp(Math.trunc(s.lod??2),0,2)
  if(!finite(y)||!finite(yaw)||!finite(lod)) return 0
  const id=String(s.id??kind),seed=detailSeed(id),cx=Math.cos(yaw),sz=Math.sin(yaw)
  let count=0
  const box=(part,u,v,f,w,h,d,swatch,turn=0,shape='box')=>{
    if(!(w>.001&&h>.001&&d>.001)) return
    emitBox({id:id+':'+kind+':'+part,part,x:x+u*cx+f*sz,y:y+v,z:z-u*sz+f*cx,w,h,d,yaw:yaw+turn,swatch,shape});count++
  }
  if(kind.startsWith('uttara-')){
    const local=([a,b])=>[(a-x)*cx-(b-z)*sz,(a-x)*sz+(b-z)*cx]
    emitArchitecture(kind,s,box,local)
    return count
  }
  const units=(v,lo,hi)=>finite(v)&&v>=lo&&v<=hi
  if(kind==='facade'){
    const w=s.width,h=s.height
    if(!units(w,2,140)||!units(h,2,240))return 0
    const inset=.13,span=w-2*inset,perimeter=Math.min(span*.07,.23),parH=Math.min(.52,.13*h)
    box('parapet',0,h+parH/2,0,span,parH,.19,'stone')
    if(!lod)return count
    const retail=s.variant==='retail',glass=s.variant==='glass'
    const known=Number.isInteger(s.levels)&&s.levels>0
    const floors=known?s.levels:Math.max(1,Math.floor(h/(retail?3.55:3.1)))
    const maxRows=lod===2?7:3, shown=Math.min(floors,maxRows), nr=Math.min(lod===2?7:3,Math.max(1,Math.floor(span/(glass?4.8:3.35))))
    const floorH=h/floors,colW=span/nr,shopH=Math.min(h-.12,3.1)
    if(retail){
      const clearWidth=Math.max(.38,span-2*perimeter),bays=Math.min(5,Math.max(1,Math.floor(clearWidth/3))),bay=clearWidth/bays
      for(let i=0;i<bays;i++){
        const u=(i+.5-bays/2)*bay
        box('shop-bay-'+i,u,shopH*.47,.082,bay-.12,shopH*.78,.13,i===seed%bays?'glass':'dark')
      }
      box('shop-fascia',0,shopH-.10,.12,span,.26,.23,seed%3===0?'green':seed%3===1?'brick':'paint')
      const awning=finite(s.clearance)?clamp(s.clearance-.25,0,1.0):0
      if(awning>.27)box('awning',0,shopH-.32,awning/2+.14,span*.98,.11,awning,seed%2?'green':'brick')
    }
    const trim=glass?'metal':seed%5===0?'brick':'concrete'
    for(let i=0;i<shown;i++){
      const floor=shown===1?floors-1:Math.round(i*(floors-1)/(shown-1))
      if((retail&&floorH*(floor+.22)<shopH+.15)||floorH<1.15)continue
      const v=floorH*(floor+.54),wh=Math.min(floorH*.50,2.1)
      for(let j=0;j<nr;j++){
        const u=(j+.5-nr/2)*colW,ww=Math.min(colW*(glass?.91:.68),glass?5.9:2.6)
        box('window-'+floor+'-'+j,u,v,.07,ww,wh,.10,'glass')
        if(lod===2&&!glass&&nr<=5&&floor%2===(seed%2))
          box('shade-'+floor+'-'+j,u,v+wh/2+.08,.16,Math.min(colW-.08,ww+.25),.075,.34,trim)
      }
    }
    if(glass&&nr>1&&lod===2){
      for(let i=1;i<nr;i++)box('mullion-'+i,(i-nr/2)*colW,h*.50,.11,.09,h-.25,.11,'metal')
    }
  }else if(kind==='curb'||kind==='median'||kind==='railing'){
    if(!units(s.length,.3,256))return 0
    const len=s.length
    if(kind==='curb'){
      const d=units(s.width,.08,1.5)?s.width:.22
      box('edge',0,.075,0,len,.15,d,'stone')
    }else if(kind==='median'){
      const d=units(s.width,.40,15)?s.width:1.15
      box('plinth',0,.14,0,len,.28,d,'concrete')
      if(s.planted&&len>1.6&&d>.64&&lod)box('bed',0,.32,0,len-.56,.12,d-.32,'green')
    }else{
      const n=1+Math.ceil(len/(lod?2.65:6)), ht=units(s.height,.45,2.5)?s.height:1.07
      box('top-rail',0,ht,0,len+.081,.078,.084,'metal')
      if(lod)box('mid-rail',0,ht*.54,0,len,.055,.064,'metal')
      for(let i=0;i<n;i++)box('post-'+i,len*(i/(n-1)-.5),(ht-.02)/2,0,.082,ht-.02,.10,'stone')
    }
  }else if(kind==='lamp'){
    const h=units(s.height,2.5,22)?s.height:7.4,arm=clamp(h*.19,.64,2.8)
    box('base',0,.19,0,.39,.38,.39,'concrete')
    box('mast',0,h*.50+.17,0,.14,h-.36,.14,'metal',0,'shaft')
    box('arm',0,h-.08,arm*.50,.13,.14,arm,'metal')
    box('cap',0,h-.23,arm*.91,.34,.14,.58,'dark')
    if(lod)box('luminaire',0,h-.319,arm*.91,.24,.039,.42,'light')
  }else if(kind==='tree'){
    const h=units(s.height,1.2,28)?s.height:5+(seed%7)*.39,d=units(s.width,.6,20)?s.width:h*.57
    box('trunk',0,h*.28,0,Math.max(.11,h*.043),h*.56,Math.max(.11,h*.043),'trunk',0,'shaft')
    box('crown',0,h*.71,0,d*.79,h*.37,d*.74,'leaf',(seed%13)*.11,'crown')
    if(lod){
      box('crown-tip',0,h*.91,0,d*.45,h*.18,d*.47,'green',(seed%13)*.11+.24,'crown')
      box('lower-crown',-.19*d,h*.61,-.17*d,d*.56,h*.27,d*.55,'leaf',(seed%11)*.14,'crown')
    }
  }else if(kind==='bus-stop'){
    if(!s.shelter){box('sign-mast',0,1.32,0,.09,2.64,.09,'metal');box('marker',0,2.29,.11,.54,.58,.11,'green');return count}
    const w=units(s.width,1.4,12)?s.width:3.7,d=units(s.depth,.9,4.3)?s.depth:1.5
    box('roof',0,2.55,0,w,.14,d,'metal')
    for(let i=0;i<2;i++)box('post-'+i,(i-.5)*(w-.32),1.24,-d*.30,.11,2.48,.11,'metal')
    if(lod){
      box('rear-screen',0,1.45,-d*.37,w-.36,1.59,.09,'glass')
      box('seat',0,.48,-d*.14,w-.69,.12,.40,'stone')
      for(let i=0;i<2;i++)box('seat-leg-'+i,(i-.5)*(w-.93),.205,-d*.14,.13,.41,.20,'dark')
    }
  }
  return count
}
