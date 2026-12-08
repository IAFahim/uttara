from ast import Assign, Name, literal_eval, parse
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
p = (-1223.2,2534.85)
eye = (-1224.6158067423553,2534.0222975967768)
id0 = 'w991188545'
scenes = {'octagon-545-centered':[eye,p,'Mapped southwest scene; not a public entrance'],
          'octagon-545-oblique':[(eye[0]-.35,eye[1]+.56),p,'Same mapped southwest edge at oblique angle']}
source = parse((root/'tests/dense-block-5-9-native.py').read_text())
pan = next(literal_eval(x.value) for x in source.body if isinstance(x,Assign) and isinstance(x.targets[0],Name) and x.targets[0].id=='native_pan')
import_line = "import {octagon545Id,octagon545Plan} from './architecture-octagon-545.js'\n"
marker = '    if(context&&targeted&&hasDenseBlockEstimate(o.id)'
match = '    if(context&&targeted&&o.id===octagon545Id'
gate = match + """&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const projected=(q,put)=>{for(const detailed of [false,true])neighborParts(q,put,detailed)}
      return inlandWallMesh(mesh,octagon545Plan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
"""
with TemporaryDirectory(prefix='octagon-545-native-') as t:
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
    (tmp/'tests/renderer-capture.mjs').write_text(js.replace("[pinView('street'),pinView('roof')]","[pinView('street')]"))
    py=(root/'tests/renderer-capture.py').read_text()
    old='coverage>.15 and rgba_image.getcolors(50) is None'
    assert py.count(old)==1
    (tmp/'tests/renderer-capture.py').write_text(py.replace(old,'coverage>.15'))
    city=tmp/'site/city-building.js'
    old=city.read_text()
    assert old.count(marker)==1
    new=old if 'octagon545Id' in old else import_line+old.replace(marker,gate+marker)
    assert new.count(match)==1
    for tag,src in [('before',new.replace(match,match.replace('if(','if(false&&',1))),('after',new)]:
        city.write_text(src)
        subprocess.run([sys.executable,tmp/'tests/renderer-capture.py',out/tag,'--width','470','--height','330',
                        '--street-evidence',tmp/'site/data/street-evidence.json','--scenes-json',scene],check=True)

a, b = [json.loads((out/tag/'frames.json').read_text())['frames'] for tag in ('before','after')]
assert len(a)==len(b)==2
for i,j in zip(a,b,strict=True):
    file=i['file']
    assert (file,i['pose'],i['drawCalls'])==(j['file'],j['pose'],j['drawCalls'])
    assert j['triangles']-i['triangles']==48
    d=ImageChops.difference(Image.open(out/'before'/file),Image.open(out/'after'/file))
    r,g,b0=d.split()
    m=ImageChops.lighter(ImageChops.lighter(r,g),b0).point(lambda x:255 if x>10 else 0)
    px=m.histogram()[-1]
    assert 4500<px<80000,(file,px)
    print(file,px,j['drawCalls'],m.getbbox())
