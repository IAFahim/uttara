const homes=new Set(['house','apartments','residential','detached','semidetached_house','terrace','bungalow'])
function cross(a,b,c){return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])}
export function civicMassing(f,area,context){
  const type=f?.type??'yes'
  if(!Number.isFinite(area)||area<22||area>1800||f?.heightSource==='height'||f?.heightReview)return false
  return homes.has(type)||(context&&type==='yes'&&!f.name)
}
export function innerParapet(ring,width=.125){
  if(ring.length<4||ring.length>12||width<=0)return null
  const first=ring[0],n=ring.length
  const area=ring.reduce((a,p,j)=>a+(p[0]-first[0])*(ring[(j+1)%n][1]-first[1])-(p[1]-first[1])*(ring[(j+1)%n][0]-first[0]),0)
  const sign=Math.sign(area)
  if(!sign||ring.some((p,j)=>sign*cross(p,ring[(j+1)%n],ring[(j+2)%n])<.045))return null
  const edges=ring.map((a,j)=>{const b=ring[(j+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
    return l>1.6?[-sign*dz/l,sign*dx/l]:null})
  if(edges.includes(null))return null
  const inner=ring.map((p,j)=>{const a=edges[(j+n-1)%n],b=edges[j],m=1+a[0]*b[0]+a[1]*b[1]
    return m>.55?[p[0]+width*(a[0]+b[0])/m,p[1]+width*(a[1]+b[1])/m]:null})
  if(inner.includes(null)||inner.some((p,j)=>Math.hypot(p[0]-inner[(j+1)%n][0],p[1]-inner[(j+1)%n][1])<1.15))return null
  if(inner.some(p=>edges.some((e,k)=>(p[0]-ring[k][0])*e[0]+(p[1]-ring[k][1])*e[1]<width-1e-6)))return null
  return {inner,sign}
}
export function renderParapet(mesh,ring,lo,hi,colors,kind,floor){
  const p=innerParapet(ring)
  if(!p||!(hi-lo>3.4))return false
  const inner=p.inner,n=ring.length,deck=hi-Math.min(.64,Math.max(.28,(hi-lo)*.054))
  for(let j=0;j<n;j++){
    const k=(j+1)%n
    mesh.wall(ring[j],ring[k],lo,deck,colors.wall,kind,floor,p.sign)
    mesh.wall(ring[j],ring[k],deck,hi,colors.trim,0,0,p.sign)
    mesh.wall(inner[j],inner[k],deck,hi,colors.trim,0,0,-p.sign)
  }
  mesh.face([inner],deck,colors.roof,6)
  mesh.face([ring,inner],hi,colors.trim,6)
  return true
}
