from pathlib import Path
from PIL import Image, ImageChops
import json
import sys

before, after = map(Path, sys.argv[1:])
frames = lambda p: json.loads((p / 'frames.json').read_text())['frames']
old, new = frames(before), frames(after)
assert len(old) == len(new) == 6
for a, b in zip(old, new):
    assert (a['file'], a['pose'], a['drawCalls']) == (b['file'], b['pose'], b['drawCalls'])
    assert b['triangles'] - a['triangles'] == 424
    x, y = Image.open(before / a['file']), Image.open(after / a['file'])
    assert x.size == y.size == (560, 360)
    rgb = ImageChops.difference(x, y).tobytes()
    count = sum(max(v) > 10 for v in zip(rgb[::3], rgb[1::3], rgb[2::3]))
    assert count > (25000 if a['mode'] == 'street' else 500)
    print(a['file'], count, b['drawCalls'])
