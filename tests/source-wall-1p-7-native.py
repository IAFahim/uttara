from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageChops
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
base,out = (Path(p).resolve() for p in sys.argv[1:3])
cases={'w1127331087': [[439.1341296741774, -1648.4710992094413], [443.25, -1646.1, 'w1127331087', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505021486': [[450.2526083533144, -1732.8558951451198], [451.25, -1737.5, 'w505021486', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505021487': [[431.89084761738405, -1759.3392215744366], [432.5, -1764.05, 'w505021487', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505021488': [[409.9749693302717, -1761.4864002160014], [414.70000000000005, -1761, 'w505021488', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505021489': [[379.05204343566686, -1762.0706170467854], [383.6, -1760.7, 'w505021489', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505021490': [[372.41910481029953, -1712.0146288617973], [373.2, -1716.7, 'w505021490', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505021491': [[356.15, -1741.85], [356.15, -1737.1, 'w505021491', 16, 3.2], 'Source-mapped relief, not surveyed'], 'w505021492': [[361.56581921416, -1741.0985877805545], [361.45, -1736.35, 'w505021492', 16, 3.2], 'Source-mapped relief, not surveyed'], 'w505021493': [[366.89087409760845, -1713.6100694966622], [367.2, -1718.35, 'w505021493', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034054': [[412.30117240529984, -1646.1444704978956], [417.05, -1646.25, 'w505034054', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034055': [[416.726029595681, -1613.2445239899344], [414.95, -1617.65, 'w505034055', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034056': [[409.1583016343695, -1729.3046760767838], [410.15, -1733.95, 'w505034056', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034057': [[425.3466671392227, -1748.4216686581524], [424.25, -1743.8, 'w505034057', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034058': [[410.25255102059214, -1706.1943459351012], [415, -1706.35, 'w505034058', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034059': [[444.89817834493863, -1721.2002713103284], [440.2, -1721.9, 'w505034059', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034060': [[442, -1719.35], [442, -1714.6, 'w505034060', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034061': [[461.10962188872514, -1731.0062758357692], [459.95000000000005, -1726.4, 'w505034061', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034062': [[474.08837955703285, -1702.0701552903931], [475.15, -1706.7, 'w505034062', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034066': [[493.45208367614345, -1714.5906790021884], [498.2, -1714.45, 'w505034066', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034067': [[505.50308140535304, -1698.1490111377016], [505.6, -1693.4, 'w505034067', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034068': [[468.21628426183366, -1678.7945948773902], [472.85, -1677.75, 'w505034068', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034069': [[425.45, -1700.55], [425.45, -1695.8, 'w505034069', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505034070': [[443.8694220937836, -1682.608417807135], [448.5, -1681.55, 'w505034070', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505223860': [[432.17570450982413, -1578.2241207398233], [433.45, -1582.8000000000002, 'w505223860', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505227948': [[431.35, -1701.05], [431.35, -1705.8, 'w505227948', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505227973': [[525.2094079038271, -1652.219658934714], [520.5, -1651.6, 'w505227973', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505227974': [[496.07164182045057, -1665.131917343181], [500.7, -1666.2, 'w505227974', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505227975': [[514.6773053512368, -1724.6413945449774], [513.75, -1729.3000000000002, 'w505227975', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505227989': [[356.6852783907801, -1776.2255418559073], [361.3, -1775.1, 'w505227989', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505227990': [[338.01375608458807, -1751.1612389427012], [342.75, -1750.8000000000002, 'w505227990', 32, 3.2], 'Source-mapped relief, not surveyed'], 'w505227991': [[304.60743052795834, -1771.6155838904342], [309.35, -1771.35, 'w505227991', 32, 3.2], 'Source-mapped relief, not surveyed']}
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
with TemporaryDirectory(prefix='source-wall-1p-7-native-') as work:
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
