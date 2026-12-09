from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops, ImageOps
import json
import subprocess
import sys

root=Path(__file__).resolve().parents[2]
parser=ArgumentParser(description='Render the static gallery from the actual model geometry, camera programs and PixPal inputs.')
parser.add_argument('--out', type=Path, default=root/'site/models')
out=parser.parse_args().out.resolve()
out.mkdir(parents=True,exist_ok=True)

def run(tool, dest, *args):
    subprocess.run([sys.executable,root/tool,dest,*args],cwd=root,check=True)

def thumbnail(src, dest, isolate, size):
    with Image.open(src) as img:
        im=img.convert('RGB')
        if isolate:
            bg=im.getpixel((0,0))
            box=ImageChops.difference(im,Image.new('RGB',im.size,bg)).getbbox()
            subject=im.crop(box)
            subject.thumbnail((round(size[0]*.92),round(size[1]*.90)),Image.Resampling.LANCZOS)
            tile=Image.new('RGB',size,bg)
            tile.paste(subject,((size[0]-subject.width)//2,(size[1]-subject.height)//2))
        else:
            tile=ImageOps.fit(im,size,Image.Resampling.LANCZOS)
        tile.save(dest,'WEBP',quality=86,method=6)

with TemporaryDirectory(prefix='uttara-gallery-') as temp:
    base=Path(temp)
    samples=[]
    for stem,tool,args,first,second in [
        ('landmark','tests/landmark-study-gles.py',[],'view-01.png','view-02.png'),
        ('uu','tests/uu-native.py',[],'view-01.png','view-02.png'),
        ('tropical','tests/uu-native.py',['--study','tropical-study'],'view-02.png','view-01.png'),
        ('bait','tests/uu-native.py',['--study','bait-study'],'view-01.png','view-03.png'),
        ('hall','tests/landmarks/sector18-community-native.py',[],'b-roof.png','a-roof.png'),
        ('iubat','tests/renderer-capture.py',['--scene','study-campus-front','--width','900','--height','600'],'study-campus-front-roof.png','study-campus-front-street.png'),
        ('smuct','tests/landmarks/render-smuct.py',[],'frame-street.png','frame-roof.png')]:
        run(tool,base/stem,*args)
        samples.append((base/stem/first,base/stem/second))
    site=base/'utility-fixture'
    site.mkdir()
    (site/'package.json').write_text('{"type":"module"}')
    for name in ['textures','data']:(site/name).symlink_to(root/'site'/name,target_is_directory=True)
    (site/'renderer.js').write_text('export {createUttaraRenderer} from '+json.dumps((root/'tools/model-gallery/utility-capture.mjs').as_uri()))
    (site/'scenes.json').write_text(json.dumps({'utility':[[0,0],[0,1],'Unmapped asset fixture']}))
    run('tests/renderer-capture.py',base/'utility','--site',site,'--scenes-json',site/'scenes.json','--width','900','--height','600')
    samples.append((base/'utility'/'utility-street.png',base/'utility'/'utility-roof.png'))
    for i,(first,second) in enumerate(samples,1):
        thumbnail(first,out/f'{i:02d}.webp',i<=4,(400,260))
        thumbnail(second,out/f'{i:02d}-b.webp',i<=4,(640,416))
