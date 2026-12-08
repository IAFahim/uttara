const housing=/^(house|apartments|residential|detached|semidetached_house|terrace|bungalow)$/
const street=/^(trunk|primary|secondary|tertiary|residential|living_street|unclassified|service)(?:_link)?$/
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
function seed(s){let n=2166136261;for(const c of String(s))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0}

export function residentialForm(f,{area,height,levels,context=false,profile}={}){
  if(!f||!/^(w|r)\d+$/.test(String(f.id??''))||!Array.isArray(f.pts)||f.pts.length<3||!Number.isFinite(area)||area<30||area>460||!Number.isFinite(height)||height<2.8||height>37||profile?.reference||profile?.retailBuilding)return null
  const type=String(f.type??f.building??'yes').trim().toLowerCase(),typed=housing.test(type),mode=typed?'mapped-residential':'style-estimate'
  if(!typed&&(!context||type!=='yes'||f.name||f.amenity||f.leisure||f.tourism||f.office||f.shop||f.man_made||f.landmark||f.part||f['building:part']))return null
  const raw=Number(f.levels),supplied=Number(levels),count=Math.round(raw>0&&raw<=12?raw:typed&&supplied>0&&supplied<=12?supplied:height/3.15)
  if(count<1||count>10||height/count<2.35||height/count>4.35)return null
  const kind=count<=2||!typed&&!(raw>0)&&area<110?'compact':count<=4?'veranda':'stacked',id=String(f.id)
  return {mode,kind,count,height,id,use:typed?'residential':null,variant:seed(id)%4}
}

export function emitResidentialFacade(s,emitBox){
  const {form,profile,x,y,z,yaw,width,height,clearance,faceDistance,roadGrade,lod}=s??{}
  if(!form||typeof emitBox!=='function'||!street.test(s.roadClass??'')||s.primary===false||profile?.ground==='shop'||profile?.shops?.length||profile?.reference||
     ![x,y,z,yaw,width,height,clearance,faceDistance,lod,form.height,form.count,form.variant].every(Number.isFinite)||
     width<4||width>27||roadGrade!=null&&(!Number.isFinite(roadGrade)||Math.abs(roadGrade)>.9)||faceDistance<0||faceDistance>24||clearance<.095||lod<1||Math.abs(form.height-height)>.035||
     !['mapped-residential','style-estimate'].includes(form.mode)||!['compact','veranda','stacked'].includes(form.kind)||
     !Number.isInteger(form.count)||form.count<1||form.count>10||height/form.count<2.35||height/form.count>4.35)return 0
  const reach=Math.min(1.24,clearance-.028),frame=Math.min(.40,reach),near=lod>=2
  const sn=Math.sin(yaw),cs=Math.cos(yaw),n=form.count,storey=height/n,compact=form.kind==='compact'
  const breadth=width-Math.max(.45,width*.075),bays=Math.min(compact?3:4,Math.max(1,Math.floor(breadth/(compact?3.15:3.9)))),step=breadth/bays
  const stride=Math.abs(form.variant)%2,trim=stride?'concrete':'cream',infill=form.variant===0||form.variant===3?'brick':'plaster',ink=stride?'dark':'grille'
  const gallery=stride?0:bays-1,deep=reach>=.665&&!compact
  let count=0
  function piece(part,u,v,w,h,d0,d1,swatch){
    if(w<=0||h<=0||d1-d0<.018||Math.abs(u)+w/2>width/2-.005||v-h/2<-.001||v+h/2>height+.001||d1>reach+.001)return
    const d=(d0+d1)*.5
    emitBox({part,x:x+u*cs+d*sn,y:y+v,z:z-u*sn+d*cs,w,h,d:d1-d0,yaw,swatch,solidBottom:v-h*.5>.024&&/^(concrete-slab|rain-shade|raised-sill|window-lintel|beam)/.test(part)})
    count++
  }
  const planeLo=.005,planeHi=.038,screenAt=Math.min(frame+.018,reach-.028)
  for(let j=0;j<=bays;j++){
    const u=(j-bays*.5)*step
    piece('pier-'+j,u,(height-.10)*.5,.145,height-.10,0,frame,trim)
  }
  for(let f=0;f<n;f++){
    const base=storey*f,beam=.155+.035*(f===0),upper=base+storey-.10
    piece('beam-'+f,0,upper-beam*.5,breadth-.16,beam,.002,frame-.009,trim)
    for(let j=0;j<bays;j++){
      const id=f+'-'+j,u=(j+.5-bays*.5)*step,w=Math.min(4.6,step-.36)
      const hasDoor=f===0&&j===gallery&&form.mode==='mapped-residential'&&s.entry===true&&y>=-.01&&y<=.08&&reach>=.68
      const recessed=f>0&&deep&&(j===gallery||bays>=3&&j===bays-1-gallery&&form.variant===2)
      if(hasDoor||recessed){
        const doorH=Math.min(2.18,storey*.71),doorY=base+doorH*.5+.21
        piece((hasDoor?'entry-':'balcony-opening-')+id,u,doorY,w-.18,doorH,planeLo,planeHi,'glass')
        piece('door-mullion-'+id,u,doorY,.051,doorH-.05,.049,.088,ink)
        piece('upper-infill-'+id,u,upper-(.13+Math.min(.22,storey*.07))*.5,w-.12,.13+Math.min(.22,storey*.07),planeLo,planeHi,infill)
        const depth=hasDoor?Math.min(.58,reach):reach-(stride?.07:0)
        piece('concrete-slab-'+id,u,base+.128,w,.20,.001,depth,trim)
        if(hasDoor){
          const dg=depth+(reach-depth)*.57
          piece('entry-tread-'+id,u,.054,w+.07,.104,depth+.004,dg,trim)
          piece('entry-plinth-'+id,u,.106,w+.055,.21,.006,depth-.004,trim)
        }else{
          const railY=base+1.14,edge=depth-.055,railW=w-.1
          piece('guard-top-'+id,u,railY,railW,.066,edge-.024,edge+.025,ink)
          piece('guard-bottom-'+id,u,base+.43,railW-.055,.043,edge-.020,edge+.020,ink)
          const bars=Math.min(11,Math.max(4,Math.round(w/.32)))
          for(let k=0;k<bars;k++)if(near||k===0||k===(bars>>1)||k===bars-1)piece('guard-bar-'+id+'-'+k,u+(k/(bars-1)-.5)*(railW-.08),base+.782,.037,.684,edge-.018,edge+.019,ink)
          for(const side of [-1,1])piece('guard-return-'+id+'-'+side,u+side*(railW/2-.015),railY-.002,.05,.061,Math.max(frame*.65,.05),edge-.028,ink)
        }
      }else{
        const band=compact?.54:.61,h=Math.min(1.38,storey*.48),mid=base+storey*band,sill=mid-h*.5
        const apronLo=base+(f===0?.36:.235)
        piece('infill-apron-'+id,u,(sill+apronLo)*.5,w,sill-apronLo-.018,planeLo,planeHi,infill)
        piece('window-inset-'+id,u,mid,w-.23,h,planeLo,planeHi,stride?'glass':'dark')
        piece('window-lintel-'+id,u,mid+h*.5+.083,w-.19,.116,.010,Math.max(.061,frame*.64),trim)
        piece('raised-sill-'+id,u,sill-.063,w-.15,.088,.009,Math.max(.063,frame*.74),trim)
        if(screenAt>.041){
          piece('screen-rail-'+id,u,mid,w-.31,.043,screenAt-.019,screenAt+.019,ink)
          for(let k=0;k<5;k++)if(near||k===0||k===4)
            piece('screen-bar-'+id+'-'+k,u+((k+.5)/5-.5)*(w-.38),mid,.027,h-.075,screenAt-.026,screenAt+.006,ink)
        }
        if(f===0&&compact&&near&&frame>.20)
          piece('rain-shade-'+id,u,Math.min(storey-.34,mid+h*.5+.20),w-.13,.08,.012,frame+.03,trim)
      }
    }
  }
  if(frame>.115){
    piece('front-parapet-edge',0,height-.067,breadth+.07,.114,.006,frame+.015,trim)
    if(near&&form.variant===3)piece('front-parapet-relief',0,height-.240,breadth-.21,.077,.005,frame*.64,infill)
  }
  return count
}
