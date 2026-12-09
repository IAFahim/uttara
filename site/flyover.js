const clip=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const step=512;
const excluded=/^(construction|proposed|steps)$/;
const namedStyles=new Map([
 ['Dhaka Elevated Expressway',{type:'precast-i',span:34,thickness:1.42,width:1.46}],
 ['Kalshi Flyover',{type:'concrete-viaduct',span:29,thickness:1.12,width:1.24}]
]);
const districts='metre coordinates derived from OSM; heights and supports are illustrated, not surveyed';
export const flyoverReference=Object.freeze({alignment:districts,expressway:'https://www.biffl.org.bd/uploads/images/project/Railway-Traffic-Management-Plan_FDEE-min.pdf#page=6',kalshi:'https://www.bssnews.net/news-flash/111418'});
function active(f){return (f.bridge===true||typeof f.bridge==='string'&&!['no','false','0',''].includes(f.bridge))&&!(f.tunnel&&f.tunnel!=='no')&&!(Number(f.layer)<0)&&!excluded.test(f.highway||'')&&!/jet bridge|boarding bridge/i.test(f.name||'')}
function distance(px,pz,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz,t=d?clip(((px-a[0])*dx+(pz-a[1])*dz)/d,0,1):0;return [(px-a[0]-dx*t)**2+(pz-a[1]-dz*t)**2,t]}
function inside(px,pz,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>pz)!==(b[1]>pz)&&px<(b[0]-a[0])*(pz-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
function polygonConflict(o,x,z,r){if(inside(x,z,o.rr[0])&&!o.rr.slice(1).some(p=>inside(x,z,p)))return true;for(const p of o.rr)for(let i=0,j=p.length-1;i<p.length;j=i++)if(distance(x,z,p[j],p[i])[0]<=r*r)return true;return false}
function dsBetween(a,b){return Math.hypot(b[0]-a[0],b[1]-a[1])}
function tangent(pa,pb){const d=dsBetween(pa,pb);return [(pb[0]-pa[0])/d,(pb[1]-pa[1])/d]}
export function bridgeStations(p,y,width){const outer=width*.494;if(!Array.isArray(p)||p.length<2||p.length!==y.length||!(outer>0))return[];const dirs=[];for(let i=1;i<p.length;i++){if(!(dsBetween(p[i-1],p[i])>.00001))return [];dirs.push(tangent(p[i-1],p[i]))}
 return p.map(([x,z],i)=>{const [u,v]=dirs[Math.min(i,dirs.length-1)],[a,b]=dirs[Math.max(0,i-1)],dx=u+a,dz=v+b,len=Math.hypot(dx,dz),nx=len>.04?-dz/len:-v,nz=len>.04?dx/len:u,ls=outer/Math.max(.52,-v*nx+u*nz);return {x,z,y:y[i],nx,nz,sx:nx*ls,sz:nz*ls,afterX:u,afterZ:v}})
}
function obstacleIndex(groups){const index=new Map;for(const g of groups)for(const o of g.features){if(!['buildings','water','roads','channels'].includes(o.layer))continue;const pad=o.layer==='roads'?o.width*.5+4:o.layer==='channels'?11:4,b=o.b;for(let i=Math.floor((b[0]-pad)/step);i<=Math.floor((b[2]+pad)/step);i++)for(let j=Math.floor((b[1]-pad)/step);j<=Math.floor((b[3]+pad)/step);j++){const k=i+','+j;if(!index.has(k))index.set(k,[]);index.get(k).push(o)}}return index}
export function pierAllowed(index,owner,pier){const {x,z,r,top}=pier,cap=pier.capR||r;
 for(const other of index.get(Math.floor(x/step)+','+Math.floor(z/step))||[]){if(other===owner)continue;const b=other.b,buffer=other.layer==='roads'?other.width*.5+.85:other.layer==='channels'?({river:7,canal:3,stream:2,drain:1,ditch:1}[other.f.kind]||1.5):0,pad=Math.max(r,cap)+buffer;if(x<b[0]-pad||x>b[2]+pad||z<b[1]-pad||z>b[3]+pad)continue;if(other.layer==='channels'){const p=other.rr[0];for(let i=1;i<p.length;i++)if(distance(x,z,p[i-1],p[i])[0]<=pad*pad)return false;continue}if(other.layer!=='roads'){if(polygonConflict(other,x,z,Math.max(r,cap)))return false;continue}
  if(other.f.tunnel&&other.f.tunnel!=='no'||+other.f.layer<0)continue;
  const path=other.profile?.points||other.rr[0],ys=other.profile?.y;
  for(let i=1;i<path.length;i++){const [ds,t]=distance(x,z,path[i-1],path[i]);if(ds>pad*pad)continue;const gy=ys?ys[i-1]+(ys[i]-ys[i-1])*t:.11;if(gy<top+2.8&&ds<=(r+buffer)**2)return false;if(gy<top+.05&&top-.50-gy<4.2&&ds<=(cap+buffer)**2)return false}
 }
 return true
}
export function prepareFlyovers(groups){const index=obstacleIndex(groups),views=[];for(const g of groups)if(g.layer==='roads')for(const o of g.features){if(!active(o.f)||!o.profile)continue;const style=namedStyles.get(o.f.name),width=o.width,motor=!/footway|path|cycleway|bridleway|pedestrian/.test(o.f.highway),deck=bridgeStations(o.profile.points,o.profile.y,width);if(!deck.length||!deck.some(s=>s.y>1.7))continue;
  if(o.envelope)for(const [i,s] of o.envelope.slices.entries()){deck[i].offsetX=s.center[0]-s.c[0];deck[i].offsetZ=s.center[1]-s.c[1];deck[i].sx=(s.r[0]-s.center[0])*.988;deck[i].sz=(s.r[1]-s.center[1])*.988}
  const thickness=style?.thickness??(motor?clip(.425+width*.041,.52,1.10):.32),piers=[];
  if(style&&width>=5){const axis=deck.map(s=>[s.x,s.z]),span=style.span,tot=axis.slice(1).reduce((a,p,i)=>a+dsBetween(axis[i],p),0);let cursor=0,next=span*.57;for(let i=1;i<deck.length;i++){const a=deck[i-1],b=deck[i],len=dsBetween(axis[i-1],axis[i]);while(next<=cursor+len&&next<tot-8){const t=(next-cursor)/len,y=a.y+t*(b.y-a.y);next+=span;if(y<thickness+3.1)continue;const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,top=y-thickness,w=Math.min(style.width,width*.22),d=w*.98,capW=Math.min(width*.51,w*2.45),yaw=Math.atan2(b.x-a.x,b.z-a.z),r=Math.hypot(w,d)*.5+.36,capR=Math.hypot(capW,d*1.20)*.5+.24,p={x,z,top,w,d,yaw,r,capR,capW,label:style.type};if(pierAllowed(index,o,p))piers.push(p)}cursor+=len}}
  o.flyover={style:style?.type||'generic-deck',width,thickness,deck,piers,rail:motor?.66:.89};views.push(o)
 }return {views,index}}
function vec(st,offset,dy){return [st.x+(st.offsetX||0)+st.sx*offset,st.y+dy,st.z+(st.offsetZ||0)+st.sz*offset]}
function face(m,a,b,c,d,mat,normal){const [nx,ny,nz]=normal,first=m.v.length/11;for(const [x,y,z] of [a,b,c,d])m.vert(x,y,z,nx,ny,nz,mat,0,0,0,0);m.quad(first,first+1,first+2,first+3)}
export function drawFlyover(m,o,swatch){if(!o.flyover)return false;const {deck,piers,thickness,width,rail,style}=o.flyover,cement=swatch('concrete'),underside=swatch('stone'),shoulder=swatch('paint'),steel=swatch('metal');
 for(let i=1;i<deck.length;i++){const a=deck[i-1],b=deck[i],da=-Math.min(thickness,Math.max(.08,a.y+.27)),db=-Math.min(thickness,Math.max(.08,b.y+.27)),ra=clip((a.y-.44)/1.36,0,1)*rail,rb=clip((b.y-.44)/1.36,0,1)*rail;
  if(a.y<.40&&b.y<.40)continue;
  for(const s of [-1,1]){
   const normal=[a.nx*s,0,a.nz*s],topA=vec(a,s,-.035),topB=vec(b,s,-.035),lipA=vec(a,s,da*.32),lipB=vec(b,s,db*.32),underA=vec(a,s*.70,da),underB=vec(b,s*.70,db);
   face(m,topA,topB,lipB,lipA,cement,normal);face(m,lipA,lipB,underB,underA,underside,[normal[0]*.82,-.57,normal[2]*.82]);
   if(ra+rb>.02){const inset=Math.max(.71,1-clip(.25/width,.02,.15));const baseA=vec(a,s*inset,.020),baseB=vec(b,s*inset,.020),sillA=vec(a,s*inset,ra),sillB=vec(b,s*inset,rb),topRA=vec(a,s,ra),topRB=vec(b,s,rb);
    face(m,topA,topB,topRB,topRA,cement,normal);face(m,baseA,baseB,sillB,sillA,cement,[-normal[0],0,-normal[2]]);face(m,sillA,sillB,topRB,topRA,shoulder,[0,1,0])
   }
  }
  face(m,vec(a,-.70,da),vec(b,-.70,db),vec(b,.70,db),vec(a,.70,da),underside,[0,-1,0]);
  if(style==='precast-i'&&Math.min(a.y,b.y)>3.4)for(const q of [-.42,0,.42]){
   const beam=.07;for(const s of [-1,1])face(m,vec(a,q+s*beam,da),vec(b,q+s*beam,db),vec(b,q+s*beam,db-.15),vec(a,q+s*beam,da-.15),underside,[a.nx*s,0,a.nz*s]);face(m,vec(a,q-beam,da-.15),vec(b,q-beam,db-.15),vec(b,q+beam,db-.15),vec(a,q+beam,da-.15),steel,[0,-1,0]);
  }
 }
 for(const p of piers){const base=-.42,cap=.50,h=p.top-base-cap+.035;if(h<=0)continue;m.box({x:p.x,z:p.z,y:base+h*.5,w:p.w,d:p.d,h,yaw:p.yaw,shape:'shaft',swatch:'concrete'});
  m.box({x:p.x,z:p.z,y:p.top-cap*.5+.016,w:p.capW,h:cap,d:p.d*1.20,yaw:p.yaw,swatch:'stone'})
 }return true
}
