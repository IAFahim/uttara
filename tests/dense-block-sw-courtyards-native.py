from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base, out = (Path(p).resolve() for p in sys.argv[1:3])
pins = 'data/dense-block-sw-courtyards.js'
scenes = root / 'tests/dense-block-sw-courtyards-scenes.json'
assert not (base / 'site' / pins).exists()
for f in ('data/world.json', 'data/street-evidence.json', 'textures/base.png', 'textures/emission.png', 'textures/attributes.png'):
    assert (base / 'site' / f).read_bytes() == (root / 'site' / f).read_bytes(), f
rows = [json.loads(line.rstrip(',')) for line in (root / 'site' / pins).read_text().splitlines() if line.lstrip().startswith('[')]
assert len(rows) == 10
orbit = """
  const [x,z,heading,pitch,distance]=aim;
  controller.focus(x,z,{distance});
  const delta=controller.getPose().heading*Math.PI/180-heading;
  const e={button:0,pointerId:1,clientX:0,clientY:0};
  const f={...e,clientX:delta/.0055,clientY:(pitch-.66)/.006};
  events.pointerdown(e);events.pointermove(f);events.pointercancel({...f,type:'pointercancel'});
"""
with TemporaryDirectory(prefix='dense-block-sw-courtyards-native-') as temp:
    workspace = Path(temp)
    shutil.copytree(root / 'site', workspace / 'site')
    (workspace / 'package.json').write_text('{"type":"module"}')
    tests = workspace / 'tests'
    tests.mkdir()
    mjs = (root / 'tests/renderer-capture.mjs').read_text()
    hook = '  controller.focus(...aim,{distance:96});'
    frames = "[pinView('street'),pinView('roof')]"
    assert mjs.count(hook) == mjs.count(frames) == 1
    (tests / 'renderer-capture.mjs').write_text(mjs.replace(hook, orbit).replace(frames, "[pinView('roof')]"))
    py = (root / 'tests/renderer-capture.py').read_text()
    (tests / 'renderer-capture.py').write_text(py)

    def run(site, dest, scene=None):
        args = [sys.executable, tests / 'renderer-capture.py', dest, '--site', site, '--scenes-json', scenes,
                '--width', '640', '--height', '400', '--street-evidence', root / 'site/data/street-evidence.json']
        if scene:
            args += ['--scene', scene]
        subprocess.run(args, check=True)
        return json.loads((dest / 'frames.json').read_text())['frames']

    a = {f['file']: f for f in run(base / 'site', out / 'before')}
    samples = [(id, id, 32) for id in json.loads(scenes.read_text())]
    for id, scene, delta in samples:
        pin = next(r for r in rows if r[0] == id)
        (workspace / 'site' / pins).write_text('export const denseBlockSwCourtyards=' + json.dumps([pin]) + '\n')
        [b] = run(workspace / 'site', out / id, scene)
        name = b['file']
        assert (a[name]['pose'], a[name]['drawCalls']) == (b['pose'], b['drawCalls'])
        assert b['triangles'] - a[name]['triangles'] == delta
        with Image.open(out / 'before' / name) as before, Image.open(out / id / name) as after:
            r, g, z = ImageChops.difference(before, after).split()
        mask = ImageChops.lighter(ImageChops.lighter(r, g), z).point(lambda n: 255 if n > 10 else 0)
        box = mask.getbbox()
        assert box and 160 < box[0] < box[2] < 480 and 150 < box[1] < box[3] <= 400, (name, box)
        print(name, mask.histogram()[255], box, b['drawCalls'], delta)
