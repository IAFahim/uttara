export const samples={glass:[37,28],glassShade:[97,114],glassSky:[82,117],edge:[12,114],concrete:[25,68],panel:[43,66],roof:[25,70],gold:[19,124],red:[42,49],sand:[30,77],white:[40,64],green:[28,34],playBlue:[35,26],yellow:[19,48],dark:[38,90],light:[78,47],ground:[35,67]}
export const storeys=Object.freeze({aboveGround:14,basementsExcluded:3,nominalFloor:3.1})
export function makeTower(){
 const parts=[], H=storeys.aboveGround*storeys.nominalFloor, T=13.1
 let part
 const add=(id)=>{part={id,vertices:[]};parts.push(part)}
 const quad=(a,b,c,d,key,side=0,seed=0)=>{
  const A=b.map((v,i)=>v-a[i]),B=c.map((v,i)=>v-a[i]),n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]],length=Math.hypot(...n)
  if(!(length>1e-8))throw Error('degenerate quad: '+part.id)
  const norm=n.map(v=>v/length),[u,v]=samples[key]
  for(const p of (c===d?[a,b,c]:[a,b,c,a,c,d]))part.vertices.push(...p,...norm,(u+.5)/128,(v+.5)/128,side,seed)
 }
 const box=(x0,y0,z0,x1,y1,z1,k)=>{
  const a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y0,z1],d=[x0,y0,z1],A=[x0,y1,z0],B=[x1,y1,z0],C=[x1,y1,z1],D=[x0,y1,z1]
  quad(d,c,C,D,k);quad(b,a,A,B,k);quad(a,d,D,A,k);quad(c,b,B,C,k);quad(D,C,B,A,k);quad(a,b,c,d,k)
 }
 const bow=y=>9.7+3.35*Math.sin(Math.PI*Math.max(0,Math.min(1,(y-1.2)/(H-1.2))))-.038*y
 const bowFace=(x0,y0,x1,y1,offset,k,g=0,s=0)=>quad([x0,y0,bow(y0)+offset],[x1,y0,bow(y0)+offset],[x1,y1,bow(y1)+offset],[x0,y1,bow(y1)+offset],k,g,s)
 const frontBand=(x0,x1,y0,y1,depth,k)=>{for(let j=0;j<18;j++){const a=y0+(y1-y0)*j/18,b=y0+(y1-y0)*(j+1)/18;bowFace(x0,a,x1,b,depth,k)}}
 const left=-5.4,right=14,signL=11,bottom=1.2
 add('01-podium')
 box(-14.5,.0,-12.9,14,1.15,11.1,'dark')
 box(-14.5,1.15,-12.9,left-.01,T,11.1,'sand')
 for(let i=0;i<4;i++){const h=1.5+2.75*i;box(-14.57,h,-12.92,left+.04,h+.50,11.15,'edge')}
 box(-14.76,T-.75,-13.03,left+.1,T-.12,11.23,'red')
 add('02-shopping-terrace')
 box(-14.35,T+.015,-4.5,left-.20,T+.145,10.7,'playBlue')
 for(let i=0;i<7;i++)for(let j=0;j<12;j++)if((i+j)%3!==0){
  const x=-14.20+i*1.21,z=-4.34+j*1.23;quad([x,T+.153,z],[x,T+.153,z+1.18],[x+1.17,T+.153,z+1.18],[x+1.17,T+.153,z],(i+2*j)%7===0?'red':(i+2*j)%5===0?'yellow':'green')}
 for(const [x,z] of [[-12.7,-2.8],[-9.4,4.6],[-11.6,8.2]]){
  box(x-.51,T+.15,z-.45,x+.51,T+.95,z+.45,'gold'); const tip=[x,T+2.0,z]
  for(let j=0;j<4;j++){const a=Math.PI*(.25+j*.5),b=a+Math.PI/2;const p=[x+1.1*Math.cos(a),T+1.22,z+1.1*Math.sin(a)],q=[x+1.1*Math.cos(b),T+1.22,z+1.1*Math.sin(b)];quad(p,q,tip,tip,'yellow')}
 }
 for(const [x0,z0,x1,z1] of [[-14.43,-4.8,-14.25,10.95],[-14.43,10.82,left-.20,11.0]])box(x0,T+.14,z0,x1,T+.65,z1,'concrete')
 add('03-front-curtain')
 const x1=signL,cells=12
 for(let row=0;row<14;row++){const a=bottom+(H-bottom)*row/14,b=bottom+(H-bottom)*(row+1)/14
  for(let col=0;col<cells;col++){const u=left+(x1-left)*col/cells,v=left+(x1-left)*(col+1)/cells
   bowFace(u,a,v,b,0,'edge')
   for(let pane=0;pane<2;pane++){const ya=a+(b-a)*pane/2+.055,yb=a+(b-a)*(pane+1)/2-.052
    bowFace(u+.026,ya,v-.026,yb,.026,'glass',1,((row*7+col*13+pane*3)%9)/9)}
  }
 }
 add('04-copper-ribs-and-spine')
 frontBand(signL,right,bottom,H,.012,'concrete')
 for(const x of [left,left+5.4,left+10.9,signL,right-.22])frontBand(x,x+.23,bottom,H,.119,'gold')
 for(let i=0;i<14;i++){const y=bottom+(H-bottom)*i/14;bowFace(signL+.17,y,right-.20,y+.047,.049,'panel')}
 for(const x of [left-.18,left+5.3,signL-.1])box(x,.61,10.35,Math.min(x+3.50,right),1.22,11.28,'red')
 add('05-side-court-glazing')
 for(let row=0;row<14;row++){const a=bottom+(H-bottom)*row/14,b=bottom+(H-bottom)*(row+1)/14
  for(let col=0;col<9;col++){const u=col/9,v=(col+1)/9,za=t=>-12.45+(bow(a)+12.45)*t,zb=t=>-12.45+(bow(b)+12.45)*t
   const gx=left-.025
   quad([gx,a,za(u)],[gx,a,za(v)],[gx,b,zb(v)],[gx,b,zb(u)],'edge')
   for(let pane=0;pane<2;pane++){const ay=a+.045+(b-a)*pane/2,by=a-.045+(b-a)*(pane+1)/2
    const ayz=t=>-12.45+(bow(ay)+12.45)*t,byz=t=>-12.45+(bow(by)+12.45)*t
    quad([gx-.025,ay,ayz(u)+.034],[gx-.025,ay,ayz(v)-.034],[gx-.025,by,byz(v)-.034],[gx-.025,by,byz(u)+.034],'glassShade',1,((row*5+col*11+pane)%17)/17)}
  }
  quad([right,a,bow(a)],[right,a,-12.5],[right,b,-12.5],[right,b,bow(b)],'panel')
 }
 add('06-rear-seam-and-core')
 box(-14.4,T,-12.85,left-.04,H+.38,-5.15,'concrete')
 quad([-14.46,T+.1,-10.80],[-14.46,T+.1,-7.46],[-14.46,H+.25,-7.46],[-14.46,H+.25,-10.80],'glassShade',1)
 for(let i=0;i<7;i++){const h=H-2.5-i*.98;box(-14.82,h,-11.43,-14.45,h+.29,-6.83,'gold')}
 for(let i=0;i<9;i++){const h=T+i*(H-T)/9;quad([-14.40,h,-5.103],[left-.09,h,-5.103],[left-.09,h+((H-T)/9)-.42,-5.103],[-14.40,h+((H-T)/9)-.42,-5.103],'glassShade',1)}
 for(let i=0;i<14;i++){const h=.35+i*3.1;if(h<T||h>H-.5)continue;
   for(const [z0,z1] of [[-12.79,-10.85],[-7.35,-5.24]])quad([-14.42,h,z0],[-14.42,h,z1],[-14.42,h+.043,z1],[-14.42,h+.043,z0],'panel')
  }
 box(-14.5,H-.2,-5.15,left+.08,H+.18,-4.83,'red')
 box(-9.3,H-5.8,-5.12,-8.7,H+.16,-4.81,'red')
 box(left,0,-12.80,right,H,-12.46,'panel')
 add('07-open-deck-and-parapet')
 box(left,H-.24,-12.52,right,H,bow(H),'roof')
 for(const [x0,z0,x1,z1] of [[left,-12.67,right,-12.45],[right-.2,-12.45,right,bow(H)],[left,bow(H)-.16,right,bow(H)],[left,-5.12,left+.18,bow(H)]]){
  box(x0,H,z0,x1,H+.53,z1,'concrete')
 }
 add('08-observed-service-courts')
 for(const [x,z,w,d] of [[-13.5,-11.8,6.8,3.6],[-1.2,-11.8,8.4,3.8]]){
  box(x,H+.39,z,x+w,H+1.57,z+d,'sand');box(x-.10,H+1.57,z-.06,x+w+.1,H+1.78,z+d+.06,'white')
  for(let j=0;j<5;j++){const x0=x+.38+j*(w-.7)/5,x1=x+.38+(j+1)*(w-.7)/5-.10; const y=H+1.8,peak=H+3.05
   const top=[(x0+x1)/2,peak,z+.17];quad([x0,y,z+.17],[x1,y,z+.17],top,top,'white')
   const end=[x1,y,z+d-.17];quad([x0,y,z+d-.17],[(x0+x1)/2,peak,z+d-.17],end,end,'white')
   quad([x0,y,z+.17],[(x0+x1)/2,peak,z+.17],[(x0+x1)/2,peak,z+d-.17],[x0,y,z+d-.17],'dark')
   quad([x1,y,z+d-.17],[(x0+x1)/2,peak,z+d-.17],[(x0+x1)/2,peak,z+.17],[x1,y,z+.17],'panel')
  }
 }
 add('09-red-play-terrace-flourish')
 const arch=(t,x,up)=>[x,4.04+14.0*t-2.85*t*t+(up ? .36+1.02*t*t : 0),-1.7+12.6*t*t]
 for(let i=0;i<18;i++){
  const a=i/18,b=(i+1)/18,outer=-14.72,inner=-14.46
  const A=arch(a,outer,false),B=arch(b,outer,false),C=arch(b,outer,true),D=arch(a,outer,true)
  const E=arch(a,inner,false),F=arch(b,inner,false),G=arch(b,inner,true),I=arch(a,inner,true)
  quad(A,B,C,D,'red');quad(D,C,G,I,'red');quad(B,A,E,F,'red')
  if(i===0)quad(A,D,I,E,'red')
  if(i===17)quad(B,F,G,C,'red')
 }
 return parts
}
export const featuredViews=Object.freeze({corner:{yaw:-.67,pitch:.41,dist:84},side:{yaw:-1.48,pitch:.33,dist:83},street:{yaw:-.47,pitch:-.055,dist:78}})
