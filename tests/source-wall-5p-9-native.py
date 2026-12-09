from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base,out = (Path(p).resolve() for p in sys.argv[1:3])
cases={'w1127312998': [[1358.5875777809185, -2062.7066972622524], [1353.85, -2063.05, 'w1127312998', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127312999': [[1396.0875777809185, -2053.9066972622522], [1391.35, -2054.25, 'w1127312999', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127313000': [[1418.6321427939297, -2054.0385093222667], [1413.9, -2054.45, 'w1127313000', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127313001': [[1461.6875777809187, -2091.606697262252], [1456.95, -2091.95, 'w1127313001', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498751923': [[1487.621076384447, -2231.6335374161717], [1486.15, -2236.15, 'w498751923', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498751925': [[1380.5561451617193, -2212.826908602865], [1383, -2216.8999999999996, 'w498751925', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498754308': [[1345.1527868781989, -2040.6168752793037], [1346.2, -2045.25, 'w498754308', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498754313': [[1275.6479557810774, -2084.2918231243093], [1276.8, -2088.8999999999996, 'w498754313', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498754314': [[1320.7638899939934, -2083.292785955551], [1321.4, -2088, 'w498754314', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498754315': [[1303.675089313457, -2085.56363537186], [1304.4499999999998, -2090.25, 'w498754315', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498754316': [[1297.3698365888679, -2070.9152375159], [1297.75, -2075.6499999999996, 'w498754316', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498758326': [[1385.8296426216948, -2082.0298360322586], [1390.55, -2081.5, 'w498758326', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498758327': [[1414.4123896782432, -2068.442853378548], [1419.15, -2068.1, 'w498758327', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498758328': [[1371.4352895825396, -2078.027932244721], [1376.15, -2077.45, 'w498758328', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w498758329': [[1402.903703140763, -2083.0592502522063], [1403.1999999999998, -2087.8, 'w498758329', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w992456706': [[1317.4248653077063, -2086.4443658022874], [1316.7, -2081.75, 'w992456706', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w992456707': [[1342.6633032780298, -2097.155252254148], [1347.4, -2096.8, 'w992456707', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w992456708': [[1281.8038179561152, -2117.5490040114487], [1286.4, -2116.3500000000004, 'w992456708', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w992456709': [[1301.76396788206, -2121.521286383463], [1297.25, -2123, 'w992456709', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w992496613': [[1420.6041179028111, -2139.197745087383], [1425.35, -2139, 'w992496613', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w992496614': [[1437.0040059979951, -2141.0450408493975], [1441.75, -2140.85, 'w992496614', 32, 3.2], 'Source-mapped relief, not surveyed']}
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
with TemporaryDirectory(prefix='source-wall-5p-9-native-') as work:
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
