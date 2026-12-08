import {readFileSync} from 'node:fs';
import {indexStreetEvidence} from '../site/street-evidence.js'
const {world,pixels,focus,aim,size,renderer,evidence} = JSON.parse(readFileSync(0,'utf8'));
const {createUttaraRenderer}=await import(renderer||'../site/renderer.js');
const enums={FLOAT:0x1406,BYTE:0x1400,UNSIGNED_BYTE:0x1401,UNSIGNED_SHORT:0x1403,UNSIGNED_INT:0x1405,VERTEX_SHADER:0x8b31,FRAGMENT_SHADER:0x8b30,COMPILE_STATUS:0x8b81,LINK_STATUS:0x8b82,STENCIL_BITS:0x0d57,ARRAY_BUFFER:0x8892,ELEMENT_ARRAY_BUFFER:0x8893,STATIC_DRAW:0x88e4,TEXTURE0:0x84c0,TEXTURE_2D:0xde1,TEXTURE_MIN_FILTER:0x2801,TEXTURE_MAG_FILTER:0x2800,TEXTURE_WRAP_S:0x2802,TEXTURE_WRAP_T:0x2803,NEAREST:0x2600,CLAMP_TO_EDGE:0x812f,RGBA:0x1908,DEPTH_TEST:0xb71,STENCIL_TEST:0xb90,CULL_FACE:0xb44,BLEND:0xbe2,POLYGON_OFFSET_FILL:0x8037,LEQUAL:0x203,LESS:0x201,NOTEQUAL:0x205,KEEP:0x1e00,REPLACE:0x1e01,SRC_ALPHA:0x302,ONE_MINUS_SRC_ALPHA:0x303,ZERO:0,ONE:1,TRIANGLES:4,COLOR_BUFFER_BIT:0x4000,DEPTH_BUFFER_BIT:0x0100,STENCIL_BUFFER_BIT:0x0400};
const calls=[],init=[],queue=new Map();let uid=1,rafId=1;
const record=(method,...args)=>{calls.push([method,...args.map(v=>v instanceof ArrayBuffer||ArrayBuffer.isView(v)&&v.BYTES_PER_ELEMENT<8?{bytes:Buffer.from(v instanceof ArrayBuffer?v:v.buffer,v.byteOffset||0,v.byteLength).toString('base64')}:v)])};
const native=new Proxy(enums,{get(target,key){if(key in target)return target[key];if(['getExtension','getParameter','getShaderParameter','getProgramParameter','isContextLost'].includes(key))return ()=>({getExtension:true,getParameter:8,getShaderParameter:true,getProgramParameter:true,isContextLost:false})[key];if(key.startsWith('create')||key==='getUniformLocation'||key==='getAttribLocation')return (...v)=>{const id=uid++;record(key,id,...v);return id};return (...v)=>record(key,...v)}});
globalThis.window={devicePixelRatio:1,addEventListener(){},removeEventListener(){}};
globalThis.requestAnimationFrame=fn=>{const id=rafId++;queue.set(id,fn);return id};
globalThis.cancelAnimationFrame=id=>queue.delete(id);
globalThis.ResizeObserver=class{observe(){}disconnect(){}};
globalThis.Image=class{set src(url){this.image=pixels[url.split('/').at(-1)];this.width=this.image.w;this.height=this.image.h}async decode(){}};
globalThis.document={createElement(){return {getContext(){let img;return {drawImage(im){img=im.image},getImageData(){return {width:img.w,height:img.h,data:new Uint8Array(Buffer.from(img.raw,'base64'))}}}}}}};
const events={},canvas={width:size[0],height:size[1],style:{cssText:''},offsetParent:true,getBoundingClientRect(){return {width:size[0],height:size[1],left:0,top:0}},getContext(){return native},addEventListener(k,f){events[k]=f},removeEventListener(){},setAttribute(){},setPointerCapture(){},focus(){}};
function flush(){for(const [k,v] of [...queue]){queue.delete(k);v(performance.now())}}
const streetEvidence=evidence?indexStreetEvidence(evidence,world):null;
if(evidence&&!streetEvidence)throw new Error('Invalid street evidence for sampled native scene');
const controller=await createUttaraRenderer(canvas,{data:world,streetEvidence});
init.push(...calls.splice(0));
function pinView(mode){
 if(mode==='street'){
  controller.focus(...focus,{street:true});
  const pose=controller.getPose(),look=Math.atan2(aim[0]-pose.x,aim[1]-pose.z);
  const delta=Math.atan2(Math.sin(look-pose.heading*Math.PI/180),Math.cos(look-pose.heading*Math.PI/180));
  const e={button:0,pointerId:1, clientX:0,clientY:0};
  const f={...e,clientX:delta/.0055};
  events.pointerdown(e);events.pointermove(f);events.pointercancel({...f,type:'pointercancel'});
 }else{
  controller.setMode('orbit');
  controller.focus(...aim,{distance:96});
 }
 flush();
 return {mode,pose:controller.getPose(),triangles:controller.stats.triangles,drawCalls:controller.stats.drawCalls,calls:calls.splice(0)};
}
const views=[pinView('street'),pinView('roof')];
console.log(JSON.stringify({init,views}));
