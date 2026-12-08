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
all_cases = '--all' in sys.argv[2:]
requested = sys.argv[sys.argv.index('--case')+1] if '--case' in sys.argv[2:] else None
start,stop = map(int, sys.argv[sys.argv.index('--range')+1].split(':')) if '--range' in sys.argv else (0,10**8)
manifest = root / 'site/data/dense-block-largest-south-odd.js'
rows = [json.loads(row.split('Object.freeze(',1)[1].split(')',1)[0]) for row in manifest.read_text().splitlines() if row.startswith(' Object.freeze([')]
scenes = {}
for n,(id, edge, t, kind, ring) in enumerate(rows):
    if (requested and id!=requested) or (not requested and not (start <= n < (stop if all_cases or '--range' in sys.argv else 1))):
        continue
    p = [float(n) for n in ring.split(',')]
    polygon = list(zip(p[::2], p[1::2]))
    signed_area = sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(polygon,polygon[1:]+polygon[:1]))
    a,b = polygon[edge],polygon[(edge+1)%len(polygon)]
    dx,dz = b[0]-a[0],b[1]-a[1]
    width,sign = hypot(dx,dz),1 if signed_area>0 else -1
    x,z = a[0]+t*dx,a[1]+t*dz
    focus = [x+1.64*sign*dz/width,z-1.64*sign*dx/width]
    scenes[id] = [focus,[x,z,id,32 if min(1.48,width*.24,t*width-.38,(1-t)*width-.38)>1.02 else 16],
                  'Local mapped wall geometry camera; not public access']
assert len(scenes)==(1 if requested else len(rows[start:stop]) if all_cases or '--range' in sys.argv else 1)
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
with TemporaryDirectory(prefix='uttara-largest-south-native-') as work:
    temp = Path(work)
    shutil.copytree(root/'site',temp/'site')
    (temp/'tests').mkdir()
    (temp/'package.json').write_text('{"type":"module"}')
    fixture=temp/'scenes.json'
    fixture.write_text(json.dumps(scenes))
    shell=(root/'tests/renderer-capture.mjs').read_text()
    k1="  controller.focus(...focus,{street:true});"
    p1=shell.index(k1)
    p2=shell.index('\n }else{',p1)
    shell=shell[:p1]+native_pan+shell[p2:]
    k2="const {createUttaraRenderer}=await import(renderer||'../site/renderer.js');"
    assert shell.count(k2)==1
    shell=shell.replace(k2,"globalThis.uttaraLargestSouthNative=aim[2];\n"+k2).replace("[pinView('street'),pinView('roof')]","[pinView('street')]")
    (temp/'tests/renderer-capture.mjs').write_text(shell)
    python=(root/'tests/renderer-capture.py').read_text()
    old='coverage>.15 and rgba_image.getcolors(50) is None'
    assert python.count(old)==1
    (temp/'tests/renderer-capture.py').write_text(python.replace(old,'coverage>.15'))
    pose=temp/'site/renderer.js'
    js_pose=pose.read_text()
    marker='distance,mode,lighting:light}'
    assert js_pose.count(marker)==1
    pose.write_text(js_pose.replace(marker,'distance,mode,lighting:light,diagnosticElevation:streetElevation}'))
    path=temp/'site/architecture-dense-block.js'
    source=path.read_text()
    import_line="import {denseBlockLargestSouthOdd} from './data/dense-block-largest-south-odd.js'\n"
    if 'denseBlockLargestSouthOdd' not in source:
        key='...denseBlock15_6,'
        assert source.count(key)==1
        source=source.replace(key,key+'...denseBlockLargestSouthOdd,')
        source=import_line+source
    assert source.count('...denseBlockLargestSouthOdd')==1
    for run,expr in [('before','...denseBlockLargestSouthOdd.filter(row=>row[0]!==globalThis.uttaraLargestSouthNative)'),('after','...denseBlockLargestSouthOdd')]:
        path.write_text(source.replace('...denseBlockLargestSouthOdd',expr))
        subprocess.run([sys.executable,temp/'tests/renderer-capture.py',out/run,
                        '--width','400','--height','300','--scenes-json',fixture,'--street-evidence',temp/'site/data/street-evidence.json'],
                        check=True,stdout=subprocess.DEVNULL)

def capture(form):
    path=out/form
    return path,json.loads((path/'frames.json').read_text())['frames']

old,A=capture('before')
new,B=capture('after')
assert len(A)==len(B)==len(scenes)
held=[]
for a,b in zip(A,B,strict=True):
    file=a['file']
    id=file.removesuffix('-street.png')
    assert (file,a['pose'],a['drawCalls'])==(b['file'],b['pose'],b['drawCalls'])
    assert b['triangles']-a['triangles']==scenes[id][1][3],id
    pixels=ImageChops.difference(Image.open(old/file),Image.open(new/file))
    r,g,b0=pixels.split()
    s=ImageChops.lighter(ImageChops.lighter(r,g),b0)
    observed=sum(s.histogram()[11:])
    if not 1200<observed<116000:held.append((id,observed))
    if not 1.5<=a['pose']['diagnosticElevation']<=2.0:held.append((id,a['pose']))
    print(id,observed,s.getbbox(),b['drawCalls'],a['pose']['diagnosticElevation'])
assert not held,held
