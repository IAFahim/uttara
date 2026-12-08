from ast import Assign, Name, literal_eval, parse
from math import hypot
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
edges = [
    ('w1432500726',(-910.2,2345.9),(-897.6,2348.0)),
    ('w502257856',(-791.9,2479.8),(-781.3,2442.6)),
    ('w991188574',(-955.4,2408.3),(-962.8,2421.9))
]
scenes = {}
for id,a,b in edges:
    x,z = (a[0]+b[0])/2,(a[1]+b[1])/2
    dx,dz = b[0]-a[0],b[1]-a[1]
    w = hypot(dx,dz)
    for label,shift in [('centered',0),('oblique',.47)]:
        eye = [x-1.64*dz/w+shift*dx/w,z+1.64*dx/w+shift*dz/w]
        scenes[id+'-'+label] = [eye,[x,z,id],'Mapped local wall camera; not public access']
source = parse((root/'tests/dense-block-5-9-native.py').read_text())
pan = next(literal_eval(x.value) for x in source.body if isinstance(x,Assign) and isinstance(x.targets[0],Name) and x.targets[0].id=='native_pan')
import_line = "import {hasEastNotchedEstimate,eastNotchedPlan} from './architecture-east-notches.js'\n"
marker = '    if(context&&targeted&&hasDenseBlockEstimate(o.id)'
guard = '    if(context&&targeted&&hasEastNotchedEstimate(o.id)'
gate = guard + """&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const projected=(q,put)=>{for(const detailed of [false,true])neighborParts(q,put,detailed)}
      return inlandWallMesh(mesh,eastNotchedPlan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
"""
with TemporaryDirectory(prefix='east-notches-native-') as t:
    tmp=Path(t)
    shutil.copytree(root/'site',tmp/'site')
    (tmp/'tests').mkdir()
    (tmp/'package.json').write_text('{"type":"module"}')
    scene=tmp/'scenes.json'
    scene.write_text(json.dumps(scenes))
    js=(root/'tests/renderer-capture.mjs').read_text()
    i=js.index('  controller.focus(...focus,{street:true});')
    j=js.index('\n }else{',i)
    js=js[:i]+pan+js[j:]
    token='const {createUttaraRenderer}=await import'
    assert js.count(token)==1
    js=js.replace(token,'globalThis.eastNotchesNativeId=aim[2];\n'+token)
    (tmp/'tests/renderer-capture.mjs').write_text(js.replace("[pinView('street'),pinView('roof')]","[pinView('street')]"))
    py=(root/'tests/renderer-capture.py').read_text()
    old='coverage>.15 and rgba_image.getcolors(50) is None'
    assert py.count(old)==1
    (tmp/'tests/renderer-capture.py').write_text(py.replace(old,'coverage>.15'))
    city=tmp/'site/city-building.js'
    old=city.read_text()
    assert old.count(marker)==1
    new=old if 'hasEastNotchedEstimate' in old else import_line+old.replace(marker,gate+marker)
    assert new.count(guard)==1
    active=new.replace(guard,guard.replace('context&&','context&&o.id===globalThis.eastNotchesNativeId&&',1))
    for tag,src in [('before',new.replace(guard,guard.replace('if(','if(false&&',1))),('after',active)]:
        city.write_text(src)
        subprocess.run([sys.executable,tmp/'tests/renderer-capture.py',out/tag,'--width','470','--height','330',
                        '--street-evidence',tmp/'site/data/street-evidence.json','--scenes-json',scene],
                        check=True,stdout=subprocess.DEVNULL)

a,b=[json.loads((out/tag/'frames.json').read_text())['frames'] for tag in ('before','after')]
assert len(a)==len(b)==len(scenes)==6
for i,j in zip(a,b,strict=True):
    file=i['file']
    assert (file,i['pose'],i['drawCalls'])==(j['file'],j['pose'],j['drawCalls'])
    assert j['triangles']-i['triangles']==48
    diff=ImageChops.difference(Image.open(out/'before'/file),Image.open(out/'after'/file))
    r,g,b0=diff.split()
    m=ImageChops.lighter(ImageChops.lighter(r,g),b0).point(lambda x:255 if x>10 else 0)
    px=m.histogram()[-1]
    assert 6000<px<80000,(file,px)
    x,y,X,Y=m.getbbox()
    assert 70<=y<Y<=210,(file,m.getbbox())
    print(file,px,j['drawCalls'],m.getbbox())
