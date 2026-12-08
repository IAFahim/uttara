import {swatch} from './render-geometry.js'

const CELL=64, POST=6.6, TOP=6.46, DARK=swatch('dark')
const cmp=(a,b)=>a<b?-1:a>b?1:0
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const node=id=>typeof id==='number'&&Number.isSafeInteger(id)&&id>0?'n'+id:typeof id==='string'&&/^n[1-9][0-9]*$/.test(id)?id:null
const gridKey=(x,z)=>x+','+z
const len2=(x,z)=>x*x+z*z
function cells(a,b,visit){
  for(let x=Math.floor(a[0]/CELL);x<=Math.floor(b[0]/CELL);x++)
    for(let z=Math.floor(a[1]/CELL);z<=Math.floor(b[1]/CELL);z++)visit(gridKey(x,z))
}
function nearSeg(p,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/len2(dx,dz)))
  return len2(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)
}
export function createUtilityLayer(data,bounds){
  const grid=new Map(),poles=new Map(),conflicts=new Set(),spans=new Map()
  const layer={grid,counts:{poles:0,spans:0}}
  if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||bounds[0]>=bounds[2]||bounds[1]>=bounds[3])return layer
  const inside=p=>point(p)&&p[0]>=bounds[0]&&p[0]<=bounds[2]&&p[1]>=bounds[1]&&p[1]<=bounds[3]
  const add=(o,a,b)=>cells(a,b,k=>{const row=grid.get(k);if(row)row.push(o);else grid.set(k,[o])})
  for(const p of data?.poles||[]){
    const id=node(p?.id)
    if(!id||p.type!=='pole'||!inside(p.pt)||conflicts.has(id))continue
    const old=poles.get(id)
    if(old){if(old.pt[0]!==p.pt[0]||old.pt[1]!==p.pt[1]){poles.delete(id);conflicts.add(id)};continue}
    poles.set(id,{kind:'pole',id,pt:p.pt.slice(),neighbor:null})
  }
  for(const l of data?.lines||[]){
    if(l?.type!=='minor_line'||!/^w[1-9][0-9]*$/.test(l.id)||!Array.isArray(l.nodes)||!Array.isArray(l.pts)||l.nodes.length!==l.pts.length)continue
    for(let i=1;i<l.nodes.length;i++){
      const p=poles.get(node(l.nodes[i-1])),q=poles.get(node(l.nodes[i]))
      if(!p||!q||p===q||!point(l.pts[i-1])||!point(l.pts[i]))continue
      if(p.pt.some((x,j)=>Math.abs(x-l.pts[i-1][j])>.16)||q.pt.some((x,j)=>Math.abs(x-l.pts[i][j])>.16))continue
      const [a,b]=cmp(p.id,q.id)<0?[p,q]:[q,p],id=a.id+':'+b.id
      const distance=Math.hypot(a.pt[0]-b.pt[0],a.pt[1]-b.pt[1])
      if(distance<2||distance>85)continue
      if(!spans.has(id))spans.set(id,{kind:'span',id,a,b,length:distance})
      if(!a.neighbor||cmp(b.id,a.neighbor.id)<0)a.neighbor=b
      if(!b.neighbor||cmp(a.id,b.neighbor.id)<0)b.neighbor=a
    }
  }
  for(const p of poles.values())add(p,p.pt,p.pt)
  for(const s of spans.values())add(s,[Math.min(s.a.pt[0],s.b.pt[0]),Math.min(s.a.pt[1],s.b.pt[1])],[Math.max(s.a.pt[0],s.b.pt[0]),Math.max(s.a.pt[1],s.b.pt[1])])
  layer.counts={poles:poles.size,spans:spans.size}
  return layer
}
function trace(mesh,s,detailed){
  const [x,z]=s.a.pt,dx=s.b.pt[0]-x,dz=s.b.pt[1]-z,rx=-dz/s.length,rz=dx/s.length
  const sag=Math.min(.94,s.length*.016),n=detailed?5:2,r=.045
  let prev
  for(let i=0;i<=n;i++){
    const t=i/n,h=TOP-4*sag*t*(1-t),cx=x+t*dx,cz=z+t*dz
    const now=[[0,1],[1,0],[0,-1],[-1,0]].map(([side,up])=>mesh.vert(cx+side*r*rx,h+up*r,cz+side*r*rz,side*rx,up,side*rz,DARK,0,0,0,0))
    if(prev)for(let j=0;j<4;j++)mesh.quad(prev[j],prev[(j+1)%4],now[(j+1)%4],now[j])
    prev=now
  }
}
export function emitUtilityDetail(layer,view,mesh){
  const counts={poles:0,spans:0}
  if(!layer?.grid?.size||!Number.isFinite(view?.x)||!Number.isFinite(view?.z)||!(view.radius>0)||!Number.isFinite(view.radius)||!(view.lod>=1))return counts
  const x=view.x,z=view.z,r=Math.min(180,view.radius),selected=new Set(),eye=[x,z]
  cells([x-r,z-r],[x+r,z+r],k=>{for(const f of layer.grid.get(k)||[])selected.add(f)})
  const order=[...selected].map(f=>[f.kind==='pole'?len2(x-f.pt[0],z-f.pt[1]):nearSeg(eye,f.a.pt,f.b.pt),f]).filter(([d])=>d<=r*r).sort((a,b)=>a[0]-b[0]||cmp(a[1].id,b[1].id))
  for(const [d,f] of order){
    const close=view.lod>=2&&d<75*75
    if(f.kind==='pole'){
      if(counts.poles>=96)continue
      const [x,z]=f.pt
      mesh.box({id:f.id+':support',x,z,y:POST*.5,w:.21,h:POST,d:.21,swatch:'concrete',shape:'shaft'})
      if(f.neighbor&&close){
        const other=f.neighbor.pt,yaw=Math.atan2(other[0]-x,other[1]-z)
        mesh.box({id:f.id+':crosspiece',x,z,y:TOP-.09,w:1.02,h:.12,d:.12,yaw,swatch:'metal'})
      }
      counts.poles++
    }else if(counts.spans<128){trace(mesh,f,close);counts.spans++}
  }
  return counts
}
