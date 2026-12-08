from argparse import ArgumentParser
from pathlib import Path
from PIL import Image, ImageChops
from tempfile import TemporaryDirectory
import json
import os
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
p = ArgumentParser()
p.add_argument('output', type=Path)
out = p.parse_args().output.resolve()
with TemporaryDirectory(prefix='sector18-hall-render-') as temp:
    tmp = Path(temp)
    (tmp / 'package.json').write_text('{"type":"module"}')
    for path in ['data', 'textures']:
        (tmp / path).symlink_to(root / 'site' / path, target_is_directory=True)
    (tmp / 'renderer.js').write_text(
        'export {createUttaraRenderer} from ' +
        json.dumps((root / 'tests/landmarks/sector18-community-render.mjs').as_uri()) + ';')
    scenes = {'a': [[0, 0], [1, 2], 'Unlabelled architectural evidence, A'],
              'b': [[1, 0], [2, 3], 'Unlabelled architectural evidence, B']}
    (tmp / 'scenes.json').write_text(json.dumps(scenes))
    base = ['--site', tmp, '--scenes-json', tmp / 'scenes.json', '--width', '1500', '--height', '950']
    for d, order in [(out, 'forward'), (tmp / 'reverse', 'reverse'), (tmp / 'repeat', 'forward')]:
        subprocess.run([sys.executable, root / 'tests/renderer-capture.py', d, *base],
                       env={**os.environ, 'SECTOR18_TRIANGLES': order}, check=True)
    for f in [out / name for name in ('a-roof.png', 'a-street.png', 'b-roof.png', 'b-street.png')]:
        with Image.open(f) as normal, Image.open(tmp / 'reverse' / f.name) as reverse, Image.open(tmp / 'repeat' / f.name) as repeat:
            assert normal.tobytes() == repeat.tobytes(), 'non-deterministic ' + f.name
            delta = ImageChops.difference(normal.convert('RGB'), reverse.convert('RGB'))
            mask = ImageChops.lighter(ImageChops.lighter(delta.getchannel(0), delta.getchannel(1)), delta.getchannel(2))
            differing = sum(mask.histogram()[13:])
            assert differing / (normal.width * normal.height) <= .000025, (f.name, differing)
            print(f.name, differing, 'pixels differ by >12/255 after reversing triangle order')
