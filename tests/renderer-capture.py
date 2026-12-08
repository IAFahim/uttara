from ctypes import POINTER, byref, c_char_p, c_float, c_int, c_uint, c_void_p, c_ubyte, CDLL, create_string_buffer
from PIL import Image, ImageDraw
from pathlib import Path
import argparse, base64, json, os, subprocess
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','true')
I,U,P,F,S,B=c_int,c_uint,c_void_p,c_float,c_char_p,c_ubyte
ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'site'
SCENES={
 'zam-zam-sonargaon':([1200,1251],[1174.7,1224.6],'Sonargaon Janapath, Zam Zam vicinity'),
 'zam-zam-shop-block':([1217,1260],[1224.6,1281.0],'Sonargaon Janapath, north shop block'),
 'study-campus-front':([1177,2738],[1187,2795],'Campus building, unlabeled front'),
 'study-campus-oblique':([1231,2743],[1187,2795],'Campus building, unlabeled oblique'),
 'study-mariam-front':([-814.8,-1609.9],[-846,-1568],'Academic building, unlabeled front'),
 'study-mariam-oblique':([-804.7,-1538.5],[-844,-1568],'Academic building, unlabeled oblique'),
 'lake-drive':([1510,551],[1477,661],'Lake Drive Road'),
 'rabindra-sarani':([2135,520],[2180,541],'Rabindra Sarani'),
 'sector-17-bgmea':([-944,-1660],[-886.75,-1656.8],'Sector 17, mapped BGMEA Complex'),
 'sector-4-rosaleen':([2447,-512],[2447.30,-477.2],'Sector 4, Shayesta Khan Avenue, mapped Rosaleen')
}
ap=argparse.ArgumentParser()
ap.add_argument('out',type=Path)
ap.add_argument('--site',type=Path,default=SITE)
ap.add_argument('--width',type=int,default=640)
ap.add_argument('--height',type=int,default=380)
ap.add_argument('--scene')
ap.add_argument('--scenes-json',type=Path)
ap.add_argument('--street-evidence',type=Path)
ap.add_argument('--pose-probe',action='store_true')
a=ap.parse_args()
if a.pose_probe:
    SCENES={
      'zam-zam-sonargaon':([1190,1224.82],[1190,1224.82],'Zam Zam neighbourhood, east-west detail cell'),
      'study-campus-front':([1177,2738],[1187,2795],'Campus building, unlabeled front'),
 'study-campus-oblique':([1231,2743],[1187,2795],'Campus building, unlabeled oblique'),
 'study-mariam-front':([-814.8,-1609.9],[-846,-1568],'Academic building, unlabeled front'),
 'study-mariam-oblique':([-804.7,-1538.5],[-844,-1568],'Academic building, unlabeled oblique'),
 'lake-drive':([1505,662],[1505,662],'Lake Drive Road, east-west detail cell'),
      'rabindra-sarani':([2170,540],[2170,540],'Rabindra Sarani, east-west detail cell'),
      'sector-17-bgmea':([-910,-1656],[-910,-1656],'BGMEA complex, east-west detail cell'),
      'sector-4-rosaleen':([2450,-477],[2450,-477],'Rosaleen, east-west detail cell')
    }
if a.scenes_json:SCENES=json.loads(a.scenes_json.read_text())
if a.scene not in (*SCENES,None):ap.error('unknown scene '+a.scene)

a.out.mkdir(parents=True,exist_ok=True)
W,H=a.width,a.height
egl,gl=CDLL('libEGL.so.1'),CDLL('libGLESv2.so.2')
def fn(lib,name,ret,*args):
    res=getattr(lib,name);res.restype=ret;res.argtypes=args;return res
d=fn(egl,'eglGetDisplay',P,P)(None)
assert d and fn(egl,'eglInitialize',U,P,POINTER(I),POINTER(I))(d,None,None)
assert fn(egl,'eglBindAPI',U,U)(0x30a0)
choose=fn(egl,'eglChooseConfig',U,P,POINTER(I),POINTER(P),I,POINTER(I))
cfg,num=P(),I()
attrs=[0x3033,1,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3026,8,0x3040,4]
assert choose(d,(I*(len(attrs)+1))(*attrs,0x3038),byref(cfg),1,byref(num)) and num.value
surf=fn(egl,'eglCreatePbufferSurface',P,P,P,POINTER(I))(d,cfg,(I*5)(0x3057,W,0x3056,H,0x3038))
ctx=fn(egl,'eglCreateContext',P,P,P,P,POINTER(I))(d,cfg,None,(I*3)(0x3098,2,0x3038))
assert surf and ctx and fn(egl,'eglMakeCurrent',U,P,P,P,P)(d,surf,surf,ctx)
signatures={'viewport':'iiii','clearColor':'ffff','clearStencil':'i','clear':'u','enable':'u','disable':'u','depthMask':'b','depthFunc':'u','stencilMask':'u','stencilFunc':'uiu','stencilOp':'uuu','colorMask':'bbbb','polygonOffset':'ff','blendFuncSeparate':'uuuu','drawElements':'uiup','activeTexture':'u','texParameteri':'uui','uniform1i':'ii','uniform1f':'if','vertexAttrib1f':'uf','enableVertexAttribArray':'u','disableVertexAttribArray':'u','vertexAttribPointer':'uiubip','useProgram':'u','attachShader':'uu','compileShader':'u','deleteShader':'u','linkProgram':'u','bindBuffer':'uu','bindTexture':'uu'}
def native_method(k):
    types={'i':I,'u':U,'f':F,'b':B,'p':P}
    return fn(gl,'gl'+k[0].upper()+k[1:],None,*(types[t] for t in signatures[k]))
func={k:native_method(k) for k in signatures}
get_error=fn(gl,'glGetError',U)
read=fn(gl,'glReadPixels',None,I,I,I,I,U,U,P)
names=['base.png','emission.png','attributes.png']
pixels={}
for n in names:
    image=Image.open(a.site/'textures'/n).convert('RGBA')
    pixels[n]={'w':image.width,'h':image.height,'raw':base64.b64encode(image.tobytes()).decode()}
world=json.loads((a.site/'data/world.json').read_text())
evidence=json.loads(a.street_evidence.read_text()) if a.street_evidence else None
def scene_subset(cx,cz,r):
    filtered={**world,'bounds':[cx-r,cz-r,cx+r,cz+r]}
    def relevant(f):
        p=f.get('pts',[])
        if p: return max(q[0] for q in p)>=cx-r and min(q[0] for q in p)<=cx+r and max(q[1] for q in p)>=cz-r and min(q[1] for q in p)<=cz+r
        x,z=f.get('center',(f.get('x',cx),f.get('z',cz)))
        return abs(x-cx)<=r and abs(z-cz)<=r
    for k in ('roads','buildings','water','green','waterways','props','landmarks','trees'):
        if k in world:filtered[k]=[f for f in world[k] if relevant(f)]
    return filtered
def rgba(raw):
    return base64.b64decode(raw['bytes'])
def shader_status(ident,shader):
    what='Shader' if shader else 'Program'
    code=0x8b81 if shader else 0x8b82
    n=I()
    fn(gl,'glGet'+what+'iv',None,U,U,POINTER(I))(ident,code,byref(n))
    if not n.value:
        buf=create_string_buffer(8192)
        fn(gl,'glGet'+what+'InfoLog',None,U,I,P,P)(ident,8192,None,buf)
        raise RuntimeError(buf.value.decode())
def play(calls,all_ids):
    def ident(x):return all_ids.get(x,0)
    for k,*v in calls:
        if k in ('createBuffer','createTexture'):
            t=U(0)
            fn(gl, 'glGenBuffers' if k=='createBuffer' else 'glGenTextures', None,I,POINTER(U))(1,byref(t))
            all_ids[v[0]]=t.value
        elif k in ('deleteBuffer','deleteTexture'):
            t=U(ident(v[0]))
            fn(gl, 'glDeleteBuffers' if k=='deleteBuffer' else 'glDeleteTextures', None,I,POINTER(U))(1,byref(t))
        elif k=='createProgram':all_ids[v[0]]=fn(gl,'glCreateProgram',U)()
        elif k=='createShader':all_ids[v[0]]=fn(gl,'glCreateShader',U,U)(v[1])
        elif k in ('getUniformLocation','getAttribLocation'):
            all_ids[v[0]]=fn(gl,'gl'+k[0].upper()+k[1:],I,U,S)(ident(v[1]),v[2].encode())
        elif k=='shaderSource':fn(gl,'glShaderSource',None,U,I,POINTER(S),P)(ident(v[0]),1,byref(S(v[1].encode())),None)
        elif k=='bufferData':
            b=rgba(v[1])
            fn(gl,'glBufferData',None,U,I,P,U)(v[0],len(b),b,v[2])
        elif k=='texImage2D':fn(gl,'glTexImage2D',None,U,I,I,I,I,I,U,U,P)(*v[:-1],rgba(v[-1]))
        elif k in ('uniform2fv','uniform3fv','uniform4fv'):
            ptr=v[1]
            count=int(k[7])
            if isinstance(ptr,dict):
                raw=rgba(ptr);n=len(raw)//4;ptr=(F*n).from_buffer_copy(raw)
            else:n=len(ptr);ptr=(F*n)(*ptr)
            fn(gl,'glUniform'+k[7:],None,I,I,POINTER(F))(ident(v[0]),n//count,ptr)
        elif k in func:
            if k in ('bindBuffer','bindTexture'):v[1]=ident(v[1])
            if k in ('useProgram','attachShader','compileShader','deleteShader','linkProgram','uniform1f','uniform1i','vertexAttribPointer','vertexAttrib1f','enableVertexAttribArray','disableVertexAttribArray'):v[0]=ident(v[0])
            if k=='attachShader':v[1]=ident(v[1])
            if k in ('vertexAttribPointer','vertexAttrib1f','enableVertexAttribArray','disableVertexAttribArray') and v[0]<0:continue
            func[k](*v)
            if k in ('compileShader','linkProgram'):shader_status(v[0],k=='compileShader')
        else:raise RuntimeError('Unsupported WebGL record: '+k)
    code=get_error();assert code==0, f'GLES error {code:#x}'
captures=[]
for name,(focus,aim,label) in SCENES.items():
    if a.scene and a.scene!=name:continue
    data=scene_subset(*focus,240)
    env={'world':data,'focus':focus,'aim':aim,'pixels':pixels,'size':[W,H]}
    if evidence:
        present={f['id'] for f in data['buildings']}
        lo_x,lo_z,hi_x,hi_z=data['bounds']
        interior=lambda p:lo_x<=p[0]<=hi_x and lo_z<=p[1]<=hi_z
        env['evidence']={**evidence,
            'shops':[s for s in evidence['shops'] if interior(s['center']) and (s['buildingId'] is None or s['buildingId'] in present)],
            'poles':[s for s in evidence['poles'] if interior(s['pt'])],
            'lines':[s for s in evidence['lines'] if all(interior(p) for p in s['pts'])],
            'junctions':[s for s in evidence['junctions'] if all(interior(p) for p in s.get('pts',[s.get('center')]))]}
    if a.pose_probe:env['poseProbe']={'distance':168}
    module=ROOT/'tests/renderer-capture.mjs'
    if a.site.resolve()!=SITE.resolve():
        env['renderer']=(a.site/'renderer.js').resolve().as_uri()
    out=json.loads(subprocess.run(['node',module],input=json.dumps(env),text=True,stdout=subprocess.PIPE,cwd=ROOT,check=True).stdout)
    all_ids={}
    play(out['init'],all_ids)
    for view in out['views']:
        commands=view.pop('calls')
        play(commands,all_ids)
        raw=(B*(W*H*4))()
        read(0,0,W,H,0x1908,0x1401,raw)
        assert get_error()==0,'native readback failed'
        rgba_image=Image.frombytes('RGBA',(W,H),bytes(raw)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        levels=rgba_image.getchannel('A').histogram()
        coverage=1-levels[0]/(W*H)
        assert coverage>.15 and rgba_image.getcolors(50) is None,(coverage,view)
        sky=Image.new('RGBA',(W,H))
        draw=ImageDraw.Draw(sky)
        for y in range(H):
            t=y/max(1,H-1)
            draw.line((0,y,W,y),fill=tuple(int(i*(1-t)+j*t) for i,j in zip((91,137,161,255),(221,184,137,255))))
        frame=Image.alpha_composite(sky,rgba_image).convert('RGB')
        fname=name+'-'+view['mode']+'.png'
        frame.save(a.out/fname)
        captures.append({**view,'scene':label,'file':fname,'geometryCoverage':round(coverage,4),'mappedBuildingFootprints':len(data['buildings']),'mappedRoadPieces':len(data['roads'])})
        print(label,view['mode'],f'{coverage:.1%}',view['drawCalls'],view['triangles'],view['pose'],flush=True)
(a.out/'frames.json').write_text(json.dumps({'msaa':0,'sku':'Native EGL CLI; real renderer draw calls; approximate CSS sky; sampled 480 m square per scene','frames':captures},indent=2)+'\n')
