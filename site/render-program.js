import {palette} from './render-geometry.js';
const glsl=`
precision highp float;
uniform vec3 uEye,uForward,uRight,uUp;
uniform vec4 uFrustum;
uniform vec2 uSwatches[22];
attribute vec3 aPosition,aNormal;
attribute vec2 aLocal;
attribute float aMat,aKind,aMisc;
varying vec3 vWorld,vNormal;
varying vec2 vUV,vLocal;
varying float vKind,vMisc,vDepth;
void main(){
 vec3 d=aPosition-uEye;float z=dot(d,uForward);
 gl_Position=vec4(dot(d,uRight)*uFrustum.x,dot(d,uUp)*uFrustum.y,z*uFrustum.z+uFrustum.w,z);
 vDepth=z;vWorld=aPosition;vNormal=aNormal;vUV=uSwatches[int(aMat+.5)];vLocal=aLocal;vKind=aKind;vMisc=aMisc/64.;
}`;
function fragment(ext){return (ext?'#extension GL_OES_standard_derivatives : enable\n':'')+`
precision highp float;
uniform sampler2D uBase,uEmit,uAttr;
uniform vec2 uGlass,uLight,uPaint;
uniform vec3 uEye,uFog,uSun,uSunColor;
uniform float uNight,uHaze,uShade,uDepthPass;
varying vec3 vWorld,vNormal;
varying vec2 vUV,vLocal;
varying float vKind,vMisc,vDepth;
float band(float l,float r,float x,float w){return smoothstep(l-w,l+w,x)*(1.-smoothstep(r-w,r+w,x));}
float random(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.545);}
void main(){
 if(uDepthPass>.5){gl_FragColor=vec4(0.);return;}
 if(vKind>7.5){gl_FragColor=vec4(.12,.105,.11,uShade);return;}
 vec2 uv=vUV;vec3 N=normalize(vNormal);
 float eyeD=max(0.,vDepth),glaze=0.,seam=1.,windows=0.,light=0.,stripe=0.;vec2 lw=${ext?'min(fwidth(vLocal)*.7,vec2(2.))':'vec2(clamp(vDepth*.0006,.03,2.))'};
 if(vKind>.5&&vKind<1.5){
   float floorH=max(2.2,vMisc),bay=3.15,cellx=vLocal.x/bay,celly=vLocal.y/floorH;
   float rw=max(lw.x/bay,.014),rh=max(lw.y/floorH,.015);
   float fade=1.-smoothstep(195.,550.,eyeD);
   vec2 cell=fract(vec2(cellx,celly));windows=fade*band(.15,.80,cell.x,rw)*band(.26,.78,cell.y,rh);
   light=windows*uNight*step(.75,random(floor(vec2(cellx,celly))+floor(vWorld.xz*.012)));
   glaze=windows;seam-=fade*.13*band(.04,.09,cell.y,rh);
 }
 if(vKind>1.5&&vKind<3.5){
   float minEdge=min(vLocal.x,1.-vLocal.x)*vMisc;float aa=clamp(lw.x*vMisc,.015,1.5);
   float e=band(.18,.32,minEdge,aa);float c=(1.-smoothstep(.045+aa,.12+aa,abs(vLocal.x-.5)*vMisc))*band(.16,.67,fract(vLocal.y/8.),min(.24,lw.y/8.));
   stripe=(vKind<2.5?max(.55*e,c*.85):0.)*(1.-smoothstep(95.,355.,eyeD));
   seam*=mix(.93,1.,smoothstep(0.,.6,minEdge));
 }
 vec3 base=texture2D(uBase,uv).rgb;
 base=mix(base,texture2D(uBase,uGlass).rgb,windows*.94);
 base=mix(base,texture2D(uBase,uPaint).rgb,stripe);
 vec3 attr=mix(texture2D(uAttr,uv).rgb,texture2D(uAttr,uGlass).rgb,glaze);
 vec3 em=texture2D(uEmit,uv).rgb+light*texture2D(uEmit,uLight).rgb;
 vec3 V=normalize(uEye-vWorld);float ndl=max(.0,dot(N,uSun)),sky=.5+.5*N.y;
 float ambient=mix(.57+.11*sky,.28+.08*sky,uNight);
 vec3 lit=base*(vec3(ambient)+uSunColor*ndl*mix(.45,.18,uNight))*seam;
 if(vKind>4.5&&vKind<5.5){float fr=pow(1.-max(0.,dot(N,V)),3.);lit=mix(lit,uFog,.16+.24*fr);lit+=uSunColor*pow(max(.0,dot(reflect(-uSun,N),V)),22.)*.10;}
 float curve=mix(7.,110.,attr.g);
 lit+=uSunColor*pow(max(.0,dot(N,normalize(V+uSun))),curve)*(.015+.085*attr.g+.085*attr.r)*mix(1.,.33,uNight);
 lit+=em*mix(.06,.93,uNight);
 float fog=clamp(1.-exp(-max(0.,eyeD-35.)*uHaze),0.,.72);
 gl_FragColor=vec4(mix(clamp(lit,0.,1.),uFog,fog),1.);
}`}
export function program(gl){const p=gl.createProgram();
 for(const [t,src] of [[gl.VERTEX_SHADER,glsl],[gl.FRAGMENT_SHADER,fragment(!!gl.getExtension('OES_standard_derivatives'))]]){const sh=gl.createShader(t);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('Map shader: '+gl.getShaderInfoLog(sh));gl.attachShader(p,sh);gl.deleteShader(sh)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Map program: '+gl.getProgramInfoLog(p));gl.useProgram(p);
 const un={},at={};for(const k of ['Eye','Forward','Right','Up','Frustum','Swatches','Glass','Light','Paint','Base','Attr','Emit','Fog','Sun','SunColor','Night','Haze','Shade','DepthPass'])un[k]=gl.getUniformLocation(p,'u'+k+(k==='Swatches'?'[0]':''));for(const k of ['Position','Normal','Local','Mat','Kind','Misc'])at[k]=gl.getAttribLocation(p,'a'+k);
 return {p,un,at}
}
async function pixels(url){const img=new Image();img.crossOrigin='anonymous';img.src=url;await img.decode();if(!img.width||!img.height)throw Error('Invalid palette');const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height)}
export async function loadPalette(gl,program,paths){const files=await Promise.all(['base','emission','attributes'].map(k=>pixels(paths[k]))),[bi,ei,ai]=files,w=bi.width,h=bi.height;if(!files.every(f=>f.width===w&&f.height===h))throw Error('Misaligned palette maps');const b=bi.data,e=ei.data,a=ai.data,out=[],byName={};
 for(const [name,target] of Object.entries(palette)){const lit=name==='light',metal=name==='metal',gloss=name==='glass'||name==='water',ta=metal?255:0,tg=metal||gloss?198:15;let best=Infinity,k=-1;for(let i=0;i<b.length;i+=4){if(b[i+3]<248||a[i+2]!==0)continue;let ev=Math.max(e[i],e[i+1],e[i+2]);if(lit?ev===0:ev!==0)continue;const s=.85*(b[i]-target[0])**2+1.23*(b[i+1]-target[1])**2+(b[i+2]-target[2])**2+.065*(a[i]-ta)**2+.021*(a[i+1]-tg)**2;if(s<best){k=i/4;best=s}}if(k<0)throw Error('No matching PixPal swatch: '+name);const uv=[(k%w+.5)/w,(Math.floor(k/w)+.5)/h];byName[name]=uv;out.push(...uv)}
 const {un}=program,tex=files.map((im,i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);for(const s of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,s,gl.NEAREST);for(const s of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,s,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,im.data);return t});
 gl.uniform1i(un.Base,0);gl.uniform1i(un.Emit,1);gl.uniform1i(un.Attr,2);gl.uniform2fv(un.Swatches,out);for(const [k,v] of [['Glass','glass'],['Paint','paint'],['Light','light']])gl.uniform2fv(un[k],byName[v]);return tex
}
