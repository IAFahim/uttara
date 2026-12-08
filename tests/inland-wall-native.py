from pathlib import Path
from PIL import Image, ImageChops
from tempfile import TemporaryDirectory
import hashlib
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
scene = root / 'tests/inland-wall-scenes.json'
entry = "    if(context&&targeted&&(o.id==="
native_orbit = """
  const [x,z,heading,pitch,distance]=aim;
  controller.focus(x,z,{distance});
  const delta=controller.getPose().heading*Math.PI/180-heading;
  const e={button:0,pointerId:1,clientX:0,clientY:0};
  const f={...e,clientX:delta/.0055,clientY:(pitch-.66)/.006};
  events.pointerdown(e);events.pointermove(f);events.pointercancel({...f,type:'pointercancel'});
"""
gate = """
    if(context&&targeted&&hasInlandEstimate(o.id)&&(typeof targeted!=='function'||targeted(o.id))){
      const priorParts=emitCityFacades(model,o,{context,shops:evidence,detailed:true},()=>{}).parts
      const projected=(neighbor,emit)=>{
        for(const detailed of [false,true])emitCityFacades(model,neighbor,{context:true,shops:shops.get(neighbor.id),detailed},emit)
      }
      return inlandWallMesh(mesh,inlandWallPlan(model,o,{context,shops:evidence,priorParts,projected}),onApplied)
    }
"""
asset_names = ('base.png', 'emission.png', 'attributes.png')
digests = lambda path: [hashlib.sha256((path / n).read_bytes()).hexdigest() for n in asset_names]

def verify(before, after):
    index = lambda p: json.loads((p / 'frames.json').read_text())['frames']
    a, b = index(before), index(after)
    assert len(a) == len(b) == 3
    for x, y in zip(a, b):
        assert (x['file'], x['pose'], x['drawCalls'], x['mode']) == (y['file'], y['pose'], y['drawCalls'], 'roof')
        assert y['triangles'] - x['triangles'] == 48
        ta, tb = Image.open(before / x['file']), Image.open(after / y['file'])
        assert ta.size == tb.size == (560, 360)
        d = ImageChops.difference(ta, tb)
        assert d.getbbox() is not None
        r, g, b = d.split()
        maximum = ImageChops.lighter(ImageChops.lighter(r, g), b)
        strong = maximum.point(lambda v: 255 if v > 10 else 0)
        pixels = strong.histogram()[-1]
        assert 1000 < pixels < 10000, (x['file'], pixels)
        xa, ya, xb, yb = strong.getbbox()
        assert 175 <= xa < xb <= 385 and 75 <= ya < yb <= 275, (x['file'], strong.getbbox())
        print(x['file'], pixels, strong.getbbox(), y['drawCalls'])

with TemporaryDirectory(prefix='inland-native-') as name:
    tmp = Path(name)
    shutil.copytree(root / 'site', tmp / 'site')
    (tmp / 'package.json').write_text('{"type":"module"}')
    (tmp / 'tests').mkdir()
    raw = (root / 'tests/renderer-capture.mjs').read_text()
    marker = "  controller.focus(...aim,{distance:96});"
    assert raw.count(marker) == 1
    raw = raw.replace(marker, native_orbit).replace("[pinView('street'),pinView('roof')]", "[pinView('roof')]")
    (tmp / 'tests/renderer-capture.mjs').write_text(raw)
    shutil.copy2(root / 'tests/renderer-capture.py', tmp / 'tests/renderer-capture.py')
    evidence = tmp / 'site/data/street-evidence.json'
    def capture(sub):
        dest = out / sub
        subprocess.run([sys.executable, tmp / 'tests/renderer-capture.py', dest, '--width', '560', '--height', '360',
                        '--scenes-json', scene, '--street-evidence', evidence], check=True)
        return dest
    city = tmp / 'site/city-building.js'
    raw = city.read_text()
    assert raw.count(entry) == 1, 'run the witness on d3904e9 plus its isolated leaf'
    assert digests(root / 'site/textures') == digests(tmp / 'site/textures')
    before = capture('before')
    city.write_text("import {hasInlandEstimate,inlandWallPlan,inlandWallMesh} from './architecture-inland-bd.js'\n"
                    + raw.replace(entry, gate + entry))
    after = capture('after')
    assert digests(root / 'site/textures') == digests(tmp / 'site/textures')
    verify(before, after)
