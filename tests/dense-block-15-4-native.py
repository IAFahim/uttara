from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
baseline, out = (Path(v).resolve() for v in sys.argv[1:3])
scenes = root / 'tests/dense-block-15-4-scenes.json'
runner = root / 'tests/renderer-capture.py'
listed = 'data/dense-block-15-4.js'
assert not (baseline / 'site' / listed).exists()
for name in ('data/world.json', 'data/street-evidence.json', 'textures/base.png', 'textures/attributes.png', 'textures/emission.png'):
    assert (root / 'site' / name).read_bytes() == (baseline / 'site' / name).read_bytes(), name
pins = [json.loads(s.rstrip(',')) for s in (root / 'site' / listed).read_text().splitlines() if s.lstrip().startswith('[')]
assert len(pins) == 10
cases = {'w587696339': 'w339-road', 'w587696333': 'w333-north', 'w587696323': 'w323-east'}

def run(site, dest, case=None):
    args = [sys.executable, runner, dest, '--site', site, '--width', '640', '--height', '400',
            '--scenes-json', scenes, '--street-evidence', root / 'site/data/street-evidence.json']
    if case:
        args += ['--scene', case]
    subprocess.run(args, check=True)
    return json.loads((dest / 'frames.json').read_text())['frames']

old = {f['file']: f for f in run(baseline / 'site', out / 'before')}
with TemporaryDirectory(prefix='dense-block-15-4-native-') as directory:
    stage = Path(directory)
    shutil.copytree(root / 'site', stage / 'site')
    (stage / 'package.json').write_text('{"type":"module"}')
    for id, name in cases.items():
        pin = next(p for p in pins if p[0] == id)
        (stage / 'site' / listed).write_text('export const denseBlock15_4=' + json.dumps([pin]) + '\n')
        for b in run(stage / 'site', out / id, name):
            name = b['file']
            a = old[name]
            assert (a['pose'], a['drawCalls']) == (b['pose'], b['drawCalls'])
            assert b['triangles'] - a['triangles'] == 32
            with Image.open(out / 'before' / name) as before, Image.open(out / id / name) as after:
                r, g, z = ImageChops.difference(before, after).split()
            mask = ImageChops.lighter(ImageChops.lighter(r, g), z).point(lambda n: 255 if n > 10 else 0)
            rect = mask.getbbox()
            assert rect and 295 <= rect[0] < rect[2] <= 340 and 200 <= rect[1] < rect[3] <= 225, (name, rect)
            print(name, mask.histogram()[255], rect, b['drawCalls'], b['triangles'] - a['triangles'])
