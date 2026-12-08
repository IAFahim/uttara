from argparse import ArgumentParser
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
from math import sqrt
from tempfile import TemporaryDirectory
import json
import os
import subprocess
import sys

p = ArgumentParser()
p.add_argument('output', type=Path)
out = p.parse_args().output.resolve()
root = Path(__file__).resolve().parents[2]
with TemporaryDirectory(prefix='sector18-east-architecture-') as d:
    tmp = Path(d)
    (tmp / 'package.json').write_text('{"type":"module"}')
    for name in ('data', 'textures'):
        (tmp / name).symlink_to(root / 'site' / name, target_is_directory=True)
    url = (root / 'tests/landmarks/sector18-east-render.mjs').as_uri()
    (tmp / 'renderer.js').write_text('export {createUttaraRenderer} from ' + json.dumps(url) + ';')
    scenes = {'front': [[-2274, -1005], [-2274, -1005], 'Eastern Sector 18 upper facade, across road'],
              'oblique': [[-2273, -1005], [-2274, -1005], 'Eastern Sector 18 upper facade, oblique']}
    (tmp / 'scenes.json').write_text(json.dumps(scenes))
    args = ['--site', tmp, '--scenes-json', tmp / 'scenes.json', '--street-evidence', root / 'site/data/street-evidence.json', '--width', '1400', '--height', '900']
    for path, mode in ((out, 'forward'), (tmp / 'repeat', 'forward'), (tmp / 'reverse', 'reverse'), (tmp / 'baseline', 'baseline'), (tmp / 'evidence', 'evidence-only')):
        subprocess.run([sys.executable, root / 'tests/renderer-capture.py', path, *args], check=True,
                       env={**os.environ, 'SECTOR18_EAST_TRIANGLES': mode})
    def changed(a, b):
        delta = ImageChops.difference(a, b)
        z = ImageChops.lighter(ImageChops.lighter(delta.getchannel(0), delta.getchannel(1)), delta.getchannel(2))
        return sum(z.histogram()[13:])
    def ground_poly(eye, aim, focal, W, H):
        def sub(a, b): return [x - y for x, y in zip(a, b)]
        def dot(a, b): return sum(x * y for x, y in zip(a, b))
        def norm(a): return [x / sqrt(dot(a, a)) for x in a]
        def cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
        eye, aim = [eye[0], eye[1], -eye[2]], [aim[0], aim[1], -aim[2]]
        forward = norm(sub(aim, eye))
        right = norm(cross(forward, [0, 1, 0]))
        up = cross(right, forward)
        screen = []
        for t, y in ((.005, .15), (.995, .15), (.995, 4.82), (.005, 4.82)):
            q = sub([-2297.6+45.8*t, y, 1002.1+6.2*t], eye)
            z = dot(q, forward)
            screen.append((W/2 + H*focal*dot(q,right)/(2*z), H/2 - H*focal*dot(q,up)/(2*z)))
        return screen
    views = {'front-street.png': ([-2279,6,-1042],[-2274,4.5,-1005],1.22),
             'front-roof.png': ([-2300,35,-1041],[-2273,4,-991],1.6),
             'oblique-street.png': ([-2226,16,-1042],[-2267,4,-1001],1.65),
             'oblique-roof.png': ([-2307,5,-1026],[-2276,4.5,-1005],1.5)}
    for name, angles in views.items():
        with Image.open(out / name) as a, Image.open(tmp / 'repeat' / name) as b, Image.open(tmp / 'reverse' / name) as c, Image.open(tmp / 'baseline' / name) as base, Image.open(tmp / 'evidence' / name) as ev:
            assert a.tobytes() == b.tobytes(), ('unstable repeat', name)
            assert ev.tobytes() == base.tobytes(), ('evidence-only changed', name)
            order, visible = changed(a, c), changed(a, base)
            assert order <= 24 and visible >= 200, (name, order, visible)
            mask = Image.new('1', a.size)
            ImageDraw.Draw(mask).polygon(ground_poly(*angles, *a.size), fill=1)
            count = sum(mask.histogram()[1:])
            assert count > 4000, (name, count)
            blank = Image.new('RGB', a.size)
            lower = ImageChops.difference(Image.composite(a, blank, mask), Image.composite(base, blank, mask))
            deviation = max(h for _, h in lower.getextrema())
            diffmask = ImageChops.lighter(ImageChops.lighter(lower.getchannel(0), lower.getchannel(1)), lower.getchannel(2))
            diffs = sum(diffmask.histogram()[1:])
            assert (deviation == 0 if name == 'front-street.png' else deviation <= 1 and diffs <= 12), ('ground pixels changed', name, deviation, diffs, lower.getbbox())
            print(name, {'changedGroundPixels': diffs, 'maxGroundDiff': deviation, 'comparedGroundPixels': count, 'majorOrderDiffPixels': order, 'visibleChangedPixels': visible})
