const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const text=x=>typeof x==='string'?x.trim():''
const key=x=>typeof x==='string'&&/^[nwr][1-9]\d*$/.test(x)
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const cmp=(a,b)=>a<b?-1:a>b?1:0
const allowed=/^[a-z][a-z0-9_]{0,37}$/
const denied=/^(no|unknown|disused|abandoned|construction|proposed|vacant|closed|mall|marketplace|wholesale|storage|e-commerce)$/
const food=/^(bakery|butcher|convenience|deli|food|frozen_food|greengrocer|supermarket|seafood|spices|tea|pastry)$/
const eatery=/^(restaurant|cafe|fast_food|confectionery|ice_cream|food_court)$/
const counters=/^(hardware|building_materials|paint|trade|electronics|computer|mobile_phone|doityourself|car_parts|electrical)$/
const dress=/^(clothes|shoes|fabric|tailor|fashion_accessories|boutique|jewelry|optician)$/
function ground(s){
  if(String(s.location??'').trim().toLowerCase()==='underground')return 'no'
  if(s.level!=null&&String(s.level).trim()!==''){
    const parts=String(s.level).split(';').map(x=>x.trim())
    if(parts.some(x=>/^[+\-]?0(?:\.0+)?$/.test(x)))return 'ground-tag'
    return 'no'
  }
  return 'floor-unspecified'
}
function label(name){
  if(typeof name!=='string'||Array.from(name).length>112||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(name))return ''
  return name.trim()
}
export function attachedShopEvidence(building,list){
  if(!building||typeof building.id!=='string'||!Array.isArray(list))return []
  const accepted=new Map()
  for(const f of list){
    if(!f||!key(f.id)||f.buildingId!==building.id||!['unique-cover','same-source-footprint'].includes(f.attachment)||!point(f.center))continue
    if(f.attachment==='same-source-footprint'&&f.id!==building.id&&f.id!==building.osmId)continue
    const kind=text(f.kind??f.shop).toLowerCase(),level=ground(f)
    if(!allowed.test(kind)||denied.test(kind)||level==='no')continue
    const name=label(f.name),record={id:f.id,kind:kind,center:[...f.center],name,level,attachment:f.attachment}
    const prior=accepted.get(f.id)
    if(prior&&prior.level!==record.level&&record.level!=='ground-tag')continue
    if(!prior||prior.level!==record.level||cmp(JSON.stringify(record),JSON.stringify(prior))<0)accepted.set(f.id,record)
  }
  return [...accepted.values()].sort((a,b)=>cmp(a.id,b.id))
}
const frontGroup=kind=>eatery.test(kind)?'eatery':food.test(kind)?'produce':counters.test(kind)?'counter':dress.test(kind)?'display':'service'
const pattern=(t)=>t==='produce'?['green','stone','glass']:t==='counter'?['stone','dark','dark']:t==='display'?['cream','brick','glass']:t==='eatery'?['brick','concrete','glass']:['aqua','concrete','glass']
function frontagePlan(s,profile,local){
  if(!Number.isFinite(s.width)||!Number.isFinite(s.height)||s.width<3.2||s.height<2.64||!profile.frontageEligible)return []
  const width=Math.min(130,s.width-.42),h=Math.min(3.11,s.height-.22),cl=Number.isFinite(s.clearance)?clamp(s.clearance,0,1.6):0,limit=width*.5
  const found=[]
  for(const f of profile.shops??[]){
    if(!f||!point(f.center)||typeof local!=='function')continue
    const [x,z]=local(f.center),back=f.attachment==='same-source-footprint'?20:f.level==='ground-tag'?18:6.5
    if(!Number.isFinite(x+z)||Math.abs(x)>limit+.27||z>.18||z< -back)continue
    found.push({x:clamp(x,-limit+.78,limit-.78),z,f})
  }
  found.sort((a,b)=>a.x-b.x||cmp(a.f.id,b.f.id))
  const groups=[]
  for(const c of found){
    const last=groups.at(-1)
    if(last&&c.x-last.c.x<1.64){last.members.push(c);last.at=c.x}
    else groups.push({c,at:c.x,members:[c]})
  }
  const candidates=groups.map(g=>{
    const q=g.members.sort((a,b)=>Math.abs(a.z)-Math.abs(b.z)||cmp(a.f.id,b.f.id))[0]
    return {...q,ids:g.members.map(m=>m.f.id).sort(cmp)}
  }).sort((a,b)=>Number(b.f.level==='ground-tag')-Number(a.f.level==='ground-tag')||Math.abs(a.z)-Math.abs(b.z)||cmp(a.f.id,b.f.id)).slice(0,5).sort((a,b)=>a.x-b.x)
  if(!candidates.length){
    if((profile.shops??[]).length||!profile.retailBuilding)return []
    return [{id:'retail-use',type:'service',x:0,w:Math.min(3.8,width*.76),h,cl,name:'',ifSeen:'mapped-retail-unlocated',sourceIds:[]}]
  }
  return candidates.map((q,i)=>{
    const a=i?(candidates[i-1].x+q.x)*.5+.14:-limit+.04,b=i+1<candidates.length?(candidates[i+1].x+q.x)*.5-.14:limit-.04
    const left=Math.max(a,q.x-1.8),right=Math.min(b,q.x+1.8),found=q.f,group=frontGroup(found.kind)
    return {id:found.id,type:group,x:(left+right)*.5,w:right-left,h,cl,name:q.ids.length===1?found.name:'',
      ifSeen:found.level==='ground-tag'?'mapped-ground-tenant':'mapped-tenant-floor-unknown',sourceIds:q.ids}
  }).filter(p=>p.w>=1.30)
}
export function shopfronts(s,profile,box,local){
  const result=frontagePlan(s,profile,local)
  for(const p of result){
    const [band,trim,infill]=pattern(p.type),w=p.w,h=p.h,u=p.x,depth=p.cl
    const part=(k,...a)=>box('shop:'+p.id+':'+k,...a)
    const frameH=h-.34, frameMid=frameH*.5
    part('inset-opening',u,frameMid,.025,w-.07,frameH,.052,infill)
    part('frame-left',u-w*.47,frameMid,.073,.074,frameH,.141,trim)
    part('frame-right',u+w*.47,frameMid,.073,.074,frameH,.141,trim)
    part('unlettered-fascia',u,h-.145,.093,w,.23,.182,band)
    part('rolled-shutter-hood',u,h-.386,.096,w-.13,.145,.19,'metal')
    for(let i=0;i<3;i++)part('shutter-seam-'+i,u,h-.42+i*.041,.196,w-.19,.014,.026,'stone')
    if(p.type==='counter'){
      part('service-counter',u-.18,h*.321,.085,w*.70,.21,.166,'concrete')
    }else{
      part('door-post',u+w*.15,frameMid,.088,.068,frameH,.115,'metal')
      part('display-sill',u-w*.16,.46,.092,w*.52,.088,.15,'concrete')
    }
    if(depth>=.39){
      const length=Math.min(.48,depth-.11)
      part('raised-entry-ledge',u,.109,length*.45,w*.97,.213,length,'stone')
    }
    if(depth>=.70&&h>=2.82&&p.type!=='counter'){
      const length=Math.min(p.type==='produce'?.92:.64,depth-.11),dy=h-.255
      part('awning-deck',u,dy,length*.44,w*.97,.071,length,band)
      part('awning-dropped-lip',u,dy-.076,length*.91,w*.97,.109,.061,band)
    }
  }
  return result
}
