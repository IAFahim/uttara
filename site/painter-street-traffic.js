const links=[
 ['w24545831:266683337:266683486',false],['w24565732:266683486:3789469388',false],
 ['w24545234:9969606135:3789469388',true],['w24545234:3570919436:9969606135',true],
 ['w24565796:3570919436:266683337',false]
]
const wrap=(v,m)=>(v%m+m)%m,unit=(a,b)=>{const x=b[0]-a[0],n=b[1]-a[1],l=Math.hypot(x,n);return [x/l,n/l,l]}
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
function circuit(roads){
 const p=roads.map(r=>r.a),N=p.length,dirs=roads.map(r=>unit(r.a,r.b)),q=[]
 for(let i=0;i<N;i++){
  const a=dirs[(i+N-1)%N],b=dirs[i],k=1+a[0]*b[0]+a[1]*b[1]
  if(k<.8)return null
  q.push([p[i][0]-.72*(a[1]+b[1])/k,p[i][1]+.72*(a[0]+b[0])/k])
 }
 const out=[],step=1.8
 for(let i=0;i<N;i++){
  const c=q[i],a=unit(c,q[(i+N-1)%N]),b=unit(c,q[(i+1)%N])
  const start=[c[0]+step*a[0],c[1]+step*a[1]],end=[c[0]+step*b[0],c[1]+step*b[1]]
  for(let j=0;j<=16;j++){const t=j/16,v=lerp(start,c,t),w=lerp(c,end,t);out.push({p:lerp(v,w,t),yaw:Math.atan2(w[0]-v[0],w[1]-v[1])})}
 }
 let length=0
 for(let i=0;i<out.length;i++){const a=out[i],b=out[(i+1)%out.length];a.s=length;length+=unit(a.p,b.p)[2]}
 return {points:out,length}
}
function routePose(route,s){
 const q=route.points,d=wrap(s,route.length);let lo=0,hi=q.length
 while(hi>lo+1){const mid=(hi+lo)>>1;if(q[mid].s<=d)lo=mid;else hi=mid}
 const a=q[lo],b=q[hi%q.length],t=(d-a.s)/((hi===q.length?route.length:b.s)-a.s)
 const delta=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))
 return {x:a.p[0]+t*(b.p[0]-a.p[0]),n:a.p[1]+t*(b.p[1]-a.p[1]),yaw:a.yaw+t*delta,y:.115}
}
const forms={rickshaw:[.61,1.26],cng:[.72,1.4],bus:[.96,2.85]}
function fits(roads,p,width,depth){
 const sx=Math.sin(p.yaw),cx=Math.cos(p.yaw)
 for(const u of [-width,0,width])for(const v of [-depth,0,depth]){
  const x=p.x+cx*u+sx*v,n=p.n-sx*u+cx*v
  if(!roads.some(r=>{const dx=x-r.a[0],dn=n-r.a[1],d=dx*r.u[0]+dn*r.u[1];return d>=0&&d<=r.u[2]&&Math.abs(dx*r.u[1]-dn*r.u[0])<=r.half-.10}))return false
 }
 return true
}
export function createPilotTraffic(model,painterCells){
 const empty={actors:[],bounds:null,pose:()=>null}
 if(!painterCells?.length||!model?.registry)return empty
 const roads=[]
 for(const [id,reverse] of links){
  const o=model.registry.get('roads:'+id),f=o?.f,path=o?.streetPath??o?.rr?.[0]
  if(!f||f.highway!=='residential'||!['','0'].includes(String(f.layer??''))||(f.bridge&&f.bridge!=='no')||(f.tunnel&&f.tunnel!=='no')||f.oneway&&f.oneway!=='no'||!['','asphalt','paved','concrete'].includes(f.surface??'')||!(o.width>=5.1&&o.width<=6.8)||path?.length!==2||!path.every(p=>p.length===2&&p.every(Number.isFinite)))return empty
  const [a,b]=reverse?[path[1],path[0]]:path,u=unit(a,b)
  if(!(u[2]>=12&&u[2]<=90))return empty
  roads.push({a,b,u,half:o.width/2})
 }
 if(roads.some((r,i)=>Math.hypot(r.b[0]-roads[(i+1)%roads.length].a[0],r.b[1]-roads[(i+1)%roads.length].a[1])>.01))return empty
 const route=circuit(roads);if(!route)return empty
 const actors=[],safe=new Map(),r=roads[0]
 for(const kind of Object.keys(forms)){
  const [w,d]=forms[kind];let valid=true
  for(let t=0;t<route.length;t+=.25)if(!fits(roads,routePose(route,t),w,d)){valid=false;break}
  safe.set(kind,valid)
 }
 for(const [kind,offset] of [['rickshaw',42],['cng',57],['bus',63],['rickshaw',142],['cng',205]]){
  if(safe.get(kind))actors.push({id:kind+'-'+offset,kind,offset})
 }
 if(!safe.get('bus')){
  const d=51,x=r.a[0]+r.u[0]*d+r.u[1]*1.48,n=r.a[1]+r.u[1]*d-r.u[0]*1.48,yaw=Math.atan2(-r.u[0],-r.u[1]),parked={x,n,yaw,y:.115}
  if(fits(roads,parked,...forms.bus))actors.push({id:'bus-stop',kind:'bus',parked})
 }
 for(const [side,offset,start,end,tone] of [[1,7,11,31,'aqua'],[-1,9,12,32,'oxide'],[1,5,36,57,'gold'],[-1,12,36,57,'rose']])
  actors.push({id:'walker-'+side+'-'+start,kind:'walker',side,offset,start,end,tone})
 const pose=(a,seconds=0)=>{
  const t=Number.isFinite(seconds)?seconds:0
  if(a.parked)return a.parked
  if(a.kind!=='walker')return routePose(route,a.offset+2.7*t)
  const len=a.end-a.start,turn=.85,k=wrap(t+a.offset,2*(len+turn)),returning=k>=len+turn
  const half=returning?k-len-turn:k,pos=a.start+(returning?len-Math.min(len,half):Math.min(len,half))
  const yaw=Math.atan2(r.u[0],r.u[1])+(returning?Math.PI:0)+Math.PI*Math.max(0,(half-len)/turn),shift=a.side*(r.half+1.4)
  return {x:r.a[0]+r.u[0]*pos-r.u[1]*shift,n:r.a[1]+r.u[1]*pos+r.u[0]*shift,yaw,y:.277+(half<len?.022*Math.abs(Math.sin(6*half)):0)}
 }
 const xs=roads.map(r=>r.a[0]),ns=roads.map(r=>r.a[1])
 return {actors,pose,bounds:[Math.min(...xs)-7,Math.min(...ns)-7,Math.max(...xs)+7,Math.max(...ns)+7]}
}
export function emitTrafficActor(m,a,swatch){
 const box=(x,y,z,w,h,d,color)=>m.box({x,y,z,w,h,d,swatch:color})
 const v=(x,y,z,nx,ny,nz,mat)=>m.vert(x,y,z,nx,ny,nz,swatch(mat),0,0,0,0)
 function wheel(x,y,z,r,w){
  let prev
  for(let i=0;i<=12;i++){
   const t=i*Math.PI/6,c=Math.cos(t),s=Math.sin(t),row=[]
   for(const side of [-1,1]){const px=x+side*w
    row.push(v(px,y+r*c,z+r*s,0,c,s,'dark'),v(px,y+.64*r*c,z+.64*r*s,side,0,0,'metal'),v(px,y+.16*r*c,z+.16*r*s,side,0,0,'grille'))}
   if(prev){m.quad(prev[0],row[0],row[3],prev[3]);for(const k of [0,3]){m.quad(prev[k],prev[k+1],row[k+1],row[k]);if(i%2)m.quad(prev[k+1],prev[k+2],row[k+2],row[k+1])}}
   prev=row
  }
 }
 function canopy(w,z0,z1,y,h,color,trim){
  let prev
  for(let i=0;i<=8;i++){
   const t=i*Math.PI/8,c=-Math.cos(t),s=Math.sin(t),x=w*c,Y=y+h*s
   const row=[v(x,Y,z0,c,s,0,color),v(x,Y,z1,c,s,0,color)]
   if(prev)m.quad(prev[0],row[0],row[1],prev[1])
   prev=row
  }
  for(const x of [-w,w])box(x,y-.07,(z0+z1)/2,.045,.14,z1-z0,trim)
 }
 if(a.kind==='walker'){
  const tone=a.tone||'aqua'
  box(-.105,.40,.085,.14,.70,.16,'dark');box(.105,.40,-.09,.14,.70,.16,'grille')
  box(-.105,.065,.14,.16,.12,.26,'trunk');box(.105,.065,-.055,.16,.12,.26,'trunk')
  box(0,1.02,0,.46,.68,.24,tone);box(-.22,1.25,.015,.1,.22,.22,'cream')
  for(const side of [-1,1])box(side*.25,.96,-side*.08,.105,.48,.13,'sand')
  box(0,1.52,0,.25,.31,.24,'sand');box(0,1.66,-.011,.265,.08,.25,'trunk');return
 }
 if(a.kind==='rickshaw'){
  wheel(0,.33,.87,.33,.035);for(const x of [-.51,.51])wheel(x,.34,-.58,.34,.04)
  box(0,.45,.1,.13,.12,1.9,'metal');box(0,.56,-.54,1.08,.21,.94,'oxide')
  box(0,.78,-.63,.98,.22,.52,'aqua');box(0,.99,-.94,1,.55,.10,'aqua')
  for(const x of [-.5,.5])box(x,1.16,-.72,.055,.94,.06,'metal')
  canopy(.55,-1.03,-.26,1.46,.36,'oxide','gold')
  for(const x of [-.32,0,.32])box(x,.61,-1.025,.15,.12,.035,'gold')
  box(0,.85,.30,.22,.14,.25,'trunk');box(0,1.19,.31,.36,.55,.21,'cream');box(0,1.55,.36,.21,.23,.19,'sand')
  box(0,.98,.79,.52,.055,.07,'metal');return
 }
 if(a.kind==='cng'){
  wheel(0,.28,1,.28,.075);for(const x of [-.59,.59])wheel(x,.28,-.72,.28,.075)
  box(0,.50,-.05,1.31,.38,2.06,'leaf');box(0,.76,.87,1.06,.34,.41,'green')
  box(0,1.12,.82,1.08,.46,.09,'glass');box(0,1.08,-.88,1.15,.60,.11,'leaf')
  for(const x of [-.61,.61]){box(x,1.07,-.46,.09,.63,.81,'leaf');box(x,1.32,.42,.06,.71,.06,'metal')}
  canopy(.67,-.98,.88,1.43,.25,'dark','sand');box(0,.75,1.092,.28,.17,.065,'light')
  box(0,.39,-1.086,1.12,.075,.045,'dark')
  for(const x of [-.48,.48])box(x,.57,-1.084,.16,.11,.036,'oxide')
  for(let i=0;i<3;i++)box(0,.93+i*.063,-.94,.39,.022,.026,'grille')
  box(0,.82,-.22,1.06,.15,.38,'trunk');return
 }
 if(a.kind==='bus'){
  for(const x of [-.81,.81])for(const z of [-1.72,1.72])wheel(x,.44,z,.44,.10)
  box(0,1.07,0,1.82,1.02,5.55,'cream');box(0,1.86,0,1.77,.76,5.49,'aqua')
  box(0,2.28,-.04,1.84,.15,5.55,'oxide')
  for(const s of [-1,1]){
   for(let i=0;i<6;i++)box(s*.895,1.86,-2.12+i*.81,.035,.54,.69,'glass')
   box(s*.929,1.21,0,.018,.15,5.43,'oxide');box(s*.929,.99,0,.018,.085,5.43,'leaf')
   box(s*.64,.90,2.785,.25,.13,.045,'light')
  }
  box(0,1.87,2.759,1.56,.59,.042,'glass');box(0,2.10,2.792,.78,.14,.029,'dark')
  box(0,1.76,-2.766,1.47,.52,.05,'glass');box(0,.68,2.78,1.67,.13,.07,'metal')
 }
}
