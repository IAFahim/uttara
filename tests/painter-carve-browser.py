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
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.error import URLError

ROOT = Path(__file__).resolve().parents[1]
BASE = '426d1150974890065e8070813ed00e2161353089'
PREFIX = 'sector3-road-frame:w24525346:11106946393:266684321:266684321:'
IDS = [PREFIX + '0:0', PREFIX + '1:0']
WIDTH, HEIGHT = 1280, 677
EDIT_CENTER = (1657.77687, 186.70)
STREET_EYE = (1643.18768, 193.12520)
FRONT = ((1653.53125, 183.64735), (1653.18774, 193.12520), (1652.84412, 202.60304))
ANCHORS = [[x, y, n] for (x, n), y in zip(FRONT, [0, 1.65, 3.2])]
VARIANTS = [('a', 'base', 'mall'), ('b', 'candidate', 'shop'), ('c', 'candidate', 'mall')]
SHA = lambda b: hashlib.sha256(b).hexdigest()


def load_browser(path):
    spec = importlib.util.spec_from_file_location('uttara_browser', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def head(path):
    return subprocess.check_output(['git', '-C', str(path), 'rev-parse', 'HEAD'], text=True).strip()


class SiteHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, mounts, **kwargs):
        self.mounts = mounts
        super().__init__(*args, **kwargs)

    def translate_path(self, path):
        p = Path(super().translate_path(path))
        parts = p.relative_to(self.directory).parts
        if parts and parts[0] in self.mounts:
            site = self.mounts[parts[0]]
            return str(site.joinpath(*parts[1:]))
        return str(p)


def session(m, server, out, label, site, brush):
    chrome, driver = m.matching_binaries()
    port = m.free_port()
    endpoint = f'http://127.0.0.1:{port}'
    with TemporaryDirectory(prefix='uttara-mall-') as profile, (out / f'{label}-driver.log').open('w') as log:
        with subprocess.Popen([str(driver), f'--port={port}', '--allowed-ips=127.0.0.1'], stdout=log, stderr=subprocess.STDOUT) as proc:
            try:
                remote = m.Browser(endpoint, '')
                def ready():
                    try:
                        return remote.request('/status').get('ready')
                    except URLError:
                        return False
                m.wait(ready, 'ChromeDriver start', 10)
                opts = {'binary': str(chrome), 'args': ['--headless=new', '--mute-audio', '--no-first-run',
                    '--disable-background-networking', '--force-device-scale-factor=1',
                    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                    '--window-size=1280,820', f'--user-data-dir={profile}']}
                s = remote.request('/session', {'capabilities': {'alwaysMatch': {'browserName': 'chrome', 'goog:chromeOptions': opts}}})
                browser = m.Browser(endpoint, '/session/' + s['sessionId'])
                try:
                    return run(m, browser, f'{server}/{site}/index.html?painter-area=sector3-road-frame&voxel-proof=1',
                               out, label, brush)
                finally:
                    browser.request('', method='DELETE')
            finally:
                proc.terminate()


def compare_pixels(b, out, first, second, polygon=None):
    imgs = [base64.b64encode((out / (name + '.png')).read_bytes()).decode() for name in (first, second)]
    result = b.request('/execute/async', {'args': [imgs, polygon], 'script': """
        const [sources,polygon,done]=arguments;
        (async()=>{
            const images=await Promise.all(sources.map(async raw=>{
                const img=new Image();img.src='data:image/png;base64,'+raw;await img.decode();return img;
            }));
            const [a,b]=images;
            if(a.width!==b.width||a.height!==b.height)throw Error('Capture size drift');
            const c=document.createElement('canvas');c.width=a.width;c.height=a.height;
            const ctx=c.getContext('2d',{willReadFrequently:true});
            const rgb=im=>{ctx.drawImage(im,0,0);return ctx.getImageData(0,0,c.width,c.height).data};
            const x=rgb(a),y=rgb(b),xz=polygon?.map(p=>p.x),yz=polygon?.map(p=>p.y),outline=new Path2D();
            if(polygon){polygon.forEach((p,i)=>outline[i?'lineTo':'moveTo'](p.x,p.y));outline.closePath()}
            let changed=0,count=0;
            for(let py=Math.max(0,Math.floor(Math.min(...(yz??[0]))));py<Math.min(c.height,Math.ceil(Math.max(...(yz??[c.height]))));py++)
            for(let px=Math.max(0,Math.floor(Math.min(...(xz??[0]))));px<Math.min(c.width,Math.ceil(Math.max(...(xz??[c.width]))));px++){
                if(polygon&&!ctx.isPointInPath(outline,px+.5,py+.5))continue;
                const i=(py*c.width+px)*4;count++;
                if(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2])changed++;
            }
            return {changed,count};
        })().then(done,e=>done({failure:String(e)}));
    """})
    assert isinstance(result, dict) and result.get('count', 0) >= 25, result
    return result


def run(m, b, url, out, label, brush):
    shots, views, pointer = {}, {}, []
    def cdp(cmd, **params):
        return b.request('/goog/cdp/execute', {'cmd': cmd, 'params': params})
    def sock():
        return b.snapshot()
    def state():
        return m.census(sock())
    def pose():
        return sock()['pose']
    def tick():
        m.stable(b)
        b.request('/execute/async', {'args': [], 'script': 'const done=arguments[0];requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))'})
    def ready():
        m.wait(lambda: b.js("return document.querySelector('#startup')?.hidden&&!!window.__voxelProof")
               and b.js('return window.__voxelProof.mapAuto()?.scope') == 'sector3-road-frame', 'Wider painter startup', 65)
    def nav(mode):
        b.click(f'[data-mode={mode}]')
        m.wait(lambda: b.js("return document.querySelector('[data-mode='+arguments[0]+']')?.getAttribute('aria-pressed')", mode) == 'true',
               f'The visible {mode} control did not switch modes')
    def panel_close():
        if b.js("return !document.querySelector('#panel').hidden"):
            b.click('#panelToggle')
    def hover_out():
        p = b.js("const r=document.querySelector('#panelToggle').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}")
        b.mouse(p, 'hover')
        tick()
        assert not sock()['preview'], 'Pointer preview still covers the scene'
    def observe():
        return b.js("""
            const p=window.__voxelProof,r=document.querySelector('#world canvas').getBoundingClientRect();
            return {pose:p.snapshot().pose,anchors:arguments[0].map(x=>p.project(x)),size:[innerWidth,innerHeight,devicePixelRatio],
                    canvas:[r.x,r.y,r.width,r.height]};
        """, ANCHORS)
    def begin_edit():
        nav('orbit')
        b.click('#reset')
        nav('edit')
        panel_close()
        mini_jump(EDIT_CENTER)
        assert abs(pose()['distance'] - 310) < .1, ('Minimap should have restored orbit distance', pose())
        for _ in range(2):
            cdp('Input.dispatchMouseEvent', type='mouseWheel', x=650, y=210, deltaX=0, deltaY=-457)
        m.wait(lambda: 85 < pose()['distance'] < 88, 'Wheel did not frame the target at 86 m', 10)
        shift_to(EDIT_CENTER, False)
        turn_to(.15, False)
        hover_out()
        assert b.js("return !document.querySelector('#painterTools').hidden")
    def begin_street():
        nav('street')
        panel_close()
        mini_jump((1648.5, 193.1252))
        assert pose()['mode'] == 'street'
        shift_to(STREET_EYE, True)
        turn_to(math.pi/2, True)
        drag(0, 28, 'left')
        hover_out()
        assert b.js("return document.querySelector('#painterTools').hidden")
    def mini_jump(point):
        pix = b.js("""
            const m=document.querySelector('#mini'),r=m.getBoundingClientRect();
            const [x,z]=arguments[0],[l,d,h,u]=arguments[1];
            const scale=Math.min(m.width/(h-l),m.height/(u-d))*.95;
            const px=r.x+(m.width/2+(x-(l+h)/2)*scale)*r.width/m.width;
            const py=r.y+(m.height/2-(z-(d+u)/2)*scale)*r.height/m.height;
            return {x:px,y:py};
        """, list(point), tiles['bounds'])
        assert b.js("return document.elementFromPoint(arguments[0],arguments[1])?.id==='mini'", pix['x'], pix['y']), pix
        b.mouse(pix, 'click', 'left')
        tick()
    def drag(dx, dy, button):
        if not dx and not dy:
            return
        assert abs(dx) <= 405 and abs(dy) <= 395, (dx, dy)
        x = 160 if dx >= 0 else 1100
        y = 175 if dy >= 0 else 405
        assert b.js("return document.elementFromPoint(arguments[0],arguments[1])===document.querySelector('#world canvas')", x, y), (x,y)
        flag = 4 if button == 'middle' else 1
        for typ, px, py, key, buttons, clicks in [
            ('mouseMoved', x, y, 'none', 0, 0),
            ('mousePressed', x, y, button, flag, 1),
            ('mouseMoved', x+dx, y+dy, 'none', flag, 0),
            ('mouseReleased', x+dx, y+dy, button, 0, 1),
        ]:
            cdp('Input.dispatchMouseEvent', type=typ, x=px, y=py, button=key, buttons=buttons, clickCount=clicks)
        tick()
    def shift_to(center, street):
        for _ in range(12):
            p = pose()
            x, n = center[0]-p['x'], center[1]-p['north']
            if math.hypot(x,n) <= .10:
                return
            h = math.radians(p['heading'])
            a = .04 if street else p['distance']*.00135
            dx = round(-(math.cos(h)*x-math.sin(h)*n)/a)
            dy = round((math.sin(h)*x+math.cos(h)*n)/a)
            drag(max(-300,min(300,dx)), max(-300,min(300,dy)), 'middle')
        raise AssertionError(('Could not reach fixed camera via canvas drag', center, pose()))
    def turn_to(angle, street):
        for _ in range(4):
            now = math.radians(pose()['heading'])
            delta = (angle-now+math.pi)%(2*math.pi)-math.pi
            if abs(delta)<=.003:
                return
            drag(max(-360,min(360,round(delta/(.0055 if street else -.0055)))), 0, 'left')
        raise AssertionError(('Could not orient camera via canvas drag', angle, pose()))
    def point(world):
        return b.js("return window.__voxelProof.project(arguments[0])", world)
    def pick_lot(id_):
        return b.js("""
            const p=window.__voxelProof,c=p.snapshot().cells.find(v=>v.id===arguments[0]),dom=document.querySelector('#world canvas');
            if(!c)return null;
            const [a,b]=c.centroid;
            for(const t of [0,.35,.65,.82])for(const [x,z] of c.corners){
                const q=p.project([a+(x-a)*t,.20,b+(z-b)*t]);
                if(!q||document.elementFromPoint(q.x,q.y)!==dom)continue;
                const hit=p.pick(q.x,q.y);
                if(hit?.face==='ground'&&hit.cellId===c.id&&hit.level===0)return q;
            }
            return null;
        """, id_)
    def targeted(id_, face, level):
        return b.js("""
            const [id,face,level]=arguments,p=window.__voxelProof,c=p.snapshot().cells.find(v=>v.id===id),dom=document.querySelector('#world canvas');
            const points=c.corners.flatMap(([x,z])=>[.2+3.2*level,.2+3.2*(level+1)].map(y=>p.project([x,y,z])));
            if(points.some(v=>!v))return null;
            for(let y=Math.floor(Math.min(...points.map(q=>q.y)))-2;y<=Math.ceil(Math.max(...points.map(q=>q.y)))+2;y+=2)
            for(let x=Math.floor(Math.min(...points.map(q=>q.x)))-2;x<=Math.ceil(Math.max(...points.map(q=>q.x)))+2;x+=2){
              if(document.elementFromPoint(x,y)!==dom)continue;
              const hit=p.pick(x,y);
              if(hit?.face===face&&hit.cellId===id&&hit.level===level)return {x,y,hit};
            }
            return null;
        """,id_,face,level)
    def trusted(pix,button):
        assert pix
        b.js("""
            const dom=document.querySelector('#world canvas');window.uttaraCarveWitness=null;
            dom.addEventListener('pointerdown',e=>{
                window.uttaraCarveWitness={trusted:e.isTrusted,button:e.button,hit:window.__voxelProof.pick(e.clientX,e.clientY),target:e.target===dom};
            },{capture:true,once:true});
        """)
        b.mouse(pix,'click',button)
        event=b.js('return window.uttaraCarveWitness')
        assert event and event['trusted'] and event['target'] and event['button']==(2 if button=='right' else 0),event
        pointer.append(event)
        tick()
    def state_hash(rows):
        return SHA(json.dumps(sorted((c,l,k) for (c,l),k in rows.items()),separators=(',',':')).encode())
    def persist():
        raw = b.js("return localStorage.getItem('uttara-painter-sector3-road-frame-v1-ground-v2')")
        assert isinstance(raw, str), 'The exact wider Painter draft must be persisted before measurement'
        stored = json.loads(raw)
        saved = {(x['cellId'],x['level']):x['swatch'] for x in stored['voxels']}
        assert saved == state(), 'Persisted wider draft does not match rendered census'
        return raw
    def status():
        return b.js("return document.querySelector('#painterStatus').textContent")
    def snap(stage):
        name=label+'-'+stage
        raw=base64.b64decode(cdp('Page.captureScreenshot',format='png',fromSurface=True)['data'], validate=True)
        assert raw.startswith(b'\x89PNG\r\n\x1a\n') and len(raw)>4000
        (out/(name+'.png')).write_bytes(raw)
        shots[stage]=SHA(raw)
    def count_unchanged(before,storage,uploads):
        assert state()==before and persist()==storage and sock()['buildingUploads']==uploads,(status(),len(state()),uploads,sock()['buildingUploads'])

    cdp('Emulation.setDeviceMetricsOverride',width=WIDTH,height=HEIGHT,deviceScaleFactor=1,mobile=False)
    cdp('Emulation.setEmulatedMedia',features=[{'name':'prefers-reduced-motion','value':'reduce'}])
    b.request('/url', {'url':url})
    ready()
    tiles=b.request('/execute/async', {'args': [], 'script': """
        const done=arguments[0];fetch('./data/world.json').then(r=>r.json()).then(w=>done({bounds:w.bounds,roads:w.roads.length}),e=>done({failure:String(e)}));
    """})
    assert tiles['roads']>7000
    blank=state()
    assert len(blank)==508 and len(sock()['cells'])==389 and not any(c in IDS for c,l in blank)
    begin_edit()
    protected=point([1648,0,193])
    assert protected and b.pick(protected) is None
    b.mouse(protected,'click','left')
    assert state()==blank
    A,B=IDS
    b.click('[data-painter-brush=residence]')
    trusted(pick_lot(A),'left')
    lone={**blank,(A,0):'residence'}
    assert state()==lone
    if label=='candidate':
        trusted(targeted(A,'top',0),'right')
        assert state()==blank and status().startswith('Removed')
        b.click('#painterUndo')
        tick()
        assert state()==lone
    trusted(targeted(A,'top',0),'left')
    stack={**lone,(A,1):'residence'}
    assert state()==stack
    snap('stack')
    side=targeted(A,'side',0)
    assert side and b.pick(side)['level']==0,(side,pose())
    storage=persist()
    uploads=sock()['buildingUploads']
    trusted(side,'right')
    blocked=status()
    snap('first-erase')
    if label=='base':
        assert state()=={**blank,(A,1):'residence'},('base unexpectedly prevented the regression',status())
        assert persist()!=storage, 'Stock erase must change saved draft bytes'
        assert sock()['buildingUploads']>uploads, ('Stock erase did not rebuild the displayed mesh',uploads,sock()['buildingUploads'])
    else:
        error="Can't erase: another floor would lose its support"
        assert blocked.startswith(error),blocked
        count_unchanged(stack,storage,uploads)
        b.mouse(side,'hover')
        assert b.js("return document.activeElement===document.querySelector('#world canvas')")
        b.request('/actions', {'actions':[{'type':'key','id':'carve-alt','actions':[{'type':'keyDown','value':'\ue00a'}]}]})
        assert b.js("return document.querySelector('#painterTools').dataset.previewAction")=='blocked'
        b.request('/actions', {'actions':[{'type':'key','id':'carve-alt','actions':[{'type':'keyUp','value':'\ue00a'}]}]})
        b.request('/actions', {'actions':[{'type':'key','id':'carve-delete','actions':[
            {'type':'keyDown','value':'\ue017'},{'type':'keyUp','value':'\ue017'}]}]})
        assert status().startswith(error)
        count_unchanged(stack,storage,uploads)
        roof=targeted(A,'top',1)
        for phase,p,button,buttons in [('mouseMoved',side,'none',0),('mousePressed',side,'right',2),
                                       ('mouseMoved',roof,'none',2),('mouseReleased',roof,'right',0)]:
            cdp('Input.dispatchMouseEvent',type=phase,x=p['x'],y=p['y'],button=button,buttons=buttons,clickCount=0 if phase=='mouseMoved' else 1)
        tick()
        assert status().startswith(error)
        count_unchanged(stack,storage,uploads)
        trusted(pick_lot(B),'left')
        trusted(targeted(B,'top',0),'left')
        joined={**stack,(B,0):'residence',(B,1):'residence'}
        assert state()==joined
        snap('supported-before')
        trusted(targeted(A,'side',0),'right')
        carved=joined.copy()
        del carved[(A,0)]
        assert state()==carved and status().startswith('Removed; span stays connected'),status()
        save=persist()
        snap('supported-after')
        b.click('#painterUndo')
        tick()
        assert state()==joined
        b.click('#painterRedo')
        tick()
        assert state()==carved and persist()==save
        b.request('/refresh', {})
        ready()
        assert state()==carved and persist()==save
        views['supported']={'before':state_hash(joined),'after':state_hash(carved),'removed':[[A,0]],
                            'undoRedoReload':True,'blockedDraftAndMeshUntouched':True,
                            'blockedKeyboard':True,'blockedRightDragReleaseOnRemovableRoof':True}
    return {'before':state_hash(stack),'firstEraseStatus':blocked,'pointer':pointer,'shots':shots,**views}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('output',type=Path)
    p.add_argument('baseline',type=Path)
    args=p.parse_args()
    candidate=ROOT
    baseline=args.baseline.resolve()
    assert head(baseline)==BASE,'Wrong exact live baseline'
    assert (baseline/'site/data/world.json').read_bytes()==(candidate/'site/data/world.json').read_bytes()
    out=args.output
    out.mkdir(parents=True,exist_ok=True)
    sys.path.insert(0,str(candidate/'tests/kit-browser'))
    module=load_browser(candidate/'tests/painter-voxel-browser.py')
    mounts={'base':baseline/'site','candidate':candidate/'site'}
    with ThreadingHTTPServer(('127.0.0.1',0),partial(SiteHandler,directory=str(ROOT),mounts=mounts)) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        origin=f'http://127.0.0.1:{http.server_port}'
        summary={}
        for label in ('base','candidate'):
            result=session(module,origin,out,label,label,'residence')
            (out/(label+'.json')).write_text(json.dumps(result,indent=2)+'\n')
            summary[label]=result
            print(label,result['firstEraseStatus'],result.get('supported'),flush=True)
        (out/'desktop-carve-receipt.json').write_text(json.dumps({'baseline':BASE,'candidate':head(candidate),'cases':summary},indent=2)+'\n')
