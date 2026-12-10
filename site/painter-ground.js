import {hash} from './render-geometry.js'

const uv=[[0,0],[1,0],[1,1],[0,1]]
const lerp=(a,b,t)=>a+(b-a)*t
const width=.11

export function emitGroundPlace(draw,c,kind,joined,y){
 const p=c.corners,seed=hash(c.id)
 const at=(u,v,h)=>[lerp(lerp(p[0][0],p[1][0],u),lerp(p[3][0],p[2][0],u),v),y+h,lerp(lerp(p[0][1],p[1][1],u),lerp(p[3][1],p[2][1],u),v)]
 const quad=(a,b,c,d,mat)=>{draw(a,b,c,mat);draw(a,c,d,mat)}
 const rectangle=(u,v,s,t,h,mat)=>quad(at(u,v,h),at(s,v,h),at(s,t,h),at(u,t,h),mat)
 const turf=.035
 if(kind==='open'){rectangle(0,0,1,1,turf,'stone');return y+turf}
 const inner=.5-width,outer=.5+width,walk=turf+.035,lo=turf+.004,hi=walk+.028,rim=.035
 const tx=(seed&1)?.20:.80,tz=(seed&2)?.20:.80,bx=1-tx,bz=tz<.5?.65:.35
 const seatEdge=bx<.5?3:1,cuts=[0,rim,.14,inner,outer,.86,1-rim,1]
 for(let j=1;j<cuts.length;j++)for(let i=1;i<cuts.length;i++){
  const l=cuts[i-1],b=cuts[j-1],r=cuts[i],t=cuts[j],u=(l+r)*.5,v=(b+t)*.5
  const crossU=u>inner&&u<outer,crossV=v>inner&&v<outer
  const path=crossU&&(crossV||v<inner&&joined[0]||v>outer&&joined[2])||
             crossV&&(u<inner&&(joined[3]||seatEdge===3&&u>.14)||u>outer&&(joined[1]||seatEdge===1&&u<.86))
  const curb=(!joined[0]&&v<rim||!joined[1]&&u>1-rim||!joined[2]&&v>1-rim||!joined[3]&&u<rim)&&!(joined[0]&&v<rim||joined[1]&&u>1-rim||joined[2]&&v>1-rim||joined[3]&&u<rim)
  rectangle(l,b,r,t,path?walk:curb?hi:turf,path?'sand':curb?'cream':'green')
 }
 for(let e=0;e<4;e++){
  if(joined[e])continue
  const a=uv[e],b=uv[(e+1)%4],advance=uv[(e+2)%4]
  const point=(t,h)=>at(lerp(a[0],b[0],t)+(advance[0]-b[0])*rim,lerp(a[1],b[1],t)+(advance[1]-b[1])*rim,h)
  quad(point(rim,hi),point(1-rim,hi),point(1-rim,lo),point(rim,lo),'brick')
 }
 const span=Math.min(...p.map((a,i)=>Math.hypot(a[0]-p[(i+1)%4][0],a[1]-p[(i+1)%4][1])))
 const scale=Math.min(1,span/8)
 const ring=(u,v,h,ru,rv,n,phase)=>Array.from({length:n},(_,i)=>{
  const a=phase+i*2*Math.PI/n
  return at(u+ru*Math.cos(a),v+rv*Math.sin(a),turf+h*scale)
 })
 const layers=(rings,mat,cap)=>{
  for(let j=1;j<rings.length;j++)for(let i=0;i<rings[j].length;i++){
   const k=(i+1)%rings[j].length
   quad(rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i],typeof mat==='string'?mat:mat(j,i))
  }
  if(cap){const r=rings.at(-1);for(let i=1;i+1<r.length;i++)draw(r[0],r[i],r[i+1],cap)}
 }
 const angle=(seed>>>8)%32*.19
 const canopy=(x,z,bottom,high,r)=>{
  layers([[0,.16],[.26,.91],[.64,1],[.87,.69],[1,.17]].map(([h,f])=>ring(x,z,bottom+h*(high-bottom),r*f,r*.86*f,7,angle)),(j,i)=>j===1?'moss':j===4&&i%4===0?'green':'leaf','leaf')
 }
 const tree=(seed>>>5)%5!==0
 const bed=ring(tx,tz,.02,.148,.135,10,angle)
 for(let i=1;i+1<bed.length;i++)draw(bed[0],bed[i],bed[i+1],'moss')
 const height=tree?2.35+(seed%5)*.13:1.04
 if(tree){
  layers([ring(tx,tz,0,.036,.033,7,angle),ring(tx,tz,.71,.020,.018,7,angle),ring(tx+.012,tz,1.79,.012,.012,7,angle)],'trunk','trunk')
  canopy(tx+.006,tz,1.23,height,.122)
  canopy(tx-.042,tz+.025,1.12,height-.37,.091)
 }else canopy(tx,tz,.10,height,.115)
 const box=(l,b,r,t,lo,hi,mat)=>{
  const row=h=>[[l,b],[r,b],[r,t],[l,t]].map(([u,v])=>at(u,v,turf+h*scale))
  layers([row(lo),row(hi)],mat,mat)
 }
 for(const x of [-.074,.074])box(bx+x-.012,bz-.019,bx+x+.012,bz+.019,0,.39,'concrete')
 box(bx-.114,bz-.029,bx+.114,bz+.029,.36,.46,'terracotta')
 return y+turf+height*scale
}
