export const SECTOR3_ROAD_FRAME = Object.freeze({
 id:'sector3-road-frame',
 label:'Sector 3 road-framed pilot',
 worldBlob:'ef38159a9dd0c31f8a4e40589987caaa78886344',
 worldSha256:'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc',
 frameReceiptSha256:'f97e40f12c041781486f500a447664749b2c19694b05265880cf43e0caf0fd6a',
 sourceLinesSha256:'728f467e94ab5099b6fe288d0bc513251c9c2adef6d908249415cca8bb32459a',
 faceSetSha256:'aad281971823731d8b54aefe48a856bdb922bfd93bb4cfe2b2b46a37e4f6a640'
})

const frame = `w1061582319:9753401450:266684839
w1061582319:9753401451:9753401450
w1061582319:9753401452:9753401451
w1061582319:9753401449:9753401452
w1061582319:3485895976:9753401449
w341393971:3572375994:3485895976
w341393971:12918041881:3572375994
w341393971:266848135:12918041881
w24565736:12168261861:266848135
w24565736:266848076:12168261861
w24565736:266886257:266848076
w24565736:266879317:266886257
w24565736:266878689:266879317
w24565736:266658995:266878689
w24545005:1683090844:266658995
w24545005:266658999:1683090844
w24545005:266878866:266658999
w24545005:266659001:266878866
w24565996:267100143:266659001
w24565996:266887921:267100143
w24565996:266884318:266887921
w24565996:266684839:266884318`.split('\n')

const sourceIds = `w1061582319 3485895976:9753401449 9753401449:9753401452 9753401450:266684839 9753401451:9753401450 9753401452:9753401451
w1357931898 266684170:266684171 266684171:9753401452 266887108:266684170 9969606147:266887108
w1357931902 266684378:267191050 266884318:266684378
w24525258 266683842:266683843
w24525346 11106946393:266684321 266887921:267099553 267099553:11106946393
w24545005 1683090844:266658995 266658999:1683090844 266659001:266878866 266878866:266658999
w24545058 10242188671:12566993309 266878689:267099555 267099555:9969588710 9969588710:10242188671
w24545085 266878866:4349579112 4349579112:10242188671
w24545114 266683301:266683304
w24545234 266879317:9969606126 3570919436:9969606135 3789469388:3789469389 9969606126:3570919436 9969606135:3789469388
w24545367 267100143:267099554
w24545681 267099553:266684378
w24545735 11106946397:3842988185 267190960:11106946397 3842988185:3842988187 3842988187:266684171 9969588704:267190960
w24545831 266683337:266683486 9969606130:266683337
w24545849 12566993307:266683338 266683338:266683485 266683339:266683842 266683842:12566993307
w24545936 266683484:9969606147 266683843:266683484 266886257:9997712277 266889439:266683843 9997712277:266889439
w24546040 266887813:266687431
w24546232 266848076:267097994 267097994:9969606136
w24546267 266683479:3572375994 266889439:267097994 267097994:266683479
w24565732 266683485:9969606123 266683486:3789469388 9969606123:266683486 9969606136:9969606147 9969606147:266683485 9997721461:9969606136
w24565736 12168261861:266848135 266658995:266878689 266848076:12168261861 266878689:266879317 266879317:266886257 266886257:266848076
w24565791 1683090843:267099555 1683090844:1683090843 266683186:266683301 266683301:9969606126 266683339:9997712277 267099555:266683186 9969606126:9969606130 9969606130:266683339
w24565793 4349579112:1683090843
w24565796 266683337:266683338 3570919436:266683337
w24565914 11106946393:267099554 266887813:11106946393 267099554:12566993308 267191050:9969588704 9753401450:267191050 9969588704:266887813
w24565996 266684839:266884318 266884318:266887921 266887921:267100143 267100143:266659001
w24565997 12566993308:3789469389 12566993309:12566993308 266659001:12566993309 3789469389:3789469390 3789469390:266683487
w24565998 266887108:267100144
w341393971 12918041881:3572375994 266848135:12918041881 3572375994:3485895976
w375589831 3789469390:266684321
w375589832 266683479:12168261861 6291495294:9997721461 9753401449:6291495294 9997721461:266683479
w380886538 266687431:266684321 267190960:266687431
w380886699 266888886:3842988186 3842988186:3842988188 3842988188:266684170
w380886700 11106946397:9753401451 266683487:267100144 266888886:11106946397 267100144:266888886 9969606123:266683487
w381012247 3842988185:3842988186
w381012248 3842988187:3842988188
w502051083 12566993307:266683484
w671857367 1551032719:6291495294
w762766262 7127438349:266683186`.split('\n').flatMap(row => {
 const [way,...parts] = row.split(' ')
 return parts.map(pair => way+':'+pair)
}).sort()
const pinned = new Set(sourceIds)
const starterIds = new Map([
 ['w24545234:3570919436:9969606135 w24545234:9969606135:3789469388 w24545831:266683337:266683486 w24565732:266683486:3789469388 w24565796:3570919436:266683337','sector3:3570919436:266683337:266683486:3789469388'],
 ['w24545831:266683337:266683486 w24545849:266683338:266683485 w24565732:266683485:9969606123 w24565732:9969606123:266683486 w24565796:266683337:266683338','sector3:266683337:266683338:266683485:266683486']
])

const ground = r => r.layer === 0 && !r.bridge && !r.tunnel
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
const points = (p,n) => Array.isArray(p) && p.length >= n && p.every(point)
const eq = (a,b) => a[0] === b[0] && a[1] === b[1]
const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const side = (a,b,c) => { const v = cross(a,b,c); return Math.abs(v) < 1e-8 ? 0 : Math.sign(v) }
const on = (a,b,p) => side(a,b,p) === 0 && p[0] >= Math.min(a[0],b[0]) && p[0] <= Math.max(a[0],b[0]) && p[1] >= Math.min(a[1],b[1]) && p[1] <= Math.max(a[1],b[1])
const proper = (a,b,c,d) => side(a,b,c)*side(a,b,d) < 0 && side(c,d,a)*side(c,d,b) < 0
const area = r => r.reduce((a,p,i) => a + p[0]*r[(i+1)%r.length][1]-p[1]*r[(i+1)%r.length][0],0)/2
const boundsOf = r => {
 let x=Infinity,n=Infinity,X=-Infinity,N=-Infinity
 for (const p of r) {x=Math.min(x,p[0]);n=Math.min(n,p[1]);X=Math.max(X,p[0]);N=Math.max(N,p[1])}
 return [x,n,X,N]
}
const overlaps = (a,b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1]
const contains = (r,p,border = false) => {
 let hit = false
 for (let i=0,j=r.length-1;i<r.length;j=i++) {
  const a=r[j], b=r[i]
  if (on(a,b,p)) return border
  if ((a[1]>p[1]) !== (b[1]>p[1]) && a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]) > p[0]) hit=!hit
 }
 return hit
}
function hits(r,p,closed) {
 if (p.some(q => contains(r,q,true)) || closed && r.some(q => contains(p,q,true))) return true
 for (let i=0;i<r.length;i++) for (let j=0;j<p.length-(closed?0:1);j++)
  if (proper(r[i],r[(i+1)%r.length],p[j],p[(j+1)%p.length]) || on(p[j],p[(j+1)%p.length],r[i])) return true
 return false
}
function pinnedGeometry(registry) {
 const s=JSON.stringify(sourceIds.map(id=>[id,registry.get(id).pts]))
 let a=2166136261,b=2273692169
 for (let i=0;i<s.length;i++) {const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)}
 return (a>>>0)===0x3b00c3c8 && (b>>>0)===0x7c20be1c
}
const badContact = (a,node,p,adjacent) => on(p.a,p.b,a)
 && ((!eq(a,p.a) || !adjacent && (node===null || node!==p.start))
 && (!eq(a,p.b) || !adjacent && (node===null || node!==p.end)))
function planar(roads) {
 const parts = []
 for (const r of roads) for (let i=1;i<r.pts.length;i++) {
  const a=r.pts[i-1],b=r.pts[i]
  parts.push({a,b,bounds:boundsOf([a,b]),start:i===1?r.startNode:null,end:i===r.pts.length-1?r.endNode:null,id:r.id,i})
 }
 for (let i=0;i<parts.length;i++) for (let j=i+1;j<parts.length;j++) {
  const p=parts[i],q=parts[j]
  if (!overlaps(p.bounds,q.bounds)) continue
  if (proper(p.a,p.b,q.a,q.b)) return false
  const adjacent=p.id===q.id && Math.abs(p.i-q.i)===1
  if (badContact(p.a,p.start,q,adjacent) || badContact(p.b,p.end,q,adjacent)
   || badContact(q.a,q.start,p,adjacent) || badContact(q.b,q.end,p,adjacent)) return false
 }
 return true
}

export function buildSector3Topology(world) {
 if (!Array.isArray(world?.roads) || !['water','waterways','green'].every(k => Array.isArray(world[k]))) return null
 const registry = new Map(), nodes = new Map()
 for (const r of world.roads) if (pinned.has(r?.id)) {
  if (registry.has(r.id) || !ground(r) || !Number.isSafeInteger(r.startNode) || !Number.isSafeInteger(r.endNode)
   || r.startNode===r.endNode || r.id!==`${r.osmId}:${r.startNode}:${r.endNode}` || !points(r.pts,2)
   || new Set(r.pts.map(p => p.join(','))).size!==r.pts.length) return null
  for (const [n,p] of [[r.startNode,r.pts[0]],[r.endNode,r.pts.at(-1)]]) {
   if (nodes.has(n) && !eq(nodes.get(n),p)) return null
   nodes.set(n,p)
  }
  registry.set(r.id,r)
 }
 if (registry.size!==117 || nodes.size!==80 || !pinnedGeometry(registry) || !planar(registry.values())) return null
 const boundary=[], perimeterRoadIds=[...frame]
 let cursor=266684839
 for (const id of frame) {
  const {startNode:s,endNode:e,pts:p}=registry.get(id)
  if (cursor!==s && cursor!==e) return null
  boundary.push(...(cursor===s?p:p.slice().reverse()).slice(0,-1))
  cursor=cursor===s?e:s
 }
 if (cursor!==266684839 || Math.abs(Math.abs(area(boundary))-428047.005)>.005) return null
 if (area(boundary)<0) {boundary.splice(1,boundary.length-1,...boundary.slice(1).reverse());perimeterRoadIds.reverse()}
 const bounds=boundsOf(boundary)
 for (const r of world.roads) {
  if (!r || !ground(r) || !points(r.pts,2) || !overlaps(bounds,boundsOf(r.pts))) continue
  const p=r.pts
  if (pinned.has(r.id)) {
   if (!p.every(q => contains(boundary,q,true))) return null
  } else {
   if (p.some(q => contains(boundary,q))) return null
   for (let i=1;i<p.length;i++) {
    const a=p[i-1],b=p[i]
    if (contains(boundary,[(a[0]+b[0])/2,(a[1]+b[1])/2])) return null
    if (boundary.some((c,j) => proper(a,b,c,boundary[(j+1)%boundary.length]))) return null
   }
  }
 }

 const adj=new Map([...nodes.keys()].map(n=>[n,[]])), halves=[]
 for (const id of sourceIds) {
  const {startNode,endNode,pts}=registry.get(id)
  const edge=(s,e,p)=>({id,s,e,p,a:Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]),twin:null})
  const a=edge(startNode,endNode,pts),b=edge(endNode,startNode,pts.slice().reverse())
  a.twin=b;b.twin=a;adj.get(a.s).push(a);adj.get(b.s).push(b);halves.push(a,b)
 }
 const connected=new Set(),pending=[266684839]
 while (pending.length) {
  const n=pending.pop()
  if (!connected.has(n)) {connected.add(n);pending.push(...adj.get(n).map(h=>h.e))}
 }
 if (connected.size!==adj.size) return null
 const ends=[...adj.keys()].filter(n=>adj.get(n).length===1)
 let spurs=0
 while (ends.length) {
  const q=adj.get(ends.pop())
  if (q.length!==1) continue
  const h=q.pop(), other=adj.get(h.e)
  h.cut=h.twin.cut=true;other.splice(other.indexOf(h.twin),1);spurs++
  if (other.length===1) ends.push(h.e)
 }
 if (spurs!==3) return null
 for (const q of adj.values()) q.sort((a,b)=>a.a-b.a)

 const reservations=[], reserve = (f,kind) => {
  const closed=kind!=='channel'
  if (!points(f?.pts,closed?3:2)) return
  const b=boundsOf(f.pts)
  if (overlaps(bounds,b) && hits(boundary,f.pts,closed))
   reservations.push({id:f.id,kind,pts:f.pts,holes:f.holes??[],bounds:b})
 }
 for (const f of world.water) reserve(f,'water')
 for (const f of world.waterways) reserve(f,'channel')
 for (const f of world.green) reserve(f,'green')
 reservations.sort((a,b) => a.id < b.id ? -1 : a.id === b.id ? 0 : 1)
 const faces=[],seen=new Set()
 let outer=0,total=0
 for (const first of halves) {
  if (first.cut || seen.has(first)) continue
  let h=first
  const ring=[],roadIds=[],unique=new Set()
  do {
   if (seen.has(h) || unique.has(h.id)) return null
   seen.add(h);unique.add(h.id);roadIds.push(h.id);ring.push(...h.p.slice(0,-1))
   const q=adj.get(h.e)
   h=q[(q.indexOf(h.twin)+q.length-1)%q.length]
  } while (h!==first)
  if (ring.length<3 || new Set(ring.map(p=>p.join(','))).size!==ring.length) return null
  const a=area(ring)
  if (a<0) {outer++;continue}
  if (!(a>0)) return null
  const id=starterIds.get([...roadIds].sort().join(' '))??`${SECTOR3_ROAD_FRAME.id}:${first.id}:${first.s}`
  const b=boundsOf(ring),rs=reservations.filter(r=>overlaps(b,r.bounds)&&hits(ring,r.pts,r.kind!=='channel'))
  faces.push({id,boundary:ring,roadIds,bounds:b,reservations:rs,wet:rs.some(r=>r.kind==='water'||r.kind==='channel')})
  total+=a
 }
 if (outer!==1 || faces.length!==38 || Math.abs(total-area(boundary))>.005
  || new Set(faces.map(f=>f.id)).size!==faces.length || faces.filter(f=>f.id.startsWith('sector3:')).length!==2) return null
 faces.sort((a,b)=>a.id<b.id?-1:1)
 return {id:SECTOR3_ROAD_FRAME.id,boundary,faces,roadIds:[...sourceIds],perimeterRoadIds,bounds,reservations}
}
