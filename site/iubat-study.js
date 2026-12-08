const outline=[[1192.7,2782.6],[1223.1,2791.5],[1221.6,2795.7],[1216.3,2811.3],[1190.8,2802.7],[1188.6,2809.4],[1173,2804.1],[1171.5,2808.4],[1146.9,2800.1],[1156,2773.3],[1173.5,2779.2],[1170.9,2786.8],[1180.9,2790.2]].map(Object.freeze)
const mappedName='International University of Business Agriculture and Technology'
const headingRows=13, height=39.8
const footprintsEqual=(ring)=>Array.isArray(ring)&&ring.length===outline.length&&
  outline.some((_,start)=>[1,-1].some(dir=>ring.every((q,i)=>{
    const p=outline[(start+dir*i+outline.length)%outline.length]
    return Array.isArray(q)&&q.length===2&&Math.hypot(q[0]-p[0],q[1]-p[1])<.055
  })))
export const iubatStudy=Object.freeze({
  id:'w490287434', title:'IUBAT academic building', exactMappedFootprint:true,
  observedArchitecture2022:'frontal red-orange and pale façade, recessed entrance, four visible solar fields in two wings',
  historicalSourceLevels:6, visibleFacadeBands:headingRows, illustrativeHeightMetres:height,
  heightStatus:'modeled from visible bands, not surveyed',
  frontBearingDegrees:161.4, baseWall:'white',baseRoof:'roof',
  availableViews:Object.freeze(['south-southeast front','east-southeast oblique']),
  unmodeled:Object.freeze(['north elevation details','outer end elevations','surveyed height','exact photovoltaic panel count','campus landscape and interiors']),
  references:Object.freeze([
    'https://iubat.edu/contact/',
    'https://iubat.edu/wp-content/uploads/2023/03/IUBAT-Newsletter-2022.pdf#page=34',
    'https://iubat.edu/wp-content/uploads/2023/03/IUBAT-Newsletter-2022.pdf#page=35',
    'https://iubat.edu/ctrtc/',
    'https://iubat.edu/sustainable-development-2025/'
  ])
})
export function isIubatStudy(f){
  return !!f&&f.id===iubatStudy.id&&f.osmId===iubatStudy.id&&f.type==='university'&&
    f.name===mappedName&&(!f.holes||Array.isArray(f.holes)&&!f.holes.length)&&footprintsEqual(f.pts)
}
const norm=(x,z)=>{const n=Math.hypot(x,z);return [x/n,z/n]}
const origin=[1185,2796],axis=norm(outline[10][0]-outline[9][0],outline[10][1]-outline[9][1]),north=[-axis[1],axis[0]]
const local=([x,z])=>[(x-origin[0])*axis[0]+(z-origin[1])*axis[1],(x-origin[0])*north[0]+(z-origin[1])*north[1]]
const world=(u,v)=>[origin[0]+axis[0]*u+north[0]*v,origin[1]+axis[1]*u+north[1]*v]
const localOutline=outline.map(local),roofs=Object.freeze([
 Object.freeze({name:'west',u:-25.65,v:2.38,w:12.15,d:18.5,rows:7}),
 Object.freeze({name:'east',u:19.55,v:-4.85,w:24.4,d:14,rows:6})
])
const geoYaw=(dx,dz)=>Math.atan2(-dz,dx)
function inside(x,z,ring){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[j],[c,d]=ring[i]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
  }
  return hit
}
function rackFits(r){
  const a=r.u-r.w*.5-.19,b=r.u+r.w*.5+.19,c=r.v-r.d*.5-.19,d=r.v+r.d*.5+.19
  if(![a,b].every(x=>[c,d].every(z=>inside(x,z,localOutline))))return false
  for(const [u,v] of localOutline)if(u>=a&&u<=b&&v>=c&&v<=d)return false
  const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
  const box=[[a,c],[b,c],[b,d],[a,d]]
  return !localOutline.some((p,i)=>{
    const q=localOutline[(i+1)%localOutline.length]
    return box.some((r,j)=>{
      const s=box[(j+1)%box.length]
      return turn(p,q,r)*turn(p,q,s)<=0&&turn(r,s,p)*turn(r,s,q)<=0&&
        Math.max(Math.min(p[0],q[0]),Math.min(r[0],s[0]))<=Math.min(Math.max(p[0],q[0]),Math.max(r[0],s[0]))&&
        Math.max(Math.min(p[1],q[1]),Math.min(r[1],s[1]))<=Math.min(Math.max(p[1],q[1]),Math.max(r[1],s[1]))
    })
  })
}
export function emitIubatStudy(f,emitBox){
  if(!isIubatStudy(f)||typeof emitBox!=='function')return null
  let count=0
  const emit=(part,x,y,z,w,h,d,yaw,swatch,surface)=>{
    emitBox({id:'iubat:'+part,part,x,y,z,w,h,d,yaw,swatch,surface})
    count++
  }
  const photos=[{edge:9,style:'west',bays:3},{edge:10,style:'west-return',bays:2},
    {edge:11,style:'glazed-approach',bays:3},{edge:12,style:'rust-cheek',bays:0},{edge:0,style:'east',bays:5}]
  const floor=(height-1.25)/headingRows
  for(const {edge,style,bays} of photos){
    const a=outline[edge],b=outline[(edge+1)%outline.length]
    const [u,v]=norm(b[0]-a[0],b[1]-a[1]),face=[v,-u],len=Math.hypot(b[0]-a[0],b[1]-a[1])
    const c=[(a[0]+b[0])/2,(a[1]+b[1])/2],yaw=geoYaw(u,v)
    const part=(slot,x,y,o,w,h,d,color)=>emit(style+':'+slot,c[0]+x*u+o*face[0],y,c[1]+x*v+o*face[1],w,h,d,yaw,color,'documented-front')
    const span=len-.17,cheek=style==='rust-cheek',recess=style==='glazed-approach'
    part('foot-coat',0,.32,.05,span,.58,.113,'stone')
    part('roof-fascia-orange',0,height-.66,.068,span,.31,.14,'oxide')
    part('roof-edge-ivory',0,height-.265,.086,span,.47,.177,'oxide')
    const bay=(span-.40)/Math.max(1,bays)
    for(let row=0;row<headingRows;row++){
      const y=1.0+row*floor
      part('ivory-slab-'+row,0,y+.16,.074,span,.20,.15,'white')
      if(cheek){part('solid-terracotta-'+row,0,y+(.285+floor-.017)*.5,.082,span,floor-.302,.16,'oxide');continue}
      for(let col=0;col<bays;col++){
        const x=(col+.5-bays/2)*bay,w=Math.max(.35,bay-(recess?.36:style==='east'?1.06:.82))
        if(!(recess&&row===0)){
          part('window-opening-'+row+'-'+col,x,y+1.79,.086,w,1.25,.128,'glass')
          part('orange-spandrel-'+row+'-'+col,x,y+.67,.099,w,.67,.149,'oxide')
          const ribs=style==='east'?3:2
          for(let k=1;k<ribs;k++)part('mullion-'+row+'-'+col+'-'+k,x+(k/ribs-.5)*w,y+1.79,.176,.073,1.25,.065,'metal')
        }
      }
    }
    if(!cheek){
      for(let j=0;j<=bays;j++){
        const at=(j-bays*.5)*bay
        part('ivory-pier-'+j,at,height*.5,.133,recess?.31:style==='east'?1.02:.84,height-1.17,.182,'white')
      }
    }
    if(recess){
      part('entrance-glazing',0,1.59,.12,Math.min(span*.81,8.2),2.50,.205,'dark')
      const depth=3.62,cover=Math.min(span*.92,9.45)
      part('entrance-portico-roof',0,3.48,depth*.43,cover,.34,depth,'white')
      part('entrance-portico-fascia',0,3.55,depth*.93-.048,cover,.42,.15,'cream')
      for(const u of [-.39,-.13,.13,.39])part('entrance-column-'+u,u*cover,1.81,depth*.82,.46,3.12,.49,'white')
      for(let i=0;i<3;i++){
        const level=.172*(i+1)
        part('approach-step-'+i,0,level*.5,depth*.65+(.82-i*.40),cover+.11,level,.80,'oxide')
      }
    }
  }
  for(const r of roofs){
    if(!rackFits(r))continue
    const h=height,step=r.d/r.rows,divide=Math.floor(r.rows/2)
    for(let i=0;i<r.rows;i++){
      const gap=(i===divide-1||i===divide) ? .70 : 0
      const u=r.u,v=r.v+(i+.5-r.rows/2)*step+(i<divide?-gap:gap)*.5,[x,z]=world(u,v)
      const field=r.name+'-'+(i<divide?'a':'b')
      emit('solar:'+field+':rack-'+i,x,h+.29,z,r.w,.14,step-.27-gap,geoYaw(...axis),'dark','documented-roof-zone')
      emit('solar:'+field+':glass-'+i,x,h+.38,z,r.w-.11,.048,step-.39-gap,geoYaw(...axis),'glass','documented-roof-zone')
      for(const j of [-.35,-.18,0,.18,.35]){
        const q=world(u+j*r.w,v)
        emit('solar:'+field+':joint-'+i+':'+j,...[q[0],h+.417,q[1],.026,.023,step-.42-gap,geoYaw(...axis),'metal','documented-roof-zone'])
      }
    }
  }
  return {...iubatStudy,geometryParts:count,origin:[...origin],modeledEdges:photos.map(s=>s.edge)}
}
