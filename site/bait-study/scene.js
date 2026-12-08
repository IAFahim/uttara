export {vertex} from '../uu-study/scene.js'
export const fragment=`
precision highp float;
uniform sampler2D uBase,uEmission,uAttributes;
uniform vec3 uEye;
varying vec3 p,n;
varying vec2 uv,surface;
void main(){
 vec3 norm=normalize(n),sun=normalize(vec3(-.53,.70,.48));
 vec3 base=texture2D(uBase,uv).rgb,emit=texture2D(uEmission,uv).rgb,attr=texture2D(uAttributes,uv).rgb;
 float diffuse=max(dot(norm,sun),0.),ambient=clamp(surface.y,.48,1.);
 vec3 view=normalize(uEye-p),halfRay=normalize(sun+view);
 float spec=pow(max(dot(norm,halfRay),0.),mix(12.,74.,attr.g));
 float low=clamp(p.y/8.,0.,1.);
 vec3 color=base*(.57+.47*diffuse)*ambient*(.91+.09*low)+base*spec*(.02+attr.r*.09)+emit*.13;
 gl_FragColor=vec4(color,1.);
}
`
export function camera(view,w,h){
  const cp=Math.cos(view.pitch),sp=Math.sin(view.pitch),sy=Math.sin(view.yaw),cy=Math.cos(view.yaw)
  const d=view.dist*Math.max(1,1.40*h/w),near=Math.max(.32,d-28),far=d+32
  return {near,far,clip:[(far+near)/(far-near),-2*far*near/(far-near)],
    eye:[sy*cp*d-1.1,sp*d+4.2,cy*cp*d+1.2],
    front:[-sy*cp,-sp,-cy*cp],side:[cy,0,-sy],up:[-sy*sp,cp,-cy*sp],scale:[h/w*2.42,2.42]}
}
