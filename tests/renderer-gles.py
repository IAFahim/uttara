from ctypes import POINTER, byref, c_char_p, c_float, c_int, c_uint, c_void_p, c_ubyte, CDLL, create_string_buffer
import hashlib, json, os, subprocess
from pathlib import Path

os.environ.setdefault('EGL_PLATFORM', 'surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE', 'true')
ROOT = Path(__file__).resolve().parents[1]
SRC = """
import {vertexSource,fragmentSource,opaqueColorPass} from './site/render-program.js';
const ops=[],enums={POLYGON_OFFSET_FILL:0x8037,STENCIL_TEST:0xb90,NOTEQUAL:0x205,KEEP:0x1e00,REPLACE:0x1e01};
opaqueColorPass(new Proxy(enums,{get(t,k){return t[k]??((...args)=>ops.push([k,...args]))}}));
console.log(JSON.stringify([vertexSource,fragmentSource(false),fragmentSource(true),ops]));
"""
vx, plain, deriv, opaque_ops = json.loads(subprocess.check_output(['node','--input-type=module','-e', SRC], cwd=ROOT))
egl = CDLL('libEGL.so.1')
gl = CDLL('libGLESv2.so.2')
I,U,P,F,S = c_int,c_uint,c_void_p,c_float,c_char_p
def proc(lib,n,result,*args):
    obj=getattr(lib,n)
    obj.restype=result
    obj.argtypes=args
    return obj

d=proc(egl,'eglGetDisplay',P,P)(None)
assert d
assert proc(egl,'eglInitialize',U,P,POINTER(I),POINTER(I))(d,None,None)
assert proc(egl,'eglBindAPI',U,U)(0x30a0)
attrs=(I*18)(0x3033,1,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3026,8,0x3040,4,0x3038,0)
cfg,n=P(),I()
assert proc(egl,'eglChooseConfig',U,P,POINTER(I),POINTER(P),I,POINTER(I))(d,attrs,byref(cfg),1,byref(n)) and n.value
W,H=208,144
surf=proc(egl,'eglCreatePbufferSurface',P,P,P,POINTER(I))(d,cfg,(I*5)(0x3057,W,0x3056,H,0x3038))
ctx=proc(egl,'eglCreateContext',P,P,P,P,POINTER(I))(d,cfg,None,(I*3)(0x3098,2,0x3038))
assert surf and ctx and proc(egl,'eglMakeCurrent',U,P,P,P,P)(d,surf,surf,ctx)
def compile_shader(kind,source):
    sh=proc(gl,'glCreateShader',U,U)(kind)
    ptr=S(source.encode())
    proc(gl,'glShaderSource',None,U,I,POINTER(S),P)(sh,1,byref(ptr),None)
    proc(gl,'glCompileShader',None,U)(sh)
    ok=I()
    proc(gl,'glGetShaderiv',None,U,U,POINTER(I))(sh,0x8B81,byref(ok))
    if not ok.value:
        buf=create_string_buffer(16384)
        proc(gl,'glGetShaderInfoLog',None,U,I,P,P)(sh,len(buf),None,buf)
        raise AssertionError(buf.value.decode())
    return sh
def link(source):
    pp=proc(gl,'glCreateProgram',U)()
    attach=proc(gl,'glAttachShader',None,U,U)
    attach(pp,compile_shader(0x8B31,vx))
    attach(pp,compile_shader(0x8B30,source))
    proc(gl,'glLinkProgram',None,U)(pp)
    val=I()
    proc(gl,'glGetProgramiv',None,U,U,POINTER(I))(pp,0x8b82,byref(val))
    assert val.value, 'shader linking failed'
    return pp
fallback,advanced=map(link,[plain,deriv])
get=proc(gl,'glGetString',S,U)
print('GLuint ES shader permutations compiled (derivative and fallback):',get(0x1f01).decode())
assert 'uDepthPass' in plain and 'uEmit' in plain and 'uAttr' in plain
assert 'texture2D(uBase' in plain and 'texture2D(uAttr' in plain and 'texture2D(uEmit' in plain
assert hashlib.sha256((ROOT/'site/textures/base.png').read_bytes()).digest()!=hashlib.sha256((ROOT/'site/textures/attributes.png').read_bytes()).digest()

loc=proc(gl,'glGetUniformLocation',I,U,S)
get_at=proc(gl,'glGetAttribLocation',I,U,S)
u1=proc(gl,'glUniform1f',None,I,F)
u2=proc(gl,'glUniform2f',None,I,F,F)
u3=proc(gl,'glUniform3f',None,I,F,F,F)
u4=proc(gl,'glUniform4f',None,I,F,F,F,F)
bind=proc(gl,'glBindBuffer',None,U,U)
buffer=proc(gl,'glBufferData',None,U,c_int,P,U)
enable=proc(gl,'glEnable',None,U)
disable=proc(gl,'glDisable',None,U)
draw=proc(gl,'glDrawArrays',None,U,I,I)
clear=proc(gl,'glClear',None,U)
depthMask=proc(gl,'glDepthMask',None,c_ubyte)
stencilMask=proc(gl,'glStencilMask',None,U)
cmask=proc(gl,'glColorMask',None,c_ubyte,c_ubyte,c_ubyte,c_ubyte)
stencilFunc=proc(gl,'glStencilFunc',None,U,I,U)
stencilOp=proc(gl,'glStencilOp',None,U,U,U)
texture=proc(gl,'glTexImage2D',None,U,I,I,I,I,I,U,U,P)
texs=(U*3)()
proc(gl,'glGenTextures',None,I,POINTER(U))(3,texs)
from PIL import Image
images=[Image.open(ROOT/'site/textures'/n).convert('RGBA') for n in ['base.png','emission.png','attributes.png']]
assert len({im.size for im in images})==1
for i, im in enumerate(images):
    proc(gl,'glActiveTexture',None,U)(0x84c0+i)
    proc(gl,'glBindTexture',None,U,U)(0xde1,texs[i])
    sp=proc(gl,'glTexParameteri',None,U,U,I)
    sp(0xde1,0x2800,0x2600)
    sp(0xde1,0x2801,0x2600)
    texture(0xde1,0,0x1908,im.width,im.height,0,0x1908,0x1401,im.tobytes())
proc(gl,'glViewport',None,I,I,I,I)(0,0,W,H)
proc(gl,'glClearColor',None,F,F,F,F)(0,0,0,0)
enable(0xb71)
proc(gl,'glDepthFunc',None,U)(0x203)
vb=U()
proc(gl,'glGenBuffers',None,I,POINTER(U))(1,byref(vb))
bind(0x8892,vb)
def scene(pp,mode,reverse=False,angle=0,layered=False,front_only=False):
    proc(gl,'glUseProgram',None,U)(pp)
    def u(name):return loc(pp,('u'+name).encode())
    for i,name in enumerate(['Base','Emit','Attr']):proc(gl,'glUniform1i',None,I,I)(u(name),i)
    sw=[.0664,.0664,.2539,.1445,.2852,.1992,.443,.896]+[.043,.561]*24
    proc(gl,'glUniform2fv',None,I,I,POINTER(F))(u('Swatches'),28,(F*56)(*sw))
    for name,pair in [('Glass',sw[2:4]),('Light',sw[4:6]),('Paint',sw[6:8]),('Grille',sw[4:6]),('Moss',sw[6:8]),('Shutter',sw[2:4])]:u2(u(name),*pair)
    u2(u('PainterTransform'),0,1)
    u2(u('StreetTurn'),1,0)
    u3(u('Eye'),angle,0,0)
    u3(u('Forward'),0,0,-1)
    u3(u('Right'),1,0,0)
    u3(u('Up'),0,1,0)
    u3(u('Sun'),.65,.4,.64)
    u3(u('SunColor'),1,.87,.74)
    u3(u('Fog'),.72,.69,.55)
    u4(u('Frustum'),1.3,1.65,1.00008,-.320013) if layered else u4(u('Frustum'),1.3,1.65,1.0004,-.25)
    u1(u('Night'),mode)
    u1(u('Haze'),.000109)
    u1(u('Shade'),.24)
    data=[]
    def quad(x,y,z,w,h,mat,kind):
        for a,b in [(0,0),(1,0),(1,1),(0,0),(1,1),(0,1)]:
            data.extend([x+a*w,y+b*h,z+(.35*x+.35*a*w if layered else 0),0,0,1,mat,a*w,b*h,kind,3.1*64])
    if layered:
        quad(-46,-30,-92,92,60,0,0)
        quad(-46,-30,-91.995,92,60,3,0)
    else:
        quad(-5,-2,-12,7,5,0,9)
        quad(-1,-2,-12,7,5,1,12)
    verts=(F*len(data))(*data)
    buffer(0x8892,4*len(data),verts,0x88e4)
    for name,sz,off in [('Position',3,0),('Normal',3,3),('Mat',1,6),('Local',2,7),('Kind',1,9),('Misc',1,10)]:
        n=get_at(pp,('a'+name).encode())
        if n<0:continue
        proc(gl,'glEnableVertexAttribArray',None,U)(n)
        proc(gl,'glVertexAttribPointer',None,U,I,U,c_ubyte,I,P)(n,sz,0x1406,0,44,off*4)
    stencilMask(255)
    depthMask(1)
    clear(0x4000|0x100|0x400)
    cmask(0,0,0,0)
    disable(0xb90)
    disable(0x8037)
    u1(u('DepthPass'),1)
    for start in ([6] if front_only else [6,0] if reverse else [0,6]):draw(4,start,6)
    u1(u('DepthPass'),0)
    state={'colorMask':cmask,'depthMask':depthMask,'enable':enable,'disable':disable,'stencilMask':stencilMask,
           'stencilFunc':stencilFunc,'stencilOp':stencilOp,'polygonOffset':proc(gl,'glPolygonOffset',None,F,F)}
    for name,*values in opaque_ops:
        state[name](*values)
    for start in ([6] if front_only else [0,6]):draw(4,start,6)
    pixels=(c_ubyte*(W*H*4))()
    proc(gl,'glReadPixels',None,I,I,I,I,U,U,P)(0,0,W,H,0x1908,0x1401,pixels)
    assert proc(gl,'glGetError',U)()==0
    return bytes(pixels)
samples=0
for pp in [advanced,fallback]:
    for a in [0,1.4,-1.4]:
        day=scene(pp,0,angle=a)
        assert day==scene(pp,0,True,a),'coplanar delta after reversing nearest-depth traversal'
        night=scene(pp,1,angle=a)
        assert day!=night,'palette-lit scene did not change at night'
        c=sum(v>0 for v in day[3::4])
        assert c>2500 and len(set(zip(day[0::4],day[1::4],day[2::4])))>20,'scene must be visible and shaded'
        samples+=c
print('PASS: original three uploaded palettes, 6 native facade draw-order controls,',samples,'covered pixel samples, distinct day/night shading.')

for pp in [advanced,fallback]:
    for a in [-1.4,0,1.4]:
        near=scene(pp,0,angle=a,layered=True,front_only=True)
        pair=scene(pp,0,angle=a,layered=True)
        roi=lambda b:[b[(W*y+50)*4:(W*y+158)*4] for y in range(44,100)]
        assert all(v==255 for row in roi(near) for v in row[3::4]), 'reference plate did not cover the witness area'
        assert roi(pair)==roi(near), 'the rear plate stole pixels from a nearer surface only 5 mm forward'
print('PASS: nearest color exclusive at 5 mm separation across six oblique camera/shader controls.')
