const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const finite=Number.isFinite
const positive=(value)=>Number.isFinite(value)&&value>0?value:0
const band=(kind,wall,trim,roof,screen)=>Object.freeze({kind,wall,trim,roof,screen})
const KITS=Object.freeze({
  'low-masonry':band('low-masonry','sand','concrete','stone','dark'),
  veranda:band('veranda','cream','white','stone','dark'),
  terrace:band('terrace','white','aqua','dark','metal'),
  utility:band('utility','stone','concrete','dark','metal')
})
const typeOf=(f)=>String(f.type??f.building??'yes').toLowerCase()
const use=(t)=>/^(retail|commercial|supermarket|kiosk|mixed_use|mixed-use)$/.test(t)
const util=(t)=>/^(roof|garage|garages|shed|hangar|industrial|warehouse|service|train_station|transportation|greenhouse|barn|toilets)$/.test(t)
const avenue=(c)=>/^(motorway|trunk|primary|secondary|tertiary)(?:_link)?$/.test(c??'')
const signedArea=(r)=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return a*.5}
export function architectureProfile(f={},c={}){
  const type=typeOf(f),height=positive(f.height),levels=positive(f.levels),a=positive(c.area)||
    (f.pts?.length>2?Math.max(0,Math.abs(signedArea(f.pts))-(f.holes??[]).reduce((v,r)=>v+Math.abs(signedArea(r)),0)):0)
  const apartment=type==='apartments'||type==='residential'||type==='hotel',retail=use(type)
  const service=util(type)||height>0&&height<=3.4&&a>150
  const tall=height>=25||levels>=8
  const broad=a>=100,wide=a>=190
  const kind=service?'utility':tall&&a>=70?'terrace':(apartment&&a>=40||retail&&a>=45||height>=11.3&&broad||wide)?'veranda':'low-masonry'
  const active=retail&&avenue(c.roadClass)&&finite(c.roadDistance)&&c.roadDistance>=0&&c.roadDistance<=28
  const material=String(f.material??f['building:material']??'')
  const wall=kind==='low-masonry'?(material==='brick'?'brick':type==='house'?'cream':a<45?'stone':a<76?'sand':'cream'):KITS[kind].wall
  return {...KITS[kind],wall,ground:retail?'shop':service?'blank':'entry',active,area:a,observedUse:retail}
}
function panel(f,box){
  const w=f.width,h=f.height
  if(!finite(w)||!finite(h)||w<2.4||w>140||h<2||h>180)return
  const p=Object.hasOwn(KITS,f.profile?.kind)?f.profile:architectureProfile(f),lod=clamp(Math.trunc(f.lod??2),0,2)
  if(!finite(lod))return
  const span=w-.40,eta=Math.min(.22,span*.08),soft=Math.min(span,130),high=Math.min(h-.11,3.16),cl=clamp(positive(f.clearance),0,1.65)
  const open=f.windows!==false,raster=Boolean(f.flat),lc=p.kind==='low-masonry',tc=p.kind==='terrace',vc=p.kind==='veranda'
  const xScale=Math.min(1,span/7)
  const width=Math.min(span*.71,13.3),lip=clamp(.17+cl, .17,tc?1.42:1.21)
  const facadeTrim=p.trim??'concrete',accent=lc?'brick':vc?'brick':'dark'
  if(p.kind==='utility'){
    box('soffit',0,h-.13,.09,span,.14,.20,'stone')
    if(h>2.32&&open&&lod)box('service-opening',0,1.15,.05,Math.min(4,span*.8),2.07,.09,'dark')
    return
  }
  const bandY=h-Math.min(.25,h*.10)
  box('roof-fascia',0,bandY,.09,soft,.19,.20,facadeTrim)
  if(tc){
    box('tower-pier-east', span*.34,h*.50,.12,Math.min(1.23,span*.14),h-.30,.25,facadeTrim)
    box('tower-pier-west',-span*.34,h*.50,.12,Math.min(.99,span*.13),h-.30,.25,'dark')
  }else if(vc){
    box('brick-screen-spine',span*.38,h*.50,.094,Math.min(1.2,span*.16),h-.39,.181,'brick')
  }else{
    box('concrete-jamb-left',-span*.46,h*.50,.082,eta,h-.30,.17,'concrete')
    box('concrete-jamb-right',span*.46,h*.50,.082,eta,h-.30,.17,'concrete')
    box('masonry-plinth',0,Math.min(.30,h*.14),.068,soft,Math.min(.46,h*.25),.14,'brick')
  }
  if(!lod)return
  if(p.ground==='shop'){
    const bays=Math.min(5,Math.max(1,Math.floor(soft/3.0))),bay=soft/bays
    box('retail-fascia',0,high-.19,.136,soft,.32,.26,p.active?'gold':'brick')
    for(let j=0;j<bays;j++){
      const u=(j+.5-bays*.5)*bay
      box('shop-glazing-'+j,u,high*.42,.049,bay-.15,high*.67,.10,'glass')
      box('shop-mullion-'+j,u-bay*.445,high*.48,.094,.083,high*.82,.16,'metal')
    }
    if(cl>.43&&h>=2.8)box('shop-weather-canopy',0,high-.47,cl/2+.15,soft*.985,.115,cl,p.active?'aqua':'concrete')
  }else if(p.ground==='entry'&&h>=2.4){
    const e=Math.min(3.0,span*.52)
    box('entry-recess',-span*.18,1.12,.05,e,2.03,.103,'dark')
    box('entry-lintel',-span*.18,2.25,.10,e+.13,.13,.26,facadeTrim)
  }
  if(raster)return
  const levels=positive(f.levels),floors=clamp(Math.round(levels||h/3.1),1,80),fh=h/floors
  if(fh<1.7)return
  const first=p.ground==='shop'||p.ground==='entry'?1:0,rows=[]
  for(let i=first;i<floors;i++){if(rows.length<(lod===2?5:3))rows.push(i);else break}
  if(!rows.length&&open&&p.ground==='blank')rows.push(0)
  const pods=Math.min(3,Math.max(1,Math.floor(width/3.8))),dw=width/pods,
    railH=Math.min(.78,fh*.27)
  for(const i of rows){
    const rise=i*fh
    if(rise+.16>h-.62)continue
    const wh=Math.min(2.08,fh*.59)
    const under=lc?.12:tc?.20:.18
    const levelY=rise+Math.min(.38,fh*.12)
    if(open&&!lc)box('window-bay-'+i,0,rise+fh*.57,.056,width*.91,wh,.111,'glass')
    if(lc){
      const bayCount=Math.min(4,Math.max(1,Math.floor(span/3.4))),bayW=span/bayCount
      for(let j=0;j<bayCount;j++){
        const u=(j+.5-bayCount/2)*bayW, dim=Math.min(2.22,bayW*.60)
        if(open)box('masonry-window-'+i+'-'+j,u,rise+fh*.56,.06,dim,wh,.112,'dark')
        box('masonry-band-'+i+'-'+j,u,rise+fh*.27,.104,dim+.12,.117,.23,'concrete')
        for(let k=0;k<(lod===2?4:2);k++)box('masonry-grille-'+i+'-'+j+'-'+k,u+(k/(lod===2?3:1)-.5)*dim*.74,rise+fh*.56,.126,.061,wh*.92,.083,p.screen??'dark')
      }
      continue
    }
    for(let j=0;j<pods;j++){
      const u=(j+.5-pods*.5)*dw,sw=dw-(tc?.34:.24)
      const df=(tc&&j%2?lip*.77:lip)
      const fy=levelY+under*.48
      box('veranda-slab-'+i+'-'+j,u,fy,df*.50-.025,sw,under,df,facadeTrim)
      if(df<.58){
        box('shallow-sill-'+i+'-'+j,u,levelY+.29,df*.48+.046,sw*.96,.29,.15,accent)
        continue
      }
      const front=df-.09
      box('rail-head-'+i+'-'+j,u,fy+railH+.09,front+.021,sw,.065,.076,p.screen??'dark')
      box('rail-kick-'+i+'-'+j,u,fy+.165,front+.018,sw,.057,.062,p.screen??'dark')
      const qty=lod===2?5:3
      for(let k=0;k<qty;k++)box('rail-picket-'+i+'-'+j+'-'+k,u+(k/(qty-1)-.5)*(sw-.15),fy+railH*.5+.11,front+.015,.048,railH-.018,.061,p.screen??'dark')
      if(vc&&lod===2&&i%2===1&&xScale>.67){
        const plan=Math.min(1.25,sw*.53)
        box('planter-'+i+'-'+j,u-sw*.29,fy+.27,front-df*.32,plan,.23,.25,'stone')
        box('plant-'+i+'-'+j,u-sw*.29,fy+.48,front-df*.31,plan*.92,.22,.25,'leaf')
      }
    }
  }
}
const orientation=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const onSegment=(a,b,q)=>Math.abs(orientation(a,b,q))<1e-9&&q[0]>=Math.min(a[0],b[0])-1e-9&&q[0]<=Math.max(a[0],b[0])+1e-9&&q[1]>=Math.min(a[1],b[1])-1e-9&&q[1]<=Math.max(a[1],b[1])+1e-9
const crosses=(a,b,c,d)=>(orientation(a,b,c)*orientation(a,b,d)<0&&orientation(c,d,a)*orientation(c,d,b)<0)||
  onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b)
function inside(q,r){
  let k=false
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[j],b=r[i]
    if(onSegment(a,b,q))return false
    if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])k=!k
  }
  return k
}
function fits(x,z,w,d,rings){
  const a=x-w/2,b=x+w/2,c=z-d/2,dv=z+d/2,rect=[[a,c],[b,c],[b,dv],[a,dv]]
  if(rect.some(q=>!inside(q,rings[0])||rings.slice(1).some(r=>inside(q,r))))return false
  for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){
    if(r[i][0]>=a&&r[i][0]<=b&&r[i][1]>=c&&r[i][1]<=dv)return false
    for(let k=0;k<4;k++)if(crosses(r[j],r[i],rect[k],rect[(k+1)%4]))return false
  }
  return true
}
function roof(f,box,local){
  const h=f.height,poly=f.footprint
  if(!finite(h)||h<4.5||h>180||!Array.isArray(poly)||poly.length<3)return
  const validRing=r=>Array.isArray(r)&&r.length>=3&&r.every(q=>Array.isArray(q)&&finite(q[0])&&finite(q[1]))
  const ll=f.holes??[]
  if(!validRing(poly)||!Array.isArray(ll)||!ll.every(validRing))return
  const rings=[poly,...ll].map(r=>r.map(local)),outer=rings[0],area=Math.abs(signedArea(outer))-rings.slice(1).reduce((n,r)=>n+Math.abs(signedArea(r)),0),p=Object.hasOwn(KITS,f.profile?.kind)?f.profile:architectureProfile({...f,pts:poly},{area})
  if(p.kind==='utility'||area<24)return
  let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity
  for(const q of outer){a=Math.min(a,q[0]);b=Math.max(b,q[0]);c=Math.min(c,q[1]);d=Math.max(d,q[1])}
  const vh=p.kind==='low-masonry'?1.35:Math.min(2.3,.13*h),rw=clamp((b-a)*.26,2.0,p.kind==='terrace'?4.8:3.1),rd=clamp((d-c)*.24,1.65,3.2)
  const stops=[[.68,.69],[.28,.73],[.74,.27],[.28,.26],[.5,.5],[.5,.73],[.73,.5],[.28,.52],[.5,.25]]
  let room
  for(const [u,v] of stops){const x=a+(b-a)*u,z=c+(d-c)*v;if(fits(x,z,rw+.64,rd+.64,rings)){room=[x,z];break}}
  if(!room)return
  const [x,z]=room, hasTank=area>=72&&h>=7.5&&p.kind!=='utility'
  box('stair-headhouse',x,h+vh*.5,z,rw,vh,rd,p.wall)
  box('headdoor',x,h+vh*.45,z+rd*.50+.035,Math.min(.9,rw*.45),vh*.78,.068,'dark')
  box('headhouse-lip',x,h+vh+.09,z,rw+.22,.18,rd+.23,p.trim)
  if(hasTank){
    const tw=Math.min(1.72,rw*.59),td=Math.min(1.59,rd*.62),ph=.19
    box('tank-plinth',x,h+vh+.18+ph/2,z,tw+.19,ph,td+.19,'stone')
    box('rcc-overhead-tank',x,h+vh+.18+ph+.38,z,tw,.76,td,'concrete')
    box('tank-cap',x,h+vh+.18+ph+.81,z,tw+.08,.10,td+.08,'roof')
  }
  if(p.kind!=='terrace'||!(f.lod>0)||area<160)return
  for(const [u,v] of [[.3,.32],[.58,.35],[.24,.55]]){
    const px=a+(b-a)*u,pz=c+(d-c)*v
    if(Math.abs(px-x)<rw*.50+1.33&&Math.abs(pz-z)<rd*.50+.82||!fits(px,pz,2.7,1.55,rings))continue
    box('roof-terrace-plinth',px,h+.17,pz,2.32,.34,1.19,'stone')
    box('roof-terrace-planting',px,h+.41,pz,2.12,.22,1.01,'green')
    return
  }
}
export function emitArchitecture(kind,s,box,local){
  if(kind==='uttara-facade')panel(s,box)
  if(kind==='uttara-roof')roof(s,box,local)
}
