from math import hypot
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import ast
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
rows = ast.literal_eval((root/'site/data/dense-block-2-n1-irregular.js').read_text().split('=',1)[1].replace('Object.freeze',''))
scenes = {}
for id,(edge,half,ring) in rows:
    p = [float(n) for n in ring.split(',')]
    poly = list(zip(p[::2],p[1::2]))
    sign = 1 if sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(poly,poly[1:]+poly[:1]))>0 else -1
    a,b = poly[edge],poly[(edge+1)%len(poly)]
    x,z=(a[0]+b[0])/2,(a[1]+b[1])/2
    dx,dz=b[0]-a[0],b[1]-a[1]
    width = hypot(dx,dz)
    for label,shift in [('centered',0),('oblique',.47)]:
        eye = [x+1.64*sign*dz/width+shift*dx/width,z-1.64*sign*dx/width+shift*dz/width]
        scenes[id+'-'+label] = [eye,[x,z,id],'Mapped local wall geometry camera; not public access']
assert len(scenes)==4
native_pan = """
  controller.focus(...focus,{street:true});
  const a=controller.getPose(),h=a.heading*Math.PI/180,dx=focus[0]-a.x,dz=focus[1]-a.z;
  const drag=(button,x,y)=>{
    const e={button,pointerId:1,clientX:0,clientY:0};
    const f={...e,clientX:x,clientY:y};
    events.pointerdown(e);events.pointermove(f);events.pointercancel({...f,type:'pointercancel'});
  }
  drag(2,-(dx*Math.cos(h)-dz*Math.sin(h))/.04,(dx*Math.sin(h)+dz*Math.cos(h))/.04);
  for(let j=0;j<40;j++)drag(2,0,0);
  const p=controller.getPose();
  if(Math.hypot(p.x-focus[0],p.z-focus[1])>1e-7)throw new Error('Unable to position mapped wall camera');
  const look=Math.atan2(aim[0]-p.x,aim[1]-p.z),delta=look-h;
  drag(0,Math.atan2(Math.sin(delta),Math.cos(delta))/.0055,.045/.0045);
"""
with TemporaryDirectory(prefix='priority-2-n1-irregular-native-') as tmp:
    temp=Path(tmp)
    shutil.copytree(root/'site',temp/'site')
    (temp/'tests').mkdir()
    (temp/'package.json').write_text('{"type":"module"}')
    fixture=temp/'scenes.json'
    fixture.write_text(json.dumps(scenes))
    js=(root/'tests/renderer-capture.mjs').read_text()
    i=js.index('  controller.focus(...focus,{street:true});')
    j=js.index('\n }else{',i)
    token='const {createUttaraRenderer}=await import'
    assert js.count(token)==1
    js=(js[:i]+native_pan+js[j:]).replace(token,'globalThis.priority2N1NativeId=aim[2];\n'+token)
    (temp/'tests/renderer-capture.mjs').write_text(js.replace("[pinView('street'),pinView('roof')]","[pinView('street')]"))
    py=(root/'tests/renderer-capture.py').read_text()
    old='coverage>.15 and rgba_image.getcolors(50) is None'
    assert py.count(old)==1
    (temp/'tests/renderer-capture.py').write_text(py.replace(old,'coverage>.15'))
    pose=temp/'site/renderer.js'
    old=pose.read_text()
    mark='distance,mode,lighting:light}'
    assert old.count(mark)==1
    pose.write_text(old.replace(mark,'distance,mode,lighting:light,diagnosticElevation:streetElevation}'))
    path=temp/'site/architecture-east-notches.js'
    source=path.read_text()
    assert source.count('...priority2N1Irregular')==1
    for tag,expr in [('before','...[]'),('after','...priority2N1Irregular.filter(row=>row[0]===globalThis.priority2N1NativeId)')]:
        path.write_text(source.replace('...priority2N1Irregular',expr))
        subprocess.run([sys.executable,temp/'tests/renderer-capture.py',out/tag,
                        '--width','470','--height','330','--scenes-json',fixture,
                        '--street-evidence',temp/'site/data/street-evidence.json'],
                       check=True,stdout=subprocess.DEVNULL)

a,b=[json.loads((out/tag/'frames.json').read_text())['frames'] for tag in ('before','after')]
assert len(a)==len(b)==len(scenes)
for i,j in zip(a,b,strict=True):
    file=i['file']
    assert (file,i['pose'],i['drawCalls'])==(j['file'],j['pose'],j['drawCalls'])
    assert 1.5<=i['pose']['diagnosticElevation']<=2.0
    assert j['triangles']-i['triangles']==48
    diff=ImageChops.difference(Image.open(out/'before'/file),Image.open(out/'after'/file))
    r,g,b0=diff.split()
    m=ImageChops.lighter(ImageChops.lighter(r,g),b0).point(lambda x:255 if x>10 else 0)
    px=m.histogram()[-1]
    assert 6000<px<80000,(file,px)
    x,y,X,Y=m.getbbox()
    assert 70<=y<Y<=240,(file,m.getbbox())
    print(file,px,j['drawCalls'],m.getbbox())
