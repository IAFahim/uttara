const tau=Math.PI*2,halfPi=Math.PI/2,cos=Math.cos,sin=Math.sin,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const ground=f=>!(Number(f.layer)||0)&&!(f.bridge&&f.bridge!=='no')&&!(f.tunnel&&f.tunnel!=='no')
const street=f=>ground(f)&&/^(primary|secondary|tertiary|residential|unclassified|living_street|service|road)$/.test(f.highway)
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const turn=(a,b,c)=>[b[0]-a[0],b[1]-a[1],c[0]-b[0],c[1]-b[1]]
export function roundStreetPath(p,w){
 if(p.length<3||!(w>0))return p
 let out=null
 for(let i=1;i<p.length-1;i++){
  const a=p[i-1],b=p[i],c=p[i+1],s=turn(a,b,c),l=Math.hypot(s[0],s[1]),r=Math.hypot(s[2],s[3])
  const angle=Math.atan2(Math.abs(s[0]*s[3]-s[1]*s[2]),s[0]*s[2]+s[1]*s[3]),sn=sin(angle/2),cs=cos(angle/2)
  const d=Math.min(l*.24,r*.24,8,.8/(sn||1))
  if(angle<.075||angle>1.92||d<.15||d*cs*cs<(w*.5+.2)*sn){if(out)out.push(b);continue}
  if(!out)out=p.slice(0,i)
  const u=mix(b,a,d/l),v=mix(b,c,d/r),steps=2*Math.max(1,Math.ceil(angle/.30))
  out.push(u)
  for(let j=1;j<steps;j++){const t=j/steps;out.push(mix(mix(u,b,t),mix(b,v,t),t))}
  out.push(v)
 }
 if(!out)return p
 out.push(p.at(-1));return out
}
function bounds(p){let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const [x,z] of p){a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z)}return [a,b,c,d]}
function overlap(a,b){return a[0]<=b[2]&&b[0]<=a[2]&&a[1]<=b[3]&&b[1]<=a[3]}
function cells(b,fn){for(let x=Math.floor(b[0]/64);x<=Math.floor(b[2]/64);x++)for(let z=Math.floor(b[1]/64);z<=Math.floor(b[3]/64);z++)fn(x+','+z)}
export function walkRoadSections(p,width,visit){
 if(p.length<2)return
 let prev=null,length=0
 for(let i=0;i<p.length;i++){
  const d=i+1<p.length?dist(p[i],p[i+1]):0
  const next=i+1<p.length?[-(p[i+1][1]-p[i][1])/d,(p[i+1][0]-p[i][0])/d]:prev
  if(!prev)prev=next
  const x=prev[0]+next[0],z=prev[1]+next[1],n=Math.hypot(x,z),nx=n>.04?x/n:next[0],nz=n>.04?z/n:next[1]
  const k=width*.5/Math.max(.52,nx*next[0]+nz*next[1])
  visit(i,[p[i][0]-nx*k,p[i][1]-nz*k],[p[i][0]+nx*k,p[i][1]+nz*k],length)
  length+=d;prev=next
 }
}
const side=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
function separates(a,b){
 const s=Math.sign(side(...a));if(!s)return true
 for(let i=0;i<3;i++){const p=a[i],q=a[(i+1)%3],eps=1e-8*dist(p,q)
  if(b.every(r=>s*side(p,q,r)<=eps))return true
 }return false
}
function intersectsTris(a,b){return a.some(s=>b.some(t=>!separates(s,t)&&!separates(t,s)))}
const fan=r=>r.slice(2).map((v,i)=>[r[0],r[i+1],v])
function obstacleIndex(groups,sourceBounds,envelopeFor){
 const grid=new Map
 const put=(b,o,tris)=>{const row={b,o,tris};cells(b,k=>{let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(row)})}
 for(const g of groups)for(const o of g.features){
  if(g.layer==='buildings'||g.layer==='water'){put(sourceBounds?.get(o.id)||o.b||bounds(o.rr[0]),o);continue}
  if(g.layer!=='roads'||!ground(o.f))continue
  let prev
  const visit=(_,a,b)=>{if(prev){const r=[prev[0],prev[1],b,a];put(bounds(r),o,fan(r))}prev=[a,b]}
  const envelope=envelopeFor?.(o)
  if(envelope)for(const s of envelope.slices)visit(null,s.l,s.r)
  else walkRoadSections(o.streetPath||o.rr[0],o.width,visit)
 }
 return {put,has:(b,tris)=>{let hit=false;cells(b,k=>{if(hit)return;for(const p of grid.get(k)||[])if(overlap(b,p.b)&&(!p.tris||intersectsTris(tris,p.tris))){hit=true;break}});return hit}}
}
function arm(o,rev){
 const p=o.streetPath||o.rr[0],a=rev?p.at(-1):p[0],b=rev?p.at(-2):p[1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
 return {o,a,rev,l,dir:Math.atan2(dz,dx),r:o.width/2,u:[dx/l,dz/l]}
}
function ringPair(a,b,angle){
 const p=a.a,center=(rr,t)=>[p[0]+rr*cos(t),p[1]+rr*sin(t)]
 if(angle>Math.PI+.06&&angle<tau-.5){
  const gap=angle-Math.PI,n=2*Math.max(1,Math.ceil(gap/.28/2)),edge=[]
  for(let i=0;i<=n;i++)edge.push(center(a.r+(b.r-a.r)*i/n,a.dir+halfPi+gap*i/n))
  return [[p,...edge.slice(0,n/2+1)],[p,...edge.slice(n/2)]]
 }
 if(angle<.76||angle>2.62)return
 const cs=cos(angle),sn=sin(angle),x=(a.r*cs+b.r)/sn,z=(b.r*cs+a.r)/sn
 const d=Math.min(2.1,a.r*.85,b.r*.85)
 if(d<.2||x<.15||z<.15||x+d>a.l*.80||z+d>b.l*.80)return
 const h=[p[0]+a.u[0]*x-a.u[1]*a.r,p[1]+a.u[1]*x+a.u[0]*a.r],u=[h[0]+a.u[0]*d,h[1]+a.u[1]*d],v=[h[0]+b.u[0]*d,h[1]+b.u[1]*d]
 const edge=Array.from({length:9},(_,i)=>{const t=i/8;return mix(mix(u,h,t),mix(h,v,t),t)})
 return [[h,...edge.slice(0,5)],[h,...edge.slice(4)]]
}
export function prepareStreetGeometry(groups,sourceBounds,envelopeFor){
 const nodes=new Map
 for(const group of groups){if(group.layer!=='roads')continue
  for(const o of group.features){delete o.streetPath;delete o.streetCorners
   if(street(o.f)){const p=roundStreetPath(o.rr[0],o.width);if(p!==o.rr[0])o.streetPath=p}
   for(const [node,rev] of [[o.f.startNode,false],[o.f.endNode,true]])if(node!=null){let a=nodes.get(node);if(!a)nodes.set(node,a=[]);a.push(arm(o,rev))}
  }
 }
 const obstructed=obstacleIndex(groups,sourceBounds,envelopeFor)
 for(const node of [...nodes.keys()].sort((a,b)=>a-b)){
  const arms=nodes.get(node)
  if(arms.length<2||arms.length>7||arms.some(a=>!street(a.o.f)||!a.l||!Number.isFinite(a.r)||a.r<=0||dist(a.a,arms[0].a)>1e-5))continue
  arms.sort((a,b)=>a.dir-b.dir||String(a.o.id).localeCompare(String(b.o.id)))
  const gaps=arms.map((a,i)=>(arms[(i+1)%arms.length].dir-a.dir+tau)%tau)
  if(gaps.some(g=>g<.25))continue
  for(let i=0;i<arms.length;i++){const a=arms[i],b=arms[(i+1)%arms.length]
   const reach=(arm,left)=>{const q=arm.o.envelope?.slices;if(!q)return arm.r;const s=q.at(arm.rev?-1:0);return arm.r*((left!==arm.rev)?s.hi:-s.lo)}
   const ar=reach(a,true),br=reach(b,false);if(ar<.1||br<.1)continue
   const rings=ringPair({...a,r:ar},{...b,r:br},gaps[i]);if(!rings)continue
   const bound=bounds([...rings[0],...rings[1]]),tris=[...fan(rings[0]),...fan(rings[1])]
   if(obstructed.has(bound,tris))continue
   obstructed.put(bound,null,tris)
   for(const [owner,ring] of [[a.o,rings[0]],[b.o,rings[1]]]){(owner.streetCorners??=[]).push(ring)}
  }
 }
}
export function drawStreetCorners(mesh,o,mat,y){
 for(const ring of o.streetCorners||[])mesh.face([ring],y,mat,0)
}
