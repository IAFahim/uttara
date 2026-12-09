import { hash, swatch } from './render-geometry.js';

const pieces = [
  [], [[0,4,7]], [[1,5,4]], [[0,1,5,7]], [[2,6,5]], [[0,4,7],[2,6,5]],
  [[4,1,2,6]], [[0,1,2,6,7]], [[3,7,6]], [[0,4,6,3]], [[1,5,4],[3,7,6]],
  [[0,1,5,6,3]], [[5,2,3,7]], [[0,4,5,2,3]], [[4,1,2,3,7]], [[0,1,2,3]],
];
const styles = {
  residence: {
    min:3, max:4, ground:3.15, rise:2.85, roof:'terracotta',
    walls:['rose','cream','aqua','plaster','white','sand'],
    trim:['terracotta','brick','bluegray','cream','aqua','oxide'],
  },
  apartment: {
    min:6, max:10, ground:3.65, rise:3.05, roof:'bluegray',
    walls:['concrete','white','plaster','aqua','rose','cream'],
    trim:['oxide','bluegray','brick','moss','terracotta','metal'],
  },
  shop: {
    min:1, max:2, ground:3.65, rise:2.65, roof:'roof',
    walls:['plaster','brick','cream','sand','rose','concrete'],
    trim:['oxide','aqua','gold','moss','bluegray','terracotta'],
  },
};
const aliases = new Map([['home','residence'],['shop-row','shop']]);
const edgeBits = [9,3,6,12,1,2,4,8];
const signboards = ['oxide','gold','aqua','bluegray','moss','terracotta'];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const dist = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const center = (p) => p.reduce((a,b)=>[a[0]+b[0]/p.length,a[1]+b[1]/p.length],[0,0]);
const has = (o,k) => Object.prototype.hasOwnProperty.call(o,k);

function plan(cell, marks, baseY) {
  const ring = cell?.corners;
  if (!Array.isArray(ring)||ring.length!==4||!Array.isArray(marks)||marks.length!==4||!Number.isFinite(baseY)
    ||ring.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))) return null;
  const direction = Math.sign(cross(ring[0],ring[1],ring[2]));
  if (!direction||ring.some((a,i)=>direction*cross(a,ring[(i+1)%4],ring[(i+2)%4])<1e-5)) return null;
  const groups = new Map();
  for (let i=0;i<4;i++) {
    const mark=marks[i], raw=typeof mark==='string'?mark:mark?.kind, kind=aliases.get(raw)??raw;
    if (typeof kind!=='string'||!has(styles,kind)) continue;
    const g=groups.get(kind)??{mask:0,sum:0,overrides:0};
    g.mask|=1<<i;
    if (Number.isFinite(mark?.floors)) {g.sum+=mark.floors;g.overrides++;}
    groups.set(kind,g);
  }
  const heights={};
  const paletteSeed=String(cell.id??ring.flat().join(','));
  const parts=[];
  for (const [kind,g] of groups) {
    const s=styles[kind], seed=hash(paletteSeed+':'+kind);
    const floors=g.overrides?clamp(Math.round(g.sum/g.overrides),s.min,s.max):s.min+seed%(s.max-s.min+1);
    const top=baseY+s.ground+(floors-1)*s.rise;
    heights[kind]=top;
    for (const polygon of pieces[g.mask]) parts.push({kind,s,seed,floors,top,shape:direction>0?polygon:[...polygon].reverse()});
  }
  return {heights,parts,points:[...ring,...ring.map((p,i)=>mix(p,ring[(i+1)%4],.5))]};
}

export function painterCellHeights(cell, cornerMarks, {baseY=.2}={}) {
  return plan(cell,cornerMarks,baseY)?.heights??{};
}

function bounds(a,b) {
  const mask=edgeBits[a]&edgeBits[b];
  return mask?Math.log2(mask):-1;
}

function stripe(mesh,a,b,lo,hi,c,start=0,end=1) {
  if (hi-lo>.015&&end-start>.003) mesh.wall(start===0?a:mix(a,b,start),end===1?b:mix(a,b,end),lo,hi,swatch(c));
}

function facade(mesh,a,b,lo,part,front,detail,edge) {
  const {kind,s,seed,floors,top}=part, v=(seed>>>4)%6;
  const main=s.walls[v], trim=s.trim[v], width=dist(a,b);
  const shop=kind==='shop'&&front, tall=kind==='apartment';
  if (width<.45) {stripe(mesh,a,b,lo,top,main);return;}
  const bays=detail?clamp(Math.floor(width/(shop?2.1:tall?2.25:2.7)),1,3):clamp(Math.floor(width/3.5),1,2);
  const ledge=(seed>>>11)%3===0?'concrete':'paint';
  let floorLo=lo;
  for (let level=0;level<floors;level++) {
    const h=level===0?s.ground:s.rise, roof=level===0&&shop;
    const sill=floorLo+(roof ? .15 : level===0 ? .82 : .72);
    const topPane=floorLo+(roof ? 2.55 : h-.66);
    const panel=roof?'shutter':'glass';
    stripe(mesh,a,b,floorLo,sill,level===0?'stone':ledge);
    for (let j=0;j<bays;j++) {
      const x0=j/bays, x1=(j+1)/bays, pad=(roof ? .11 : tall ? .17 : .21)/bays;
      const accent=(j===0||((j+edge+(seed>>>15))&3)===0)?trim:main;
      stripe(mesh,a,b,sill,topPane,accent,x0,x0+pad);
      stripe(mesh,a,b,sill,topPane,accent,x1-pad,x1);
      if (roof&&detail) {
        for (let k=0;k<5;k++) {
          const step=(topPane-sill)/5, start=sill+k*step;
          stripe(mesh,a,b,start,start+step*.21,'grille',x0+pad,x1-pad);
          stripe(mesh,a,b,start+step*.21,start+step,panel,x0+pad,x1-pad);
        }
      } else {
        const bar=kind==='residence'&&detail ? .055/bays : 0, mid=(x0+x1)*.5;
        stripe(mesh,a,b,sill,topPane,panel,x0+pad,mid-bar);
        stripe(mesh,a,b,sill,topPane,bar?'metal':panel,mid-bar,mid+bar);
        stripe(mesh,a,b,sill,topPane,panel,mid+bar,x1-pad);
      }
      if (roof) {
        stripe(mesh,a,b,topPane,topPane+.16,'concrete',x0,x1);
        stripe(mesh,a,b,topPane+.16,topPane+.73,signboards[(seed+j+edge)%signboards.length],x0+pad*.58,x1-pad*.58);
        stripe(mesh,a,b,topPane+.16,topPane+.73,'oxide',x0,x0+pad*.58);
        stripe(mesh,a,b,topPane+.16,topPane+.73,'oxide',x1-pad*.58,x1);
        stripe(mesh,a,b,topPane+.73,floorLo+h,trim,x0,x1);
      }
    }
    if (!roof) {
      const finish=floorLo+h-(tall ? .2 : .13);
      stripe(mesh,a,b,topPane,finish,main);
      stripe(mesh,a,b,finish,floorLo+h,trim);
    }
    floorLo+=h;
  }
}

function solid(mesh,ring,lo,hi,mat) {
  for (let i=0;i<ring.length;i++) stripe(mesh,ring[i],ring[(i+1)%ring.length],lo,hi,mat);
  mesh.face([ring],hi,swatch(mat));
}

function roofProps(mesh,p,part,variant) {
  const c=center(p), a=mix(c,p[variant%p.length],.26);
  let r=Infinity;
  for (let i=0;i<p.length;i++) r=Math.min(r,cross(p[i],p[(i+1)%p.length],a)/dist(p[i],p[(i+1)%p.length]));
  if (r<.46) return part.top;
  const radius=Math.min(r*.64,part.kind==='apartment'?1.12:.79), h=part.kind==='apartment'?1.35:.87;
  const angle=(part.seed%360)*Math.PI/180, n=part.kind==='apartment'?4:8;
  const ring=Array.from({length:n},(_,i)=> {
    const t=angle+i*Math.PI*2/n;
    return [a[0]+Math.cos(t)*radius,a[1]+Math.sin(t)*radius];
  });
  solid(mesh,ring,part.top+.018,part.top+.23,'concrete');
  solid(mesh,ring.map(x=>mix(x,a,.23)),part.top+.23,part.top+h,part.kind==='shop'?'metal':'bluegray');
  return part.top+h;
}

export function emitPainterCell(mesh, cell, cornerMarks, {
  baseY=.2, frontEdges=[0], neighbors=[], detail=true,
}={}) {
  const planned=plan(cell,cornerMarks,baseY);
  if (!planned) return {pieces:0,maxHeight:Number.isFinite(baseY)?baseY:0};
  const {parts,points}=planned, fronts=new Set(frontEdges), active=new Map();
  for (const part of parts) {
    for (let i=0;i<part.shape.length;i++) {
      const a=part.shape[i], b=part.shape[(i+1)%part.shape.length];
      active.set(a+':'+b,part);
    }
  }
  let maxHeight=baseY;
  for (const part of parts) {
    const raw=part.shape.map(i=>points[i]), c=center(raw), joins=[], kept=new Set();
    for (let i=0;i<raw.length;i++) {
      const a=part.shape[i],b=part.shape[(i+1)%raw.length],edge=bounds(a,b);
      const internal=active.get(b+':'+a), other=edge<0?internal?.top:neighbors[edge]?.[part.kind];
      const join=Number.isFinite(other)&&other>baseY;
      joins.push({edge,join,other});
      if (join) {kept.add(i);kept.add((i+1)%raw.length);}
    }
    const p=raw.map((q,i)=>kept.has(i)?q:mix(q,c,.032));
    mesh.face([p],part.top,swatch(part.s.roof));
    for (let i=0;i<p.length;i++) {
      const j=(i+1)%p.length,{join,other,edge}=joins[i];
      if (join) {
        if (other<part.top) stripe(mesh,p[i],p[j],other,part.top,part.s.walls[(part.seed>>>4)%6]);
        continue;
      }
      facade(mesh,p[i],p[j],baseY,part,fronts.has(edge),detail,edge);
      const q=mix(p[i],c,.058), r=mix(p[j],c,.058), h=part.top+(part.kind==='shop' ? .31 : .56);
      stripe(mesh,p[i],p[j],part.top,h,part.s.trim[(part.seed>>>4)%6]);
      maxHeight=Math.max(maxHeight,h);
      stripe(mesh,r,q,part.top,h,'concrete');
      mesh.face([[p[i],p[j],r,q]],h,swatch('stone'));
    }
    if (detail) maxHeight=Math.max(maxHeight,roofProps(mesh,p,part,part.seed>>>7));
    maxHeight=Math.max(maxHeight,part.top);
  }
  return {pieces:parts.length,maxHeight};
}
