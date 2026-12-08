export const vertex=`
attribute vec3 aPosition,aNormal;
attribute vec2 aUV,aSurface;
uniform vec3 uEye,uFront,uSide,uUp;
uniform vec2 uScale,uClip;
varying vec3 p,n;
varying vec2 uv,surface;
void main(){p=aPosition;n=aNormal;uv=aUV;surface=aSurface;vec3 d=p-uEye;float depth=dot(d,uFront);gl_Position=vec4(dot(d,uSide)*uScale.x,dot(d,uUp)*uScale.y,depth*uClip.x+uClip.y,depth);}
`
export const fragment=`
precision highp float;
uniform sampler2D uBase,uEmission,uAttributes;
uniform vec3 uEye;
varying vec3 p,n;
varying vec2 uv,surface;
void main(){vec3 base=texture2D(uBase,uv).rgb, emit=texture2D(uEmission,uv).rgb, attrs=texture2D(uAttributes,uv).rgb;
vec3 norm=normalize(n),light=normalize(vec3(-.48,.85,.65));
vec3 color=base*(.63+.41*max(dot(norm,light),0.))*(.94+.06*clamp(p.y/45.,0.,1.));
vec3 view=normalize(uEye-p);float spec=pow(max(dot(norm,normalize(light+view)),0.),mix(10.,60.,attrs.g));
color+=base*spec*(.04+attrs.r*.12);
if(surface.x>.5){vec3 r=reflect(-view,norm);float sky=smoothstep(-.49,.41,r.y+.024*(surface.y-.5));float side=abs(norm.z);
float horizon=exp(-abs(r.y+.02)*7.);float lightward=.5+.5*dot(normalize(vec2(r.x+.0001,r.z)),normalize(vec2(.75,.6)));color=mix(base*.39,base*1.26+vec3(.13,.17,.20),sky*.93+.04);color+=vec3(.045,.055,.058)*horizon*(.25+.75*lightward);color*=.94+.12*surface.y;color+=side*vec3(.006,.016,.02);}
gl_FragColor=vec4(clamp(color+emit*.2,0.,1.),1.);}
`
export function camera(view,w,h){
 const cp=Math.cos(view.pitch),sp=Math.sin(view.pitch),sy=Math.sin(view.yaw),cy=Math.cos(view.yaw),d=view.dist*Math.max(1,1.25*h/w)
 const target=[-3,12,-8],near=Math.max(1,d-55),far=d+55
 return {near,far,clip:[(far+near)/(far-near),-2*far*near/(far-near)],eye:[target[0]+sy*cp*d,target[1]+sp*d,target[2]+cy*cp*d],front:[-sy*cp,-sp,-cy*cp],side:[cy,0,-sy],up:[-sy*sp,cp,-cy*sp],scale:[h/w*2.44,2.44]}
}
