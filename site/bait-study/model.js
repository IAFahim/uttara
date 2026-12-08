import earcut from '../vendor/earcut.js'

export const sourceWay='w502017413'
const outline=[[3613,1986.9],[3608,2006.4],[3627.1,2010.8],[3632.1,1991.3]]
export function matchesBait(f){
  return !!f&&f.id===sourceWay&&f.osmId===sourceWay&&f.type==='mosque'&&f.name==='Bait Ur Rouf Mosque'&&
    (!f.holes||Array.isArray(f.holes)&&!f.holes.length)&&Array.isArray(f.pts)&&f.pts.length===4&&
    outline.some((_,i)=>[1,-1].some(d=>f.pts.every((p,j)=>{
      const q=outline[(i+j*d+4)%4]
      return Array.isArray(p)&&p.length===2&&Math.hypot(p[0]-q[0],p[1]-q[1])<.065
    })))
}
export const evidence=Object.freeze({
  sourceWay,displayName:'Bait Ur Rouf Mosque',exactMappedIdentity:true,registeredGeometry:false,mappedTypeEstimateMetres:9.3,
  designSquareMetres:22.86,designOuterWallMetres:7.62,studyPlinthMetres:.70,centreDiscrepancyMetres:10.9,
  owner:'https://marinatabassumarchitects.com/bait-ur-rouf-jame-mosque/',
  fieldReview:'https://www.archnet.org/publications/10692',
  independentStreetPhoto:'https://the.akdn/en/how-we-work/our-agencies/aga-khan-trust-culture/akaa/bait-ur-rouf-mosque'
})
export const featuredViews=Object.freeze({
  street:{yaw:-.58,pitch:.055,dist:39},
  oblique:{yaw:-.98,pitch:.17,dist:41},
  roof:{yaw:-.49,pitch:.62,dist:50}
})
export const openings=Object.freeze([-5.78,-3.63,-1.46,.70,2.85,5.02])
const base=.70,half=11.43,top=base+7.62,stoneDepth=.31
const atlas={brick:[37,50],warm:[45,50],paleBrick:[31,74],mutedBrick:[41,73],darkbrick:[31,76],sandbrick:[29,50],mortar:[17,76],
  cap:[17,69],stone:[40,83],bronze:[21,80],black:[25,88]}
const south=(u,y,d)=>[u,y,half-d]
const west=(u,y,d)=>[-half+d,y,u]
const north=(u,y,d)=>[-u,y,-half+d]
const east=(u,y,d)=>[half-d,y,-u]
const global=(x,y,z)=>[x,y,z]
const tone=(i,j)=>{let h=Math.imul(i+31,2654435761)^Math.imul(j+87,2246822519);h=Math.imul(h^(h>>>16),1597334677);return ['brick','warm','brick','warm','paleBrick','brick','mutedBrick','brick'][h>>>29]}

export function makeBait(){
  const parts=[]
  const cx=-.87,cz=-.89,turn=13*Math.PI/180,cs=Math.cos(turn),sn=Math.sin(turn)
  const rotate=(x,y,z)=>[cx+x*cs-z*sn,y,cz+x*sn+z*cs]
  let dst
  function part(id){dst={id,vertices:[]};parts.push(dst)}
  function poly(a,b,c,d,finish,ambient=1){
    const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)
    if(l<1e-8)throw Error('degenerate '+dst.id)
    const [tx,ty]=atlas[finish]
    for(const p of d?[a,b,c,a,c,d]:[a,b,c])dst.vertices.push(...p,n[0]/l,n[1]/l,n[2]/l,(tx+.5)/128,(ty+.5)/128,0,ambient)
  }
  function volume(frame,a,b,y,Y,d,D,mat,topMat=mat,detail=true,ambient=1){
    if(b-a<.009||Y-y<.009||D-d<.009)return
    const p=frame(a,y,d),q=frame(b,y,d),r=frame(b,y,D),s=frame(a,y,D),P=frame(a,Y,d),Q=frame(b,Y,d),R=frame(b,Y,D),S=frame(a,Y,D)
    const face=(a,b,c,d,mat,amb)=>(frame===global||frame===rotate)?poly(d,c,b,a,mat,amb):poly(a,b,c,d,mat,amb)
    face(p,q,Q,P,mat,ambient)
    if(!detail)return
    face(s,S,R,r,mat,ambient*.89);face(p,P,S,s,mat,ambient*.91);face(q,r,R,Q,mat,ambient*.92)
    face(P,Q,R,S,topMat,ambient);face(p,s,r,q,mat,ambient*.76)
  }
  function courses(frame,a,b,y,Y,label,jali=false){
    if(Y-y<.06||b-a<.035)return
    part(label)
    if(!jali)volume(frame,a,b,y,Y,.018,stoneDepth,'mortar','warm')
    const rows=Math.max(1,Math.round((Y-y)/.149)),dy=(Y-y)/rows
    for(let j=0;j<rows;j++){
      const start=y+j*dy,datum=Math.round(y*63)+j,step=jali?.229:.235
      if(jali&&j%2===0){
        volume(frame,a+.004,b-.004,start+.004,start+dy-.004,.005,.263,tone(13,datum),'warm')
        continue
      }
      for(let i=-1;i<=Math.ceil((b-a)/step);i++){
        const x=a+(i+(j%2)*.5)*step,lo=Math.max(a+.003,x+.005),hi=Math.min(b-.003,x+step-(jali?.090:.005))
        if(jali)volume(frame,lo,hi,start+.004,start+dy-.004,.009,.264,tone(i,datum),'warm')
        else volume(frame,lo,hi,start+.003,start+dy-.003,.001,.020,tone(i,datum),'brick',false)
      }
    }
  }
  function slotted(frame,a,b,samples,y,Y,label){
    let start=a
    for(const [i,[l,r]] of samples.entries()){
      courses(frame,start,l,y,Y,label+'-pier-'+i)
      start=r
    }
    courses(frame,start,b,y,Y,label+'-pier-end')
    for(const [i,[l,r]] of samples.entries()){
      part(label+'-reveal-'+i)
      volume(frame,l+.018,l+.088,y+.006,Y-.005,.027,.346,'warm','brick',true,.83)
      volume(frame,r-.088,r-.018,y+.006,Y-.005,.027,.346,'warm','brick',true,.83)
      volume(frame,l+.090,r-.090,Y-.086,Y-.007,.026,.342,'darkbrick','brick',true,.73)
    }
  }
  function screen(frame,a,b,label){
    const cuts=[base+.045,base+3.76,base+6.65,top-.025]
    for(let i=0;i<3;i++){
      courses(frame,a,b,cuts[i]+.05,cuts[i+1]-.06,label+'-open-'+i,true)
      courses(frame,a,b,cuts[i]-.025,cuts[i]+.05,label+'-tie-'+i)
    }
  }
  part('raised-brick-platform')
  volume(global,-14.27,half,0,base,-11.55,11.429,'warm','sandbrick')
  for(const [j,[z0,z1,y,a,b]] of [[11.431,12.16,.702,-13.91,9.68],[12.16,12.89,.526,-13.90,8.94],[12.89,13.62,.350,-13.89,8.20],[13.62,14.35,.174,-13.88,7.45]].entries()){
    part('broad-tread-'+j)
    volume(global,a,b,0,y,z0,z1,'warm','sandbrick')
    volume(global,a+.006,b-.006,y-.032,y+.004,z1-.031,z1+.010,'brick','cap')
  }
  screen(south,-half,-7.39,'south-left-lattice')
  screen(south,6.57,half,'south-right-lattice')
  const portals=openings.map(x=>[x-.573,x+.573])
  slotted(south,-7.388,6.567,portals,base+.008,base+3.57,'south-portal')
  courses(south,-7.388,6.567,base+3.57,top-.038,'south-lintel-field')
  courses(south,-half,half,top-.036,top+.061,'south-last-course')
  screen(west,6.54,half-.32,'west-return-lattice')
  slotted(west,-half+.324,6.537,[[-8.34,-7.23]],base+.008,base+2.88,'west-opening')
  courses(west,-half+.321,6.536,base+2.88,top-.039,'west-brick-field')
  courses(west,-half+.323,half-.319,top-.038,top+.054,'west-last-course')
  courses(north,-half,half,base+.004,top+.038,'north-neutral-return')
  courses(east,-half+.324,half-.320,base+.005,top+.034,'east-neutral-return')
  part('recess-only-interior-context')
  volume(south,-11.38,-7.43,base+.06,top-.59,1.18,1.37,'darkbrick','mortar',true,.67)
  volume(south,6.64,11.40,base+.06,top-.59,1.30,1.48,'darkbrick','mortar',true,.70)
  volume(west,6.58,10.18,base+.07,top-.59,1.13,1.31,'darkbrick','mortar',true,.69)
  volume(south,-9.34,9.2,base+.01,base+3.63,3.54,3.73,'bronze','darkbrick',true,.60)
  volume(west,-10.43,6.28,base+.01,base+3.48,3.69,3.90,'bronze','darkbrick',true,.61)
  volume(global,-half+.34,half-.34,base+.018,base+.160,-half+.34,half-.34,'sandbrick','cap',true,.76)
  function cap(rings,y,mat,up=true){
    const flat=rings.flat(1).flat(),holes=[];let n=rings[0].length
    for(const rr of rings.slice(1)){holes.push(n);n+=rr.length}
    const tr=earcut(flat,holes)
    for(let i=0;i<tr.length;i+=3){
      const q=[tr[i],tr[i+1],tr[i+2]].map(k=>[flat[k*2],y,flat[k*2+1]])
      const t=(q[1][2]-q[0][2])*(q[2][0]-q[0][0])-(q[1][0]-q[0][0])*(q[2][2]-q[0][2])
      if((t>0)!==up)q.reverse()
      poly(...q,null,mat)
    }
  }
  const radius=(x,z,r,n=48)=>Array.from({length:n},(_,i)=>[x+Math.cos(i*2*Math.PI/n)*r,z+Math.sin(i*2*Math.PI/n)*r])
  const rect=(a,b,d,D)=>[[a,d],[b,d],[b,D],[a,D]]
  const cir=radius(cx,cz,10.06,64),inner=radius(cx,cz,9.81,64)
  const y=top-.51,H=top+.66
  const round=(a,b)=>[a,H,b]
  part('outer-setback-roof')
  cap([rect(-half+.33,half-.33,-half+.33,half-.33),cir,radius(9.60,-9.30,1.10,32)],y,'stone')
  part('recessed-curved-roof-band')
  cap([cir,inner],H,'mortar')
  for(let i=0;i<cir.length;i++){
    const j=(i+1)%cir.length,pt=(v,y)=>[v[0],y,v[1]]
    poly(pt(cir[j],y-.12),pt(cir[i],y-.12),round(...cir[i]),round(...cir[j]),tone(i,9))
    poly(pt(inner[i],y),pt(inner[j],y),round(...inner[j]),round(...inner[i]),'darkbrick')
  }
  const disk=radius(cx,cz,4.89),diskRim=radius(cx,cz,5.10)
  cap([inner,diskRim],H-.44,'stone')
  part('setback-rotated-roof-fields')
  for(const e of [-1,1]){
    const lo=e*6.77-1.10,hi=e*6.77+1.10
    volume(rotate,lo,hi,H-.438,H-.18,-5.20,5.20,'stone','cap')
    volume(rotate,-5.20,5.20,H-.438,H-.18,lo,hi,'stone','cap')
  }
  for(const a of [-1,1])for(const b of [-1,1]){
    part('rotated-visible-roof-upstand-'+a+'-'+b)
    const x=a*6.77,z=b*6.77
    volume(rotate,x-1.47,x+1.47,H-.52,top+1.42,z-1.47,z+1.47,'warm','mortar')
  }
  part('central-perforated-roof')
  cap([diskRim,disk],H-.10,'mortar')
  const holes=Array.from({length:98},(_,i)=>{
    const a=(i+.38)*2.3999632297,r=4.71*Math.sqrt((i+.62)/98),rr=.052+(i%4)*.007
    return radius(cx+Math.cos(a)*r,cz+Math.sin(a)*r,rr,10)
  })
  cap([disk,...holes],H-.21,'stone')
  for(const loop of holes)for(let i=0;i<loop.length;i++){
    const [a,b]=[loop[i],loop[(i+1)%loop.length]]
    poly([a[0],H-.21,a[1]],[b[0],H-.21,b[1]],[b[0],H-.28,b[1]],[a[0],H-.28,a[1]],'black')
  }
  part('separate-light-court-ring')
  const aperture=radius(9.60,-9.30,1.10,32)
  for(let i=0;i<aperture.length;i++){
    const a=aperture[i],b=aperture[(i+1)%aperture.length]
    poly([a[0],y,a[1]],[b[0],y,b[1]],[b[0],y-.42,b[1]],[a[0],y-.42,a[1]],'darkbrick')
  }
  return parts
}
