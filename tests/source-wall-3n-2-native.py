from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base,out = (Path(p).resolve() for p in sys.argv[1:3])
cases={'w502047529': [[-581.45, -489.65], [-581.45, -494.4, 'w502047529', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502047530': [[-568.5505290557024, -477.9002687639688], [-568.5, -482.65, 'w502047530', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502047531': [[-578.8188333512143, -464.90049876621123], [-578.75, -469.65, 'w502047531', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502047532': [[-582.7439795962512, -438.700203604878], [-582.7, -443.45, 'w502047532', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502047533': [[-594.6371082425636, -429.00014495186076], [-594.6, -433.75, 'w502047533', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502047534': [[-605.55, -433.55], [-605.55, -438.3, 'w502047534', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502047535': [[-601.65, -414.75], [-601.65, -419.5, 'w502047535', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063909': [[-526, -468.95], [-526, -464.2, 'w502063909', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063911': [[-537.1547544915436, -506.0875263205169], [-541.9000000000001, -506.3, 'w502063911', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063912': [[-535.6596060606325, -488.1180640802951], [-540.4, -488.42, 'w502063912', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063913': [[-546.356383790872, -464.13886439399505], [-545.75, -468.85, 'w502063913', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063914': [[-534.3499999999999, -459.85], [-534.3499999999999, -464.6, 'w502063914', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063915': [[-521.0085954252326, -480.76437321838745], [-525.75, -481.04999999999995, 'w502063915', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063916': [[-522.1020531662944, -495.93964549510895], [-526.85, -495.79999999999995, 'w502063916', 32, 3.2], 'Source-mapped relief, not surveyed']}
native_pan = """
  controller.focus(...focus,{street:true});
  const a=controller.getPose(),h=a.heading*Math.PI/180,dx=focus[0]-a.x,dz=focus[1]-a.z;
  const drag=(button,x,y)=>{
    const e={button,pointerId:1,clientX:0,clientY:0};
    const f={...e,clientX:x,clientY:y};
    events.pointerdown(e);events.pointermove(f);events.pointercancel({...f,type:'pointercancel'});
  };
  drag(2,-(dx*Math.cos(h)-dz*Math.sin(h))/.04,(dx*Math.sin(h)+dz*Math.cos(h))/.04);
  for(let j=0;j<40;j++)drag(2,0,0);
  const p=controller.getPose();
  if(Math.hypot(p.x-focus[0],p.z-focus[1])>1e-7)throw new Error('Fixed eye not reached');
  const look=Math.atan2(aim[0]-p.x,aim[1]-p.z),delta=look-h;
  const pitch=Math.atan2(aim[4]-p.diagnosticElevation,Math.hypot(aim[0]-p.x,aim[1]-p.z));
  drag(0,Math.atan2(Math.sin(delta),Math.cos(delta))/.0055,(.045-pitch)/.0045);
"""
with TemporaryDirectory(prefix='source-wall-3n-2-native-') as work:
    tmp=Path(work)
    (tmp/'tests').mkdir()
    (tmp/'package.json').write_text('{"type":"module"}')
    shutil.copytree(root/'site',tmp/'site')
    render=(root/'tests/renderer-capture.mjs').read_text()
    a=render.index('  controller.focus(...focus,{street:true});')
    b=render.index('\n }else{',a)
    render=render[:a]+native_pan+render[b:]
    render=render.replace("[pinView('street'),pinView('roof')]","[pinView('street')]")
    boot="const controller=await createUttaraRenderer(canvas,{data:world,streetEvidence});"
    finish="console.log(JSON.stringify({init,views}));"
    assert render.count(boot)==render.count(finish)==1
    render=render.replace(boot,"let selection;const controller=await createUttaraRenderer(canvas,{data:world,streetEvidence,onSelect:(source,view)=>{selection={source,view}}});")
    check="""
controller.select(aim[2]);
const expected=LAST_ENABLED?'modeled-facade-estimate':null;
if(selection?.source!==world.buildings.find(o=>o.id===aim[2])||(selection.view?.mode??null)!==expected)throw Error('Incorrect original source or game-only selection label');
"""
    render=render.replace(finish,check+finish)
    py=(root/'tests/renderer-capture.py').read_text()
    (tmp/'tests'/'renderer-capture.py').write_text(py.replace('coverage>.15 and rgba_image.getcolors(50) is None','coverage>.15'))
    for site in ['base','site']:
        if site=='base':shutil.copytree(base/'site',tmp/site)
        p=tmp/site/'renderer.js';s=p.read_text()
        assert s.count('distance,mode,lighting:light}')==1
        p.write_text(s.replace('distance,mode,lighting:light}','distance,mode,lighting:light,diagnosticElevation:streetElevation}'))
    module=tmp/'site'/'architecture-source-walls.js'
    full=module.read_text()
    results=[]
    for id, scene in cases.items():
        other=set(cases)-{id}
        module.write_text(''.join(line for line in full.splitlines(keepends=True) if not any(line.lstrip().startswith("['"+x+"'") for x in other)))
        fixture=tmp/'scenes.json';fixture.write_text(json.dumps({id:scene}))
        phases=[]
        for phase,site in [('before','base'),('after','site')]:
            dest=out/id/phase
            (tmp/'tests'/'renderer-capture.mjs').write_text(render.replace('LAST_ENABLED','true' if phase=='after' else 'false'))
            subprocess.run([sys.executable,tmp/'tests'/'renderer-capture.py',dest,'--site',tmp/site,
                            '--width','640','--height','400','--scenes-json',fixture,'--street-evidence',tmp/'site/data/street-evidence.json'],
                           check=True,stdout=subprocess.DEVNULL)
            [frame]=json.loads((dest/'frames.json').read_text())['frames'];phases.append((dest,frame))
        (A,a),(B,b)=phases
        assert (a['file'],a['pose'],a['drawCalls'])==(b['file'],b['pose'],b['drawCalls'])
        assert b['triangles']-a['triangles']==scene[1][3]
        assert 1.5<=a['pose']['diagnosticElevation']<=2.0
        pixels=ImageChops.difference(Image.open(A/a['file']),Image.open(B/b['file']))
        r,g,z=pixels.split();diff=ImageChops.lighter(ImageChops.lighter(r,g),z).point(lambda n:255 if n>10 else 0)
        assert diff.histogram()[255]>150
        results.append({'id':id,'visiblePixels':diff.histogram()[255],'bounds':diff.getbbox(),'eye':a['pose'],
                        'drawCalls':b['drawCalls'],'triangles':b['triangles']-a['triangles']})
    (out/'receipt.json').write_text(json.dumps(results,indent=2)+'\n')
    print(json.dumps(results))
