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
        nav('orbit')
        b.click('#reset')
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
    def trusted_ground(id_, expected):
        b.click(f'[data-painter-brush={brush}]')
        assert b.js("return document.querySelector('[data-painter-brush='+arguments[0]+']').getAttribute('aria-pressed')", brush) == 'true'
        pix = pick_lot(id_)
        assert pix, ('No trusted ground target for the exact real lot', id_)
        assert b.pick(pix)['cellId'] == id_ and b.pick(pix)['face'] == 'ground'
        b.js("""
            const dom=document.querySelector('#world canvas');window.uttaraMallWitness=null;
            dom.addEventListener('pointerdown',e=>{
                const hit=window.__voxelProof.pick(e.clientX,e.clientY);
                window.uttaraMallWitness={trusted:e.isTrusted,button:e.button,hit,target:e.target===dom};
            },{capture:true,once:true});
        """)
        b.mouse(pix, 'click', 'left')
        m.wait(lambda: state()==expected, ('The trusted click did not yield the exact expected census', id_))
        witness=b.js('return window.uttaraMallWitness')
        assert witness and witness['trusted'] and witness['button']==0 and witness['target'] and witness['hit']['cellId']==id_, witness
        pointer.append(witness)
        tick()
    def crop_box(mode):
        rr = [point([x,y,n]) for x,n in FRONT for y in [0,3.3]]
        if mode == 'edit':
            rr += [point([x,y,n]) for c in cells for x,n in c['corners'] for y in [0,3.3]]
        assert all(p and p['depth']>0 for p in rr)
        x = math.floor(min(p['x'] for p in rr)) - 7
        y = math.floor(min(p['y'] for p in rr)) - 7
        right = math.ceil(max(p['x'] for p in rr)) + 7
        bottom = math.ceil(max(p['y'] for p in rr)) + 7
        assert 5 < x < right < WIDTH-5 and 73 < y < bottom < HEIGHT-40, (mode,x,y,right,bottom,rr)
        skip = b.js("""
            const ui=[...document.querySelectorAll('.identity,.modes,.navtray,#panel,#painterTools,#selection,footer,#tip')];
            const [l,t,r,b]=arguments[0];
            return ui.filter(k=>{const z=k.getBoundingClientRect();return z.width&&z.height&&z.left<r&&z.right>l&&z.top<b&&z.bottom>t}).map(k=>k.id||k.className);
        """, [x,y,right,bottom])
        assert not skip, ('A label or UI would intrude in the no-label crop', mode, skip)
        return [x,y,right-x,bottom-y]
    def first_front():
        c = cells[0]
        a,z = c['corners'][3],c['corners'][0]
        # Interior strips exclude border sharing, second-lot overlap, and edits outside this frontage.
        return [point([a[0]+(z[0]-a[0])*t+.085,y,a[1]+(z[1]-a[1])*t])
                for t,y in [(0.04,.55),(.96,.55),(.96,2.75),(.04,2.75)]]
    def capture(mode, phase):
        hover_out()
        # Status text is never used in the image witness. Crops are taken unscaled from real compositor pages.
        current = observe()
        box = crop_box(mode)
        if mode not in views:
            views[mode] = {'camera':current, 'crop':box}
            if mode == 'street':
                views[mode]['firstFront'] = first_front()
        else:
            assert views[mode]['camera']==current and views[mode]['crop']==box, (mode,phase,'pose/crop drift',current,views[mode])
        raw = base64.b64decode(cdp('Page.captureScreenshot',format='png',fromSurface=True)['data'], validate=True)
        assert raw.startswith(b'\x89PNG\r\n\x1a\n') and len(raw)>4000
        name = f'{label}-{mode}-{phase}'
        (out / (name+'.png')).write_bytes(raw)
        shots[name] = SHA(raw)
        clip = b.request('/execute/async', {'args': [base64.b64encode(raw).decode(),box], 'script': """
            const [raw,[x,y,w,h],done]=arguments;
            (async()=>{
                const img=new Image();img.src='data:image/png;base64,'+raw;await img.decode();
                if(img.width!==innerWidth||img.height!==innerHeight)throw Error('Capture size mismatch');
                const c=document.createElement('canvas');c.width=w;c.height=h;
                c.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h);
                return c.toDataURL('image/png').split(',')[1];
            })().then(done,e=>done({failure:String(e)}));
        """})
        assert isinstance(clip,str), clip
        clipped=base64.b64decode(clip,validate=True)
        (out / (name+'-unlabelled.png')).write_bytes(clipped)
        shots[name+'-unlabelled']=SHA(clipped)
        return name
    def snapshot_origin():
        rows=[[c,l,k] for (c,l),k in sorted(state().items())]
        return SHA(json.dumps(rows,separators=(',',':')).encode())

    cdp('Emulation.setDeviceMetricsOverride',width=WIDTH,height=HEIGHT,deviceScaleFactor=1,mobile=False)
    cdp('Emulation.setEmulatedMedia',features=[{'name':'prefers-reduced-motion','value':'reduce'}])
    b.request('/url', {'url':url})
    ready()
    assert b.js("return matchMedia('(prefers-reduced-motion: reduce)').matches")
    tiles=b.request('/execute/async', {'args': [], 'script': """
        const done=arguments[0];
        fetch('./data/world.json').then(r=>r.json()).then(w=>done({bounds:w.bounds,roads:w.roads.length,
            water:w.water?.length??null,buildings:w.buildings.length}),e=>done({failure:String(e)}));
    """})
    assert len(tiles['bounds'])==4 and tiles['roads']>7000, tiles
    initial=sock()
    cells=[next(c for c in initial['cells'] if c['id']==id_) for id_ in IDS]
    assert len(initial['cells'])==389 and b.js('return window.__voxelProof.mapAuto().replaced')==102
    assert all(3 in c['frontEdges'] and not c.get('mappedId') for c in cells)
    assert len(set(cells[0]['cornerIds'])&set(cells[1]['cornerIds']))==2
    blank=state()
    assert len(blank)==508 and not any(c in IDS for c,l in blank), 'exact lots must start vacant with the unchanged wider seed'
    census0=snapshot_origin()
    one={**blank,(IDS[0],0):brush}
    both={**one,(IDS[1],0):brush}
    edit_frames={}
    street_frames={}

    begin_edit()
    # Real attempt to paint a known asphalt point, not a change to data.
    b.click(f'[data-painter-brush={brush}]')
    protected=point([1648.0,0,193.0])
    assert protected and b.js("return document.elementFromPoint(arguments[0],arguments[1])===document.querySelector('#world canvas')",protected['x'],protected['y'])
    assert b.pick(protected) is None, protected
    b.mouse(protected, 'click', 'left')
    assert state()==blank
    edit_frames['empty']=capture('edit','empty')
    trusted_ground(IDS[0],one)
    edit_frames['one']=capture('edit','one')
    begin_street()
    street_frames['one']=capture('street','one')
    begin_edit()
    trusted_ground(IDS[1],both)
    edit_frames['two']=capture('edit','two')
    begin_street()
    street_frames['two']=capture('street','two')
    changed=compare_pixels(b,out,street_frames['one'],street_frames['two'],views['street']['firstFront'])
    if label=='c':
        assert changed['changed']>=max(20,changed['count']*.005), ('second Mall left the first lot frontage visually unchanged',changed)
    begin_edit()
    b.click('#painterUndo')
    m.wait(lambda:state()==one,'Undo must remove just the second lot')
    replay=capture('edit','undo')
    assert shots[replay+'-unlabelled']==shots[edit_frames['one']+'-unlabelled'], 'Undo did not restore exact scene pixels'
    b.click('#painterRedo')
    m.wait(lambda:state()==both,'Redo must restore just the second lot')
    replay=capture('edit','redo')
    assert shots[replay+'-unlabelled']==shots[edit_frames['two']+'-unlabelled'], 'Redo did not restore exact scene pixels'
    b.request('/refresh',{})
    ready()
    m.wait(lambda:state()==both,'Reload failed to restore the exact draft')
    begin_edit()
    replay=capture('edit','reload')
    assert shots[replay+'-unlabelled']==shots[edit_frames['two']+'-unlabelled'], 'Reload changed exact scene pixels'
    assert sock()['cells']==initial['cells'] and all(state().get(k)==v for k,v in blank.items())
    return {'brush':brush,'initialCensus':census0,'gridSha256':SHA(json.dumps(initial['cells'],sort_keys=True).encode()),
            'map':tiles,'pointer':pointer,'protectedAsphalt':protected,'views':views,'shots':shots,
            'secondClickFirstFrontPixels':changed,'untouchedDraftFloors':len(blank),
            'savedCensus':snapshot_origin(),'undoRedoReloadPixelExact':True}


def main():
    p=argparse.ArgumentParser()
    p.add_argument('output',type=Path)
    p.add_argument('baseline',type=Path)
    p.add_argument('--case',choices=['a','b','c'])
    args=p.parse_args()
    assert head(args.baseline)==BASE, 'Wrong public base checkout'
    candidate=head(ROOT)
    m=load_browser(ROOT/'tests/painter-voxel-browser.py')
    args.output.mkdir(parents=True,exist_ok=True)
    mounts={'base':args.baseline.resolve()/'site','candidate':ROOT/'site'}
    read_map=lambda site: SHA((site/'data/world.json').read_bytes())
    assert read_map(mounts['base'])==read_map(mounts['candidate']), 'Public map data changed'
    handler=partial(SiteHandler,directory=str(ROOT),mounts=mounts)
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        try:
            root=f'http://127.0.0.1:{http.server_port}'
            result={}
            for label,site,brush in VARIANTS:
                if args.case and label!=args.case:
                    continue
                result[label]=session(m,root,args.output,label,site,brush)
                (args.output/f'{label}-receipt.json').write_text(json.dumps(result[label],indent=2)+'\n')
        finally:
            http.shutdown()
    if not args.case:
        a,b,c=[result[k] for k in 'abc']
        assert a['views']==b['views']==c['views'], 'Stock Mall, Shop and revised Mall were not camera/crop matched'
        assert a['initialCensus']==b['initialCensus']==c['initialCensus'], 'Different seed census between browser cases'
        assert a['gridSha256']==b['gridSha256']==c['gridSha256'] and a['savedCensus']==c['savedCensus']
        assert a['shots']['a-edit-empty-unlabelled']==b['shots']['b-edit-empty-unlabelled']==c['shots']['c-edit-empty-unlabelled'], 'Before scenes were not visually identical'
        for view in ['edit','street']:
            takes={x['shots'][f'{k}-{view}-two-unlabelled'] for k,x in result.items()}
            assert len(takes)==3, f'The unlabeled final {view} captures were not visually distinct'
    bundle={'baseline':BASE,'candidateCheckout':candidate,'mapSHA256':read_map(mounts['candidate']),'verifiedFullComparison':not args.case,'cases':result}
    (args.output/'mall-receipt.json').write_text(json.dumps(bundle,indent=2)+'\n')


if __name__=='__main__':
    main()
