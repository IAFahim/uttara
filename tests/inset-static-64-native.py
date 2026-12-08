from pathlib import Path
from PIL import Image, ImageChops
import json
import sys

before, after = map(Path, sys.argv[1:])
frames = lambda folder: json.loads((folder / 'frames.json').read_text())['frames']
old, new = frames(before), frames(after)
assert len(old) == len(new) == 12
controls = 0
for a, b in zip(old, new):
    assert (a['file'], a['pose'], a['drawCalls']) == (b['file'], b['pose'], b['drawCalls'])
    original, changed = Image.open(before / a['file']), Image.open(after / a['file'])
    assert original.size == changed.size == (480, 320)
    diff = ImageChops.difference(original, changed)
    rgb = diff.tobytes()
    changed_px = sum(max(v) > 10 for v in zip(rgb[::3], rgb[1::3], rgb[2::3]))
    if 'sector18-control' in a['file']:
        controls += 1
        assert a['triangles'] == b['triangles'] and diff.getbbox() is None
    else:
        assert b['triangles'] > a['triangles']
        assert changed_px > (2500 if a['mode'] == 'street' else 60)
    print(a['file'], changed_px, b['drawCalls'])
assert controls == 2
