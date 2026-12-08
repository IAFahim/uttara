from argparse import ArgumentParser
from pathlib import Path
from PIL import Image, ImageChops
from tempfile import TemporaryDirectory
import json
import os
import subprocess
import sys

p = ArgumentParser()
p.add_argument('output', type=Path)
out = p.parse_args().output.resolve()
root = Path(__file__).resolve().parents[2]
with TemporaryDirectory(prefix='baunia-architecture-') as d:
    tmp = Path(d)
    (tmp / 'package.json').write_text('{"type":"module"}')
    for name in ('data', 'textures'):
        (tmp / name).symlink_to(root / 'site' / name, target_is_directory=True)
    url = (root / 'tests/landmarks/baunia-long-render.mjs').as_uri()
    (tmp / 'renderer.js').write_text('export {createUttaraRenderer} from ' + json.dumps(url) + ';')
    scenes = {'front': [[285, -531], [286, -532], 'Baunia inferred west facade, across road'],
              'oblique': [[286, -531], [286, -532], 'Baunia inferred west facade, oblique']}
    (tmp / 'scenes.json').write_text(json.dumps(scenes))
    args = ['--site', tmp, '--scenes-json', tmp / 'scenes.json', '--width', '1400', '--height', '900']
    for path, mode in ((out, 'forward'), (tmp / 'repeat', 'forward'), (tmp / 'reverse', 'reverse'), (tmp / 'baseline', 'baseline')):
        subprocess.run([sys.executable, root / 'tests/renderer-capture.py', path, *args], check=True,
                       env={**os.environ, 'BAUNIA_TRIANGLES': mode})
    def changed(a, b):
        delta = ImageChops.difference(a, b)
        z = ImageChops.lighter(ImageChops.lighter(delta.getchannel(0), delta.getchannel(1)), delta.getchannel(2))
        return sum(z.histogram()[13:])
    for name in ('front-street.png', 'front-roof.png', 'oblique-street.png', 'oblique-roof.png'):
        with Image.open(out / name) as a, Image.open(tmp / 'repeat' / name) as b, Image.open(tmp / 'reverse' / name) as c, Image.open(tmp / 'baseline' / name) as base:
            assert a.tobytes() == b.tobytes(), ('unstable repeat', name)
            order, visible = changed(a, c), changed(a, base)
            assert order <= 24, (name, order)
            assert visible >= 200, (name, visible)
            print(name, {'majorOrderDiffPixels': order, 'visibleChangedPixels': visible})
