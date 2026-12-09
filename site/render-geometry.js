import {renderParapet} from './roof-massing.js'
import {roadInputKey} from './road-input-key.js';
import {filletEdits} from './data/road-fillet-edits.js';
import {reserveSource,reserveKey,reservePatches} from './data/road-clearance-reserve.js';
import {footprintQuery,roadEnvelope,cutRoadMesh,drivablePoint,reserveFaces,weldRoadMesh} from './road-clearance.js';
import earcut from './vendor/earcut.js';
import {prepareFlyovers,drawFlyover} from './flyover.js';
import {prepareStreetGeometry,drawStreetCorners,walkRoadSections} from './road-junctions.js';
export const palette={ground:[175,159,125],asphalt:[52,59,62],concrete:[184,178,161],stone:[170,157,132],brick:[174,112,84],glass:[62,99,108],metal:[115,132,135],green:[120,146,96],leaf:[78,117,82],trunk:[100,83,64],paint:[224,218,189],light:[248,216,149],water:[60,128,138],dark:[76,75,70],gold:[192,155,98],roof:[137,141,131],mud:[133,102,72],cream:[210,198,170],aqua:[153,181,168],rose:[190,152,128],white:[224,222,200],sand:[196,169,119],moss:[91,111,72],shutter:[115,136,113],grille:[94,109,101],terracotta:[160,100,77],bluegray:[125,146,143],plaster:[195,182,154],oxide:[193,91,55]};
const keys=Object.keys(palette);
export const swatch=k=>Math.max(0,keys.indexOf(k));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mod=(v,n)=>(v%n+n)%n;
export const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
function points(p){if(!Array.isArray(p))return [];let out=[];for(const q of p){if(!Array.isArray(q)||!Number.isFinite(q[0])||!Number.isFinite(q[1]))continue;if(!out.length||Math.hypot(q[0]-out.at(-1)[0],q[1]-out.at(-1)[1])>.025)out.push(q)}return out}
function ring(p){let a=points(p);if(a.length>1&&Math.hypot(a[0][0]-a.at(-1)[0],a[0][1]-a.at(-1)[1])<.025)a.pop();return a}
export function polygonArea(p){let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[j][1]*p[i][0];return s*.5}
function poly(f){const raw=f.pts||f.outer||[];const many=Array.isArray(raw[0]?.[0]);const outer=ring(many?raw[0]:raw);let holes=(many?raw.slice(1):(f.holes||[])).map(ring).filter(r=>r.length>2);if(outer.length<3||Math.abs(polygonArea(outer))<1e-7)return null;return [outer,...holes]}
function range(rings){let b=[Infinity,Infinity,-Infinity,-Infinity];for(const p of rings)for(const [x,n] of p){b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],n);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],n)}return b}
function guessWidth(f){return f.width>0?clamp(f.width,1,60):({motorway:15,trunk:13,primary:11,secondary:9,tertiary:7,residential:5.4,service:3.8,footway:1.6,path:1.6,living_street:4,steps:1.5}[f.highway]||4.8)}
export class Mesh {
 constructor(){this.v=[];this.i=[]}
 vert(x,y,n,nx,ny,nn,mat,u,v,kind,misc){this.v.push(x,y,-n,nx,ny,-nn,mat,u,v,kind,misc);return this.v.length/11-1}
 quad(a,b,c,d){this.i.push(a,b,c,a,c,d)}
 face(points,y,mat,kind=0,misc=0){const holes=[],flat=[];let j=0;for(const p of points){if(j++)holes.push(flat.length/2);for(const [x,n] of p)flat.push(x,n)}const tri=earcut(flat,holes);let base=this.v.length/11;for(let k=0;k<flat.length;k+=2)this.vert(flat[k],y,flat[k+1],0,1,0,mat,flat[k],flat[k+1],kind,misc);for(const i of tri)this.i.push(base+i)}
 wall(a,b,lo,hi,mat,kind=0,misc=0,out=1){const dx=b[0]-a[0],dn=b[1]-a[1],len=Math.hypot(dx,dn);if(len<.03)return;const nx=out*dn/len,nn=-out*dx/len;this.quad(this.vert(a[0],lo,a[1],nx,0,nn,mat,0,lo,kind,misc),this.vert(b[0],lo,b[1],nx,0,nn,mat,len,lo,kind,misc),this.vert(b[0],hi,b[1],nx,0,nn,mat,len,hi,kind,misc),this.vert(a[0],hi,a[1],nx,0,nn,mat,0,hi,kind,misc))}
 box(q){if(!(q.w>0&&q.d>0&&q.h>0)||!Number.isFinite(q.x+q.y+q.z))return;const {x,z,w,d,h}=q,y=q.y;if(q.shape==='shaft'||q.shape==='crown'){const seg=8,rings=q.shape==='shaft'?[[-.5,1],[.5,1]]:[[-.5,.12],[-.28,.83],[.08,1],[.35,.69],[.5,.10]],mat=swatch(q.swatch||'leaf');let prev=null;for(const [f,r] of rings){const cur=[];for(let i=0;i<seg;i++){const a=i*2*Math.PI/seg+(q.yaw||0),nx=Math.cos(a),nn=Math.sin(a);cur.push(this.vert(x+nx*w*r*.5,y+h*f,z+nn*d*r*.5,nx*.8,f,nn*.8,mat,0,0,0,0))}if(prev)for(let i=0;i<seg;i++)this.quad(prev[i],prev[(i+1)%seg],cur[(i+1)%seg],cur[i]);prev=cur}return}const cs=Math.cos(q.yaw||0),sn=Math.sin(q.yaw||0),p=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([a,b])=>[x+a*cs+b*sn,z-a*sn+b*cs]);const mat=swatch(q.swatch||'concrete');for(let i=0;i<4;i++)this.wall(p[i],p[(i+1)%4],y-h/2,y+h/2,mat);this.face([p],y+h/2,mat);if(q.solidBottom){
 const lo=y-h/2,i=p.map(([px,pz])=>this.vert(px,lo,pz,0,-1,0,mat,px,pz,0,0));
 this.quad(i[3],i[2],i[1],i[0])
 }}
}
export function makeFeatures(world,architectureProfile,gameFootprintFor,roadMode='display'){
 const groups=new Map(),registry=new Map(),grid=new Map(),sourceBounds=new Map();const step=512;let serial=0;
 function add(layer,f,rr,source=null,estimate=null){if(!rr?.length)return;const b=range(rr),cx=(b[0]+b[2])/2,cn=(b[1]+b[3])/2,tx=Math.floor(cx/step),tz=Math.floor(cn/step),id=String(f.id??(layer+':'+serial++)),obj={layer,f,rr,b,cx,cn,id};if(layer==='roads')obj.width=guessWidth(f);else if(layer==='buildings'){obj.area=Math.abs(polygonArea(rr[0]));obj.art=architectureProfile?.(f,{area:obj.area});if(estimate){obj.source=source;obj.gameFootprintEstimate=estimate;sourceBounds.set(id,range(poly(source)))}}const key=tx+','+tz+','+layer;const group=groups.get(key)||{layer,features:[],b:b.slice(),tx,tz};for(let i=0;i<4;i++)group.b[i]=(i<2?Math.min:Math.max)(b[i],group.b[i]);group.features.push(obj);groups.set(key,group);registry.set(layer+':'+id,obj);if(!registry.has(id))registry.set(id,obj);if(layer==='roads'||layer==='buildings'){for(let i=Math.floor(b[0]/step);i<=Math.floor(b[2]/step);i++)for(let j=Math.floor(b[1]/step);j<=Math.floor(b[3]/step);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(obj)}}}
 for(const [name,layer] of [['water','water'],['waterways','channels'],['green','land'],['land','land'],['landuse','land'],['parks','land'],['roads','roads'],['buildings','buildings']])for(const f of world[name]||[]){if(name==='roads'||name==='waterways'){let p=points(f.pts);if(p.length>=2)add(layer,f,[p])}else {const e=layer==='buildings'?gameFootprintFor?.(f):null,g=e?{...f,pts:e.result}:f,r=poly(g);if(r)add(layer,g,r,f,e)}}
 for(const g of groups.values())g.features.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const batches=[...groups.values()],query=roadMode==='nominal'?null:footprintQuery(batches),useReserve=(roadMode==='display'||roadMode==='reserve-only')&&reserveSource===world.metadata?.regionalInputSha256&&roadInputKey(world)===reserveKey;
 for(const g of batches)if(g.layer==='roads')for(const o of g.features){o.footprints=query;if(useReserve)o.reserve=reservePatches[o.id]}
 prepareStreetGeometry(batches,sourceBounds,roadEnvelope);
 if(useReserve&&roadMode==='display')for(const [id,edits] of Object.entries(filletEdits)){const o=registry.get('roads:'+id);if(o?.streetCorners)o.streetCorners=o.streetCorners.flatMap((ring,i)=>edits[i]??[ring])}
 const junctions=new Map();for(const g of groups.values())if(g.layer==='roads')for(const o of g.features){const f=o.f;if(f.tunnel||+f.layer<0)continue;const nominal=roadY(f);for(const node of [f.startNode,f.endNode])if(node!=null)junctions.set(String(node),Math.min(nominal,junctions.get(String(node))??Infinity))}
 for(const g of groups.values())if(g.layer==='roads')for(const o of g.features){if(roadY(o.f)>.2)o.profile=makeProfile(o.rr[0],roadY(o.f),junctions.get(String(o.f.startNode)),junctions.get(String(o.f.endNode)))}
 for(const g of batches)if(g.layer==='roads')for(const o of g.features)if(o.profile){const env=roadEnvelope(o);if(env)o.profile={points:env.slices.map(s=>s.c),y:env.slices.map(s=>s.y)}}
 const flyovers=prepareFlyovers(batches);
 return {groups:batches,registry,grid,flyovers,releaseRoadWork:query?.release}
}
export function roadY(f){let l=Number(f.layer)||0;return (l>0?l*5:(f.bridge&&f.bridge!=='no'?5:0))+.11}
function makeProfile(p,nom,ys=nom,ye=nom){const grade=.09,ds=[0];for(let i=1;i<p.length;i++)ds.push(ds.at(-1)+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const total=ds.at(-1);if(total<=0)return {points:p,y:p.map(()=>nom)};const peak=Math.max(ys,ye,Math.min(nom,(ys+ye+total*grade)*.5)),climb=Math.max(0,peak-ys),fall=Math.max(0,peak-ye),slope=Math.max(grade,(climb+fall)/total),a=climb/slope,b=total-fall/slope,extra=[a,b].filter((d,i)=>d>.0001&&d<total-.0001&&(!i||Math.abs(d-a)>.0001)),pts=[],h=[];function add(d,i){const t=(d-ds[i-1])/(ds[i]-ds[i-1]);pts.push([p[i-1][0]+t*(p[i][0]-p[i-1][0]),p[i-1][1]+t*(p[i][1]-p[i-1][1])]);h.push(Math.min(peak,ys+d*slope,ye+(total-d)*slope))}pts.push(p[0]);h.push(ys);for(let i=1;i<p.length;i++){for(const d of extra)if(d>ds[i-1]+.0001&&d<ds[i]-.0001)add(d,i);add(ds[i],i)}h[h.length-1]=ye;return {points:pts,y:h}}
export function roadLevelAt(o,x,n){if(!o?.profile)return o?roadY(o.f):0;let nearest=Infinity,y=0;const p=o.profile.points,ys=o.profile.y;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],u=b[0]-a[0],v=b[1]-a[1],t=clamp(((x-a[0])*u+(n-a[1])*v)/(u*u+v*v),0,1),ds=(a[0]+t*u-x)**2+(a[1]+t*v-n)**2;if(ds<nearest){nearest=ds;y=t===0?ys[i-1]:t===1?ys[i]:ys[i-1]+t*(ys[i]-ys[i-1])}}return y}
function ribbon(m,p,width,y,mat,kind,misc){
 let prev
 walkRoadSections(p,width,(i,a,b,v)=>{const lev=Array.isArray(y)?y[i]:y,cur=[m.vert(a[0],lev,a[1],0,1,0,mat,0,v,kind,misc),m.vert(b[0],lev,b[1],0,1,0,mat,1,v,kind,misc)];if(prev)m.quad(prev[0],prev[1],cur[1],cur[0]);prev=cur})
}
export function buildingMeasures(o){const {f}=o,min=clamp(+f.minHeight||0,0,240),tagged=+f.height,lev=+f.levels,ref=Number(o.art?.referenceLevels),preferred=Number(o.art?.preferredHeight),useReference=f.heightSource!=='height'&&!(lev>0)&&ref>0&&(f.heightSource==='type-estimate'||!f.heightSource||f.heightSource==='unknown'),ar=o.area,h=clamp(preferred>0?preferred:useReference?ref*3.1:tagged>0?tagged:lev>0?lev*3.1:3.4*(ar<36?1:ar<85?2:ar<160?3:4),min+.3,430),levels=clamp((useReference?ref:lev)||Math.round(h/3.25),1,150);return {min,h,levels,floor:(h-min)/levels}}
export function geometry(group,mods,overrides,emitDetail,replaceBuilding,decorateWalls){const meshes={main:new Mesh(),shadows:new Mesh(),props:new Mesh()};const m=meshes.main;
 for(const o of group.features){const {rr,f,id}=o,r=rr[0];
  if(o.layer==='channels'){ribbon(m,r,({river:11,canal:4,stream:2.2,drain:1,ditch:1}[f.kind]||2),-.14,swatch('water'),5,1)}else if(o.layer==='roads'){
   if((f.tunnel&&f.tunnel!=='no')||Number(f.layer)<0)continue;
   const y=roadY(f),w=o.width,foot=/^(path|steps|track|pedestrian|footway|cycleway|bridleway)$/.test(f.highway),muddied=overrides.get(id)==='mud',unpaved=muddied||['dirt','earth','mud','unpaved','gravel','sand','compacted','ground'].includes(f.surface);
   const mat=swatch(overrides.get(id)||(unpaved?'mud':foot?'stone':'asphalt')),major=!foot&&!unpaved&&['motorway','trunk','primary','secondary','tertiary'].includes(f.highway);
    const first=m.i.length,path=o.profile?.points||o.streetPath||r,ys=o.profile?.y,kind=major?2:foot?0:3,envelope=roadEnvelope(o);
    if(envelope){let prev;for(const s of envelope.slices){const a=m.vert(s.l[0],s.y??y,s.l[1],0,1,0,mat,0,s.d,kind,w*s.scale),b=m.vert(s.r[0],s.y??y,s.r[1],0,1,0,mat,1,s.d,kind,w*s.scale);if(prev)m.quad(prev[0],prev[1],b,a);prev=[a,b]}}
    else ribbon(m,path,w,ys||y,mat,kind,Math.min(45,w));
    drawStreetCorners(m,o,mat,y);
    if(o.reserve){for(const rings of reserveFaces(o.reserve,o.rr[0][0])){const base=m.v.length;m.face(rings,y,mat,0,Math.min(45,w));if(o.profile)for(let i=base;i<m.v.length;i+=11)m.v[i+1]=roadLevelAt(o,m.v[i],-m.v[i+2])}}
    drawFlyover(m,o,swatch);cutRoadMesh(m,o,first);
  }else if(o.layer==='buildings'){
   const {min,h,floor}=buildingMeasures(o),mat=swatch(o.art?.wall||'plaster'),roof=swatch(o.art?.roof||'roof'),style=o.art?.cityMassing?13:o.art?.kind==='veranda'?9:['terrace','reference-office'].includes(o.art?.kind)?10:o.art?.kind==='utility'?11:o.art?.kind==='low-masonry'?12:o.art?.kind==='retail'?1:13;
   if(!replaceBuilding?.(m,f)){
    const walls=decorateWalls?.(m,o)??m
    if(!(o.art?.cityMassing&&rr.length===1&&renderParapet(walls,r,min,h,{wall:mat,roof,trim:swatch('concrete')},13,floor))){
     for(let j=0;j<rr.length;j++){const p=rr[j],out=(polygonArea(p)>0?1:-1)*(j===0?1:-1);for(let k=0;k<p.length;k++)walls.wall(p[k],p[(k+1)%p.length],min,h,mat,style,floor,out)}
     m.face(rr,h,roof,6)
    }
   }
   const sm=meshes.shadows;const shadowMat=swatch('dark');const off=[h*.56,-h*.35];sm.face(rr.map(p=>p.map(([x,n])=>[x+off[0],n+off[1]])),.17,shadowMat,8);for(let k=0;k<r.length;k++){const a=r[k],b=r[(k+1)%r.length];const i=sm.v.length/11;for(const q of [a,b,[b[0]+off[0],b[1]+off[1]],[a[0]+off[0],a[1]+off[1]]])sm.vert(q[0],.17,q[1],0,1,0,shadowMat,0,0,8,0);sm.quad(i,i+1,i+2,i+3)}
  }else if(o.layer==='water')m.face(rr,-.12,swatch('water'),5);
  else m.face(rr,-.23,swatch(/sand|construction|brownfield|industrial/.test(f.kind||f.landuse)?'sand':'green'));
 }
 if(group.layer==='roads'||group.features[0]?.layer==='roads')weldRoadMesh(m);
 if(emitDetail)for(const s of mods||[])emitDetail(s.kind,s,b=>meshes.props.box(b));
 return meshes
}
export function nearestFeature(model,x,n,radius=50){const candidates=new Set();for(let i=Math.floor((x-radius)/512);i<=Math.floor((x+radius)/512);i++)for(let j=Math.floor((n-radius)/512);j<=Math.floor((n+radius)/512);j++)for(const o of model.grid.get(i+','+j)||[])candidates.add(o);
 let best=null,d=radius*radius;for(const o of candidates){if(x<o.b[0]-radius||n<o.b[1]-radius||x>o.b[2]+radius||n>o.b[3]+radius)continue;const p=o.rr[0];if(o.layer==='buildings'){const inside=q=>{let hit=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a[1]>n)!==(b[1]>n)&&x<(b[0]-a[0])*(n-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit};if(inside(p)&&!o.rr.slice(1).some(inside))return o;continue}for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],u=b[0]-a[0],v=b[1]-a[1],t=clamp(((x-a[0])*u+(n-a[1])*v)/(u*u+v*v),0,1),ds=(x-a[0]-t*u)**2+(n-a[1]-t*v)**2;if(ds<d){d=ds;best=o}}}return best}

export function findRoad(model,x,z,{radius=120,elevation=null,paved=false,rendered=false}={}){
 const roads=new Set;for(let i=Math.floor((x-radius)/512);i<=Math.floor((x+radius)/512);i++)for(let j=Math.floor((z-radius)/512);j<=Math.floor((z+radius)/512);j++)for(const o of model.grid.get(i+','+j)||[])if(o.layer==='roads')roads.add(o);
 let best=null,score=Infinity;for(const o of roads){const f=o.f;if(f.tunnel&&f.tunnel!=='no'||+f.layer<0)continue;const foot=/^(footway|steps|track|path|cycleway|bridleway)$/.test(f.highway);const sections=rendered?roadEnvelope(o)?.slices:null,p=o.profile?.points||(rendered&&o.streetPath)||o.rr[0],ys=o.profile?.y;
  for(let i=1;i<(sections?.length??p.length);i++){const a=sections?sections.nav(i-1):p[i-1],b=sections?sections.nav(i):p[i],dx=b[0]-a[0],dz=b[1]-a[1],len2=dx*dx+dz*dz;if(!len2)continue;const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/len2,0,1),px=a[0]+t*dx,pz=a[1]+t*dz,dist=Math.hypot(px-x,pz-z);
   if(dist>radius)continue;const ay=sections?a[2]:ys?.[i-1],by=sections?b[2]:ys?.[i],y=ay!=null?ay+t*(by-ay):roadY(f),weighted=dist+(elevation==null?Math.max(y,0)*1.65:Math.abs(y-elevation)*2.5)+(paved&&foot?13:0);
   if((weighted<score||weighted===score&&o.id<best.road.id)&&(!rendered||drivablePoint(o,px,pz))){const width=sections?o.width*(a[3]+t*(b[3]-a[3])):o.width;score=weighted;best={road:o,x:px,z:pz,y,dx,dz,dist,width,heading:Math.atan2(dx,dz)}}}
 }return best
}

export function facadeClearance(model,owner,x,z,nx,nz,length,requested){
 const r=length*.5+2;let clear=requested;const nearby=new Set;
 for(let i=Math.floor((x-r)/512);i<=Math.floor((x+r)/512);i++)for(let j=Math.floor((z-r)/512);j<=Math.floor((z+r)/512);j++)for(const f of model.grid.get(i+','+j)||[])if(f!==owner&&f.layer==='buildings'&&f.b[0]<x+r&&f.b[2]>x-r&&f.b[1]<z+r&&f.b[3]>z-r)nearby.add(f);
 for(const f of nearby){let l=Infinity,h=-Infinity,near=Infinity,far=-Infinity;for(const [px,pz] of f.rr[0]){const dx=px-x,dz=pz-z,s=dx*nz-dz*nx,t=dx*nx+dz*nz;l=Math.min(l,s);h=Math.max(h,s);near=Math.min(near,t);far=Math.max(far,t)}if(l<length*.48&&h>-length*.48&&far>.04&&near<clear+.24){clear=Math.max(0,near-.24);if(clear<.065)return 0}}
 return clear
}
