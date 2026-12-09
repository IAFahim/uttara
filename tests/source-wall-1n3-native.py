from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base,out = (Path(p).resolve() for p in sys.argv[1:3])
cases={'w1127331047': [[-242.39702739798815, 1037.1997671968045], [-242.35000000000002, 1032.45, 'w1127331047', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127331048': [[-263.75, 1018.3], [-259, 1018.3, 'w1127331048', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127331049': [[-242.9617775339983, 986.3295647404312], [-240.8, 982.0999999999999, 'w1127331049', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127331050': [[-221.1866655731511, 962.9932425783596], [-225.39999999999998, 960.8, 'w1127331050', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w501960544': [[-2.904059979641584, 773.3490310077418], [-3, 768.5999999999999, 'w501960544', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502005394': [[-50.084322822584475, 786.1198515994961], [-49.55, 781.4000000000001, 'w502005394', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502005395': [[-69.74531558071449, 784.3609029146984], [-65, 784.15, 'w502005395', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502005398': [[-65.95, 793.2], [-61.2, 793.2, 'w502005398', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502010117': [[-253.3309154572234, 981.1439355381294], [-251.3, 976.85, 'w502010117', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502010118': [[-261.37253592256695, 977.6978888354548], [-259.35, 973.4000000000001, 'w502010118', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502010119': [[-269.1525708570452, 974.8336261364419], [-267.1, 970.55, 'w502010119', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502012712': [[-255.16904720395166, 912.3846990366002], [-255.54999999999998, 907.65, 'w502012712', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502012713': [[-246.4013709236708, 866.8682100564309], [-246.95, 862.15, 'w502012713', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502012714': [[-236.65663163370803, 871.3792625737816], [-237.1, 866.65, 'w502012714', 16, 3.2], 'Source-mapped relief, not surveyed'], 'w502012715': [[-261.4183083900066, 876.0153973156778], [-256.9, 874.55, 'w502012715', 16, 3.2], 'Source-mapped relief, not surveyed'], 'w502012716': [[-262.9399502914292, 871.3969077819783], [-258.4, 870, 'w502012716', 16, 3.2], 'Source-mapped relief, not surveyed']}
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
with TemporaryDirectory(prefix='source-wall-1n3-native-') as work:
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
