import json
import sys
from pathlib import Path
from PIL import Image, ImageChops

old, new = map(Path, sys.argv[1:])
load = lambda p: json.loads((p / "frames.json").read_text())["frames"]
limits = {"w593266376-window-street.png": 1500, "w593266376-window-roof.png": 35,
          "w593266488-southwest-street.png": 300, "w593266488-southwest-roof.png": 20,
          "zamzam-control-street.png": None, "zamzam-control-roof.png": None}
for a, b in zip(load(old), load(new), strict=True):
    name = a["file"]
    assert (name, a["pose"], a["drawCalls"]) == (b["file"], b["pose"], b["drawCalls"])
    p, q = (Image.open(d / name).convert("RGB") for d in (old, new))
    assert p.size == q.size == (480, 320)
    diff = ImageChops.difference(p, q)
    count = sum(max(rgb) > 10 for rgb in zip(*[iter(diff.tobytes())] * 3))
    threshold = limits.pop(name)
    if threshold is None:
        assert diff.getbbox() is None and a["triangles"] == b["triangles"]
    else:
        assert count > threshold and b["triangles"] > a["triangles"]
    print(name, count, "changed pixels;", b["drawCalls"], "draw calls")
assert not limits
