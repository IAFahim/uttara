from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
scenes = root / 'tests/concave-north-scenes.json'
import_line = "import {concaveNorthId,concaveNorthPlan} from './architecture-concave-north.js'\n"
marker = "    if(context&&targeted&&hasInlandEstimate(o.id)"
guard = "    if(context&&targeted&&o.id===concaveNorthId"
gate = guard + """&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=neighborParts(o,()=>{},true).parts
      const projected=(q,put)=>{for(const detailed of [false,true])neighborParts(q,put,detailed)}
      return inlandWallMesh(mesh,concaveNorthPlan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
"""
orbit = """
  const [x,z,heading,pitch,distance]=aim;
  controller.focus(x,z,{distance});
  const delta=controller.getPose().heading*Math.PI/180-heading;
  const e={button:0,pointerId:1,clientX:0,clientY:0};
  const f={...e,clientX:delta/.0055,clientY:(pitch-.66)/.006};
  events.pointerdown(e);events.pointermove(f);events.pointercancel({...f,type:'pointercancel'});
"""
with TemporaryDirectory(prefix='concave-north-native-') as scratch:
    tmp = Path(scratch)
    shutil.copytree(root / 'site', tmp / 'site')
    (tmp / 'package.json').write_text('{"type":"module"}')
    (tmp / 'tests').mkdir()
    capture = (root / 'tests/renderer-capture.mjs').read_text()
    hook = '  controller.focus(...aim,{distance:96});'
    frames = "[pinView('street'),pinView('roof')]"
    assert capture.count(hook) == capture.count(frames) == 1
    (tmp / 'tests/renderer-capture.mjs').write_text(capture.replace(hook, orbit).replace(frames, "[pinView('roof')]"))
    native = (root / 'tests/renderer-capture.py').read_text()
    color_gate = 'rgba_image.getcolors(50) is None'
    assert native.count(color_gate) == 1
    (tmp / 'tests/renderer-capture.py').write_text(native.replace(color_gate, 'rgba_image.getcolors(8) is None'))
    city = tmp / 'site/city-building.js'
    src = city.read_text()
    assert src.count(marker) == 1
    after = src if 'concaveNorthId' in src else import_line + src.replace(marker, gate + marker)
    assert after.count(guard) == 1
    for form, code in (('before', after.replace(guard, guard.replace('if(', 'if(false&&', 1))), ('after', after)):
        city.write_text(code)
        subprocess.run([sys.executable, tmp / 'tests/renderer-capture.py', out / form, '--width', '560', '--height', '360',
                        '--street-evidence', tmp / 'site/data/street-evidence.json', '--scenes-json', scenes], check=True)

def index(mode):
    return json.loads((out / mode / 'frames.json').read_text())['frames']

old, new = index('before'), index('after')
assert len(old) == len(new) == 2
for a, b in zip(old, new):
    assert (a['file'], a['pose'], a['drawCalls']) == (b['file'], b['pose'], b['drawCalls'])
    assert b['triangles'] - a['triangles'] == 48
    p, q = (Image.open(out / k / a['file']) for k in ('before', 'after'))
    d = ImageChops.difference(p, q)
    r, g, b0 = d.split()
    m = ImageChops.lighter(ImageChops.lighter(r, g), b0).point(lambda n: 255 if n > 10 else 0)
    count = m.histogram()[-1]
    assert 2500 < count < 14000, (a['file'], count)
    x, y, X, Y = m.getbbox()
    assert 100 < x < X < 465 and 65 < y < Y < 285, (a['file'], m.getbbox())
    print(a['file'], count, m.getbbox(), b['drawCalls'])
