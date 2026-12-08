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
 const framed=(f,x0,x1,y0,y1,key,glass=1,seed=0)=>{
  panel(f,x0,x1,y0,y1,.04,'steel')
  panel(f,x0+.095,x1-.095,y0+.105,y1-.105,.07,key,glass,seed)
 }
 const seamWall=(f,lo=0,hi=H)=>{
  panel(f,0,f.len,lo,hi,0,'ivory')
  for(let y=lo+1.30;y<hi-.2;y+=1.36)panel(f,0,f.len,y,y+.037,.016,'seam')
 }
 const rows=6,base=2.85,pitch=3.67
 function pierced(f,holes){
  const ys=[...new Set([0,H,...holes.flatMap(h=>[h.y0,h.y1])])].sort((a,b)=>a-b)
  function emit(ya,yb,offset,key){
   const y=(ya+yb)/2,active=holes.filter(h=>h.y0<y&&h.y1>y).sort((a,b)=>a.x0-b.x0)
   let x=0
   for(const h of active){if(h.x0>x+.001)panel(f,x,h.x0,ya,yb,offset,key);x=h.x1}
   if(f.len>x+.001)panel(f,x,f.len,ya,yb,offset,key)
  }
  for(let j=1;j<ys.length;j++)emit(ys[j-1],ys[j],0,'ivory')
  for(let y=1.3;y<H-.2;y+=1.36){const ys2=[y,...ys.filter(k=>k>y&&k<y+.034),y+.034];for(let j=1;j<ys2.length;j++)emit(ys2[j-1],ys2[j],.026,'seam')}
  for(const h of holes){
   const {x0,x1,y0,y1}=h,d=h.strip?-.18:-.39
   for(const xx of [x0,x1])quad(f.p(xx,d,y0),f.p(xx,0,y0),f.p(xx,0,y1),f.p(xx,d,y1),'trim')
   for(const yy of [y0,y1])quad(f.p(x0,d,yy),f.p(x1,d,yy),f.p(x1,0,yy),f.p(x0,0,yy),yy===y0?'shade':'soffit')
   panel(f,x0,x1,y0,y1,d,'steel')
   const n=h.strip?12:1
   for(let j=0;j<n;j++){const a=y0+(y1-y0)*j/n+.045,b=y0+(y1-y0)*(j+1)/n-.045;panel(f,x0+.055,x1-.055,a,b,d+.033,h.key,h.key==='steel'?0:1,(j%4)/5)}
   if(!h.strip&&x1-x0>1.6)panel(f,(x0+x1)/2-.022,(x0+x1)/2+.022,y0,y1,d+.067,'trim')
  }
 }
 function bandWing(f,mirror,num){
  const holes=[],xc=u=>f.len*(mirror?1-u:u)
  const cut=(a,b,y0,y1,key,strip)=>holes.push({x0:Math.min(xc(a),xc(b)),x1:Math.max(xc(a),xc(b)),y0,y1,key,strip})
  for(let j=0;j<num;j++){const a=.085+j*(.49/num);cut(a,a+(num===2?.131:.106),.92,H-1.03,'glass',true)}
  for(let j=0;j<3;j++)for(let r=0;r<rows;r++){const a=.604+j*.130;cut(a,a+.102,base+r*pitch,base+r*pitch+2.12,'deep',false)}
  pierced(f,holes)
 }
 function interior(f){
  const holes=[];for(let i=0;i<2;i++)for(let j=0;j<rows;j++)holes.push({x0:f.len*(.085+.47*i),x1:f.len*(.455+.47*i),y0:base+j*pitch,y1:base+j*pitch+2.12,key:'deep'})
  pierced(f,holes)
 }
 function motif(f,x,y,s){
  const path=[[-.95,.72],[-.23,.72],[.33,.60],[.73,.35],[.96,-.12],[.92,-.48],[.68,-.72],[-.18,-.72],[-.48,-.44],[-.69,-.02]]
  const pp=scale=>path.map(([a,b])=>f.p(x+a*s*scale,.081,y+b*s*scale)),outer=pp(1),inner=pp(.85).map(p=>[p[0]+.005,p[1],p[2]+.005])
  for(let j=0;j<path.length;j++){let k=(j+1)%path.length;quad(outer[j],outer[k],inner[k],inner[j],'trim')}
  const tri=earcut(path.flat());for(let j=0;j<tri.length;j+=3)quad(...tri.slice(j,j+3).map(k=>inner[k]),null,'smoke')
 }
 function cheek(f,right){
  if(!right){seamWall(f);return}
  const holes=[]
  for(let j=0;j<6;j++){const a=base+j*pitch;holes.push({x0:f.len*.52,x1:f.len*.602,y0:a+.34,y1:a+1.87,key:'steel'})}
  holes.push({x0:f.len*.49,x1:f.len*.603,y0:.08,y1:2.67,key:'steel'})
  pierced(f,holes)
  motif(f,f.len*.23,9.26,1.05);motif(f,f.len*.365,8.87,1.13)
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
 const back=line(core[13],core[14]);panel(back,0,back.len,0,H,0,'soffit')
 for(let floor=0;floor<3;floor++){
  const lo=2+4.25*floor
  for(let i=0;i<5;i++)framed(back,back.len*i/5+.055,back.len*(i+1)/5-.055,lo+.08,lo+3.12,'deep',1,(i%3)/3)
  block(back,-.06,back.len+.06,0,1.2,lo+3.20,lo+3.53,'shade')
 }
 const f=line(plan[13],plan[14]),w=f.len,backD=-recess*Math.SQRT2
 part('stacked-glazed-airbridge')
 const edge0=-.69, edge1=w+.69
 for(const [y0,y1] of [[16.2,20.57],[20.8,25.24]]){
  block(f,edge0,edge1,backD-.12,1.75,y0-.37,y0,'shade')
  panel(f,edge0,edge1,y0,y1,1.68,'steel')
  for(let i=0;i<7;i++){
   const a=edge0+(edge1-edge0)*i/7+.025,b=edge0+(edge1-edge0)*(i+1)/7-.025
   panel(f,a,b,y0+.08,y1-.08,1.72,'sky',1,(i%3)/3)
  }
  for(const s of [edge0,edge1-.19])for(const d of [backD,1.54])block(f,s,s+.19,d,d+.36,y0,y1,'ivory')
  for(const [a,b] of [[edge0,edge0+.10],[edge1-.10,edge1]])for(let j=0;j<3;j++){
    const q=backD+j*(1.63-backD)/3
    block(f,a,b,q+.045,q+(1.63-backD)/3-.04,y0+.15,y1-.15,'deep')
  }
 }
 block(f,edge0,edge1,backD-.14,1.83,25.25,26.05,'ivory')
 panel(f,.27,w-.27,25.29,25.94,1.86,'ink')
 for(const s of [edge0,edge1-.25])block(f,s,s+.25,1.42,1.96,3.9,25.29,'ivory')
 part('open-coffered-portico-and-slender-piers')
 const pl=2.64,deck=14.06,s0=-1.75,s1=w+1.75,d0=-2.9,d1=9.25
 block(f,s0,s1,d0,d1,deck,deck+.57,'shade')
 for(let i=0;i<=8;i++){const s=s0+(s1-s0)*i/8;block(f,s-.095,s+.095,d0,d1,deck-.36,deck,'ivory')}
 for(let i=0;i<=9;i++){const d=d0+(d1-d0)*i/9;block(f,s0,s1,d-.086,d+.086,deck-.355,deck-.008,'ivory')}
 for(const s of [s0+.12,s1-.65])for(const d of [d0+.75,d1-.68])block(f,s,s+.58,d,d+.57,pl,deck,'ivory')
 for(const s of [s0,s1-.16])block(f,s,s+.16,d0,d1,deck+.57,deck+.83,'ivory')
 block(f,s0,s1,d1-.26,d1,deck+.57,deck+.82,'ivory')
 for(const y of [5.91,10.65])for(const s of [s0,s1-.36])block(f,s,s+.34,backD-.14,1.58,y,y+.40,'shade')
 for(let i=0;i<6;i++){const d=i*(d1-d0)/6+d0;for(const s of [s0+.06,s1-.15])block(f,s,s+.07,d,d+.1,deck+.76,deck+1.28,'trim')}
 for(const s of [s0+.07,s1-.14])block(f,s,s+.065,d0,d1,deck+1.25,deck+1.31,'trim')
 part('entrance-flight-and-landing')
 block(f,s0-1.25,s1+1.25,backD,d1+.25,0,pl,'sand')
 for(let i=0;i<11;i++){
  const d=d1+.26+i*.49,y=pl*(11-i)/12
  block(f,s0-1.24,s1+1.24,d,d+.481,0,y,i%3===0?'shade':'sand')
 }
 return parts
}
