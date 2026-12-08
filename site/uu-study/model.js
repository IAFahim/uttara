import earcut from '../vendor/earcut.js'

const ring=[[-1833.4,2333.1],[-1805.7,2334.3],[-1806.1,2342.4],[-1773.8,2343.8],[-1772.9,2324.1],[-1769.4,2324.2],[-1768.8,2309.2],[-1772.5,2309],[-1772.2,2302.3],[-1783.1,2301.8],[-1782.4,2285.7],[-1800.7,2284.9],[-1801.4,2300.2],[-1807.7,2300],[-1814.9,2306.8],[-1815.3,2315.4],[-1832.6,2314.7]]
const origin=[-1805.7,2300],l=Math.hypot(27.7,1.2),cs=27.7/l,sn=1.2/l
const plan=ring.map(([x,n])=>[(x-origin[0])*cs+(n-origin[1])*sn,(x-origin[0])*sn-(n-origin[1])*cs])
export const sourceId='w1457692472'
export const toMapPoint=([x,z])=>[origin[0]+x*cs+z*sn,origin[1]+x*sn-z*cs]
export const matchesUniversity=f=>!!f&&f.id===sourceId&&f.name==='Uttara University'&&Array.isArray(f.pts)&&f.pts.length===ring.length&&ring.some((_,s)=>[1,-1].some(d=>f.pts.every((p,i)=>Array.isArray(p)&&p.length===2&&Math.hypot(p[0]-ring[(s+d*i+ring.length)%ring.length][0],p[1]-ring[(s+d*i+ring.length)%ring.length][1])<.055)))
export const atlas=Object.freeze({ivory:[26,62],shade:[49,16],seam:[49,20],trim:[49,26],soffit:[37,79],steel:[47,88],glass:[38,26],sky:[71,83],deep:[15,113],smoke:[66,89],sand:[22,68],ink:[28,28],green:[24,43]})
export const featuredViews=Object.freeze({court:{yaw:-.59,pitch:-.065,dist:84},cheek:{yaw:-.14,pitch:-.105,dist:83}})
export function makeUniversity(){
 const parts=[],H=26.4
 let dest
 function part(id){dest={id,vertices:[]};parts.push(dest)}
 function quad(a,b,c,d,key,glass=0,variation=0){
  const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n)
  if(len<1e-8)throw Error('zero-area '+dest.id)
  const [tx,ty]=atlas[key],norm=n.map(k=>k/len)
  for(const p of d?[a,b,c,a,c,d]:[a,b,c])dest.vertices.push(...p,...norm,(tx+.5)/128,(ty+.5)/128,glass,variation)
 }
 const top=(loop,y,key,down=false)=>{const flat=loop.flat(),t=earcut(flat);for(let i=0;i<t.length;i+=3){const p=t.slice(i,i+3).map(j=>[loop[j][0],y,loop[j][1]]);if(!down)p.reverse();quad(...p,null,key)}}
 const line=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,nx=uz,nz=-ux;return {len,p:(s,o,y)=>[a[0]+ux*s+nx*o,y,a[1]+uz*s+nz*o]}}
 function panel(f,s0,s1,y0,y1,offset,key,glass=0,seed=0){quad(f.p(s0,offset,y0),f.p(s0,offset,y1),f.p(s1,offset,y1),f.p(s1,offset,y0),key,glass,seed)}
 function block(f,s0,s1,d0,d1,y0,y1,key){
  const p=(s,d,y)=>f.p(s,d,y),a=p(s0,d0,y0),b=p(s1,d0,y0),c=p(s1,d1,y0),d=p(s0,d1,y0),A=p(s0,d0,y1),B=p(s1,d0,y1),C=p(s1,d1,y1),D=p(s0,d1,y1)
  quad(a,b,B,A,key);quad(d,D,C,c,key);quad(c,C,B,b,key);quad(a,A,D,d,key);quad(A,B,C,D,key);quad(a,d,c,b,key)
 }
 function cofferDeck(f,x0,x1,z0,z1,y,depth,nx,nz,bright=false){
  const rise=depth*.65,rim=bright?'shade':'trim',inside=bright?'ivory':'soffit',edge=y+depth
  const ring=(xa,xb,za,zb,h)=>[f.p(xa,za,h),f.p(xb,za,h),f.p(xb,zb,h),f.p(xa,zb,h)]
  const exterior=ring(x0,x1,z0,z1,y),cap=ring(x0,x1,z0,z1,edge)
  quad(...cap,'ivory')
  for(let j=0;j<4;j++){const k=(j+1)%4;quad(exterior[j],exterior[k],cap[k],cap[j],'ivory')}
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const xa=x0+(x1-x0)*i/nx,xb=x0+(x1-x0)*(i+1)/nx,za=z0+(z1-z0)*j/nz,zb=z0+(z1-z0)*(j+1)/nz
   const a=ring(xa,xb,za,zb,y),b=ring(xa+.085,xb-.085,za+.085,zb-.085,y),c=ring(xa+.18,xb-.18,za+.18,zb-.18,y+rise)
   for(let e=0;e<4;e++){const t=(e+1)%4;quad(a[t],a[e],b[e],b[t],rim);quad(b[t],b[e],c[e],c[t],bright?'seam':'trim')}
   quad(c[3],c[2],c[1],c[0],inside)
  }
 }
 function cheekRail(f,x,d0,d1,y0,y1,rise){
  const w=.20,a=f.p(x,d0,y0),b=f.p(x,d1,y1),c=f.p(x+w,d1,y1),d=f.p(x+w,d0,y0),A=f.p(x,d0,y0+rise),B=f.p(x,d1,y1+rise),C=f.p(x+w,d1,y1+rise),D=f.p(x+w,d0,y0+rise)
  quad(a,b,B,A,'shade');quad(d,D,C,c,'ivory');quad(A,B,C,D,'ivory');if(d0===2)quad(a,A,D,d,'shade');if(d1===15.3)quad(b,c,C,B,'shade')
 }
 const framed=(f,x0,x1,y0,y1,key,glass=1,seed=0)=>{
  panel(f,x0,x1,y0,y1,.04,'steel')
  panel(f,x0+.095,x1-.095,y0+.105,y1-.105,.07,key,glass,seed)
 }
 const seamWall=(f,lo=0,hi=H)=>{
  panel(f,0,f.len,lo,hi,0,'ivory')
  for(let y=lo+1.30;y<hi-.2;y+=1.36)panel(f,0,f.len,y,y+.037,.016,'seam')
 }
 const rows=6,base=2.85,pitch=3.67
 function pierced(f,holes,reliefs=[]){
  const paths=reliefs.map(r=>r.points)
  const apertures=[...holes.map(h=>[[h.x0,h.y0],[h.x1,h.y0],[h.x1,h.y1],[h.x0,h.y1]]),...paths]
  const borders=[[[0,0],[f.len,0],[f.len,H],[0,H]],...apertures],starts=[],flat=[]
  for(const [i,b] of borders.entries()){if(i)starts.push(flat.length/2);flat.push(...b.flat())}
  const t=earcut(flat,starts)
  for(let i=0;i<t.length;i+=3){const points=t.slice(i,i+3).map(v=>f.p(flat[2*v],0,flat[2*v+1]));quad(points[2],points[1],points[0],null,'ivory')}
  for(const [ri,r] of reliefs.entries()){
   const path=r.points,sel=earcut(path.flat()),de=-.25
   for(let j=0;j<path.length;j++){const k=(j+1)%path.length,[x,y]=path[j],[a,b]=path[k];quad(f.p(x,0,y),f.p(a,0,b),f.p(a,de,b),f.p(x,de,y),'trim')}
   for(let j=0;j<sel.length;j+=3){const t=sel.slice(j,j+3).map(k=>f.p(path[k][0],de,path[k][1]));quad(t[2],t[1],t[0],null,r.key)}
  }
  const ys=[...new Set([0,H,...holes.flatMap(h=>[h.y0,h.y1])])].sort((a,b)=>a-b)
  function emit(ya,yb,offset,key){
   const y=(ya+yb)/2,active=holes.filter(h=>h.y0<y&&h.y1>y)
   for(const path of paths){const cut=[];for(let i=0;i<path.length;i++){const [x,a]=path[i],[xx,b]=path[(i+1)%path.length];if((a>y)!==(b>y))cut.push(x+(xx-x)*(y-a)/(b-a))}if(cut.length>1)active.push({x0:Math.min(...cut)-.04,x1:Math.max(...cut)+.04})}active.sort((a,b)=>a.x0-b.x0)
   let x=0
   for(const h of active){if(h.x0>x+.001)panel(f,x,h.x0,ya,yb,offset,key);x=h.x1}
   if(f.len>x+.001)panel(f,x,f.len,ya,yb,offset,key)
  }
  for(let y=1.3;y<H-.2;y+=1.36){const ys2=[y,...ys.filter(k=>k>y&&k<y+.034),y+.034];for(let j=1;j<ys2.length;j++)emit(ys2[j-1],ys2[j],.026,'seam')}
  for(const h of holes){
   const {x0,x1,y0,y1}=h,d=h.strip?-.18:-.39
   for(const xx of [x0,x1])quad(f.p(xx,d,y0),f.p(xx,0,y0),f.p(xx,0,y1),f.p(xx,d,y1),'trim')
   for(const yy of [y0,y1])quad(f.p(x0,d,yy),f.p(x1,d,yy),f.p(x1,0,yy),f.p(x0,0,yy),yy===y0?'shade':'soffit')
   panel(f,x0,x1,y0,y1,d,'steel')
   const n=h.strip?12:1
   for(let j=0;j<n;j++){const a=y0+(y1-y0)*j/n+.045,b=y0+(y1-y0)*(j+1)/n-.045;panel(f,x0+.055,x1-.055,a,b,d+.033,h.key,h.key==='steel'?0:1,(j%4)/5)}
   if(x1-x0>1.6)panel(f,(x0+x1)/2-.022,(x0+x1)/2+.022,y0,y1,d+.067,'trim')
  }
 }
 function bandWing(f,mirror,num){
  const holes=[],xc=u=>f.len*(mirror?1-u:u)
  const cut=(a,b,y0,y1,key,strip)=>holes.push({x0:Math.min(xc(a),xc(b)),x1:Math.max(xc(a),xc(b)),y0,y1,key,strip})
  for(let j=0;j<num;j++){const a=.085+j*(.49/num);cut(a,a+(num===2?.131:.106),.92,H-1.03,'glass',true)}
  for(let j=0;j<3;j++)for(let r=0;r<rows;r++){const a=.604+j*.130;cut(a,a+.102,base+r*pitch,base+r*pitch+2.12,'deep',false)}
  pierced(f,holes)
  for(let j=0;j<=num;j++){const a=xc(.077+j*(.49/num));const inset=mirror?-.23:0;block(f,a+inset,a+inset+.23,.02,.40,.08,H-.74,'ivory')}
 }
 function interior(f){
  const holes=[];for(let i=0;i<2;i++)for(let j=0;j<rows;j++)holes.push({x0:f.len*(.085+.47*i),x1:f.len*(.455+.47*i),y0:base+j*pitch,y1:base+j*pitch+2.12,key:'deep'})
  pierced(f,holes)
 }
 function cheek(f,right){
  if(!right){seamWall(f);return}
  const holes=[]
  for(let j=0;j<6;j++){const a=base+j*pitch;holes.push({x0:f.len*.52,x1:f.len*.602,y0:a+.34,y1:a+1.87,key:'steel'})}
  holes.push({x0:f.len*.49,x1:f.len*.603,y0:.08,y1:2.67,key:'steel'})
  const surround=(x,y,profile)=>profile.map(([a,b])=>[x-a,y+b])
  const left=surround(f.len*.366,9.30,[[-.96,.84],[-.49,.86],[-.12,.77],[.25,.56],[.56,.22],[.72,-.14],[.82,-.71],[.76,-.78],[.12,-.81],[-.08,-.69],[-.17,-.34],[-.40,.04],[-.68,.23],[-.96,.31]])
  const rightForm=surround(f.len*.229,9.28,[[-.91,.91],[-.18,.90],[.08,.71],[.42,.50],[.70,.11],[.80,-.16],[.79,-.40],[.68,-.61],[.46,-.72],[.20,-.68],[-.13,-.53],[-.53,-.20],[-.83,.16]])
  pierced(f,holes,[{points:left,key:'smoke'},{points:rightForm,key:'smoke'}])
  for(let i=0;i<4;i++)block(f,f.len*.46,f.len*.62,.03+i*.34,.35+i*.34,0,1.06-i*.24,'shade')
 }
 const core=plan.map(a=>a.slice()),recess=4.9
 for(const i of [13,14])core[i]=[plan[i][0]+recess,plan[i][1]-recess]
 part('mapped-shell-and-plain-rear')
 top(core,H,'shade')
 for(let i=0;i<10;i++)seamWall(line(core[i],core[i+1]))
 part('stairwell-cheeks')
 cheek(line(core[10],core[11]),true);cheek(line(core[16],core[0]),false)
 part('unequal-strip-wings-and-window-returns')
 bandWing(line(core[11],core[12]),false,3);bandWing(line(core[15],core[16]),true,2)
 interior(line(core[12],core[13]));interior(line(core[14],core[15]))
 const back=line(core[13],core[14]);panel(back,0,back.len,0,H,-.32,'steel')
 for(let i=0;i<4;i++)framed(back,back.len*(.19+i*.155),back.len*(.335+i*.155),4.38,7.43,'smoke',0)
 block(back,back.len*.13,back.len*.84,-.29,.17,7.49,7.73,'soffit')
 for(let i=0;i<2;i++)block(back,i*(back.len-.31),i*(back.len-.31)+.29,-.18,.43,4.21,15.74,'soffit')
 const f=line(plan[13],plan[14]),w=f.len,backD=-recess*Math.SQRT2
 part('stacked-glazed-airbridge')
 const edge0=-.69, edge1=w+.69
 for(const [y0,y1] of [[16.2,20.57],[20.8,25.24]]){
  if(y0<17)cofferDeck(f,edge0,edge1,backD-.12,1.75,y0-.70,.70,7,6,true);else block(f,edge0,edge1,backD-.12,1.75,y0-.37,y0,'shade')
  panel(f,edge0,edge1,y0,y1,1.68,'steel')
  for(let i=0;i<7;i++){
   const a=edge0+(edge1-edge0)*i/7+.025,b=edge0+(edge1-edge0)*(i+1)/7-.025
   panel(f,a,b,y0+.08,y1-.08,1.72,'sky',1,(i%3)/3)
  }
  for(const s of [edge0,edge1-.19])for(const d of [backD])block(f,s,s+.19,d,d+.36,y0,y1,'ivory')
  for(const [a,b] of [[edge0+.12,edge0+.19],[edge1-.19,edge1-.12]])for(let j=0;j<3;j++){
    const q=backD+.40+j*(1.32-backD-.40)/3
    block(f,a,b,q+.045,q+(1.32-backD-.40)/3-.04,y0+.15,y1-.15,'deep')
  }
 }
 block(f,edge0,edge1,backD-.14,1.83,25.25,26.05,'ivory')
 panel(f,.27,w-.27,25.29,25.94,1.86,'ink')
 for(const s of [edge0-.045,edge1-.205])block(f,s,s+.25,1.42,1.96,3.9,25.29,'ivory')
 part('open-coffered-portico-and-slender-piers')
 const deck=13.72,s0=-1.75,s1=w+1.75,d0=-2.9,d1=9.25
 cofferDeck(f,s0,s1,d0,d1,deck,.88,9,9)
 for(const s of [s0+.16,s1-.74])for(const [d,h] of [[d0+.72,4.35],[d1-.83,2.15]])block(f,s,s+.60,d,d+.64,h,deck,'ivory')
 for(const [a,b] of [[s0,s0+.16],[s1-.16,s1]])block(f,a,b,d0,d1,deck+.88,deck+1.05,'shade')
 block(f,s0+.16,s1-.16,d1-.18,d1,deck+.88,deck+1.06,'ivory')
 for(const y of [8.25,12.0])for(const [sa,sb] of [[s0-1.62,s0+.34],[s1-.34,s1+1.62]]){
  block(f,sa,sb,backD-.12,1.53,y,y+.44,'shade')
  const x=sa<0?sb-.09:sa+.03
  for(const d of [backD+.12,(backD+1.53)/2,1.42])block(f,x,x+.06,d,d+.065,y+.44,y+1.30,'trim')
  block(f,x,x+.065,backD+.10,1.50,y+1.30,y+1.37,'trim')
 }
 for(const s of [s0+.16,s1-.23]){
  for(let i=0;i<=4;i++){const d=d0+.1+i*(d1-d0-.4)/4;block(f,s,s+.065,d,d+.070,deck+1.04,deck+1.68,'trim')}
  block(f,s,s+.065,d0+.09,d1-.20,deck+1.68,deck+1.74,'trim')
  for(let i=0;i<4;i++){const d=d0+.1+i*(d1-d0-.4)/4;block(f,s+.083,s+.12,d+.085,d+(d1-d0-.4)/4-.015,deck+1.08,deck+1.60,'smoke')}
 }
 part('two-stage-approach-and-cheek-rails')
 const left=s0-.8,right=s1+.8
 block(f,left,right,backD,2,0,4.35,'sand')
 function flight(begin,end,high,low,count){
  for(let i=0;i<count;i++){
   const z0=begin+(end-begin)*i/count,z1=begin+(end-begin)*(i+1)/count,y=high+(low-high)*(i+1)/count
   block(f,left,right,z0,z1-.005,0,y,'sand')
   panel(f,left+.035,right-.035,y-.115,y-.045,z1+.012,i%4===0?'green':'seam')
  }
  cheekRail(f,left-.20,begin,end,high-.06,low-.06,.42);cheekRail(f,right+.02,begin,end,high-.06,low-.06,.42)
 }
 flight(2,7.50,4.35,2.15,10)
 block(f,left,right,7.5,10.05,0,2.15,'sand')
 cheekRail(f,left-.20,7.50,10.05,2.09,2.09,.42);cheekRail(f,right+.02,7.50,10.05,2.09,2.09,.42)
 flight(10.05,15.3,2.15,.12,10)
 return parts
}
