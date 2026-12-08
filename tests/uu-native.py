import argparse, ctypes as C, json, os, subprocess
from pathlib import Path
from PIL import Image,ImageChops
import numpy as np

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('output',type=Path)
parser.add_argument('--study', choices=['uu-study','tropical-study','bait-study'], default='uu-study')
args=parser.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','true')
W,H=1728,1248
factory={'uu-study':'makeUniversity','tropical-study':'makeTropical','bait-study':'makeBait'}[args.study]
src=f"""import {{{factory} as makeStudy,featuredViews}} from './site/{args.study}/model.js';
import {{vertex,fragment,camera}} from './site/{args.study}/scene.js';
console.log(JSON.stringify({{vertex,fragment,vertices:makeStudy().flatMap(p=>p.vertices),views:Object.fromEntries(Object.entries(featuredViews).map(([k,v])=>[k,camera(v,{W},{H})]))}}))"""
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',src],cwd=root))
U,I,F,P,S=C.c_uint,C.c_int,C.c_float,C.c_void_p,C.c_char_p
def proc(d,name,ret,*types):
    f=getattr(d,name);f.restype=ret;f.argtypes=types;return f
egl=C.CDLL('libEGL.so.1');gl=C.CDLL('libGLESv2.so.2')
d=proc(egl,'eglGetDisplay',P,P)(None)
assert d and proc(egl,'eglInitialize',U,P,P,P)(d,None,None)
assert proc(egl,'eglBindAPI',U,U)(0x30a0)
attrs=(I*15)(0x3033,1,0x3024,8,0x3023,8,0x3022,8,0x3025,24,0x3040,4,0x3021,8,0x3038)
cfg,n=P(),I()
assert proc(egl,'eglChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(d,attrs,C.byref(cfg),1,C.byref(n)) and n.value
surf=proc(egl,'eglCreatePbufferSurface',P,P,P,C.POINTER(I))(d,cfg,(I*5)(0x3057,W,0x3056,H,0x3038))
ctx=proc(egl,'eglCreateContext',P,P,P,P,C.POINTER(I))(d,cfg,None,(I*3)(0x3098,2,0x3038))
assert surf and ctx and proc(egl,'eglMakeCurrent',U,P,P,P,P)(d,surf,surf,ctx)
def g(name,ret,*types):return proc(gl,'gl'+name,ret,*types)
pr=g('CreateProgram',U)()
for t,code in [(0x8b31,data['vertex']),(0x8b30,data['fragment'])]:
    sh=g('CreateShader',U,U)(t);s=S(code.encode());g('ShaderSource',None,U,I,C.POINTER(S),P)(sh,1,C.byref(s),None)
    g('CompileShader',None,U)(sh);ok=I();g('GetShaderiv',None,U,U,C.POINTER(I))(sh,0x8b81,C.byref(ok));assert ok.value
    g('AttachShader',None,U,U)(pr,sh)
g('LinkProgram',None,U)(pr);ok=I();g('GetProgramiv',None,U,U,C.POINTER(I))(pr,0x8b82,C.byref(ok));assert ok.value
g('UseProgram',None,U)(pr)
def loc(n):return g('GetUniformLocation',I,U,S)(pr,('u'+n).encode())
textures=(U*3)();g('GenTextures',None,I,C.POINTER(U))(3,textures)
for i,kind in enumerate(['Base','Emission','Attributes']):
    im=Image.open(root/'site'/'textures'/(kind.lower()+'.png')).convert('RGBA')
    g('ActiveTexture',None,U)(0x84c0+i);g('BindTexture',None,U,U)(0x0de1,textures[i])
    for flag,param in [(0x2800,0x2600),(0x2801,0x2600),(0x2802,0x812f),(0x2803,0x812f)]:
        g('TexParameteri',None,U,U,I)(0xde1,flag,param)
    g('TexImage2D',None,U,I,I,I,I,I,U,U,P)(0xde1,0,0x1908,im.width,im.height,0,0x1908,0x1401,im.tobytes());g('Uniform1i',None,I,I)(loc(kind),i)
verts=np.array(data.pop('vertices'),dtype='f4');vb=U();g('GenBuffers',None,I,C.POINTER(U))(1,C.byref(vb));g('BindBuffer',None,U,U)(0x8892,vb)
g('BufferData',None,U,C.c_ssize_t,P,U)(0x8892,verts.nbytes,verts.ctypes.data,0x88e4)
for field,size,offset in [('Position',3,0),('Normal',3,3),('UV',2,6),('Surface',2,8)]:
    i=g('GetAttribLocation',I,U,S)(pr,('a'+field).encode());assert i>=0
    g('EnableVertexAttribArray',None,U)(i);g('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(i,size,0x1406,0,40,offset*4)
g('Enable',None,U)(0xb71);g('Viewport',None,I,I,I,I)(0,0,W,H);g('ClearColor',None,F,F,F,F)(.85,.89,.87,1)
frames=[]
for i,cam in enumerate(data['views'].values()):
    for k in ['eye','front','side','up']:g('Uniform3f',None,I,F,F,F)(loc(k.title()),*cam[k])
    g('Uniform2f',None,I,F,F)(loc('Scale'),*cam['scale'])
    g('Uniform2f',None,I,F,F)(loc('Clip'),*cam['clip'])
    g('Clear',None,U)(0x4100);g('DrawArrays',None,U,I,I)(4,0,len(verts)//10)
    rgba=(C.c_ubyte*(W*H*4))();g('ReadPixels',None,I,I,I,I,U,U,P)(0,0,W,H,0x1908,0x1401,rgba)
    assert g('GetError',U)()==0
    g('Clear',None,U)(0x4100);g('DrawArrays',None,U,I,I)(4,0,len(verts)//10)
    repeated=(C.c_ubyte*(W*H*4))();g('ReadPixels',None,I,I,I,I,U,U,P)(0,0,W,H,0x1908,0x1401,repeated)
    assert bytes(repeated)==bytes(rgba),'static camera produced different pixels'
    reversed_vertices=verts.reshape(-1,30)[::-1].copy()
    g('BufferData',None,U,C.c_ssize_t,P,U)(0x8892,reversed_vertices.nbytes,reversed_vertices.ctypes.data,0x88e4)
    g('Clear',None,U)(0x4100);g('DrawArrays',None,U,I,I)(4,0,len(verts)//10)
    g('ReadPixels',None,I,I,I,I,U,U,P)(0,0,W,H,0x1908,0x1401,repeated)
    delta=np.abs(np.asarray(rgba).astype('int16')-np.asarray(repeated).astype('int16')).reshape(-1,4).max(1)
    changed=int(np.count_nonzero(delta>12))
    print(f'Reversed-triangle check: {changed}/{W*H} pixels differ by >12/255; edge ties are possible.')
    assert changed/(W*H)<.00015,'materially draw-order-dependent campus surface'
    g('BufferData',None,U,C.c_ssize_t,P,U)(0x8892,verts.nbytes,verts.ctypes.data,0x88e4)
    im=Image.frombytes('RGBA',(W,H),bytes(rgba)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert('RGB')
    box=ImageChops.difference(im,Image.new('RGB',(W,H),im.getpixel((0,0)))).getbbox()
    assert box and box[0]>0 and box[1]>0 and box[2]<W and box[3]<H and box[2]-box[0]>.25*W
    im=im.resize((W//2,H//2),Image.Resampling.LANCZOS)
    assert len(im.getcolors(W*H))>180
    name=f'view-{i+1:02}.png';im.save(args.output/name);frames.append(im);print(name,box,len(im.getcolors(W*H)))
assert all(ImageChops.difference(frames[i],frames[j]).getbbox() for i in range(len(frames)) for j in range(i))
print('PASS: distinct no-label native GLES2 captures, no GL errors, uncropped geometry, exact JS mesh/shaders and source PNGs.')
