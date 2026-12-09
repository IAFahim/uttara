from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base,out = (Path(p).resolve() for p in sys.argv[1:3])
cases={'w1127330905': [[-577.6082678600716, -833.698859954545], [-575.95, -838.1500000000001, 'w1127330905', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127330907': [[-669.75, -856], [-665, -856, 'w1127330907', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127330908': [[-644.15, -855.2], [-639.4, -855.2, 'w1127330908', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063951': [[-518.2685678698613, -791.4556413321568], [-518.5, -796.2, 'w502063951', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063952': [[-531.4000000000001, -797.45], [-531.4000000000001, -802.2, 'w502063952', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502063953': [[-558.8196249602512, -804.2363210182104], [-554.1, -803.7, 'w502063953', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253524': [[-578.05, -909.05], [-573.3, -909.05, 'w502253524', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253525': [[-603.45, -906.55], [-598.7, -906.55, 'w502253525', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253526': [[-630.4581768756904, -908.6520442189226], [-625.85, -907.5, 'w502253526', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253527': [[-572.4405920961728, -879.880341065286], [-577.15, -880.5, 'w502253527', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253528': [[-570.8171819555101, -861.7575202896955], [-570.55, -866.5, 'w502253528', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253529': [[-586.8640576316, -858.670743814599], [-586.78, -863.42, 'w502253529', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253530': [[-613.2949488967812, -865.16899764139], [-608.55, -864.95, 'w502253530', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253531': [[-615.7491852649545, -863.0168032869694], [-615.35, -867.75, 'w502253531', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253532': [[-605.561490677733, -870.2678572060705], [-605.1500000000001, -875, 'w502253532', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253533': [[-593.45, -849.0999999999999], [-588.7, -849.0999999999999, 'w502253533', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253534': [[-588.8903531436022, -860.0525757325703], [-584.15, -859.75, 'w502253534', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253535': [[-559.4957881981285, -822.1759073261319], [-558.65, -826.8499999999999, 'w502253535', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253536': [[-569.6252154537553, -803.1111462452784], [-569.3, -807.85, 'w502253536', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253537': [[-600.25, -814.7], [-595.5, -814.7, 'w502253537', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253538': [[-630.0811791002437, -836.5224267053788], [-625.35, -836.0999999999999, 'w502253538', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253539': [[-608.1944660293052, -825.9664076483368], [-607.8, -830.7, 'w502253539', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253540': [[-617.7952631714717, -815.1554385331323], [-616.8, -819.8, 'w502253540', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253541': [[-642.0304149028134, -816.8100718101024], [-637.35, -816, 'w502253541', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253542': [[-652.5804927307215, -832.319955206298], [-647.8499999999999, -832.75, 'w502253542', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502253543': [[-664.25, -815.3], [-659.5, -815.3, 'w502253543', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988378914': [[-653.3047748845397, -905.6192715682492], [-651.05, -909.8, 'w988378914', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988378915': [[-535.7489906502224, -834.7520826670058], [-531, -834.85, 'w988378915', 32, 3.2], 'Source-mapped relief, not surveyed']}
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
with TemporaryDirectory(prefix='source-wall-3n-4-native-') as work:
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
