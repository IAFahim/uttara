from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base,out = (Path(p).resolve() for p in sys.argv[1:3])
cases={'w1127330910': [[-1189.4478206009403, -453.2561266484563], [-1184.6999999999998, -453.4, 'w1127330910', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127330911': [[-1185.0078206009405, -478.6361266484563], [-1180.26, -478.78, 'w1127330911', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127330912': [[-1189.4478206009403, -488.0561266484563], [-1184.6999999999998, -488.2, 'w1127330912', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w1127330913': [[-1189.1477530746142, -499.90391529001187], [-1184.4, -500.05, 'w1127330913', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w501601002': [[-1206.1620711758042, -460.66157651255736], [-1210.9, -461, 'w501601002', 16, 3.2], 'Source-mapped relief, not surveyed'], 'w501601003': [[-1223.66, -446.05], [-1223.66, -450.8, 'w501601003', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w501601004': [[-1221.75, -458.15], [-1221.75, -462.9, 'w501601004', 16, 3.2], 'Source-mapped relief, not surveyed'], 'w501601020': [[-1211.2, -466.85], [-1211.2, -471.6, 'w501601020', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502047557': [[-1182.55, -470.7], [-1187.3, -470.7, 'w502047557', 16, 3.2], 'Source-mapped relief, not surveyed'], 'w502047558': [[-1207.75, -433.05], [-1207.75, -437.8, 'w502047558', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w502047559': [[-1203.4, -443.85], [-1203.4, -448.6, 'w502047559', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988105407': [[-1212.4977110418008, -488.10255555770806], [-1207.75, -488.25, 'w988105407', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988162993': [[-1218.9951005659989, -494.98431361063626], [-1214.25, -495.2, 'w988162993', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988162994': [[-1195.6999999999998, -476.25], [-1195.6999999999998, -481, 'w988162994', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988162995': [[-1187.4, -476.15], [-1187.4, -480.9, 'w988162995', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988162996': [[-1169.85, -478.05], [-1169.85, -482.8, 'w988162996', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988162997': [[-1164.65, -472.35], [-1164.65, -477.1, 'w988162997', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988162998': [[-1190.1, -503.45], [-1190.1, -508.2, 'w988162998', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988162999': [[-1157.1, -466.65], [-1157.1, -471.4, 'w988162999', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988163000': [[-1189.6, -459.45], [-1189.6, -464.2, 'w988163000', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988163001': [[-1171.25, -462.55], [-1176, -462.55, 'w988163001', 16, 3.2], 'Source-mapped relief, not surveyed'], 'w988163002': [[-1158.4, -452.75], [-1158.4, -457.5, 'w988163002', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988163003': [[-1197.9, -460.35], [-1197.9, -465.1, 'w988163003', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988163004': [[-1205.8478206009404, -507.8561266484563], [-1201.1, -508, 'w988163004', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988163005': [[-1176.795100565999, -504.98431361063643], [-1172.0500000000002, -505.2, 'w988163005', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988163009': [[-1211.1478206009406, -500.95612664845635], [-1206.4, -501.1, 'w988163009', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988163011': [[-1179.6477530746142, -467.10391529001186], [-1174.9, -467.25, 'w988163011', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w988163012': [[-1147.204899434001, -480.3156863893636], [-1151.9499999999998, -480.1, 'w988163012', 32, 3.2], 'Source-mapped relief, not surveyed']}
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
with TemporaryDirectory(prefix='source-wall-5n-2-native-') as work:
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
