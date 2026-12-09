import {geometry,swatch} from './render-geometry.js'
import {painterGap} from './painter-grid.js'

const roadId='w24545831:266683337:266683486'
const range=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))]
const nearby=(a,b,pad=0)=>a[0]<=b[2]+pad&&a[1]<=b[3]+pad&&a[2]>=b[0]-pad&&a[3]>=b[1]-pad
const ground=f=>!(+f.layer||0)&&!(f.tunnel&&f.tunnel!=='no')&&!(f.bridge&&f.bridge!=='no')

function obstacles(model,b,cells){
 const out=[]
 for(const c of cells){const k=range(c.corners);if(nearby(k,b))out.push([k,c.corners])}
 for(const g of model.groups){
  if(!['roads','water','channels'].includes(g.layer)||!nearby(g.b,b,32))continue
  for(const o of g.features){
   if(!nearby(o.b,b,32))continue
   const m=geometry({features:[o]},null,new Map()).main
   for(let i=0;i<m.i.length;i+=3){
    const p=m.i.slice(i,i+3).map(k=>[Math.fround(m.v[k*11]),-Math.fround(m.v[k*11+2])])
    const k=range(p)
    if(nearby(k,b)&&Math.abs((p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]))>1e-7)out.push([k,p])
   }
  }
 }
 return out
}

function cable(mesh,a,b,ha,hb,sag,r,mat){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len
 let before
 for(let j=0;j<=7;j++){
  const t=j/7,x=a[0]+dx*t,z=a[1]+dz*t,y=ha+(hb-ha)*t-4*sag*t*(1-t)
  const ring=[[0,1],[1,0],[0,-1],[-1,0]].map(([w,h])=>mesh.vert(x+nx*w*r,y+h*r,z+nz*w*r,nx*w,h,nz*w,mat,0,0,0,0))
  if(before)for(let k=0;k<4;k++)mesh.quad(before[k],before[(k+1)%4],ring[(k+1)%4],ring[k])
  before=ring
 }
}

export function emitPainterStreetFurniture(mesh,model,cells,emitDetail){
 const counts={bounds:null,sidewalks:0,trees:0,poles:0,lamps:0,wires:0,lightPoints:[]}
 const road=model?.registry?.get('roads:'+roadId)
 if(!cells?.length||!road||road.f.name!=='Road 6'||!ground(road.f)||road.profile||!(road.width>=4&&road.width<=8))return counts
 const p=road.streetPath||road.rr[0]
 if(p.length!==2||p.some(v=>!Number.isFinite(v[0]+v[1])))return counts
 let [a,b]=p
 if(String(road.f.startNode)==='266683486')[a,b]=[b,a]
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
 if(!(len>57&&len<80))return counts
 const tx=dx/len,tz=dz/len,nx=tz,nz=-tx,yaw=Math.atan2(tx,tz)
 const at=(s,e)=>[a[0]+s*tx+e*nx,a[1]+s*tz+e*nz]
 const rect=(lo,hi,c,d)=>[at(lo,c),at(hi,c),at(hi,d),at(lo,d)]
 const half=road.width/2,lo=9,hi=len-9,inside=half+.08,outside=half+2
 const bounds=range(rect(lo-2,hi+2,-outside-1.5,outside+1.5)),blocked=obstacles(model,bounds,cells)
 const clear=r=>{const k=range(r);return !blocked.some(([b,p])=>nearby(k,b,.025)&&painterGap(r,p)<.025)}
 const box=(s,e,y,w,h,d,swatch,extra)=>{const [x,z]=at(s,e);mesh.box({x,z,y,w,h,d,swatch,yaw,...extra})}
 const dark=swatch('dark'),top=.275
 for(const sign of [-1,1]){
  if(!clear(rect(lo,hi,sign*inside,sign*outside)))continue
  counts.sidewalks++
  const mid=sign*(inside+outside)/2
  box((hi+lo)/2,mid,.093,outside-inside,.286,hi-lo,'stone')
  const bays=Math.ceil((hi-lo)/2.55),step=(hi-lo)/bays
  for(let i=0;i<bays;i++){
   const s=lo+(i+.5)*step
   box(s,mid,top-.021,outside-inside-.026,.042,step-.022,i%7===2?'cream':i%5===0?'stone':'concrete')
   box(s,sign*(inside+.088),top+.014,.176,.066,step-.015,i%8===0?'stone':'plaster')
  }
  const detail=(kind,s,offset,args)=>{
   if(!emitDetail)return 0
   const [x,z]=at(s,sign*(half+offset))
   return emitDetail(kind,{id:'painter:road6:'+kind+':'+sign+':'+s.toFixed(2),x,z,y:top,lod:2,...args},q=>{
    if(kind==='lamp'&&q.part==='luminaire'&&q.swatch==='light')counts.lightPoints.push([q.x,q.y,q.z])
    mesh.box(q.swatch==='light'?{...q,solidBottom:true}:q)
   })
  }
  for(const [i,f] of (sign<0?[.13,.52,.88]:[.05,.39,.78]).entries()){
   const s=lo+(hi-lo)*f
   if(detail('tree',s,.61,{height:[4.2,5.1,4.6][i],width:[2.05,2.5,1.95][i],yaw:yaw+i*.9})){
    box(s,sign*(half+.61),top+.009,.67,.018,.85,'mud')
    counts.trees++
   }
  }
  if(sign>0){
   for(const f of [.20,.58,.93]){
    const s=lo+(hi-lo)*f
    if(detail('lamp',s,.53,{height:5.45,yaw:Math.atan2(-nx,-nz)}))counts.lamps++
   }
  }else{
   const posts=[.025,.38,.70,.975].map((f,i)=>{
    const s=lo+(hi-lo)*f,e=sign*(half+.50),h=6.18+(i%2)*.16
    box(s,e,h/2,.18,h,.18,'concrete',{shape:'shaft'})
    box(s,e,.51,.22,.46,.22,'white',{shape:'shaft'})
    box(s,e,.30,.23,.13,.23,'oxide',{shape:'shaft'})
    box(s,e,h-.22,.90,.095,.10,'metal')
    for(const q of [-.31,.31])box(s,e+q,h-.10,.095,.16,.095,'aqua',{shape:'shaft'})
    counts.poles++
    return {s,e,h}
   })
   for(let i=1;i<posts.length;i++)for(const [k,d] of [-.31,.31,0].entries()){
    const p=posts[i-1],q=posts[i],drop=k===2?1.12:.17
    cable(mesh,at(p.s,p.e+d),at(q.s,q.e+d),p.h-drop,q.h-drop,k===2?.58:.31+.09*k,k===2?.041:.029,dark)
    counts.wires++
   }
  }
 }
 if(counts.sidewalks)counts.bounds=bounds
 return counts
}
