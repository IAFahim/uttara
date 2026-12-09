import earcut from './vendor/earcut.js'
import {walkRoadSections} from './road-junctions.js'

const pad=.012,cell=32
const bounds=p=>p.reduce((b,[x,z])=>[Math.min(x,b[0]),Math.min(z,b[1]),Math.max(x,b[2]),Math.max(z,b[3])],[Infinity,Infinity,-Infinity,-Infinity])
const box=(a,b,r=0)=>[Math.min(a[0],b[0])-r,Math.min(a[1],b[1])-r,Math.max(a[0],b[0])+r,Math.max(a[1],b[1])+r]
const intersects=(a,b,p=0)=>a[2]+p>=b[0]&&a[0]-p<=b[2]&&a[3]+p>=b[1]&&a[1]-p<=b[3]
const orient=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
function eachCell(b,fn){for(let i=Math.floor(b[0]/cell);i<=Math.floor(b[2]/cell);i++)for(let j=Math.floor(b[1]/cell);j<=Math.floor(b[3]/cell);j++)fn(i+','+j)}
export function footprintQuery(groups){
 const bins=new Map,all=[]
 function put(rings,id,secondary=false,b=bounds(rings[0])){const o={rings,b,id,secondary};all.push(o);eachCell(b,k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(o)})}
 for(const g of groups)if(g.layer==='buildings')for(const o of g.features){if(o.gameFootprintEstimate)put([o.gameFootprintEstimate.original],o.id);put(o.rr,o.id,!!o.gameFootprintEstimate,o.b)}
 const query=b=>{const found=new Set;eachCell(b,k=>{for(const o of bins.get(k)||[])if(intersects(o.b,b))found.add(o)});return [...found].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)}
 query.release=()=>{for(const o of all)o.clips=null};return query
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function slab(p,at,sign){
 const out=[]
 for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i],da=(a[1]-at)*sign,db=(b[1]-at)*sign;if(da*db<0)out.push([a[0]+(b[0]-a[0])*da/(da-db),at]);if(db>=0)out.push(b)}
 return out
}
function freeBand(spans,half,floor,prior){
 const reach=half*2+1.5
 const best=margin=>{
  const blocks=spans.filter(s=>s[2]<=margin).map(s=>[s[0]-margin,s[1]+margin]).sort((a,b)=>a[0]-b[0])
  let lo=-reach,answer=null
  function gap(hi){hi=Math.min(hi,reach);if(hi<=lo)return
   const width=Math.min(half*2,hi-lo),mid=clamp(0,lo+width/2,hi-width/2),score=width-Math.min(.0001,Math.abs(mid)*.000001)-Math.min(.00001,Math.abs(mid-prior)*.0000001)
   if(!answer||score>answer.score)answer={lo:mid-width/2,hi:mid+width/2,min:lo,max:hi,width,score}
  }
  for(const [a,b] of blocks){if(a>lo)gap(a);lo=Math.max(lo,b);if(lo>=reach)break}
  gap(reach);return answer
 }
 const wide=best(1.5);if(wide&&wide.width+1e-8>=floor)return wide
 const tight=best(pad*2);if(!tight||tight.width<=floor)return tight
 let lo=pad*2,hi=1.5,result=tight;for(let i=0;i<9;i++){const mid=(lo+hi)/2,a=best(mid);if(a&&a.width>=floor){lo=mid;result=a}else hi=mid}
 return result
}
class Sections{
 constructor(rows){this.length=rows.length;this.v=new Float64Array(this.length*10);for(let i=0;i<rows.length;i++){const s=rows[i];this.v.set([...s.c,...s.l,...s.r,s.d,s.y??NaN,s.lo,s.hi],i*10)}}
 at(k){const v=this.v,i=(k<0?this.length+k:k)*10,l=[v[i+2],v[i+3]],r=[v[i+4],v[i+5]],y=v[i+7];return {c:[v[i],v[i+1]],l,r,center:[(l[0]+r[0])/2,(l[1]+r[1])/2],d:v[i+6],y:Number.isNaN(y)?undefined:y,lo:v[i+8],hi:v[i+9],scale:(v[i+9]-v[i+8])/2}}
 nav(k){const v=this.v,i=k*10;return [(v[i+2]+v[i+4])/2,(v[i+3]+v[i+5])/2,Number.isNaN(v[i+7])?undefined:v[i+7],(v[i+9]-v[i+8])/2]}
 *[Symbol.iterator](){for(let i=0;i<this.length;i++)yield this.at(i)}
 *entries(){for(let i=0;i<this.length;i++)yield [i,this.at(i)]}
 map(f){return Array.from(this,f)}
}
export function roadEnvelope(o){
 if(o.envelope!==undefined)return o.envelope
 const path=o.profile?.points||o.streetPath||o.rr[0],ys=o.profile?.y,half=o.width/2,query=o.footprints
 if(!query)return null
 const axis=[],slices=[],conflicts=new Set,low=Math.min(o.width,/^(footway|steps|path|cycleway|bridleway|pedestrian)$/.test(o.f.highway)?.9:2.7)
 walkRoadSections(path,o.width,(i,l,r,d)=>axis.push({c:path[i],l,r,d,y:ys?.[i]}))
 let changed=false,last=0;const crossed=[]
 function add(s,lo,hi,min,max){
  s.min=min;s.max=max;
  const m=(lo+hi)/2,k=(hi-lo)/2,dr=[s.r[0]-s.c[0],s.r[1]-s.c[1]]
  s.lo=lo;s.hi=hi;s.center=[s.c[0]+m*dr[0],s.c[1]+m*dr[1]];s.l=[s.c[0]+lo*dr[0],s.c[1]+lo*dr[1]];s.r=[s.c[0]+hi*dr[0],s.c[1]+hi*dr[1]];s.scale=k
  slices.push(s)
 }
 for(let i=1;i<axis.length;i++){
  const a=axis[i-1],b=axis[i],span=b.d-a.d,ux=(b.c[0]-a.c[0])/span,uz=(b.c[1]-a.c[1])/span,nx=-uz,nz=ux,reach=2*half+3,near=query(box(a.c,b.c,reach/.52))
  const n=near.length?Math.ceil(span/4):1,project=p=>[(p[0]-a.c[0])*nx+(p[1]-a.c[1])*nz,(p[0]-a.c[0])*ux+(p[1]-a.c[1])*uz]
  const pieces=[]
  for(const ob of near)if(!ob.secondary)for(const c of clips(ob)){
   const tri=c.r.map(project),min=Math.min(...tri.map(v=>v[0])),max=Math.max(...tri.map(v=>v[0]))
   if(min>reach||max< -reach)continue
   pieces.push({tri,id:ob.id,s0:Math.min(...tri.map(v=>v[1])),s1:Math.max(...tri.map(v=>v[1]))})
  }
  for(let j=0;j<n;j++){
   const t=j/n,end=(j+1)/n,s0=t*span,s1=end*span,spans=[];let crosses=false
   for(const {tri,id,s0:t0,s1:t1} of pieces){
    if(t0>s1+1.5||t1<s0-1.5)continue
    const q=slab(slab(tri,s0-1.5,1),s1+1.5,-1);if(!q.length)continue
    spans.push([Math.min(...q.map(v=>v[0])),Math.max(...q.map(v=>v[0])),Math.max(0,s0-t1,t0-s1)])
    if(t0<=s1&&t1>=s0){const x=slab(slab(tri,s0,1),s1,-1);if(x.some(v=>v[0]<0)&&x.some(v=>v[0]>0)){conflicts.add(id);crosses=true}}
   }
   const band=spans.length?freeBand(spans,half,low,last):null
   let lo=band?band.lo/half:-1,hi=band?band.hi/half:1,min=band?band.min/half:spans.length?-1:-2,max=band?band.max/half:spans.length?1:2
   if(crosses){lo=Math.min(-1,lo);hi=Math.max(1,hi);min=lo;max=hi;crossed.push([a.d+s0,a.d+s1])}
   last=(lo+hi)*half/2
   const sample=(frac,dist)=>({c:frac===0?a.c:frac===1?b.c:mix(a.c,b.c,frac),r:frac===0?a.r:frac===1?b.r:mix(a.r,b.r,frac),d:dist,y:ys?a.y+(b.y-a.y)*frac:undefined})
   const start=sample(t,a.d+s0),prev=slices.at(-1)
   if(prev){
    slices.pop();let left=Math.max(prev.min,min),right=Math.min(prev.max,max)
    if(crosses||prev.crosses){left=Math.min(-1,left);right=Math.max(1,right)}
    if(right-left<.002){left=(prev.lo+lo)/2;right=(prev.hi+hi)/2}
    const k=(crosses||prev.crosses)?(right-left)/2:Math.min(1,(right-left)/2),m=clamp(0,left+k,right-k)
    add(start,m-k,m+k,left,right)
   }else add(start,lo,hi,min,max)
   const next=sample(end,a.d+s1);next.crosses=crosses;add(next,lo,hi,min,max)
   if(Math.abs(lo+1)>1e-8||Math.abs(hi-1)>1e-8||conflicts.size)changed=true
  }
 }
 if(!changed)return o.envelope=null
 for(let pass=0;pass<8;pass++)for(let p=1;p<slices.length-1;p++){
  const i=pass%2?p:slices.length-1-p,a=slices[i-1],s=slices[i],b=slices[i+1],k=s.scale,t=(s.d-a.d)/(b.d-a.d),
   m=clamp(((a.lo+a.hi)*(1-t)+(b.lo+b.hi)*t)*.49,s.min+k,s.max-k),v=[(s.r[0]-s.l[0])/(2*k),(s.r[1]-s.l[1])/(2*k)]
  if(!(k>1e-7))continue
  s.lo=m-k;s.hi=m+k;s.center=[s.c[0]+m*v[0],s.c[1]+m*v[1]];s.l=[s.c[0]+s.lo*v[0],s.c[1]+s.lo*v[1]];s.r=[s.c[0]+s.hi*v[0],s.c[1]+s.hi*v[1]]
 }
 const compact=[]
 for(const s of slices){
  const a=compact.at(-2),b=compact.at(-1)
  if(a&&b){const t=(b.d-a.d)/(s.d-a.d);if(['c','l','r'].every(k=>Math.hypot(...[0,1].map(i=>a[k][i]+(s[k][i]-a[k][i])*t-b[k][i]))<1e-7)&&(!ys||Math.abs(a.y+(s.y-a.y)*t-b.y)<1e-7))compact.pop()}
  compact.push(s)
 }
 return o.envelope={slices:new Sections(compact),centerlineConflicts:[...conflicts].sort(),conflictStations:crossed}
}
function clips(o){
 if(o.clips)return o.clips
 const p=o.rings.flat(),holes=[];let i=0;for(const ring of o.rings){if(i)holes.push(i);i+=ring.length}
 const first=p.findIndex((q,i)=>Math.abs(orient(p[(i+p.length-1)%p.length],q,p[(i+1)%p.length]))>1e-9)
 const sign=first<0?0:Math.sign(orient(p[(first+p.length-1)%p.length],p[first],p[(first+1)%p.length]))
 let parts;const cs=[]
 if(!holes.length&&sign&&p.every((q,i)=>sign*orient(p[(i+p.length-1)%p.length],q,p[(i+1)%p.length])>=0))parts=[p]
 else {const ix=earcut(p.flat(),holes);parts=[];for(let j=0;j<ix.length;j+=3)parts.push(ix.slice(j,j+3).map(k=>p[k]))}
 for(let r of parts){
  let area=0;for(let j=2;j<r.length;j++)area+=orient(r[0],r[j-1],r[j])
  if(!area)continue;if(area<0)r=r.slice().reverse()
  cs.push({r,b:r.length===p.length?o.b:bounds(r)})
 }
 return o.clips=cs
}
function clipPlanes(c){
 const r=c.r;return c.planes??=r.map((b,k)=>{const a=r[(k+r.length-1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1];return [a[0],a[1],-dz,dx,pad*Math.hypot(dx,dz)]})
}
export function drivablePoint(o,x,z){
 if(!o.footprints)return true
 for(const obstacle of o.footprints([x-pad,z-pad,x+pad,z+pad]))for(const c of clips(obstacle))
  if(clipPlanes(c).every(([px,pz,nx,nz,e])=>(x-px)*nx+(z-pz)*nz+e>=0))return false
 return true
}
function split(poly,planes){
 let rest=poly;const out=[]
 for(const [x,z,nx,nz,e] of planes){
  const ds=rest.map(p=>(p[0]-x)*nx+(-p[2]-z)*nz+e)
  if(ds.every(d=>d<=0))return [poly]
  if(ds.every(d=>d>=0))continue
  const inside=[],outside=[]
  for(let i=0,j=rest.length-1;i<rest.length;j=i++){
   const a=rest[j],b=rest[i],da=ds[j],db=ds[i]
   if(da*db<0){const t=da/(da-db),v=a.map((k,l)=>k+(b[l]-k)*t);inside.push(v);outside.push(v)}
   if(db>=0)inside.push(b);if(db<=0)outside.push(b)
  }
  if(outside.length>=3)out.push(outside)
  rest=inside;if(rest.length<3)return [poly]
 }
 return out
}
export function cutRoadMesh(m,o,firstIndex){
 if(!o.footprints||m.i.length===firstIndex)return
 const source=m.i.slice(firstIndex);m.i.length=firstIndex
 for(let i=0;i<source.length;i+=3){
  const idx=[source[i],source[i+1],source[i+2]],points=idx.map(k=>[m.v[k*11],-m.v[k*11+2]]),b=bounds(points),q=[b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad]
  let parts=null,src=null
  for(const obstacle of o.footprints(q))for(const cutter of clips(obstacle)){
   if(!intersects(b,cutter.b,pad))continue
   if(!parts){src=idx.map(k=>m.v.slice(k*11,k*11+11));parts=[src]}
   parts=parts.flatMap(p=>split(p,clipPlanes(cutter)))
  }
  if(!parts||parts.length===1&&parts[0]===src){m.i.push(...idx);continue}
  for(const p of parts){const start=m.v.length/11;for(const v of p)m.v.push(...v);for(let k=2;k<p.length;k++)m.i.push(start,start+k-1,start+k)}
 }
}

export function* reserveFaces(encoded,origin){
 const bytes=atob(encoded);let p=0
 function uint(){let n=0,shift=0,b;do{b=bytes.charCodeAt(p++);n+=(b&127)*2**shift;shift+=7}while(b>=128);return n}
 function signed(){const n=uint();return n%2?-(n+1)/2:n/2}
 while(p<bytes.length){const face=[],rings=uint();for(let i=0;i<rings;i++){const ring=[],count=uint();let x=0,z=0;for(let j=0;j<count;j++){x+=signed();z+=signed();ring.push([origin[0]+x*.001,origin[1]+z*.001])}face.push(ring)}yield face}
}

export function weldRoadMesh(m){
 const n=m.v.length/11,used=new Uint8Array(n),remap=new Uint32Array(n),known=new Map;let count=0
 for(const i of m.i)used[i]=1
 for(let i=0,a=0;i<n;i++,a+=11)if(used[i]){
  const x=m.v,h=Math.imul(x[a]*2048|0,73856093)^Math.imul(x[a+2]*2048|0,19349663)^Math.imul(x[a+1]*512|0,83492791)^Math.imul(x[a+7]*1024|0,2654435761)^Math.imul(x[a+6]|0,97),j=known.get(h)
  if(j!==undefined){let eq=true;for(let k=0;k<11;k++)if(x[a+k]!==x[11*j+k]){eq=false;break}if(eq){remap[i]=j;continue}}
  known.set(h,count);remap[i]=count++;const dest=(count-1)*11;if(dest!==a)for(let k=0;k<11;k++)x[dest+k]=x[a+k]
 }
 for(let i=0;i<m.i.length;i++)m.i[i]=remap[m.i[i]]
 m.v.length=11*count
}
