from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import concurrent.futures
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base, storage = (Path(p).resolve() for p in sys.argv[1:3])
storage.mkdir(parents=True, exist_ok=True)
pins = 'data/dense-block-sw-corners.js'
assert not (base / 'site' / pins).exists()
for f in ('data/world.json', 'data/block-audit.json', 'data/street-evidence.json', 'textures/base.png', 'textures/emission.png', 'textures/attributes.png'):
    assert (base / 'site' / f).read_bytes() == (root / 'site' / f).read_bytes(), f
scenes = json.loads((root / 'tests/dense-block-sw-corners-scenes.json').read_text())
rows = [{'id': k, 'point': v[1][:3], 'triangles': v[3]} for k, v in scenes.items()]
allpins = [json.loads(line.rstrip(',')) for line in (root / 'site' / pins).read_text().splitlines() if line.lstrip().startswith('[')]
assert len(rows) == len(allpins) == 22
template = (root / 'site' / pins).read_text()
pins_start=template.index('export const denseBlockSwCorners=')
pins_end=template.index('const exact=',pins_start)
orbit = '''
  const [x,z,heading,pitch,distance]=aim;
  controller.focus(x,z,{distance});
  const delta=controller.getPose().heading*Math.PI/180-heading;
  const e={button:0,pointerId:1,clientX:0,clientY:0};
  const f={...e,clientX:delta/.0055,clientY:(pitch-.66)/.006};
  events.pointerdown(e);events.pointermove(f);events.pointercancel({...f,type:'pointercancel'});
'''
capture = (root / 'tests/renderer-capture.mjs').read_text()
hook = '  controller.focus(...aim,{distance:96});'
frame = "[pinView('street'),pinView('roof')]"
assert capture.count(hook)==capture.count(frame)==1
capture = capture.replace(hook,orbit).replace(frame,"[pinView('roof')]")
native = (root / 'tests/renderer-capture.py').read_text()
color_gate = 'rgba_image.getcolors(50) is None'
assert native.count(color_gate)==1
native = native.replace(color_gate,'rgba_image.getcolors(8) is None')

def batch(index, samples):
  out = storage / f'batch-{index}'
  out.mkdir(exist_ok=True)
  result=[]
  with TemporaryDirectory(prefix='uttara-sw-native-') as directory:
    tmp=Path(directory)
    shutil.copytree(root / 'site', tmp / 'site')
    (tmp / 'package.json').write_text('{"type":"module"}')
    tests=tmp/'tests';tests.mkdir()
    (tests/'renderer-capture.mjs').write_text(capture)
    (tests/'renderer-capture.py').write_text(native)
    scenes=tmp/'scenes.json'
    def run(site,path,scene=None):
      args=[sys.executable, tests / 'renderer-capture.py', path, '--site', site, '--scenes-json', scenes, '--width', '640', '--height', '400',
            '--street-evidence',root/'site/data/street-evidence.json']
      if scene:
        args+=['--scene',scene]
      output=subprocess.run(args,capture_output=True,text=True)
      if output.returncode:
        return {'error':output.stderr.splitlines()[-1]}
      return {v['file']:v for v in json.loads((path/'frames.json').read_text())['frames']}
    def write_scenes(samples,pitch,distance):
      scenes.write_text(json.dumps({o['id']:[o['point'][:2],[*o['point'],pitch,distance],o['id']] for o in samples}))
    def compare(old,new,old_dir,new_dir,key,triangles):
      if 'error'in old or 'error'in new:return {'error':old.get('error',new.get('error'))}
      a,b=old[key],new[key]
      assert a['pose']==b['pose'] and a['drawCalls']==b['drawCalls'], (a,b)
      assert b['triangles']-a['triangles']==triangles, (a,b)
      with Image.open(old_dir/key) as aa,Image.open(new_dir/key) as bb:
        r,g,z=ImageChops.difference(aa,bb).split()
      mask=ImageChops.lighter(ImageChops.lighter(r,g),z).point(lambda n:255 if n>10 else 0)
      return {'pixels':mask.histogram()[255],'bbox':mask.getbbox(),'drawCalls':b['drawCalls'],'triangles':triangles}
    write_scenes(samples,.52,16)
    old=run(base/'site',out/'before')
    if 'error' in old:
      return [{'id':r['id'],'batchBaselineError':old['error']} for r in samples]
    for record in samples:
      id=record['id'];key=id+'-roof.png'
      pin=next(p for p in allpins if p[0]==id)
      (tmp/'site'/pins).write_text(template[:pins_start]+'export const denseBlockSwCorners='+json.dumps([pin])+'\n'+template[pins_end:])
      dir=out/id
      attempt=compare(old,run(tmp/'site',dir,id),out/'before',dir,key,record['triangles'])
      attempts=[{'view':'orbit',**attempt}]
      if attempt.get('pixels',0)<25:
        write_scenes([record],1.34,10)
        a,b=out/(id+'-high-before'),out/(id+'-high-after')
        attempts.append({'view':'high orbit',**compare(run(base/'site',a,id),run(tmp/'site',b,id),a,b,key,record['triangles'])})
        write_scenes(samples,.52,16)
      v={'id':id,'attempts':attempts}
      result.append(v)
      (out/'progress.json').write_text(json.dumps(result))
  return result

with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
  jobs=[pool.submit(batch,i,rows[i::4]) for i in range(4)]
  out=[]
  for job in concurrent.futures.as_completed(jobs):
    out.extend(job.result())
    print('batch done',len(out),flush=True)
    (storage/'results.json').write_text(json.dumps(out,indent=2))
visible=[x for x in out if any(a.get('pixels',0)>=25 for a in x.get('attempts',[]))]
print(json.dumps({'tested':len(out),'visible':len(visible),'not_visible':[x for x in out if x not in visible]},indent=2))

assert len(visible) == 22
