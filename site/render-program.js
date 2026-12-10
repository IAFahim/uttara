import {palette} from './render-geometry.js';
export const vertexSource=`
precision highp float;
uniform vec3 uEye,uForward,uRight,uUp;
uniform vec4 uFrustum;
uniform vec2 uPainterTransform,uStreetTurn;
uniform vec3 uStreetOffset;
uniform vec2 uSwatches[${Object.keys(palette).length}];
attribute vec3 aPosition,aNormal;
attribute vec2 aLocal;
attribute float aMat,aKind,aMisc;
varying vec3 vWorld,vNormal;
varying vec2 vUV,vLocal;
varying float vKind,vMisc,vDepth;
void main(){
 vec3 pos=vec3(aPosition.x,uPainterTransform.x+(aPosition.y-uPainterTransform.x)*uPainterTransform.y,aPosition.z);
 mat2 turn=mat2(uStreetTurn.x,uStreetTurn.y,-uStreetTurn.y,uStreetTurn.x);
 pos.xz=turn*pos.xz;pos+=uStreetOffset;
 vec3 d=pos-uEye;float z=dot(d,uForward);
 gl_Position=vec4(dot(d,uRight)*uFrustum.x,dot(d,uUp)*uFrustum.y,z*uFrustum.z+uFrustum.w,z);
 vDepth=z;vWorld=pos;vNormal=aNormal;vNormal.xz=turn*aNormal.xz;vUV=uSwatches[int(aMat+.5)];vLocal=aLocal;vKind=aKind;vMisc=aMisc/64.;
}`;
export function fragmentSource(ext){return (ext?'#extension GL_OES_standard_derivatives : enable\n':'')+`
precision highp float;
uniform sampler2D uBase,uEmit,uAttr;
uniform vec2 uGlass,uLight,uPaint,uGrille,uMoss,uShutter;
uniform vec3 uEye,uFog,uSun,uSunColor;
uniform float uNight,uHaze,uShade,uDepthPass;
uniform vec4 uPainterTint,uStreetLampAB;
uniform vec2 uStreetLampC;
varying vec3 vWorld,vNormal;
varying vec2 vUV,vLocal;
varying float vKind,vMisc,vDepth;
float band(float l,float r,float x,float w){return smoothstep(l-w,l+w,x)*(1.-smoothstep(r-w,r+w,x));}
float streetPool(vec2 p){
 vec2 d=(vWorld.xz-p)*vec2(.81,1.);
 return 1.-smoothstep(0.,31.,dot(d,d));
}
float random(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.545);}
void main(){
 if(uDepthPass>.5){gl_FragColor=vec4(0.);return;}
 if(uPainterTint.a>0.){gl_FragColor=uPainterTint;return;}
 if(abs(vKind-8.)<.45){gl_FragColor=vec4(.12,.105,.11,uShade);return;}
 vec2 uv=vUV;vec3 N=normalize(vNormal);
 float eyeD=max(0.,vDepth),seam=1.,windows=0.,screen=0.,baseTrim=0.,light=0.,stripe=0.;
 vec2 lw=${ext?'min(fwidth(vLocal)*.7,vec2(3.))':'vec2(clamp(vDepth*.00042,.019,3.))'};
 bool facade=(vKind>.5&&vKind<1.5)||(vKind>8.5&&vKind<12.5);
 bool brick=vKind>11.5&&vKind<12.5, terrace=vKind>9.5&&vKind<10.5, utility=vKind>10.5&&vKind<11.5;
 float nearD=1.-smoothstep(70.,380.,eyeD);
 float baseWear=0.,roofWear=0.;
 if(facade){
   float floorH=max(2.,vMisc),bay=terrace?3.5:brick?3.05:2.85;
   float cellx=vLocal.x/bay,celly=vLocal.y/floorH;
   float rw=max(lw.x/bay,.007),rh=max(lw.y/floorH,.008);
   float fade=1.-smoothstep(230.,590.,eyeD);
   vec2 cell=fract(vec2(cellx,celly));
   float recess=band(brick?.13:.18,terrace?.87:.78,cell.x,rw)*band(.27,.79,cell.y,rh);
   float windowSide=band(.20,.76,cell.x,rw)*band(.30,.76,cell.y,rh);
   float windowRandom=random(floor(vec2(cellx,celly))+floor(vWorld.xz*.028));
   windows=fade*windowSide*(utility?.42:1.);
   light=windows*step(brick?.82:.76,windowRandom);
   float columnX=fract(cellx*4.);float grille=band(.454,.543,columnX,max(.01,rw*3.7));
   float sash=band(.47,.52,cell.x,rw)+band(.48,.52,cell.y,rh);
   screen=nearD*windows*clamp(sash+(brick?.8:terrace?.6:.32)*grille*band(.26,.61,cell.y,rh),0.,.94);
   baseTrim=band(.059,.113,cell.y,rh)*fade*(terrace?.66:brick?.32:.11);
   seam-=fade*(.21*recess+.14*band(.015,.076,cell.y,rh)+.13*band(.75,.85,cell.y,rh)*band(.13,.86,cell.x,rw));
   vec2 metre=vec2(vLocal.x,max(.1,vLocal.y));
   float plinth=1.-smoothstep(.19,1.25,metre.y);
   float drip=(.45+.27*sin(metre.x*4.2)+.20*sin(metre.x*9.14))*(.24+.76*(1.-smoothstep(.09,.35,cell.y)));
   float course=brick?band(.01,.085,fract(metre.y/.25),min(.30,lw.y/.25))*.12:0.;
   baseWear=nearD*(.43*plinth+.13*drip+.14*course);
   if(!utility&&vLocal.y<floorH*1.04&&brick){
     float lintel=max(.04,cell.y-.70),shutterSlats=band(.10,.20,fract(vLocal.y/.126),min(.28,lw.y/.126));
     baseTrim+=nearD*step(.55,windowRandom)*.36*recess*(.56+.34*shutterSlats)*(1.-lintel);
     windows*=1.-nearD*step(.55,windowRandom)*.68;
   }
 }
 if(vKind>12.5&&vKind<15.5){baseWear=nearD*.14*(1.-smoothstep(.08,1.18,vLocal.y));seam*=.93+.07*smoothstep(.16,1.68,vLocal.y);}
 if(vKind>1.5&&vKind<3.5){
   float minEdge=min(vLocal.x,1.-vLocal.x)*vMisc;float aa=clamp(lw.x*vMisc,.013,1.7);
   float edge=band(.22,.32,minEdge,aa);
   float middle=(1.-smoothstep(.045+aa,.105+aa,abs(vLocal.x-.5)*vMisc))*band(.10,.57,fract(vLocal.y/8.),min(.24,lw.y/8.));
   stripe=(vKind<2.5?max(.54*edge,middle*.83):0.)*(1.-smoothstep(105.,355.,eyeD));
   float useMarks=.5+.3*cos((vLocal.x-.5)*10.5)+.2*cos((vLocal.x-.5)*19.9);
   seam*=mix(.82,1.,smoothstep(.01,.60,minEdge))*(.91+.09*useMarks);
   baseWear=nearD*(.035+.032*sin(vLocal.y*.29+.7*sin(vLocal.x*12.)));
 }
 if(abs(vKind-6.)<.45)roofWear=nearD*(.038+.021*sin(vWorld.x*.22+vWorld.z*.14)+.015*cos(vWorld.z*.31));
 if(vKind<.5&&vNormal.y>.8){float f=.5+.25*sin(vWorld.x*.19+vWorld.z*.17)+.25*sin(vWorld.z*.47);baseWear=nearD*.10*f;}
 vec3 base=texture2D(uBase,uv).rgb;
 base=mix(base,texture2D(uBase,uGlass).rgb,windows*.82);
 base=mix(base,texture2D(uBase,uGrille).rgb,screen*.87);
 base=mix(base,texture2D(uBase,uShutter).rgb,clamp(baseTrim,0.,.8));
 base=mix(base,texture2D(uBase,uPaint).rgb,stripe);
 base=mix(base,texture2D(uBase,uMoss).rgb,clamp(baseWear+roofWear,0.,.72));
 vec3 attr=mix(texture2D(uAttr,uv).rgb,texture2D(uAttr,uGlass).rgb,windows);
 vec3 em=texture2D(uEmit,uv).rgb+light*.75*texture2D(uEmit,uLight).rgb;
 vec3 V=normalize(uEye-vWorld);float ndl=max(.0,dot(N,uSun)),sky=.4+.60*N.y;
 vec3 incoming=mix(vec3(.72,.79,.84)*(.70+.11*sky),vec3(.44,.55,.75)*(.47+.14*sky),uNight);
 vec3 lit=base*(incoming+uSunColor*ndl*mix(.50,.19,uNight))*seam;
 if(vKind>4.5&&vKind<5.5){
   float reflection=pow(1.-max(0.,dot(N,V)),3.);
   lit=mix(lit,uFog,.16+.30*reflection);
   lit+=uSunColor*pow(max(.0,dot(reflect(-uSun,N),V)),22.)*.14;
 }
 float curve=mix(7.,104.,attr.g),spec=pow(max(.0,dot(N,normalize(V+uSun))),curve);
 lit+=uSunColor*spec*(.01+.082*attr.g+.080*attr.r)*mix(1.,.28,uNight);
 lit+=em*mix(.035,.97,uNight);
 if(abs(vKind-16.)<.45)lit=mix(lit,vec3(1.,.73,.34),.81*uNight);
 if(uNight>.5&&vWorld.y<3.2&&abs(vWorld.x-uStreetLampAB.x)<18.){
   float pool=max(max(streetPool(uStreetLampAB.xy),streetPool(uStreetLampAB.zw)),streetPool(uStreetLampC));
   lit+=vec3(.42,.25,.083)*pool*pool*(1.-smoothstep(.38,3.2,vWorld.y))*(.32+.68*max(0.,N.y));
 }
 float airy=1.15-.25*clamp((vWorld.y+uEye.y)/290.,0.,1.),fog=clamp(1.-exp(-max(0.,eyeD-70.)*uHaze*airy),0.,.76);
 vec3 shaded=mix(clamp(lit,0.,1.),uFog,fog);
 if(uPainterTint.a<0.)shaded=mix(shaded,uPainterTint.rgb,-uPainterTint.a);
 gl_FragColor=vec4(shaded,1.);
}`}
export function program(gl){const p=gl.createProgram();
 for(const [t,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource(!!gl.getExtension('OES_standard_derivatives'))]]){const sh=gl.createShader(t);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('Map shader: '+gl.getShaderInfoLog(sh));gl.attachShader(p,sh);gl.deleteShader(sh)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Map program: '+gl.getProgramInfoLog(p));gl.useProgram(p);
 const un={},at={};for(const k of ['Eye','Forward','Right','Up','Frustum','Swatches','Glass','Light','Paint','Grille','Moss','Shutter','Base','Attr','Emit','Fog','Sun','SunColor','Night','Haze','Shade','DepthPass','PainterTransform','PainterTint','StreetOffset','StreetTurn','StreetLampAB','StreetLampC'])un[k]=gl.getUniformLocation(p,'u'+k+(k==='Swatches'?'[0]':''));for(const k of ['Position','Normal','Local','Mat','Kind','Misc'])at[k]=gl.getAttribLocation(p,'a'+k);
 return {p,un,at}
}
async function pixels(url){const img=new Image();img.crossOrigin='anonymous';img.src=url;await img.decode();if(!img.width||!img.height)throw Error('Invalid palette');const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height)}
export async function loadPalette(gl,program,paths){const files=await Promise.all(['base','emission','attributes'].map(k=>pixels(paths[k]))),[bi,ei,ai]=files,w=bi.width,h=bi.height;if(!files.every(f=>f.width===w&&f.height===h))throw Error('Misaligned palette maps');const b=bi.data,e=ei.data,a=ai.data,out=[],byName={};
 for(const [name,target] of Object.entries(palette)){const lit=name==='light',metal=name==='metal',gloss=name==='glass'||name==='water',ta=metal?255:0,tg=metal||gloss?198:15;let best=Infinity,k=-1;for(let i=0;i<b.length;i+=4){if(b[i+3]<248||a[i+2]!==0)continue;let ev=Math.max(e[i],e[i+1],e[i+2]);if(lit?ev===0:ev!==0)continue;const s=.85*(b[i]-target[0])**2+1.23*(b[i+1]-target[1])**2+(b[i+2]-target[2])**2+.065*(a[i]-ta)**2+.021*(a[i+1]-tg)**2;if(s<best){k=i/4;best=s}}if(k<0)throw Error('No matching PixPal swatch: '+name);const uv=[(k%w+.5)/w,(Math.floor(k/w)+.5)/h];byName[name]=uv;out.push(...uv)}
 const {un}=program,tex=files.map((im,i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);for(const s of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,s,gl.NEAREST);for(const s of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,s,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,im.data);return t});
 gl.uniform1i(un.Base,0);gl.uniform1i(un.Emit,1);gl.uniform1i(un.Attr,2);gl.uniform2fv(un.Swatches,out);for(const [k,v] of [['Glass','glass'],['Paint','paint'],['Light','light'],['Grille','grille'],['Moss','moss'],['Shutter','shutter']])gl.uniform2fv(un[k],byName[v]);return tex
}

export function opaqueColorPass(gl){
 gl.colorMask(true,true,true,true);gl.depthMask(false);gl.disable(gl.POLYGON_OFFSET_FILL)
 gl.enable(gl.STENCIL_TEST);gl.stencilMask(1);gl.stencilFunc(gl.NOTEQUAL,1,1);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE)
}
