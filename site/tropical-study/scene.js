export {vertex} from '../uu-study/scene.js'
export const fragment=`
precision highp float;
uniform sampler2D uBase,uEmission,uAttributes;
uniform vec3 uEye;
varying vec3 p,n;
varying vec2 uv,surface;
float band(float a,float b,float x,float s){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
void main(){
 vec3 base=texture2D(uBase,uv).rgb,em=texture2D(uEmission,uv).rgb,attr=texture2D(uAttributes,uv).rgb;
 vec3 norm=normalize(n),v=normalize(uEye-p),light=normalize(vec3(-.40,.65,.69));
 vec3 rgb=base*(.65+.43*max(dot(norm,light),0.));
 if(surface.x>1.5){
  vec3 r=reflect(-v,norm);float t=(22.-p.z)/max(.12,r.z);
  vec2 pos=p.xy+r.xy*t;float y=pos.y-1., floorY=mod(y,2.94), x=pos.x+.19*floor(y/2.94);
  float mass=band(-17.,10.3,pos.x,.52)*band(-1.,20.3,pos.y,.43);
  float shade=band(.38,2.54,floorY,.064)*band(.16,2.04,mod(x,2.28),.053);
  float rail=band(1.06,1.12,floorY,.030)+band(.52,.57,floorY,.026)+band(.52,1.12,floorY,.03)*band(0.,.05,mod(x,.48),.027);
  float window=band(.64,2.33,floorY,.055)*band(.31,1.84,mod(x,2.28),.05);
  float sill=band(.04,.23,floorY,.045);
  vec3 opposite=mix(vec3(.49,.49,.46),vec3(.33,.36,.36),shade);
  opposite=mix(opposite,vec3(.21,.26,.29),window*.8);opposite+=.11*sill+.056*min(rail,1.);
  vec3 sky=mix(vec3(.42,.56,.67),vec3(.30,.50,.67),smoothstep(-.10,.70,r.y));
  rgb=mix(base*.59,mix(sky,opposite,mass*.84),.62+.10*pow(1.-max(0.,dot(norm,v)),3.))*(.994+.014*surface.y);
 }else if(surface.x>.5){rgb=mix(rgb*.74,vec3(.33,.40,.40),.20+.19*pow(1.-max(0.,dot(norm,v)),3.));}
 rgb+=base*pow(max(dot(norm,normalize(v+light)),0.),mix(12.,70.,attr.g))*(.013+.040*attr.r)+em*.2;
 gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
}`
export function camera(view,w,h){
 const cp=Math.cos(view.pitch),sp=Math.sin(view.pitch),sy=Math.sin(view.yaw),cy=Math.cos(view.yaw),d=view.dist*Math.max(1,1.15*h/w)
 const target=[0,8.03,-.18],near=Math.max(.35,d-15),far=d+17
 return {near,far,clip:[(far+near)/(far-near),-2*far*near/(far-near)],eye:[sy*cp*d,target[1]+sp*d,target[2]+cy*cp*d],front:[-sy*cp,-sp,-cy*cp],side:[cy,0,-sy],up:[-sy*sp,cp,-cy*sp],scale:[h/w*2.56,2.56]}
}
