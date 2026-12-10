import base64
from functools import partial
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import threading
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tests/kit-browser'))
from proof import free_port
from run import matching_binaries

BASELINE = 'daf45c260d3b5f1543d73a9f8683f4f5d882d099'
FIND_HIT = r'''
const probe=window.__voxelProof, request=arguments[0], s=probe.snapshot(), canvas=document.querySelector('#world canvas');
const view=canvas.getBoundingClientRect();
const used=new Set(s.voxels.map(v=>v.cellId+':'+v.level));
const clip=([x,y])=>x>view.left+4&&x<view.right-4&&y>view.top+4&&y<view.bottom-4;
function verify(x,y){
    if(!clip([x,y])||document.elementFromPoint(x,y)!==canvas)return null;
    const h=probe.pick(x,y);
    if(!h||h.face!==request.face||(request.cellId&&h.cellId!==request.cellId)||(request.level!=null&&h.level!==request.level))return null;
    if(request.face==='side'&&!request.removing&&(!h.neighborId||used.has(h.neighborId+':'+h.level)))return null;
    if(request.face==='top'&&!request.removing&&used.has(h.cellId+':'+(h.level+1)))return null;
    return {x,y,hit:h};
}
if(request.face==='ground'){
    const candidates=s.cells.filter(c=>!used.has(c.id+':0')).map(c=>({
        c,free:s.cells.filter(n=>n.id!==c.id&&!used.has(n.id+':0')&&n.cornerIds.filter(id=>c.cornerIds.includes(id)).length===2).length
    })).filter(v=>v.free>=2).sort((a,b)=>b.free-a.free||a.c.id.localeCompare(b.c.id));
    for(const {c} of candidates)for(const [x,z] of [c.centroid,...c.corners.map(p=>p.map((v,i)=>(v+c.centroid[i]*3)*.25))]){
        const p=probe.project([x,0,z]); if(!p)continue;
        const found=verify(p.x,p.y);
        if(found?.hit.cellId===c.id)return found;
    }
    return null;
}
const cell=s.cells.find(c=>c.id===request.cellId);
if(!cell)return null;
const bound=cell.corners.flatMap(([x,z])=>[0,2,4,6,9,12].map(y=>probe.project([x,y,z]))).filter(p=>p&&Number.isFinite(p.x+p.y));
if(!bound.length)return null;
const a=Math.max(view.left+5,Math.floor(Math.min(...bound.map(p=>p.x))-5)), b=Math.min(view.right-5,Math.ceil(Math.max(...bound.map(p=>p.x))+5));
const c=Math.max(view.top+5,Math.floor(Math.min(...bound.map(p=>p.y))-5)), d=Math.min(view.bottom-5,Math.ceil(Math.max(...bound.map(p=>p.y))+5));
for(let y=c;y<=d;y+=2)for(let x=a;x<=b;x+=2){
    const found=verify(x,y);
    if(found)return found;
}
return null;
'''

class Browser:
    def __init__(self, endpoint, sid):
        self.endpoint = endpoint
        self.sid = sid

    def request(self, route, payload=None, method=None):
        data = None if payload is None else json.dumps(payload).encode()
        req = urllib.request.Request(self.endpoint + self.sid + route, data, {'Content-Type': 'application/json'}, method=method)
        try:
            with urllib.request.urlopen(req, timeout=45) as response:
                result = json.load(response)['value']
        except urllib.error.HTTPError as err:
            err.add_note(f'ChromeDriver {route} HTTP {err.code}: '+err.read().decode('utf-8','replace'))
            raise
        if isinstance(result, dict) and 'error' in result:
            raise AssertionError(result)
        return result

    def js(self, script, *args):
        return self.request('/execute/sync', {'script': script, 'args': args})

    def click(self, selector):
        element = self.request('/element', {'using': 'css selector', 'value': selector})['element-6066-11e4-a52e-4f735466cecf']
        self.request('/element/' + element + '/click', {})

    def mouse(self, p, action, button='none'):
        flag = {'none': 0, 'left': 1, 'right': 2}[button]
        events = {
            'hover': [('mouseMoved','none',0,0)],
            'click': [('mouseMoved','none',0,0),('mousePressed',button,flag,1),('mouseReleased',button,0,1)],
        }
        for phase, key, buttons, clicks in events[action]:
            params = {'type': phase, 'x': p['x'], 'y': p['y'], 'button': key, 'buttons': buttons, 'clickCount': clicks}
            self.request('/goog/cdp/execute', {'cmd': 'Input.dispatchMouseEvent', 'params': params})

    def snapshot(self):
        return self.js('return window.__voxelProof?.snapshot()??null')

    def pick(self, p):
        return self.js('return window.__voxelProof.pick(arguments[0],arguments[1])', p['x'], p['y'])

    def pick_point(self, **request):
        result = self.js(FIND_HIT, request)
        assert result, f'No visible actual {request} face'
        return result

    def undo(self):
        self.request('/actions', {'actions': [{'type': 'key', 'id': 'judge-keyboard', 'actions': [
            {'type': 'keyDown', 'value': '\ue009'}, {'type':'keyDown', 'value':'z'},
            {'type': 'keyUp', 'value':'z'}, {'type': 'keyUp', 'value': '\ue009'}
        ]}]})

    def arm_frames(self):
        self.js('''
            const sample={animated:false,frames:0};window.__uttaraJudgeFrames=sample;
            const measure=()=>{if(window.__uttaraJudgeFrames!==sample||sample.frames>=150)return;
                sample.frames++;sample.animated||=!!window.__voxelProof.snapshot().animation;requestAnimationFrame(measure)};
            requestAnimationFrame(measure);
        ''')

    def frame_report(self):
        return self.js('return window.__uttaraJudgeFrames')

def wait(probe, description, timeout=45):
    limit = time.monotonic() + timeout
    while time.monotonic() < limit:
        result = probe()
        if result:
            return result
        time.sleep(.07)
    raise AssertionError(description)

def census(snapshot):
    assert snapshot and isinstance(snapshot['voxels'], list)
    voxels = {(v['cellId'], v['level']): v['swatch'] for v in snapshot['voxels']}
    assert len(voxels) == len(snapshot['voxels'])
    assert all(isinstance(cell,str) and isinstance(level,int) and level>=0 and isinstance(k,str)
               for (cell,level),k in voxels.items())
    return voxels

def target(record):
    assert isinstance(record['cellId'], str) and isinstance(record['level'], int)
    return (record['cellId'], record['level'])

def stable(browser):
    browser.js('return 1')
    wait(lambda: (s:=browser.snapshot()) and not s['animation'], 'The edit animation did not settle', 10)

def check_change(browser, before, added=None, removed=None):
    after = census(browser.snapshot())
    additions = set(after) - set(before)
    deletions = set(before) - set(after)
    assert additions == ({added} if added else set()), (added, additions)
    assert deletions == ({removed} if removed else set()), (removed, deletions)
    assert all(before[k]==after[k] for k in set(before)&set(after)), 'A click unexpectedly repainted an existing voxel'
    if added is not None:
        assert after[added]=='residence', 'The real selected swatch was not retained'
    return after

def ground_intents(browser, output, take, startup, edit, reduce_motion, draft, road):
    reduce_motion(True)
    edit()
    def quiet():
        header=browser.js("const r=document.querySelector('#panelToggle').getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}")
        browser.mouse(header,'hover')
        stable(browser)
        wait(lambda: not browser.snapshot()['preview'], 'Ground proof pointer still covers its subject')
        browser.request('/execute/async',{'script':'const done=arguments[0];requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))','args':[]})

    def find_pair():
        return browser.js("""
            const p=window.__voxelProof,s=p.snapshot(),used=new Set(s.voxels.map(v=>v.cellId));
            const c=document.querySelector('#world canvas'), candidates=[];
            for(const a of s.cells){
                if(used.has(a.id))continue;
                const q=a.corners.map(([x,z])=>p.project([x,0,z]));
                if(q.some(v=>!v))continue;
                const [cx,cz]=a.centroid;
                const hits=[];
                for(const t of [0,.35,.65,.82])for(const [x,z] of a.corners){
                    const point=p.project([cx+(x-cx)*t,0,cz+(z-cz)*t]);
                    if(!point||document.elementFromPoint(point.x,point.y)!==c)continue;
                    const h=p.pick(point.x,point.y);
                    if(h?.face==='ground'&&h.cellId===a.id)hits.push(point);
                }
                if(!hits.length)continue;
                const area=Math.abs(q.reduce((v,k,i)=>{const n=q[(i+1)%q.length];return v+k.x*n.y-n.x*k.y},0))/2;
                candidates.push({id:a.id,corners:a.cornerIds,poly:q.map(k=>[k.x,k.y]),point:hits[0],hits:hits.length,area});
            }
            let best=null,score=-1;
            for(const a of candidates)for(const b of candidates){
                if(a.id>=b.id||a.corners.filter(k=>b.corners.includes(k)).length!==2)continue;
                const n=Math.min(a.area,b.area)*Math.min(a.hits,b.hits);if(n>score){score=n;best=[a,b]}
            }
            return best;
        """)

    initial=browser.snapshot()
    blank=census(initial)
    assert blank==draft and not any(v in ('green','open') for v in blank.values()), 'Expected the earlier custom building edits'
    def brush(k):
        browser.click(f'[data-painter-brush="{k}"]')
        assert browser.js("return document.querySelector('[data-painter-brush='+arguments[0]+']').getAttribute('aria-pressed')",k)=='true'
    brush('green')
    assert not browser.pick(road), 'Mapped asphalt unexpectedly became selectable'
    browser.mouse(road,'click','left')
    assert census(browser.snapshot())==blank, 'Green overwrote mapped asphalt'
    pair=find_pair()
    frames=0
    while not pair and frames<2:
        browser.click('#painterNextBlock')
        quiet()
        frames+=1
        pair=find_pair()
    if not pair: take('ground-no-selectable-pair')
    assert pair,'No adjacent vacant, actually pickable cells in the starter pilot'
    a,b=pair
    pose=browser.snapshot()['pose']
    clicks=[]
    def press(cell,face,expected,remove=False):
        if remove:
            pt=browser.pick_point(face='top',cellId=cell['id'],level=0,removing=True)
        else:
            pt=browser.js("""
                const p=window.__voxelProof,id=arguments[0],c=p.snapshot().cells.find(v=>v.id===id);
                const dom=document.querySelector('#world canvas'),[cx,cz]=c.centroid;
                for(const t of [0,.35,.65,.82])for(const [x,z] of c.corners){
                    const q=p.project([cx+(x-cx)*t,0,cz+(z-cz)*t]);
                    if(!q||document.elementFromPoint(q.x,q.y)!==dom)continue;
                    const h=p.pick(q.x,q.y);if(h?.face==='ground'&&h.cellId===id)return q;
                }return null;
            """,cell['id'])
        assert pt, ('No real pointer target remains on the required tile',cell['id'])
        h=browser.pick(pt)
        assert h and h['cellId']==cell['id'] and h['face']==face, (cell['id'],face,h)
        browser.mouse(pt,'click','right' if remove else 'left')
        wait(lambda:census(browser.snapshot())==expected, 'A ground click did not make the one expected edit')
        clicks.append([cell['id'],face,'remove' if remove else expected[(cell['id'],0)]])
    def shot(label):
        quiet()
        assert browser.snapshot()['pose']==pose, 'Camera moved between ground-edit captures'
        take('ground-'+label)
    def image_diff(label1,label2):
        imgs=[base64.b64encode((output/('ground-'+name+'.png')).read_bytes()).decode() for name in (label1,label2)]
        result=browser.request('/execute/async',{'args':[imgs,[a['poly'],b['poly']]],'script':"""
            const [images,polys,done]=arguments;
            (async()=>{
                const frames=await Promise.all(images.map(async b=>{
                    const img=new Image();img.src='data:image/png;base64,'+b;await img.decode();
                    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
                    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height);
                }));
                const [a,b]=frames;if(a.width!==b.width||a.height!==b.height)throw Error('Unmatched frame sizes');
                return polys.map(poly=>{
                    const pts=poly.map(([x,y])=>[x*a.width/innerWidth,y*a.height/innerHeight]);
                    const mx=pts.reduce((z,p)=>z+p[0],0)/4,my=pts.reduce((z,p)=>z+p[1],0)/4;
                    const path=new Path2D();pts.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](mx+.94*(x-mx),my+.94*(y-my)));path.closePath();
                    const canvas=document.createElement('canvas');canvas.width=a.width;canvas.height=a.height;
                    const ctx=canvas.getContext('2d');
                    let changed=0,total=0;
                    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
                    for(let y=Math.max(0,Math.floor(Math.min(...ys)));y<=Math.min(a.height-1,Math.ceil(Math.max(...ys)));y++)
                        for(let x=Math.max(0,Math.floor(Math.min(...xs)));x<=Math.min(a.width-1,Math.ceil(Math.max(...xs)));x++){
                            if(!ctx.isPointInPath(path,x+.5,y+.5))continue;
                            total++;const i=4*(y*a.width+x);
                            if([0,1,2].some(k=>a.data[i+k]!==b.data[i+k]))changed++;
                        }
                    return {changed,total};
                });
            })().then(done,e=>done({error:String(e)}));
        """})
        assert isinstance(result,list) and len(result)==2 and all(v['total']>0 for v in result), result
        return result

    ga={**blank,(a['id'],0):'green'}
    gg={**ga,(b['id'],0):'green'}
    go={**ga,(b['id'],0):'open'}
    shot('00-empty')
    press(a,'ground',ga)
    shot('01-one')
    press(b,'ground',gg)
    shot('02-joined')
    joined=browser.snapshot()
    assert joined['meshBuilds']==initial['meshBuilds'] and joined['buildingUploads']==initial['buildingUploads'], 'Unrelated buildings rebuilt or reuploaded for two green clicks'
    assert joined['groundBuilds']==initial['groundBuilds']+3, 'Only the first ground plot and then the joined pair should need rebuilding'
    def buildings_layer(on):
        browser.click('#panelToggle')
        disclosure='details:has([data-layer=buildings])'
        if not browser.js("return document.querySelector(arguments[0]).open",disclosure):
            browser.click(disclosure+' > summary')
        assert browser.js("return document.querySelector(arguments[0]).open",disclosure), 'Visual layers did not open'
        browser.click(disclosure+' label:has([data-layer=buildings])')
        assert browser.js("return document.querySelector('[data-layer=buildings]').checked")==on
        browser.click('#panelToggle')
        quiet()
    seam=browser.js("""
        const p=window.__voxelProof,ids=arguments[0],cells=ids.map(id=>p.snapshot().cells.find(c=>c.id===id));
        const [a,b]=cells,shared=a.cornerIds.flatMap((id,i)=>b.cornerIds.includes(id)?[a.corners[i]]:[]);
        if(shared.length!==2)return null;
        const mix=(q,r,t)=>q.map((n,i)=>n+(r[i]-n)*t);
        return cells.map(c=>[.12,.22,.35,.48].map(t=>[.5,.25,.75].map(u=>{
            const [x,z]=mix(mix(shared[0],shared[1],u),c.centroid,t);
            return p.project([x,.27,z]);
        })));
    """,[a['id'],b['id']])
    assert seam and all(len(rows)==4 for rows in seam), 'Missing projected path samples'
    frame=base64.b64encode((output/'ground-02-joined.png').read_bytes()).decode()
    contrast=browser.request('/execute/async',{'args':[frame,seam],'script':"""
        const [png,samples,done]=arguments;
        (async()=>{
            const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();
            const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
            const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
            const warm=p=>{
                if(!p)return 0;
                const x=Math.floor(p.x*c.width/innerWidth),y=Math.floor(p.y*c.height/innerHeight);
                if(x<1||y<1||x>=c.width-1||y>=c.height-1)return 0;
                const d=ctx.getImageData(x-1,y-1,3,3).data,values=[];
                for(let i=0;i<d.length;i+=4)values.push(d[i]-d[i+1]);
                return values.sort((a,b)=>a-b)[4];
            };
            return samples.map(side=>side.map(row=>row.map(warm)));
        })().then(done,e=>done({error:String(e)}));
    """})
    assert isinstance(contrast,list) and all(any(path>=6 and shoulder1<=-6 and shoulder2<=-6
        for path,shoulder1,shoulder2 in side) for side in contrast), ('The joined path does not read against the turf on both plots',contrast)
    buildings_layer(False)
    assert browser.snapshot()['visibleGround']>=2, 'Hiding map buildings also hid editable Green ground'
    buildings_layer(True)
    growth=image_diff('01-one','02-joined')
    assert all(v['changed']>0 for v in growth), ('Only the new tile changed; missing visible neighbor response',growth)
    for control,state,name,reference in [('Undo',ga,'03-undo','01-one'),('Redo',gg,'04-redo','02-joined')]:
        browser.click('#painter'+control)
        wait(lambda:census(browser.snapshot())==state,control+' did not restore the exact ground state')
        shot(name)
        assert all(v['changed']==0 for v in image_diff(reference,name)), control+' did not restore the rendered cells'
    browser.request('/refresh',{})
    wait(startup,'Reload failed for joined Green')
    wait(lambda:browser.snapshot() and census(browser.snapshot())==gg,'Reload lost the joined ground layout')
    edit()
    for _ in range(frames):
        browser.click('#painterNextBlock')
    brush('green')
    shot('05-reload')
    assert all(v['changed']==0 for v in image_diff('02-joined','05-reload')), 'Reload changed the joined ground appearance'
    press(b,'top',ga,True)
    shot('06-reopened')
    assert all(v['changed']==0 for v in image_diff('01-one','06-reopened')), 'Removing a neighbor did not restore the exposed edge'
    brush('open')
    press(b,'ground',go)
    shot('07-open')
    opened=image_diff('02-joined','07-open')
    assert opened[1]['changed']>0,'Open Ground rendered like a planted neighbor'
    assert browser.snapshot()['cells']==initial['cells'], 'Ground brushes unexpectedly changed the protected cell grid'
    placed=clicks.copy()
    press(b,'top',ga,True)
    press(a,'top',draft,True)
    quiet()
    assert census(browser.snapshot())==draft, 'A ground operation changed an unrelated building edit'
    brush('residence')
    reduce_motion(False)
    return {'pair':pair,'camera':pose,'optionalCameraSteps':frames,'clicks':placed,'firstToJoinedPixels':growth,
            'greenToOpenPixels':opened,'joinedPathContrast':contrast,'unrelatedBuildingRebuilds':0,'unrelatedBuildingUploads':0,'groundPatchBuilds':3,'undoRedoAndReloadExact':True,'protectedGridUnchanged':True,
            'protectedAsphalt':road['world'],'preservedPriorDraftEntries':len(draft)}



def run(browser, root_url, output, civic=None, floor_cuts=False):
    shots = {}
    events = {}
    def take(label, previous=None, selector='#world canvas'):
        wait(lambda: browser.js("const c=document.querySelector(arguments[0]);return c?.width>100 && c.getBoundingClientRect().width>100", selector), 'No visible capture viewport')
        try:
            png = base64.b64decode(browser.request('/screenshot'), validate=True)
        except TimeoutError as error:
            raise TimeoutError(f'Chrome screenshot timed out: {label}') from error
        assert png.startswith(b'\x89PNG\r\n\x1a\n') and len(png)>4000, label
        sha = hashlib.sha256(png).hexdigest()
        if previous is not None:
            assert sha!=shots[previous], f'No rendered change: {label} vs {previous}'
        (output / (label + '.png')).write_bytes(png)
        shots[label] = sha

    def startup():
        return browser.js("return document.querySelector('#startup')?.hidden&&!!document.querySelector('#world canvas')")

    def panel(open_):
        if browser.js("return !document.querySelector('#panel').hidden") != open_:
            browser.click('#panelToggle')

    def street():
        panel(True)
        browser.click('#painterStreet')
        wait(lambda: browser.js("return document.querySelector('[data-mode=street]').getAttribute('aria-pressed')==='true'"), 'Street mode did not open')

    def edit():
        browser.click('[data-mode=edit]')
        wait(lambda: browser.js("return !document.querySelector('#painterTools').hidden"), 'Edit toolbar did not open')
        wait(lambda: browser.snapshot() is not None, 'Real read-only voxel witness unavailable')

    def push(step, point, before, add=None, remove=None):
        actual = browser.pick(point)
        assert actual and actual['face']==point['hit']['face'] and target(actual)==target(point['hit']), (step, actual)
        mesh_builds = browser.snapshot()['meshBuilds']
        browser.arm_frames()
        started=time.monotonic()
        browser.mouse(point, 'click', 'right' if remove else 'left')
        wait(lambda: census(browser.snapshot()) != before, f'{step}: pointer did not change the rendered editor state')
        after = check_change(browser, before, add, remove)
        frames = wait(lambda: f if (f:=browser.frame_report()) and f['animated'] else None, f'{step}: no real animation sampled', 5)
        events[step] = {'hit': actual, 'added': add, 'removed': remove, 'animated': frames['animated'], 'framesObserved': frames['frames'], 'pointerToObservedAnimationMs': round(1000*(time.monotonic()-started),1), 'count': len(after)}
        stable(browser)
        builds = browser.snapshot()['meshBuilds'] - mesh_builds
        assert builds == 1, (step, 'Clicked paint should rebuild once, not again when the animation settles', builds)
        events[step]['meshBuilds'] = builds
        if add:
            settled = browser.pick(point)
            if settled:
                face, level = settled['face'], settled['level']
                next_voxel = (settled['cellId'],level+1) if face=='top' and level<9 else (settled.get('neighborId'),level) if face=='side' else (settled['cellId'],0) if face=='ground' else None
                if next_voxel and next_voxel[0] and next_voxel not in after:
                    def restored_ghost():
                        q=browser.snapshot()['preview']
                        return q and q['target'] and target(q['target'])==next_voxel
                    wait(restored_ghost,'Stationary cursor did not regain its valid ghost after animation',4)
                    assert census(browser.snapshot())==after,'Stationary preview changed voxels'
                    events[step]['stationaryAfter']=next_voxel
        take(step,next(reversed(shots)))
        return after

    def reduce_motion(enabled):
        browser.request('/goog/cdp/execute', {'cmd': 'Emulation.setEmulatedMedia', 'params': {
            'features':[{'name':'prefers-reduced-motion', 'value':'reduce' if enabled else 'no-preference'}]}})
        wait(lambda: browser.js("return matchMedia('(prefers-reduced-motion: reduce)').matches") == enabled,
             'Chrome did not apply the requested motion preference')

    def lighting(kind):
        panel(True)
        if not browser.js("return document.querySelector('[data-light]').closest('details').open"):
            browser.click('details:has([data-light]) > summary')
        button = f'[data-light="{kind}"]'
        browser.click(button)
        panel(False)
        wait(lambda: browser.snapshot()['pose']['lighting'] == kind
             and browser.js("return document.querySelector(arguments[0]).getAttribute('aria-pressed')", button) == 'true',
             f'{kind} light did not reach the renderer')
        browser.request('/execute/async', {'script': 'const done=arguments[0];requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))', 'args': []})

    poses = {}
    def view(prefix, label, light):
        lighting(light)
        pose = browser.snapshot()['pose']
        assert pose['mode'] == ('street' if 'street' in label else 'orbit'), (label, pose)
        pose = {key: pose[key] for key in ('mode', 'lighting', 'x', 'north', 'heading', 'distance')}
        if prefix == 'before':
            poses[label] = pose
        else:
            assert pose == poses[label], ('Mismatched camera or light', label, pose, poses[label])
        take(f'{prefix}-{label}')

    baseline = root_url + '/baseline/site/index.html?voxel-proof=1'
    candidate = root_url + '/site/index.html?voxel-proof=1'
    head = subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
    if floor_cuts:
        reduce_motion(True)
        browser.request('/url', {'url':candidate})
        wait(startup, 'Painter did not load')
        edit()
        panel(False)
        lighting('day')
        browser.click('#painterMove')
        for action,x,y,button,buttons,count in [
            ('mousePressed',640,420,'left',1,1),('mouseMoved',640,348,'none',1,0),('mouseReleased',640,348,'left',0,1)
        ]:
            browser.request('/goog/cdp/execute',{'cmd':'Input.dispatchMouseEvent','params':{
                'type':action,'x':x,'y':y,'button':button,'buttons':buttons,'clickCount':count}})
        browser.request('/goog/cdp/execute',{'cmd':'Input.dispatchMouseEvent','params':{
            'type':'mouseWheel','x':640,'y':380,'deltaX':0,'deltaY':-420}})
        wait(lambda: browser.snapshot()['pose']['distance']<100, 'Zoom did not reach the floor-cut framing')
        browser.click('#painterErase')
        stable(browser)
        found = browser.js('''
            const proof=window.__voxelProof,{cells,voxels}=proof.snapshot(),canvas=document.querySelector('#world canvas');
            const occupied=new Set(voxels.map(v=>v.cellId+':'+v.level));
            function side(c,level){
                for(let edge=0;edge<4;edge++){
                    const a=c.corners[edge],b=c.corners[(edge+1)%4],mid=c.centroid;
                    for(const t of [.5,.3,.7,.17,.83])for(const fraction of [.4,.18,.68]){
                        const [x,z]=a.map((v,i)=>.96*(v+(b[i]-v)*t)+.04*mid[i]);
                        const p=proof.project([x,.2+3.2*(level+fraction),z]);
                        if(!p||document.elementFromPoint(p.x,p.y)!==canvas)continue;
                        const h=proof.pick(p.x,p.y);
                        if(h?.cellId===c.id&&h.level===level&&h.face==='side')return {...p,hit:h};
                    }
                }
                return null;
            }
            const visible=[];
            for(const c of cells){
                if(![0,1,2].every(level=>occupied.has(c.id+':'+level)))continue;
                const a=side(c,1),b=a&&side(c,0);
                if(b)visible.push({id:c.id,a,b});
            }
            const cx=innerWidth*.5,cy=innerHeight*.5,score=p=>Math.hypot(p.a.x-cx,p.a.y-cy);
            return visible.sort((a,b)=>score(a)-score(b))[0]??null;
        ''')
        assert found, 'No real visible three-storey starter building with both lower façades visible'
        voxel_cell = found['id']
        before = census(browser.snapshot())
        pose = browser.snapshot()['pose']
        def shot(label, previous=None):
            header = browser.js("const r=document.querySelector('#panelToggle').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}")
            browser.mouse(header,'hover')
            browser.request('/execute/async', {'script':'const done=arguments[0];requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))','args':[]})
            assert browser.snapshot()['pose']==pose, 'Floor cut unexpectedly moved the view'
            take(label,previous)
        shot('floor-cuts-0-before')
        steps=[]
        previous=before
        for i,level in enumerate((1,0),1):
            point=found['a' if level==1 else 'b']
            hit=browser.pick(point)
            if not hit or hit['face']!='side' or target(hit)!=(voxel_cell,level):
                point=browser.pick_point(face='side',cellId=voxel_cell,level=level,removing=True)
                hit=point['hit']
            browser.mouse(point,'hover')
            def exact_preview():
                preview=browser.snapshot()['preview']
                return preview and preview['remove'] and preview['target'] and target(preview['target'])==(voxel_cell,level)
            wait(exact_preview,'Erase preview selected the wrong floor',5)
            browser.mouse(point,'click','left')
            wait(lambda: census(browser.snapshot())!=previous,'Real Erase click did not change the floor',5)
            after=check_change(browser,previous,removed=(voxel_cell,level))
            stable(browser)
            steps.append({'hit':hit,'pointer':[point['x'],point['y']],'before':len(previous),'after':len(after)})
            shot('floor-cuts-'+str(i)+'-after',next(reversed(shots)))
            previous=after
        upper=[(c,level) for (c,level) in before if c==voxel_cell and level>1]
        assert upper and all(before[k]==after[k] for k in upper), 'Carve rewrote an upper floor'
        browser.request('/refresh',{})
        wait(startup,'Reload did not restore the edited city')
        wait(lambda: browser.snapshot() and census(browser.snapshot())==after,'Reload lost the two exact cuts',10)
        (output/'floor-cuts-receipt.json').write_text(json.dumps({
            'head':head,'pose':pose,'cell':voxel_cell,'erasures':steps,'upper_preserved':upper,
            'reload_exact':True,'screenshot_sha256':shots},indent=2)+'\n')
        return
    if civic:
        reduce_motion(True)
        reference = civic=='baseline'
        url = root_url + '/main-reference/site/index.html?voxel-proof=1' if reference else candidate
        browser.request('/url', {'url':url})
        wait(startup, f'Civic {civic} did not load')
        panel(True)
        if reference:
            assert not browser.js("return !!document.querySelector('#lakeWalk')")
        else:
            wait(lambda: browser.js("return document.querySelector('#lakeWalk')?.getBoundingClientRect().height>0"), 'New lake action is not visible')
        browser.request('/execute/async', {'script':'const done=arguments[0];requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))', 'args':[]})
        label = '11a-civic-live-baseline' if reference else '11b-civic-candidate'
        viewport = browser.js("return [innerWidth,innerHeight,devicePixelRatio]")
        take(label)
        side = output/f'civic-{civic}-receipt.json'
        side.write_text(json.dumps({'head':head, 'viewport':viewport, 'screenshot_sha256':shots},indent=2)+'\n')
        if not reference:
            prior = json.loads((output/'civic-baseline-receipt.json').read_text())
            assert prior['head']==head and prior['viewport']==viewport, 'Mismatched civic source or viewport'
            ref_png = (output/'11a-civic-live-baseline.png').read_bytes()
            ref_sha = hashlib.sha256(ref_png).hexdigest()
            assert ref_sha==prior['screenshot_sha256']['11a-civic-live-baseline'], 'Civic baseline screenshot changed'
            assert shots[label]!=ref_sha, 'No rendered change: civic candidate vs baseline'
            shots = {**prior['screenshot_sha256'], **shots}
            (output/'civic-reference-receipt.json').write_text(json.dumps({'head':head, 'viewport':viewport, 'screenshot_sha256':shots},indent=2)+'\n')
            full = output/'receipt.json'
            if full.exists():
                receipt = json.loads(full.read_text())
                assert receipt['head']==head
                receipt['screenshot_sha256'].update(shots)
                full.write_text(json.dumps(receipt,indent=2)+'\n')
        return
    reduce_motion(True)
    paired = []
    for name, page in [('before', baseline), ('after', candidate+'&painter-area=sector3-road-frame')]:
        browser.request('/url', {'url': page})
        wait(startup, f'{name} could not initialize the matched Sector 3 view')
        wait(lambda: browser.snapshot(), 'Missing opt-in read-only renderer witness')
        if name == 'after':
            wait(lambda: browser.js('return window.__voxelProof?.mapAuto()??null'), 'Map (auto) was not selected for the candidate frame')
        browser.click('#reset')
        panel(True)
        search=browser.request('/element',{'using':'css selector','value':'#search'})['element-6066-11e4-a52e-4f735466cecf']
        browser.request('/element/'+search+'/value',{'text':'South valley','value':list('South valley')})
        index=wait(lambda: browser.js('''return [...document.querySelectorAll('#results button span')].findIndex(x=>x.textContent.trim().toLowerCase()==='south valley')+1'''), 'Mapped South valley search result missing')
        browser.click(f'#results button:nth-child({index})')
        lighting('day')
        projected=browser.js('return window.__voxelProof.project([1750,8,150])')
        canvas=browser.request('/element',{'using':'css selector','value':'#world canvas'})['element-6066-11e4-a52e-4f735466cecf']
        rgba=base64.b64decode(browser.request('/element/'+canvas+'/screenshot'),validate=True)
        assert rgba.startswith(b'\x89PNG\r\n\x1a\n') and len(rgba)>4000, 'No matched canvas screenshot'
        paired.append({'pose':browser.snapshot()['pose'],'projected':projected,'canvas_sha256':hashlib.sha256(rgba).hexdigest()})
        take(f'{name}-sector3-matched')
    assert paired[0]['pose']==paired[1]['pose'] and paired[0]['projected']==paired[1]['projected'], ('Sector 3 camera does not match',paired)
    assert paired[0]['projected'] is not None and paired[0]['canvas_sha256']!=paired[1]['canvas_sha256'], 'No visible geometry change in matched Sector 3 canvases'
    events['matched-sector3']=paired
    for name, page in [('before', baseline), ('after', candidate)]:
        browser.request('/url', {'url': page})
        wait(startup, f'{name} could not initialize real WebGL')
        wait(lambda: browser.snapshot(), 'Missing opt-in read-only renderer witness')
        view(name,'aerial-45','day')
        view(name,'aerial-45-night','night')
        street()
        view(name,'street','day')
        view(name,'street-night','night')
        assert shots[name+'-street'] != shots[name+'-street-night'] and shots[name+'-aerial-45'] != shots[name+'-aerial-45-night'], 'Day and night rendered identically'
    def street_life():
        return browser.js('return window.__voxelProof?.streetLife?.()??null')
    frozen = wait(street_life, 'No observed M4 street draws in the pilot')
    assert frozen['reduced'] is True, frozen
    assert all(frozen['props'][key] > 0 for key in ('sidewalks','trees','poles','lamps','wires')), frozen
    def poses_of(state):
        actors = state['actors']
        assert len(actors) > 0 and all(isinstance(a['x'],(int,float)) and isinstance(a['n'],(int,float)) for a in actors), actors
        return [(a['kind'],a['x'],a['n']) for a in actors]
    stationary = poses_of(frozen)
    assert {'rickshaw','cng','bus','walker'} <= {kind for kind,_,_ in stationary}, stationary
    lighting('day')
    time.sleep(.2)
    lighting('night')
    assert poses_of(street_life()) == stationary, 'Reduced motion did not freeze the street'
    reduce_motion(False)
    browser.request('/refresh', {})
    wait(startup, 'Normal-motion render did not initialize')
    street()
    lighting('day')
    def ready_motion():
        state = street_life()
        return state if state and not state['reduced'] and state['actors'] else None
    initial = poses_of(wait(ready_motion, 'No normal-motion street transforms'))
    first = browser.snapshot()
    def moved():
        current = poses_of(street_life())
        assert [a[0] for a in current] == [a[0] for a in initial]
        movers = {kind for (kind,x,n),(_,u,v) in zip(current,initial) if abs(x-u)+abs(n-v)>.025}
        return current if {'rickshaw','cng','walker'} <= movers else None
    later = wait(moved, 'No observed actor movement on Road 6', 8)
    second = browser.snapshot()
    assert census(first)==census(second) and first['meshBuilds']==second['meshBuilds'], 'Street animation changed the painter'
    browser.click('[data-mode="map"]')
    wait(lambda: browser.js('return document.querySelector("#world canvas").getBoundingClientRect().width===0')
         and street_life() and not street_life()['actors'], 'Hidden 3D viewport retained moving actors')
    street()
    wait(ready_motion, 'Street traffic did not resume after leaving the 2D map')
    assert census(browser.snapshot())==census(second), 'Map round-trip changed the painted cells'
    events['street-life']={'furniture':frozen['props'],'reduced':stationary,'from':initial,'to':later,'matchedViews':poses,'pausedInMap':True}
    edit()
    browser.click('[data-painter-brush="residence"]')
    before = census(browser.snapshot())
    assert before, 'The real default scene is empty'
    take('00-edit-before')
    ground = browser.pick_point(face='ground', level=0)
    cell = target(ground['hit'])
    assert cell not in before
    browser.mouse(ground, 'hover')
    def ghost():
        result = browser.snapshot()['preview']
        if result and result['hit']['face']=='ground' and result['target'] and target(result['target'])==cell and not result['remove']:
            return result
        return None
    result = wait(ghost, 'Hover over an empty cell did not reveal its actual ghost')
    assert census(browser.snapshot())==before, 'Hover unexpectedly changed the canvas state'
    events['01-hover-ghost'] = {'hit': result['hit'], 'target': result['target'], 'count': len(before)}
    take('01-hover-ghost','00-edit-before')
    n1 = push('02-ground-pop', ground, before, add=cell)
    side = browser.pick_point(face='side', cellId=cell[0], level=cell[1])
    neighbor = (side['hit']['neighborId'], side['hit']['level'])
    assert neighbor != cell and neighbor not in n1
    n2 = push('03-side-extend', side, n1, add=neighbor)
    top = browser.pick_point(face='top', cellId=neighbor[0], level=neighbor[1])
    stack = (top['hit']['cellId'], top['hit']['level']+1)
    assert stack not in n2
    n3 = push('04-top-stack', top, n2, add=stack)
    assert any('stationaryAfter' in event for event in events.values()), 'No actionable stationary pointer witness after any add'
    right = browser.pick_point(face='top', cellId=stack[0], level=stack[1], removing=True)
    n4 = push('05-right-remove', right, n3, remove=stack)
    assert n4==n2
    browser.undo()
    wait(lambda: census(browser.snapshot())==n3, 'Ctrl+Z did not restore the exact removed voxel')
    stable(browser)
    events['06-undo'] = {'restored': stack, 'count': len(n3)}
    take('06-undo','05-right-remove')
    browser.request('/refresh', {})
    wait(startup, 'Reload failed to reinitialize real WebGL')
    wait(lambda: browser.snapshot() and census(browser.snapshot())==n3, 'Browser reload did not restore the exact edited city')
    edit()
    stable(browser)
    events['07-reload'] = {'restored': stack, 'count': len(n3)}
    take('07-reload')
    road = browser.js('''
        const proof=window.__voxelProof,canvas=document.querySelector('#world canvas');
        for(const t of [.5,.4,.6,.3,.7,.2,.8]){
            const world=[1880.2-1.4*t,0,91.8+68.5*t],p=proof.project(world);
            if(p&&document.elementFromPoint(p.x,p.y)===canvas&&!proof.pick(p.x,p.y))return {...p,world};
        }
        return null;
    ''')
    assert road and browser.pick(road) is None, 'Real asphalt produced a paintable hit'
    browser.mouse(road, 'hover')
    wait(lambda: not browser.snapshot()['preview'] or not browser.snapshot()['preview']['target'], 'The road acquired a ghost')
    browser.mouse(road, 'click', 'left')
    assert census(browser.snapshot())==n3, 'Clicking real asphalt edited the city'
    events['08-no-asphalt'] = {'anchor': road['world'], 'count': len(n3)}
    events['ground-intents']=ground_intents(browser,output,take,startup,edit,reduce_motion,n3,road)
    (output/'ground-receipt.json').write_text(json.dumps({
        'head':head, 'events':events['ground-intents'],
        'screenshot_sha256':{name:sha for name,sha in shots.items() if name.startswith('ground-')}
    },indent=2)+'\n')
    browser.click('#painterArea')
    wait(startup,'Map (auto) could not initialize')
    auto=wait(lambda: browser.js('return window.__voxelProof?.mapAuto()??null'), 'The wider road frame did not open')
    assert auto['scope']=='sector3-road-frame' and auto['faces']==38 and auto['editableBlocks']>2 and auto['cells']>72, auto
    assert auto['coverage']['replaced']>=90 and auto['coverage']['retained']>0, auto
    edit()
    stable(browser)
    take('09-map-auto-road-frame')
    browser.click('[data-painter-brush="residence"]')
    wide_before = census(browser.snapshot())
    roof = browser.js('''
        const proof=window.__voxelProof,s=proof.snapshot(),canvas=document.querySelector('#world canvas');
        const cells=new Map(s.cells.map(c=>[c.id,c])),heights=new Map();
        for(const v of s.voxels)heights.set(v.cellId,Math.max(v.level,heights.get(v.cellId)??-1));
        for(const [id,level] of heights){
            const cell=cells.get(id);if(!cell?.mappedId||level>=9)continue;
            const [x,z]=cell.centroid,p=proof.project([x,.15+3.1*(level+1),z]);
            if(p&&document.elementFromPoint(p.x,p.y)===canvas){
                const hit=proof.pick(p.x,p.y);
                if(hit?.face==='top'&&hit.cellId===id&&hit.level===level)return {...p,hit};
            }
        }
        return null;
    ''')
    assert roof, 'No visible source-aligned roof is editable in the wider workspace'
    wide_added=(roof['hit']['cellId'],roof['hit']['level']+1)
    wide_after=push('10-map-auto-stack',roof,wide_before,add=wide_added)
    browser.request('/refresh', {})
    wait(startup, 'Wider draft reload did not initialize')
    wait(lambda: browser.snapshot() and census(browser.snapshot())==wide_after, 'Wider draft was not restored')
    edit()
    browser.click('#painterArea')
    wait(startup,'Starter painter did not reopen')
    wait(lambda: browser.snapshot() and census(browser.snapshot())==n3,'Wider workspace replaced the existing starter draft')
    events['09-map-auto-scope']=auto
    reduce_motion(True)
    panel(True)
    opener = browser.js("""
        const p=document.querySelector('#panel'), r=document.querySelector('#lakeWalk').getBoundingClientRect(), b=p.getBoundingClientRect();
        return r.height>0 && r.top>=b.top && r.bottom<=Math.min(b.bottom,innerHeight);
    """)
    assert opener, 'The lake entry is below the unopened Explore fold'
    take('11-civic-card-before-opening')
    before_civic = browser.snapshot()
    browser.click('#lakeWalk')
    wait(lambda: browser.snapshot()['pose']['mode']=='street', 'Lake walk did not enter Street')
    pose = browser.snapshot()['pose']
    assert [pose['x'],pose['north']]==[1455.5,345.9], pose
    footway = browser.js("""
        const r=document.querySelector('#world canvas').getBoundingClientRect(), p=window.__voxelProof.project([1456.3,.11,311.1]);
        return p && p.x>r.left+r.width*.28 && p.x<r.right-r.width*.28 && p.y>r.top+r.height*.30 && p.y<r.bottom-r.height*.05;
    """)
    assert footway, (pose, 'Mapped footway is not in the useful street frame')
    assert browser.js("return document.querySelector('#osmFeature').href.endsWith('/way/40212199') && document.querySelector('#surfaceControls').hidden"), 'Lake was not a read-only mapped feature'
    assert census(browser.snapshot())==census(before_civic) and browser.snapshot()['meshBuilds']==before_civic['meshBuilds'], 'The civic visit rebuilt or changed painter geometry'
    take('12-civic-east-bank','11-civic-card-before-opening')
    panel(True)
    browser.click('#lakeOverview')
    wait(lambda: browser.snapshot()['pose']['mode']=='orbit', 'Shoreline did not open Aerial')
    pose45 = browser.snapshot()['pose']
    assert [pose45['x'],pose45['north'],pose45['distance']]==[1413,349,420], pose45
    take('13-civic-shoreline','12-civic-east-bank')
    panel(True)
    if not browser.js("return document.querySelector('[data-layer=roads]').closest('details').open"):
        browser.click('details:has([data-layer=roads]) > summary')
    for layer in ('roads', 'water'):
        if browser.js("return document.querySelector(arguments[0]).checked", f'[data-layer={layer}]'):
            browser.click(f'[data-layer={layer}]')
    browser.click('#lakeGuide')
    wait(lambda: browser.js("return !document.querySelector('#map').hidden && document.querySelector('#map').width>100"), 'No civic footway map')
    browser.request('/execute/async', {'script': 'const done=arguments[0];requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))', 'args': []})
    guide = browser.js("""
        const c=document.querySelector('#map'), data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let trail=0, water=0;
        for(let i=0;i<data.length;i+=4){
            if(data[i]===237&&data[i+1]===196&&data[i+2]===119)trail++;
            if(data[i]===25&&data[i+1]===84&&data[i+2]===91)water++;
        }
        return {trail,water,roadsEnabled:document.querySelector('[data-layer=roads]').checked,
                waterEnabled:document.querySelector('[data-layer=water]').checked};
    """)
    assert guide['trail']>40 and guide['water']>100 and not guide['roadsEnabled'] and not guide['waterEnabled'], guide
    take('14-civic-footway-map','13-civic-shoreline','#map')
    assert census(browser.snapshot())==n3, 'Civic view changed the starter draft'
    events['civic-walk']={'street':pose,'aerial':pose45,'unchangedDraft':len(n3),'guide':guide}
    architecture = {}
    for scope, extra, label in [('starter','', 'street'),('wider','&painter-area=sector3-road-frame','aerial')]:
        paired = []
        for mode, param in [('legacy','&facade=legacy'),('street-style','')]:
            browser.request('/url', {'url': candidate+extra+param})
            wait(startup, 'Building comparison failed to boot')
            wait(lambda: browser.snapshot(), 'Building comparison is missing its render proof')
            if scope=='wider':
                wait(lambda: browser.js('return window.__voxelProof.mapAuto()'), 'Building comparison is not using wider scope')
            else:
                street()
            lighting('day')
            pose = browser.snapshot()['pose']
            canvas = browser.request('/element', {'using':'css selector','value':'#world canvas'})['element-6066-11e4-a52e-4f735466cecf']
            pixels = base64.b64decode(browser.request('/element/'+canvas+'/screenshot'),validate=True)
            assert pixels.startswith(b'\x89PNG\r\n\x1a\n') and len(pixels)>4000
            take(f'architecture-{scope}-{label}-{mode}')
            paired.append({'pose':pose,'canvas_sha256':hashlib.sha256(pixels).hexdigest()})
        assert paired[0]['pose']==paired[1]['pose'], (scope,paired)
        assert paired[0]['canvas_sha256']!=paired[1]['canvas_sha256'], ('No visible architecture change',scope)
        architecture[scope] = paired
    events['architecture-matched']=architecture
    road16 = {}
    for variant, flag in [('before','&road16-detail=off'),('after','')]:
        browser.request('/url', {'url': candidate+'&painter-area=sector3-road-frame'+flag})
        wait(startup, 'Road 16 did not load')
        shape=wait(lambda: browser.js('return window.__voxelProof?.mapAuto()??null'), 'Road 16 must use the wider Painter')
        assert shape==auto, 'Road 16 changed the editable map or source coverage'
        before=browser.snapshot()
        frames={}
        for name, mode in [('Street','street'),('Aerial','orbit')]:
            panel(True)
            browser.click('#road16'+name)
            wait(lambda: browser.snapshot()['pose']['mode']==mode, 'Road 16 '+name+' did not open')
            lighting('day')
            assert census(browser.snapshot())==census(before), 'Road 16 tour changed the user’s draft'
            assert browser.snapshot()['meshBuilds']==before['meshBuilds'], 'Road 16 tour rebuilt the Painter mesh'
            frame=browser.js("""
                const p=window.__voxelProof,v=document.querySelector('#world canvas').getBoundingClientRect();
                return {view:[v.width,v.height], points:[[1587,0,51],[1596,8,52],[1598,4,61]].map(x=>p.project(x))};
            """)
            assert all(frame['points']), frame
            canvas = browser.request('/element', {'using':'css selector','value':'#world canvas'})['element-6066-11e4-a52e-4f735466cecf']
            pixels=base64.b64decode(browser.request('/element/'+canvas+'/screenshot'),validate=True)
            assert pixels.startswith(b'\x89PNG\r\n\x1a\n') and len(pixels)>4000
            frames[name]={'camera': {'pose':browser.snapshot()['pose'], **frame}, 'sha256':hashlib.sha256(pixels).hexdigest()}
            take(f'road16-{name.lower()}-{variant}')
        road16[variant]=frames
    for name in ('Street','Aerial'):
        before,after=road16['before'][name],road16['after'][name]
        assert before['camera']==after['camera'], ('Road 16 camera mismatch',name,before,after)
        assert before['sha256']!=after['sha256'], ('No Road 16 geometry change',name)
    events['road16-matched']=road16
    def compact_tour_control():
        return browser.js("""
            const panel=document.querySelector('#panel'), b=document.querySelector('#road16Street');
            const r=b.getBoundingClientRect(), p=panel.getBoundingClientRect(), root=document.documentElement;
            const vw=root.clientWidth, vh=root.clientHeight, viewport=window.visualViewport;
            const bounds=e=>[e.left,e.top,e.right,e.bottom];
            const tag=e=>e?{tag:e.tagName,id:e.id,classes:[...e.classList]}:null;
            const x=(r.left+r.right)/2, y=(r.top+r.bottom)/2, target=document.elementFromPoint(x,y);
            const top=Math.max(0,p.top), bottom=Math.min(vh,p.bottom);
            let wheel=null;
            for(const f of [.5,.25,.75])for(const g of [.8,.65,.35,.2]){
                const a=p.left+(p.right-p.left)*g, z=top+(bottom-top)*f, e=document.elementFromPoint(a,z);
                if(!wheel&&top<bottom&&panel.contains(e)&&!e.closest('input,select,textarea,.results')){
                    wheel={x:a,y:z,deltaY:y-(top+bottom)/2,target:tag(e)};
                }
            }
            return {viewport:[innerWidth,innerHeight,vw,vh,viewport.width,viewport.height,viewport.scale],
                    panelHidden:panel.hidden,buttonHidden:b.hidden,buttonDisabled:b.disabled,box:bounds(r),panel:bounds(p),
                    scroll:[panel.scrollTop,panel.scrollHeight,panel.clientHeight],target:tag(target),wheel,
                    pointer:!b.hidden&&!b.disabled&&b.contains(target)?{x,y}:null,
                    pose:window.__voxelProof?.snapshot().pose??null};
        """)

    def road16_street(label=None, compact=None):
        if not compact:
            panel(True)
            browser.click('#road16Street')
            wait(lambda: browser.snapshot()['pose']['mode']=='street', 'Road 16 Street did not open')
            lighting('day')
            time.sleep(.4)
            return
        evidence={'requested':compact,'states':[]}
        path=output/f'road16-control-{label}.json'
        def inspect(stage):
            f=compact_tour_control()
            evidence['states'].append({'stage':stage,**f})
            path.write_text(json.dumps(evidence,indent=2)+'\n')
            return f
        try:
            inspect('before-viewport-settles')
            wait(lambda: browser.js('return [innerWidth,innerHeight]')==list(compact), 'Requested compact viewport did not settle',10)
            panel(True)
            f=inspect('explore-open')
            for step in range(6):
                if f['pointer']:
                    break
                wheel=f['wheel']
                assert wheel and abs(wheel['deltaY'])>1, ('No scrollable user path to Road 16 Street',f)
                browser.request('/goog/cdp/execute', {'cmd':'Input.dispatchMouseEvent','params':{
                    'type':'mouseWheel','x':wheel['x'],'y':wheel['y'],'deltaX':0,'deltaY':wheel['deltaY']}})
                initial=f['scroll'][0]
                wait(lambda: (q:=compact_tour_control())['pointer'] or q['scroll'][0]!=initial, 'Explore wheel did not scroll to the Road 16 control',3)
                f=inspect(f'after-wheel-{step+1}')
            assert f['pointer'], ('Road 16 Street is not user-reachable in the compact viewport',f)
            browser.js("""
                const b=document.querySelector('#road16Street');
                window.__judgeTourHit=null;
                b.addEventListener('click',e=>{window.__judgeTourHit=e.isTrusted&&b.contains(e.target)},{capture:true,once:true});
            """)
            browser.mouse(f['pointer'],'click','left')
            assert browser.js("""return window.__judgeTourHit===true&&document.querySelector('#panel').hidden
                &&document.querySelector('#scene').classList.contains('is-road16-street')"""), 'Trusted compact Road 16 click did not open the tour'
            assert browser.snapshot()['pose']['mode']=='street', 'Compact Road 16 did not enter Street'
            if browser.snapshot()['pose']['lighting']!='day':
                lighting('day')
            assert browser.snapshot()['pose']['lighting']=='day', 'Compact Road 16 did not keep the matched day lighting'
            time.sleep(.4)
            inspect('street-open')
        except Exception as err:
            evidence['error']={'message':str(err),'notes':getattr(err,'__notes__',[])}
            path.write_text(json.dumps(evidence,indent=2)+'\n')
            try:
                inspect('failure')
                take(f'road16-control-{label}-failure')
            except Exception:
                pass
            raise

    def hud_frame():
        return browser.js("""
            const p=window.__voxelProof, map=document.querySelector('#mini'), tray=document.querySelector('.navtray');
            const mini=map.parentElement, reset=document.querySelector('#reset');
            const css=e=>getComputedStyle(e);
            const box=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
            const s=p.snapshot(), world=document.querySelector('#world canvas');
            const entries=['w167772861','w167772873'].map(id=>{
                const c=s.cells.find(c=>c.mappedId===id), i=c.frontEdges[0], a=c.corners[i], b=c.corners[(i+1)%4];
                return [.18,.5].map(t=>{
                    const where=p.project([a[0]+t*(b[0]-a[0]),1.25,a[1]+t*(b[1]-a[1])]);
                    const hit=document.elementFromPoint(where.x,where.y);
                    return {where,hit:hit===world?'world':hit===map?'mini':hit===tray?'navtray':hit?.id??null,
                            target:hit?{tag:hit.tagName,id:hit.id,classes:[...hit.classList]}:null};
                });
            });
            return {entry:entries[0],left:entries[1],pose:s.pose,map:box(map),reset:box(reset),tray:box(tray),
                    input:[css(tray).pointerEvents,css(map).pointerEvents,css(reset).pointerEvents],transform:css(mini).transform,
                    view:box(world),art:map.toDataURL(),north:!!document.querySelector('.mini-card .north')?.getBoundingClientRect().width};
        """)

    def plant_hud(kind=None):
        browser.js("""
            document.getElementById('judge-hud-plant')?.remove();
            if(arguments[0]){
                const s=document.createElement('style');s.id='judge-hud-plant';
                const scope='.is-road16-street #panel[hidden] ~ .navtray';
                s.textContent=scope+(arguments[0]==='old-dock'?' .mini-card{transform:none!important}':'{pointer-events:auto!important}');
                document.head.append(s);
            }
        """, kind)

    def gate_visible(frame):
        assert [v['hit'] for v in frame['entry']]==['world','world'], 'Road 16 wide right entry is still covered'

    def reject_covered(frame):
        try:
            gate_visible(frame)
        except AssertionError as e:
            assert str(e)=='Road 16 wide right entry is still covered'
        else:
            raise AssertionError('Planted HUD occlusion escaped the wide visibility gate')

    def frame_summary(frame):
        return {k:v if k!='art' else hashlib.sha256(v.encode()).hexdigest() for k,v in frame.items()}

    def map_click(frame, *, planted_late_read=False):
        browser.js("""
            const m=document.querySelector('#mini'), sample={};
            const at=e=>{
                const r=m.getBoundingClientRect();
                return {normalized:[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height],
                        client:[e.clientX,e.clientY],rect:[r.left,r.top,r.width,r.height],trusted:e.isTrusted&&e.target===m};
            };
            window.__judgeMapHit=sample;
            m.addEventListener('click',e=>{sample.capture=at(e)},{once:true,capture:true});
            m.addEventListener('click',e=>{sample.late=at(e)},{once:true});
        """)
        browser.click('#mini')
        sample=browser.js('return window.__judgeMapHit')
        assert sample.keys()=={'capture','late'}, sample
        capture,late=sample['capture'],sample['late']
        hit=capture['normalized']
        def centered(point):
            return len(point)==2 and all(abs(v-.5)<.01 for v in point)
        assert capture['trusted'] and late['trusted'] and capture['client']==late['client'], sample
        assert capture['rect']==frame['map'] and centered(hit), sample
        if planted_late_read:
            assert capture['rect'][1:]==late['rect'][1:] and late['rect'][0]>capture['rect'][0], sample
            assert not centered(late['normalized']), ('Late layout witness wrongly passed the centered check',sample)
        else:
            assert capture==late, sample
        pose=browser.snapshot()['pose']
        assert abs(pose['x']-frame['pose']['x'])+abs(pose['north']-frame['pose']['north'])>1, 'Minimap click did not navigate'
        assert not browser.js("return document.querySelector('#scene').classList.contains('is-road16-street')"), 'Jump did not clear Road 16 dock'
        return {'hit':hit,'pose':pose},sample

    hud = {}
    for size in [None,(390,844),(1180,480)]:
        name='wide' if not size else f'{size[0]}x{size[1]}'
        if size:
            browser.request('/goog/cdp/execute',{'cmd':'Emulation.setDeviceMetricsOverride','params':{
                'width':size[0],'height':size[1],'deviceScaleFactor':1,'mobile':False}})
        road16_street(name+'-before',size)
        plant_hud('old-dock')
        before=hud_frame()
        draft=census(browser.snapshot())
        take('road16-hud-'+name+'-before')
        if not size:
            assert [v['hit'] for v in before['entry']]==['mini','mini'], 'Planted old dock did not cover its known entry points'
            reject_covered(before)
        before_jump,before_click=map_click(before)
        road16_street(name+'-after',size)
        plant_hud()
        after=hud_frame()
        take('road16-hud-'+name+'-after')
        diag={'before':frame_summary(before),'after':frame_summary(after)}
        (output/f'road16-hud-{name}-diagnostic.json').write_text(json.dumps(diag,indent=2)+'\n')
        assert all(before[k]==after[k] for k in ['pose','view','reset','art','north','tray']), 'Road 16 changed the camera, Reset or navigation artwork'
        assert before['north'] and before['map'][1:]==after['map'][1:], 'Minimap lost north, changed size or moved vertically'
        assert all([v['where'] for v in before[k]]==[v['where'] for v in after[k]] for k in ['entry','left']), 'Entry projection moved'
        if size:
            assert after['view'][2:]==list(size) and before['map']==after['map'], 'Compact viewport changed its minimap'
        else:
            gate_visible(after)
            assert shots['road16-hud-'+name+'-before']!=shots['road16-hud-'+name+'-after'], 'No rendered change in the wide HUD pair'
            assert after['input']==['none','auto','auto'], 'Navigation controls lost input or the transparent tray captures input'
            plant_hud('opaque-tray')
            masked=hud_frame()
            diag['plantedTray']=frame_summary(masked)
            (output/f'road16-hud-{name}-diagnostic.json').write_text(json.dumps(diag,indent=2)+'\n')
            assert masked['map']==after['map'] and [v['hit'] for v in masked['entry']]==['navtray','navtray'], 'Planted transparent tray did not reproduce the original Chrome blocker'
            reject_covered(masked)
            plant_hud()
            gate_visible(hud_frame())
            assert [v['hit'] for v in after['left']]==['world','world'], 'Wide minimap covered a left-side entry'
            assert before['map'][0]>before['view'][2]/2>after['map'][0], 'Wide minimap did not dock left'
            panel(True)
            assert hud_frame()['map']==before['map'], 'Minimap overlaid the open Explore panel'
            panel(False)
            assert hud_frame()['map']==after['map'], 'Closing Explore did not restore the wide minimap'
        after_jump,after_click=map_click(after,planted_late_read=not size)
        assert before_jump==after_jump, ('Minimap click no longer reaches the same target',name,before_jump,after_jump)
        assert census(browser.snapshot())==draft, 'Minimap or Road 16 tour changed the draft'
        hud[name]={**diag,'matchedJump':after_jump,'beforeClick':before_click,'afterClick':after_click}

    browser.request('/goog/cdp/execute',{'cmd':'Emulation.clearDeviceMetricsOverride','params':{}})
    road16_street()
    gate_visible(hud_frame())
    for trigger,mode in [('[data-mode=map]','map'),('[data-mode=orbit]','orbit'),('#reset','orbit'),('#painterStreet','street')]:
        road16_street()
        if trigger=='#painterStreet':
            panel(True)
        browser.click(trigger)
        assert browser.js("""
            const q=document.querySelector('#scene'),m=document.querySelector('#mini'),r=m.getBoundingClientRect();
            return !q.classList.contains('is-road16-street')&&r.left>innerWidth/2
                &&document.querySelector('[data-mode='+arguments[0]+']').getAttribute('aria-pressed')==='true';
        """, mode), ('Road 16 minimap remained scoped after leaving tour',trigger)
    events['road16-minimap']={'layouts':hud,'plantedOldDockRejected':True,'plantedTrayInterceptRejected':True,'plantedLateClickReadRejected':True,
                              'cleanup':['jump','map','orbit','reset','road6']}
    receipt = {'baseline_commit': BASELINE, 'head': head,
               'scope': 'actual localhost Pages app and real Chrome pointer/keyboard, no application setters',
               'events': events, 'screenshot_sha256': shots}
    (output/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')

def main():
    output = Path(sys.argv[1])
    assert sys.argv[2:] in ([],['--civic-baseline'],['--civic-candidate'],['--floor-cuts'])
    floor_cuts = sys.argv[2:]==['--floor-cuts']
    civic = sys.argv[2].removeprefix('--civic-') if len(sys.argv)==3 and not floor_cuts else None
    output.mkdir(parents=True, exist_ok=bool(civic))
    if not floor_cuts:
        assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT/'baseline',text=True).strip()==BASELINE
        assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT/'main-reference',text=True).strip()=='4ae1042d99fb837abbbd8ddfb613bd34d7981ec1'
    chrome, driver = matching_binaries()
    http = ThreadingHTTPServer(('127.0.0.1',0), partial(SimpleHTTPRequestHandler,directory=ROOT))
    threading.Thread(target=http.serve_forever,daemon=True).start()
    port = free_port()
    driver_url = f'http://127.0.0.1:{port}'
    with TemporaryDirectory(prefix='uttara-voxel-') as tmp, (output/(f'driver-civic-{civic}.log' if civic else 'driver.log')).open('w') as log:
        with subprocess.Popen([str(driver),'--port='+str(port),'--allowed-ips=127.0.0.1'],stdout=log,stderr=subprocess.STDOUT) as proc:
            try:
                remote = Browser(driver_url,'')
                def driver_ready():
                    try:
                        return remote.request('/status').get('ready')
                    except urllib.error.URLError:
                        return False
                wait(driver_ready,'ChromeDriver did not start',10)
                args=['--headless=new','--no-first-run','--mute-audio','--disable-background-networking','--window-size=1280,820',
                      '--force-device-scale-factor=1','--use-gl=angle','--use-angle=swiftshader','--user-data-dir='+tmp]
                options={'browserName':'chrome','goog:chromeOptions':{'binary':str(chrome),'args':args}}
                session=remote.request('/session',{'capabilities':{'alwaysMatch':options}})
                browser=Browser(driver_url,'/session/'+session['sessionId'])
                try:
                    run(browser,f'http://127.0.0.1:{http.server_port}',output,civic,floor_cuts)
                finally:
                    browser.request('',method='DELETE')
            finally:
                proc.terminate()
                http.shutdown()

if __name__=='__main__':
    main()
