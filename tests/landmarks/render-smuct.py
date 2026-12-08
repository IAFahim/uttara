import argparse
from PIL import Image
import json
from pathlib import Path
import tempfile
import subprocess
import sys
root=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser(description='Render two unlabeled SMUCT views with native EGL.')
parser.add_argument('output',type=Path)
out=parser.parse_args().output.resolve()
with tempfile.TemporaryDirectory(prefix='uttara-landmark-') as temp:
    tmp=Path(temp)
    (tmp/'package.json').write_text('{"type":"module"}')
    for d in ['data','textures']:
        (tmp/d).symlink_to(root/'site'/d,target_is_directory=True)
    (tmp/'renderer.js').write_text('export {createUttaraRenderer} from '+json.dumps((root/'tests/landmarks/smuct-render.mjs').as_uri())+';')
    (tmp/'scenes.json').write_text(json.dumps({'frame':[[-802,-1569],[-846,-1568],'reference-facing study']}))
    subprocess.run([sys.executable,root/'tests/renderer-capture.py',out,'--site',tmp,'--scenes-json',tmp/'scenes.json','--width','1800','--height','1120'],check=True)
for name in ['frame-street.png','frame-roof.png']:
    with Image.open(out/name) as im:
        frame=im.resize((900,560),Image.Resampling.LANCZOS)
    frame.save(out/name)
