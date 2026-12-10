import argparse
import base64
import hashlib
import importlib.util
import json
import math
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.error import URLError

ROOT = Path(__file__).resolve().parents[1]
BASE = '426d1150974890065e8070813ed00e2161353089'
PREFIX = 'sector3:3570919436:266683337:266683486:3789469388:'
A, B = PREFIX+'4:2', PREFIX+'3:2'
EDGE = 0


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, mounts, **kwargs):
        self.mounts = mounts
        super().__init__(*args, **kwargs)

    def translate_path(self, url):
        p = Path(super().translate_path(url)).relative_to(self.directory).parts
        return str(self.mounts[p[0]].joinpath(*p[1:])) if p and p[0] in self.mounts else str(Path(self.directory).joinpath(*p))


def checkout(folder):
    return subprocess.check_output(['git','-C',str(folder),'rev-parse','HEAD'],text=True).strip()


def load_browser():
    spec = importlib.util.spec_from_file_location('uttara_browser', ROOT/'tests/painter-voxel-browser.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def profile(m, server, chrome, driver, output, name, route, touch):
    port = m.free_port()
    endpoint = f'http://127.0.0.1:{port}'
    with TemporaryDirectory(prefix='uttara-touch-side-') as folder, (output/f'{name}-driver.log').open('w') as log:
        with subprocess.Popen([str(driver),f'--port={port}','--allowed-ips=127.0.0.1'],stdout=log,stderr=subprocess.STDOUT) as proc:
            try:
                remote=m.Browser(endpoint,'')
                def ready():
                    try:
                        return remote.request('/status').get('ready')
                    except URLError:
                        return False
                m.wait(ready,'ChromeDriver start',10)
                params={'binary':str(chrome),'args':['--headless=new','--mute-audio','--no-first-run',
                    '--disable-background-networking','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
                    '--window-size=1280,820',f'--user-data-dir={folder}']}
                sid=remote.request('/session',{'capabilities':{'alwaysMatch':{'browserName':'chrome','goog:chromeOptions':params}}})
                browser=m.Browser(endpoint,'/session/'+sid['sessionId'])
                try:
                    return run(m,browser,f'{server}/{route}/index.html?voxel-proof=1',output,name,touch)
                finally:
                    browser.request('',method='DELETE')
            finally:
                proc.terminate()


def run(m,b,url,output,name,touch):
    w,h,dpr=(390,844,2) if touch else (1280,677,1)
    events, hashes={},{}
    def cdp(command,**params):
        return b.request('/goog/cdp/execute',{'cmd':command,'params':params})
    def state():
        return m.census(b.snapshot())
    def wait_frame():
        m.stable(b)
        b.request('/execute/async',{'script':'const done=arguments[0];requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))','args':[]})
    def shot(label):
        raw=base64.b64decode(cdp('Page.captureScreenshot',format='png',fromSurface=True)['data'],validate=True)
        assert raw.startswith(b'\x89PNG\r\n\x1a\n') and len(raw)>4000
        (output/f'{name}-{label}.png').write_bytes(raw)
        hashes[label]=hashlib.sha256(raw).hexdigest()
    def tap(p, between=None):
        if not touch:
            b.mouse(p,'click','left')
            return
        cdp('Input.dispatchTouchEvent',type='touchStart',touchPoints=[{'x':p['x'],'y':p['y'],'id':1}])
        try:
            if between:
                between()
        finally:
            cdp('Input.dispatchTouchEvent',type='touchEnd',touchPoints=[])
    def button(selector):
        if not touch:
            b.click(selector)
            return
        point=b.js("""
            const d=document.querySelector(arguments[0]),r=d.getBoundingClientRect();
            const x=r.x+r.width/2,y=r.y+r.height/2;
            return !d.disabled&&document.elementFromPoint(x,y)?.closest('button')===d?{x,y}:null;
        """,selector)
        assert point, ('Actual touch control is covered or disabled',selector)
        tap(point)
    def witness():
        return b.js("""
            const c=document.querySelector('#world canvas'),p=window.__voxelProof;window.uttaraSideTaps=[];
            for(const type of ['pointerdown','pointerup'])c.addEventListener(type,e=>{
              window.uttaraSideTaps.push({type:e.type,button:e.button,kind:e.pointerType,trusted:e.isTrusted,
                point:[e.clientX,e.clientY],hit:p.pick(e.clientX,e.clientY)});
            },{capture:true,once:true});
        """)
    def find(id_,face,edge=None,level=0):
        return b.js("""
            const [id,face,edge,level]=arguments,p=window.__voxelProof,s=p.snapshot(),c=s.cells.find(v=>v.id===id),dom=document.querySelector('#world canvas');
            if(!c)return null;
            const check=(x,y)=>{
                if(document.elementFromPoint(x,y)!==dom)return null;
                const h=p.pick(x,y);
                return h?.cellId===id&&h.face===face&&h.level===level&&(edge===null||h.edge===edge)?h:null;
            };
            if(face==='ground'){
                const [a,b]=c.centroid;
                for(const t of [0,.35,.65,.82])for(const [x,z] of c.corners){
                    const q=p.project([a+(x-a)*t,.20,b+(z-b)*t]);
                    if(q&&check(q.x,q.y))return {x:q.x,y:q.y};
                }
                return null;
            }
            const points=edge===null?c.corners:[c.corners[edge],c.corners[(edge+1)%4]];
            const box=points.flatMap(([x,n])=>[.2+3.2*level,3.4+3.2*level].map(y=>p.project([x,y,n]))).filter(Boolean);
            if(!box.length)return null;
            const l=Math.max(0,Math.floor(Math.min(...box.map(v=>v.x))-6)),r=Math.min(innerWidth-1,Math.ceil(Math.max(...box.map(v=>v.x))+6));
            const t=Math.max(0,Math.floor(Math.min(...box.map(v=>v.y))-6)),b=Math.min(innerHeight-1,Math.ceil(Math.max(...box.map(v=>v.y))+6));
            let best=null,count=0;
            for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
                const hit=check(x,y);if(!hit)continue;count++;
                let radius=0;
                while(radius<14){
                    const d=radius+1;
                    if(![0,1,2,3,4,5,6,7].every(k=>check(x+d*Math.cos(k*Math.PI/4),y+d*Math.sin(k*Math.PI/4))))break;
                    radius++;
                }
                if(!best||radius>best.radius)best={x,y,radius,hit};
            }
            return best?{...best,sidePixelCount:count}:null;
        """,id_,face,edge,level)
    def seam_points():
        return b.js("""
            const [a,b,id]=arguments,p=window.__voxelProof,c=p.snapshot().cells.find(v=>v.id===a),
                  dom=document.querySelector('#world canvas');
            const box=[c.corners[id],c.corners[(id+1)%4]].flatMap(([x,n])=>[.2,3.4].map(y=>p.project([x,y,n])));
            const check=(x,y)=>document.elementFromPoint(x,y)===dom?p.pick(x,y):null;
            const floor=(n)=>Math.floor(n)-5,ceil=(n)=>Math.ceil(n)+5;
            for(let y=floor(Math.min(...box.map(v=>v.y)));y<=ceil(Math.max(...box.map(v=>v.y)));y++)
            for(let x=floor(Math.min(...box.map(v=>v.x)));x<=ceil(Math.max(...box.map(v=>v.x)));x++){
                const wall=check(x,y);
                if(!wall||wall.cellId!==a||wall.face!=='side'||wall.edge!==id||wall.neighborId!==b||wall.level!==0)continue;
                for(const [dx,dy] of [[0,-3],[0,-4],[-2,-2],[2,-2],[-2,-3],[2,-3],[-3,-2],[3,-2]]){
                    const roof=check(x+dx,y+dy);
                    if(roof?.cellId===a&&roof.face==='top'&&roof.level===0)return {start:{x,y},end:{x:x+dx,y:y+dy},wall,roof};
                }
            }
            return null;
        """,A,B,EDGE)
    def drift_regression(before,expected):
        pair=seam_points()
        assert pair, 'No real shared-wall to same-column rooftop seam within 4 CSS pixels'
        wall={'cellId':B,'level':0}
        roof={'cellId':A,'level':1}
        def touch_event(kind,p):
            cdp('Input.dispatchTouchEvent',type=kind,touchPoints=[{'x':p['x'],'y':p['y'],'id':1}])
        witness()
        touch_event('touchStart',pair['start'])
        try:
            first=b.snapshot()['preview']
            assert first and first['target']==wall and state()==before, ('The touch never expressed wall intent',first)
            touch_event('touchMove',pair['end'])
            held=b.snapshot()['preview']
            target=roof if name=='base-touch' else wall
            # Android may filter this tiny CDP move from PointerEvent delivery even though pointerup carries its final point.
            # Always make the actual released edit decisive; independently reject a conflicting preview if one changed.
            assert held and held['target'] in ([wall,roof] if name=='base-touch' else [wall]) and state()==before, held
        finally:
            cdp('Input.dispatchTouchEvent',type='touchEnd',touchPoints=[])
        m.wait(lambda:state()==expected,('Subthreshold wall gesture committed the wrong target',pair,target))
        got=b.js('return window.uttaraSideTaps')
        assert [x['type'] for x in got]==['pointerdown','pointerup'] and all(x['trusted'] and x['kind']=='touch' for x in got)
        start,end=got
        actual_delta=math.hypot(*(x-y for x,y in zip(start['point'],end['point'])))
        assert 0 < actual_delta <5 and start['hit']['face']=='side' and start['hit']['cellId']==A and start['hit']['edge']==EDGE, (pair,got)
        assert end['hit']['face']=='top' and end['hit']['cellId']==A and end['hit']['level']==0, (pair,got)
        wait_frame()
        shot('06-wall-to-roof-drift')
        events['wallToRoofDrift']={'intentAtPress':first['target'],'targetAfterDrift':held['target'],
            'pointerTravelCSS':actual_delta,'observedCommit':target,'pointer':got}
    def act(tag,p,id_,face,edge,before,after,dest,remove=False,level=0,target_level=0):
        assert p and state()==before, (tag,p)
        held=None
        def during():
            nonlocal held
            assert state()==before, 'Touch must not commit a placement on start'
            v=b.snapshot()['preview']
            assert v and v['hit']['cellId']==id_ and v['hit']['face']==face and v['remove']==remove, (tag,v)
            assert (v['target']['cellId'],v['target']['level'])==(dest,target_level), ('Wrong touch preview target',tag,v)
            held={'hit':v['hit'],'target':v['target'],'remove':v['remove']}
        witness()
        tap(p,during if touch else None)
        m.wait(lambda:state()==after,('Wrong census after real event',tag))
        got=b.js('return window.uttaraSideTaps')
        assert [g['type'] for g in got]==['pointerdown','pointerup']
        assert all(g['trusted'] and g['kind']==('touch' if touch else 'mouse') for g in got), (tag,got)
        assert all(g['hit'] and g['hit']['cellId']==id_ and g['hit']['face']==face and g['hit']['level']==0
                   and (edge is None or g['hit'].get('edge')==edge) for g in (got if touch else got[:1])), (tag,got)
        wait_frame()
        if touch:
            assert not b.snapshot()['preview'], 'Touch release should not leave a stale ghost'
        shot(tag)
        events[tag]={'aim':p,'pointer':got,'previewOnTouchStart':held,'dest':dest,'destLevel':target_level,'startingCount':len(before),'finalCount':len(after)}
    cdp('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=dpr,mobile=touch,
        screenOrientation={'type':'portraitPrimary' if touch else 'landscapePrimary','angle':0})
    cdp('Emulation.setTouchEmulationEnabled',enabled=touch,maxTouchPoints=5 if touch else 1)
    b.request('/url',{'url':url})
    m.wait(lambda:b.js("return document.querySelector('#startup')?.hidden&&!!window.__voxelProof"),'Starter Painter startup',60)
    assert b.js("return [innerWidth,innerHeight,devicePixelRatio,matchMedia('(pointer: coarse)').matches]")==[w,h,dpr,touch]
    button('[data-mode=edit]')
    m.wait(lambda:b.js("return document.querySelector('[data-mode=edit]').getAttribute('aria-pressed')==='true'"),'Edit not activated')
    wait_frame()
    initial=b.snapshot()
    assert len(initial['cells'])==72 and len(initial['voxels'])==205 and b.js('return window.__voxelProof.mapAuto()') is None
    blank=state()
    a,both={**blank,(A,0):'residence'},{**blank,(A,0):'residence',(B,0):'residence'}
    assert (A,0) not in blank and (B,0) not in blank
    projection=b.js("""
        const p=window.__voxelProof,c=p.snapshot().cells.find(v=>v.id===arguments[0]);
        const r=document.querySelector('#painterTools').getBoundingClientRect(),hint=document.querySelector('#tip'),
              help=document.querySelector('#painterHelp'),canvas=document.querySelector('#world canvas'),q=canvas.getBoundingClientRect();
        return {corners:c.corners.flatMap(([x,z])=>[0,.2,3.4].map(y=>p.project([x,y,z]))),
            controls:[r.x,r.y,r.width,r.height],hint:hint.textContent,helpVisible:help.getBoundingClientRect().height>0,
            canvas:[q.x,q.y,q.width,q.height],pointer:matchMedia('(pointer: coarse)').matches};
    """,A)
    shot('00-empty')
    act('01-ground',find(A,'ground'),A,'ground',None,blank,a,A)
    side=find(A,'side',EDGE)
    assert side and side['hit'].get('neighborId')==B, ('No hit on the exposed shared wall; ground/top cannot substitute',side)
    act('02-grow-side',side,A,'side',EDGE,a,both,B)
    button('#painterErase')
    assert b.js("return document.querySelector('#painterErase').getAttribute('aria-pressed')==='true'")
    act('03-erase-added-wall',find(B,'side'),B,'side',None,both,a,B,True)
    act('04-erase-first-block',find(A,'top'),A,'top',None,a,blank,A,True)
    assert b.snapshot()['cells']==initial['cells'] and state()==blank
    if touch:
        button('[data-painter-brush=residence]')
        act('05-rebuild-for-drift',find(A,'ground'),A,'ground',None,blank,a,A)
        drift_regression(a,{**a,(A,1):'residence'} if name=='base-touch' else both)
        if name=='candidate-touch':
            stacked={**both,(B,1):'residence'}
            opening={k:v for k,v in stacked.items() if k!=(B,0)}
            act('07-stack-grown-neighbor',find(B,'top'),B,'top',None,both,stacked,B,target_level=1)
            button('#painterErase')
            act('08-carve-supported-opening',find(B,'side'),B,'side',None,stacked,opening,B,True)
            text=b.js("return document.querySelector('#painterStatus').textContent")
            assert text.startswith('Removed; span stays connected'), text
            events['supportedOpening']={'status':text,'rowRemoved':[B,0],'rowRetained':[B,1],
                    'rightNeighborRetained':[A,0]}
            button('#painterUndo')
            m.wait(lambda:state()==stacked,'Undo failed to restore precisely the lower support row')
            button('#painterRedo')
            m.wait(lambda:state()==opening,'Redo failed to restore precisely the supported opening')
            button('#painterUndo')
            m.wait(lambda:state()==stacked,'Second undo failed to restore precisely the lower support row')
            button('#painterUndo')
            m.wait(lambda:state()==both,'Stack must be one undo action')
        button('#painterUndo')
        m.wait(lambda:state()==a,'The drift made more than one undo record')
        button('#painterUndo')
        m.wait(lambda:state()==blank,'Restoring the stock portrait seed failed')
        assert b.snapshot()['cells']==initial['cells']
    if touch and name=='candidate-touch':
        button('#painterNextBlock')
        wait_frame()
        east=b.snapshot()['pose']
        assert east['x']-initial['pose']['x']>55 and state()==blank, ('Next block did not switch to the other starter block',east)
        shot('09-next-block')
        events['nextBlock']={'camera':east}
    return {'touch':touch,'desktopOrAndroidCSSSize':[w,h,dpr],'pose':initial['pose'],'projection':projection,
            'events':events,'sha256':hashes,'sideAimRadiusCSS':side['radius'],'cellsPreservedExactly':True,'restoredPieceCount':len(blank)}


def main():
    args=argparse.ArgumentParser()
    args.add_argument('output',type=Path)
    args.add_argument('baseline',type=Path)
    args=args.parse_args()
    assert checkout(args.baseline)==BASE, 'Wrong exact published baseline'
    candidate=checkout(ROOT)
    mount={'base':args.baseline.resolve()/'site','candidate':ROOT/'site'}
    data=('data/world.json','painter-grid.js','painter-voxel-mesh.js','painter-voxel-pick.js','renderer.js')
    hashes={p:hashlib.sha256((mount['base']/p).read_bytes()).hexdigest() for p in data}
    assert all(hashlib.sha256((mount['candidate']/p).read_bytes()).hexdigest()==v for p,v in hashes.items()), 'Map/renderer source files changed outside the integrated touch/carve scope'
    args.output.mkdir(parents=True,exist_ok=True)
    m=load_browser()
    chrome,driver=m.matching_binaries()
    handler=partial(Handler,directory=str(ROOT),mounts=mount)
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        try:
            root=f'http://127.0.0.1:{http.server_port}'
            records={}
            for site in ('base','candidate'):
                for phone in (False,True):
                    name=site+('-touch' if phone else '-desktop')
                    records[name]=profile(m,root,chrome,driver,args.output,name,site,phone)
                    (args.output/f'{name}-receipt.json').write_text(json.dumps(records[name],indent=2)+'\n')
        finally:
            http.shutdown()
    old,new=records['base-desktop'],records['candidate-desktop']
    assert old['pose']==new['pose'] and old['projection']==new['projection'] and old['sha256']['00-empty']==new['sha256']['00-empty'], 'Desktop camera/default frame drift'
    old,new=records['base-touch'],records['candidate-touch']
    (args.output/'touch-side-receipt.json').write_text(json.dumps({'base':BASE,'head':candidate,'sameFiles':hashes,'records':records},indent=2)+'\n')
    assert old['sideAimRadiusCSS']<=2, ('The exact live build did not reproduce the tiny touch target',old['sideAimRadiusCSS'])
    assert new['sideAimRadiusCSS']>=7, ('Portrait still lacks a practical wall hit, even if a perfect tap succeeds',new['sideAimRadiusCSS'])
    assert 'Tap wall' in new['projection']['hint'], 'Mobile help did not expose wall growth and Erase'


if __name__=='__main__':
    main()
