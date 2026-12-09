from math import hypot
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
scenes={}
for id,ring,edge in (
    ('w1207086859',[[2011.7,-809.9],[2062.1,-772.9],[2150.6,-890.1],[2098.5,-927.6]],0),
    ('w487025123',[[1871.2,-703],[1961.8,-638.3],[1971.1,-651.3],[2044.8,-753.4],[1954.2,-818]],3)
):
    a,b=ring[edge],ring[(edge+1)%len(ring)]
    dx,dz=b[0]-a[0],b[1]-a[1]
    sign=1 if sum(x[0]*y[1]-x[1]*y[0] for x,y in zip(ring,ring[1:]+ring[:1]))>0 else -1
    width=hypot(dx,dz)
    x,z=(a[0]+b[0])/2,(a[1]+b[1])/2
    scenes[id]=[[x+1.64*sign*dz/width,z-1.64*sign*dx/width],[x,z,id,32],'Game-only opaque façade diagnostic, not a public access claim']
native_pan = """
  controller.focus(...focus,{street:true});
  const a=controller.getPose(),h=a.heading*Math.PI/180,dx=focus[0]-a.x,dz=focus[1]-a.z;
  const drag=(button,x,y)=>{
    const e={button,pointerId:1,clientX:0,clientY:0};
    const f={...e,clientX:x,clientY:y};
    events.pointerdown(e);events.pointermove(f);events.pointercancel({...f,type:'pointercancel'});
  }
  drag(2,-(dx*Math.cos(h)-dz*Math.sin(h))/.04,(dx*Math.sin(h)+dz*Math.cos(h))/.04);
  for(let j=0;j<40;j++)drag(2,0,0);
  const p=controller.getPose();
  if(Math.hypot(p.x-focus[0],p.z-focus[1])>1e-7)throw new Error('Unable to position mapped wall camera');
  const look=Math.atan2(aim[0]-p.x,aim[1]-p.z),delta=look-h;
  drag(0,Math.atan2(Math.sin(delta),Math.cos(delta))/.0055,.045/.0045);
"""
with TemporaryDirectory(prefix='uttara-7-n4-native-') as work:
    temp = Path(work)
    shutil.copytree(root/'site',temp/'site')
    (temp/'tests').mkdir()
    (temp/'package.json').write_text('{"type":"module"}')
    fixture=temp/'scenes.json'
    fixture.write_text(json.dumps(scenes))
    shell=(root/'tests/renderer-capture.mjs').read_text()
    k1="  controller.focus(...focus,{street:true});"
    p1=shell.index(k1)
    p2=shell.index('\n }else{',p1)
    shell=shell[:p1]+native_pan+shell[p2:]
    k2="const {createUttaraRenderer}=await import(renderer||'../site/renderer.js');"
    assert shell.count(k2)==1
    shell=shell.replace(k2,"globalThis.uttaraGame7N4Native=aim[2];\n"+k2).replace("[pinView('street'),pinView('roof')]","[pinView('street')]")
    (temp/'tests/renderer-capture.mjs').write_text(shell)
    python=(root/'tests/renderer-capture.py').read_text()
    old='coverage>.15 and rgba_image.getcolors(50) is None'
    assert python.count(old)==1
    (temp/'tests/renderer-capture.py').write_text(python.replace(old,'coverage>.15'))
    pose=temp/'site/renderer.js'
    js_pose=pose.read_text()
    marker='distance,mode,lighting:light}'
    assert js_pose.count(marker)==1
    pose.write_text(js_pose.replace(marker,'distance,mode,lighting:light,diagnosticElevation:streetElevation}'))
    path=temp/'site/architecture-game-7-n4.js'
    pristine=path.read_text()
    shell0=(temp/'tests/renderer-capture.mjs').read_text()
    api='const controller=await createUttaraRenderer(canvas,{data:world,streetEvidence});'
    assert shell0.count(api)==1
    api0='let picked;const controller=await createUttaraRenderer(canvas,{data:world,streetEvidence,onSelect:(source,view)=>{picked={source,view}}});'
    api1="controller.select('buildings:'+aim[2]);if(picked?.source!==world.buildings.find(f=>f.id===aim[2])||(Boolean(picked.view)!==EXP_ENABLED)||(EXP_ENABLED&&picked.view.mode!=='game-only-facade-estimate'))throw new Error('Incorrect exact game-only receipt');"
    gate='if(opt?.gameOnly!==true'
    assert pristine.count(gate)==1
    for run,enabled in [('before','false'),('after','true')]:
        path.write_text(pristine.replace(gate,'if((!'+enabled+'&&o?.id===globalThis.uttaraGame7N4Native)||opt?.gameOnly!==true'))
        (temp/'tests/renderer-capture.mjs').write_text(shell0.replace(api,api0+api1.replace('EXP_ENABLED',enabled)))
        subprocess.run([sys.executable,temp/'tests/renderer-capture.py',out/run,
                        '--width','400','--height','300','--scenes-json',fixture,'--street-evidence',temp/'site/data/street-evidence.json'],
                        check=True,stdout=subprocess.DEVNULL)

def capture(form):
    path=out/form
    return path,json.loads((path/'frames.json').read_text())['frames']

old,A=capture('before')
new,B=capture('after')
assert len(A)==len(B)==len(scenes)
for a,b in zip(A,B,strict=True):
    file=a['file']
    id=file.removesuffix('-street.png')
    assert (file,a['pose'],a['drawCalls'])==(b['file'],b['pose'],b['drawCalls'])
    assert b['triangles']-a['triangles']==scenes[id][1][3],id
    pixels=ImageChops.difference(Image.open(old/file),Image.open(new/file))
    r,g,b0=pixels.split()
    s=ImageChops.lighter(ImageChops.lighter(r,g),b0)
    observed=sum(s.histogram()[11:])
    assert 1200<observed<116000,(id,observed)
    assert 1.5<=a['pose']['diagnosticElevation']<=2.0, (id,a['pose'])
    print(id,observed,s.getbbox(),b['drawCalls'],a['pose']['diagnosticElevation'])
