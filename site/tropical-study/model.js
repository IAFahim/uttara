export const sourceId='w351318148'
const pin=[[2035.5,160.9],[2076.2,159.3],[2075.4,139.6],[2034.7,141.2]]
export function matchesTropical(f){
 if(f?.id!==sourceId||f.osmId!==sourceId||f.name!=='Tropical Allauddin tower'||!Array.isArray(f.pts))return false
 const near=(p,q)=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.hypot(p[0]-q[0],p[1]-q[1])<.08
 const a=f.pts.length===5&&near(f.pts[0],f.pts[4])?f.pts.slice(0,-1):f.pts
 return a.length===4&&pin.some((_,j)=>[1,-1].some(d=>a.every((p,i)=>near(p,pin[(j+d*i+4)%4]))))
}
export const evidence=Object.freeze({sourceId,registration:'detached lower frontage; entrance bearing unresolved',dimensionStatus:'estimated, not surveyed',measuredHeight:null,referenceYear:2023,modelledRoof:false})
export const atlas=Object.freeze({aluminium:[43,66],mortar:[34,83],ivory:[40,64],midglass:[97,113],skyglass:[29,26],shadowglass:[92,113],lowglass:[82,118],displayglass:[103,119],bright:[35,65],shutter:[40,82],ink:[39,92],steel:[35,72],ochre:[19,49],yellow:[19,48],red:[4,10],aqua:[5,35],cobalt:[35,27],wheat:[27,66]})
export const featuredViews=Object.freeze({street:{yaw:-.36,pitch:-.12,dist:27.2},return:{yaw:.40,pitch:.045,dist:26.8}})
export function makeTropical(){
 const parts=[]
 let dest
 const part=id=>{dest={id,vertices:[]};parts.push(dest)}
 function quad(a,b,c,d,key,glass=0,v=.5){
  const u=b.map((n,i)=>n-a[i]),w=d.map((n,i)=>n-a[i]),normal=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...normal)
  if(!(l>1e-9))throw Error('empty face: '+dest.id)
  const [x,y]=atlas[key]
  for(const p of [a,b,c,a,c,d])dest.vertices.push(...p,...normal.map(n=>n/l),(x+.5)/128,(y+.5)/128,glass,v)
 }
 const face=(a,b,lo,hi,z,k,g=0,v=.5)=>quad([a,lo,z],[b,lo,z],[b,hi,z],[a,hi,z],k,g,v)
 const box=(a,b,lo,hi,near,far,key,back=false)=>{
  face(a,b,lo,hi,far,key)
  quad([a,lo,near],[a,lo,far],[a,hi,far],[a,hi,near],key)
  quad([b,lo,far],[b,lo,near],[b,hi,near],[b,hi,far],key)
  quad([a,hi,far],[b,hi,far],[b,hi,near],[a,hi,near],key)
  quad([a,lo,near],[b,lo,near],[b,lo,far],[a,lo,far],key)
  if(back)face(b,a,lo,hi,near,key)
 }
 function glazing(a,b,lo,hi,cols,rows,z,upper){
  face(a,b,lo,hi,z-.018,upper?'ink':'mortar')
  const dx=(b-a)/cols,dy=(hi-lo)/rows
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const x=a+i*dx,y=lo+j*dy,q=(x+10)*.41+y*.24
   const tone=upper?(Math.sin(q)>.42?'skyglass':Math.sin(q)<-.54?'shadowglass':'midglass'):((i+j)%3?'lowglass':'displayglass')
   face(x+.011,x+dx-.011,y+.014,y+dy-.014,z,tone,upper?2:1,Math.max(0,Math.min(1,.48+.25*Math.sin(q))))
  }
 }
 function cladding(a,b,lo,hi,size,z,thickness=.15){
  box(a,b,lo,hi,z-thickness,z,'mortar')
  const nx=Math.max(1,Math.round((b-a)/size)),ny=Math.max(1,Math.round((hi-lo)/size))
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)face(a+(b-a)*i/nx+.008,a+(b-a)*(i+1)/nx-.008,lo+(hi-lo)*j/ny+.007,lo+(hi-lo)*(j+1)/ny-.007,z+.008,'ivory')
 }
 part('upper-blue-curtain-wall-section')
 const x0=-10,x1=10,top=16.3
 for(const [lo,hi] of [[8.64,11.49],[11.59,14.37],[14.47,top]])glazing(x0,x1,lo,hi,14,2,-.22,true)
 for(const y of [11.49,14.37])box(x0,x1,y,y+.10,-.246,-.165,'aluminium')
 glazing(5.35,x1,5.75,8.64,4,2,-.22,true)
 box(5.35,x1,5.62,5.75,-.25,-.16,'aluminium')
 part('asymmetric-projecting-pale-frame')
 cladding(x0,5.35,8.34,8.64,1.28,.105,.53)
 cladding(-10,-9.53,.18,8.34,1.14,.081,.47)
 cladding(4.99,5.35,.18,8.34,1.04,.085,.48)
 cladding(-5.61,-5.17,2.69,8.34,1.1,.022,.41)
 cladding(-1.41,-.95,.18,8.34,1.1,.048,.44)
 cladding(x0+.47,4.99,5.15,5.40,1.14,.045,.43)
 part('retail-window-bays')
 for(const [a,b] of [[-9.53,-5.61],[-5.17,-1.41],[-.95,2.01],[2.30,4.99]]){
  glazing(a,b,5.4,8.34,3,2,-.31,false)
 }
 cladding(2.01,2.30,5.4,8.34,.95,.010,.38)
 for(const [a,b] of [[-9.53,-5.61],[-5.17,-1.41]])glazing(a,b,2.68,5.15,3,2,-.32,false)
 const sign=(a,b,lo,hi,z,k,trim)=>{box(a,b,lo,hi,z-.08,z,trim);face(a+.055,b-.055,lo+.055,hi-.055,z+.011,k)}
 const banners=[[-9.19,-8.42,'wheat'],[-8.30,-7.00,'bright'],[-6.91,-5.88,'wheat'],[-5.02,-3.87,'wheat'],[-.76,.05,'wheat'],[.12,.89,'yellow'],[.92,1.60,'red'],[2.42,3.37,'aqua'],[3.45,4.71,'wheat']]
 const figure=(cx,y,w,h,z,k)=>{
  const p=(x,dy)=>[cx+x*w,y+dy*h,z]
  quad(p(-.14,.87),p(.11,.87),p(.11,1),p(-.14,1),k)
  quad(p(-.32,.22),p(.32,.22),p(.19,.84),p(-.15,.86),k)
  quad(p(-.22,0),p(-.03,0),p(.01,.22),p(-.23,.22),k)
  quad(p(.045,0),p(.23,0),p(.22,.22),p(.018,.22),k)
 }
 for(const [a,b,k] of banners){
  face(a,b,5.63,8.04,-.243,k)
  face(a+.065,b-.05,7.68,7.86,-.223,k==='wheat'?'red':'bright')
  face(a+.070,b-.05,5.81,5.95,-.222,k==='wheat'?'cobalt':'ink')
  if(a>-9){
   const count=(b-a)>1?3:1,ink=k==='red'?'wheat':k==='yellow'?'red':k==='aqua'?'ivory':'lowglass'
   for(let j=0;j<count;j++)figure(a+(b-a)*(j+.5)/count,5.98,(b-a)*.72/count,(count===1?1.55:1.10)+.06*(j%2),-.218,j===1?'cobalt':ink)
  }
 }
 for(const [a,b] of [[-9.22,-7.86],[-7.60,-6.29],[-4.99,-3.61],[-3.36,-1.96]]){
  face(a,b,2.92,4.62,-.249,'aqua')
  face(a+.075,b-.06,4.24,4.32,-.222,'bright')
 }
 part('twin-shutter-recess-and-shared-lintel')
 const innerA=-.95,innerB=4.99,mid=2.02
 for(const [a,b] of [[innerA,mid-.13],[mid+.13,innerB]]){
  glazing(a,b,2.48,4.57,4,2,-.71,false)
  box(a,b,2.40,2.57,-.83,-.38,'mortar')
  face(a,b,.13,2.40,-.74,'shutter')
  for(let y=.18;y<2.34;y+=.091){
   quad([a+.012,y,-.737],[b-.012,y,-.737],[b-.012,y+.029,-.705],[a+.012,y+.029,-.705],'mortar')
   quad([a+.012,y+.029,-.705],[b-.012,y+.029,-.705],[b-.012,y+.049,-.738],[a+.012,y+.049,-.738],'steel')
  }
 }
 cladding(mid-.13,mid+.13,.11,4.57,.82,-.19,.47)
 cladding(innerA,innerB,4.57,5.15,1.03,-.072,.48)
 const glyphs={S:[15,16,16,14,1,1,30],H:[17,17,17,31,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],I:[14,4,4,4,4,4,14],N:[17,25,25,21,19,19,17],G:[14,17,16,23,17,17,14],C:[14,17,16,16,16,17,14],M:[17,27,21,21,17,17,17],L:[16,16,16,16,16,16,31],E:[31,16,16,30,16,16,31],X:[17,17,10,4,10,17,17]}
 let pen=-.50
 for(const ch of 'SHOPPING COMPLEX'){
  for(const [row,bits] of (glyphs[ch]||[]).entries())for(let col=0;col<5;col++)if(bits&(16>>col)){
   const a=pen+col*.049,y=4.66+(6-row)*.049;face(a,a+.049,y,y+.049,-.043,'steel')
  }
  pen+=ch===' '?.18:.30
 }
 part('street-retail-and-side-wing')
 for(const [a,b,k] of [[-9.53,-5.61,'red'],[-5.17,-1.41,'cobalt']]){
  face(a,b,.12,2.14,-.56,'ink')
  for(const y of [.43,.82,1.19,1.57]) {
   box(a+.15,b-.15,y,y+.032,-.51,-.40,'steel')
   for(let i=0;i<11;i++){
    const x=a+.24+i*(b-a-.53)/11,th=.09+(i%4)*.018
    if((i+Math.floor(y*7))%4)face(x,x+th,y+.046,y+.15+(i%3)*.04,-.47,['wheat','yellow','aqua','red'][(i+Math.floor(y*7))%4])
   }
  }
  for(let j=0;j<=3;j++){const x=a+(b-a)*j/3;box(x-.019,x+.019,.14,2.13,-.46,-.37,'mortar')}
  sign(a,b,2.14,2.68,-.08,k,'steel')
 }
 sign(-9.40,-6.01,1.82,2.12,.09,'ochre','red')
 sign(-5.34,-1.27,1.20,1.49,.17,'ochre','wheat')
 glazing(5.35,x1,.27,5.62,4,2,-.38,false)
 for(const x of [6.89,8.47,9.82])cladding(x,x+.16,.18,5.62,1.1,-.025,.35)
 cladding(5.35,10,2.29,2.48,1.13,-.09,.30)
 sign(5.47,6.79,1.74,2.23,-.135,'ochre','mortar')
 sign(6.13,6.79,3.16,4.94,-.21,'yellow','mortar')
 for(const [x,y] of [[9.23,3.03],[9.26,3.59]]){
  box(x,x+.52,y,y+.37,-.34,-.08,'aluminium')
  for(let j=0;j<4;j++)face(x+.06,x+.35,y+.075+j*.054,y+.092+j*.054,-.067,'mortar')
 }
 part('continuous-recessed-footing')
 box(-10,10,-.10,.10,-1.12,.48,'mortar',true)
 return parts
}
