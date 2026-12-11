import argparse
import base64
from functools import partial
from http.server import ThreadingHTTPServer
import json
import math
from pathlib import Path
import subprocess
from time import monotonic
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.error import URLError

ROOT = Path(__file__).resolve().parents[1]
BASE = '9429d6cff6390ec7b329cb284559a22556bcf143'
WIDTH, HEIGHT = 2048, 677
PREFIX = 'sector3-road-frame:w24525346:11106946393:266684321:266684321:'
A, B, C = IDS = tuple(PREFIX + f'{n}:0' for n in range(3))
SAVE = 'uttara-painter-sector3-road-frame-v1-ground-v2'
QUERY = '?painter-area=sector3-road-frame&voxel-proof=1'
PAINT_CENTER = (1657.55, 197.8)
HERO_CENTER = (1648.0, 197.8)
STREET_EYE = (1642.5, 197.8)
LIGHTS = {'day': 'Day', 'night': 'Night'}


def verify_desktop_edit(events, aim, before, expected):
    trace = [{k:v for k,v in e.items() if k != 'voxels'} for e in events]
    assert [e['type'] for e in events] == ['pointerdown', 'pointerup'], trace
    down, up = events
    assert all(e['trusted'] and e['canvas'] and e['pointer']=='mouse' and e['primary'] and e['button']==0
               and (e['x'],e['y'])==(aim['x'],aim['y']) for e in events), trace
    assert type(down['id']) is int and down['id'] == up['id'] and (down['buttons'],up['buttons']) == (1,0), trace
    # The Painter applies desktop edits on pointerdown. On pointerup the same ray may hit the new mesh.
    assert down['hit'] == aim['hit'], ('pointerdown did not hit the expected surface', aim['hit'], down['hit'])
    for e, rows in zip(events, (before, expected)):
        actual = {(c,l):k for c,l,k in e['voxels']}
        assert len(actual) == len(e['voxels']) and actual == rows, (e['type'], sorted(actual.items() ^ rows.items()))


class Journey:
    def __init__(self, m, helpers, b, origin, out, plant_wrong_target=False):
        self.m, self.b, self.origin, self.out = m, b, origin, out
        self.plant_wrong_target = plant_wrong_target
        self.sha = helpers.SHA
        self.receipt = {'completed': False, 'pointers': [], 'views': {}, 'frames': {}, 'drafts': {}}
        self.started = monotonic()
        self.cdp('Emulation.setDeviceMetricsOverride', width=WIDTH, height=HEIGHT, deviceScaleFactor=1, mobile=False)
        self.cdp('Emulation.setEmulatedMedia', features=[{'name':'prefers-reduced-motion','value':'reduce'}])

    def checkpoint(self, phase):
        self.receipt['lastPhase'] = phase
        self.receipt['elapsedSec'] = round(monotonic() - self.started, 3)
        path = self.out/'draft-kit-browser-receipt.json'
        pending = path.with_name('.'+path.name+'.tmp')
        pending.write_text(json.dumps(self.receipt, indent=2)+'\n')
        pending.replace(path)

    def cdp(self, cmd, **params):
        return self.b.request('/goog/cdp/execute', {'cmd': cmd, 'params': params})

    def pose(self):
        return self.b.snapshot()['pose']

    def state(self):
        return self.m.census(self.b.snapshot())

    def persisted(self, rows):
        raw = self.b.js('return localStorage.getItem(arguments[0])', SAVE)
        assert isinstance(raw, str), 'A genuine edit must have created the old-format draft'
        assert {(r['cellId'], r['level']): r['swatch'] for r in json.loads(raw)['voxels']} == rows
        assert self.state() == rows
        return raw

    def tick(self):
        self.m.stable(self.b)
        self.b.request('/execute/async', {'args': [], 'script': 'const d=arguments[0];requestAnimationFrame(()=>requestAnimationFrame(()=>d(true)))'})

    def load(self, variant, rows=None, raw=None):
        mount, suffix = ('stock','') if variant == 'stock' else ('new','&kit=uttara' if variant == 'on' else '')
        self.b.request('/url', {'url': f'{self.origin}/{mount}/index.html{QUERY}{suffix}'})
        self.m.wait(lambda: self.b.js("return !!window.__voxelProof&&document.querySelector('#startup').hidden&&window.__voxelProof.mapAuto()?.scope==='sector3-road-frame'"), 'Wider painter startup', 75)
        if rows is not None:
            assert self.state() == rows
            assert self.persisted(rows) == raw, f'{variant} rewrote the saved voxel bytes'
        assert self.b.js("return matchMedia('(prefers-reduced-motion: reduce)').matches")
        s = self.b.snapshot()
        assert len(s['cells']) == 389
        if not hasattr(self, 'cells'):
            self.cells = {v['id']:v for v in s['cells'] if v['id'] in IDS}
            assert list(sorted(self.cells)) == list(IDS)
            assert all(3 in c['frontEdges'] and c.get('mappedId') is None for c in self.cells.values())
            for left, right in ((A,B),(B,C)):
                assert len(set(self.cells[left]['cornerIds']) & set(self.cells[right]['cornerIds'])) == 2
            self.grid = s['cells']
            self.bounds = self.b.request('/execute/async', {'args': [], 'script': "const d=arguments[0];fetch('./data/world.json').then(r=>r.json()).then(w=>d(w.bounds),e=>d(String(e)));"})
            assert len(self.bounds) == 4
        assert s['cells'] == self.grid, f'{variant} changed real lots'
        self.tick()

    def mode(self, name):
        self.b.click(f'[data-mode={name}]')
        assert self.b.js("return document.querySelector('[data-mode='+arguments[0]+']').getAttribute('aria-pressed')", name) == 'true'

    def panel(self, show):
        if self.b.js("return !document.querySelector('#panel').hidden") != show:
            self.b.click('#panelToggle')

    def light(self, key):
        self.panel(True)
        if not self.b.js("return document.querySelector('#panel .lights').closest('details').open"):
            self.b.click('#panel .options:has(.lights) > summary')
        self.b.click(f'#panel [data-light={key}]')
        assert self.b.js("const k=document.querySelector('[data-light='+arguments[0]+']');return [k.textContent.trim(),k.getAttribute('aria-pressed')]", key) == [LIGHTS[key], 'true']
        assert self.pose()['lighting'] == key
        self.panel(False)

    def over_canvas(self, p):
        return self.b.js("return document.elementFromPoint(arguments[0],arguments[1])===document.querySelector('#world canvas')", p['x'], p['y'])

    def mini(self, target):
        p = self.b.js("""
            const m=document.querySelector('#mini'),r=m.getBoundingClientRect(),[x,z]=arguments[0],[l,d,h,u]=arguments[1];
            const s=Math.min(m.width/(h-l),m.height/(u-d))*.95;
            return {x:r.x+(m.width/2+(x-(l+h)/2)*s)*r.width/m.width,y:r.y+(m.height/2-(z-(d+u)/2)*s)*r.height/m.height};
        """, list(target), self.bounds)
        assert self.b.js("return document.elementFromPoint(arguments[0],arguments[1])?.id==='mini'", p['x'], p['y'])
        self.b.mouse(p, 'click', 'left')
        self.tick()

    def drag(self, dx, dy, button):
        if not dx and not dy:
            return
        assert abs(dx) <= 360 and abs(dy) <= 300
        x, y = (160 if dx >= 0 else 1090), (175 if dy >= 0 else 405)
        assert self.over_canvas({'x':x,'y':y}), (x,y)
        flag = 4 if button == 'middle' else 1
        for event, px, py, key, buttons, clicks in [
            ('mouseMoved', x, y, 'none', 0, 0), ('mousePressed', x, y, button, flag, 1),
            ('mouseMoved', x+dx, y+dy, 'none', flag, 0), ('mouseReleased', x+dx, y+dy, button, 0, 1),
        ]:
            self.cdp('Input.dispatchMouseEvent', type=event, x=px, y=py, button=key, buttons=buttons, clickCount=clicks)
        self.tick()

    def position(self, target, street):
        for _ in range(12):
            p = self.pose()
            x, n = target[0]-p['x'], target[1]-p['north']
            if math.hypot(x,n) <= .10:
                return
            h = math.radians(p['heading'])
            step = .04 if street else p['distance']*.00135
            dx = round(-(math.cos(h)*x-math.sin(h)*n)/step)
            dy = round((math.sin(h)*x+math.cos(h)*n)/step)
            self.drag(max(-300,min(300,dx)), max(-300,min(300,dy)), 'middle')
        raise AssertionError(('Camera pan failed', target, self.pose()))

    def heading(self, angle, street):
        for _ in range(4):
            delta = (angle-math.radians(self.pose()['heading'])+math.pi)%(2*math.pi)-math.pi
            if abs(delta) <= .0028:
                return
            self.drag(max(-360,min(360,round(delta/(.0055 if street else -.0055)))), 0, 'left')
        raise AssertionError(('Camera turn failed', angle, self.pose()))

    def edit(self, rig, yaw=.15):
        self.mode('orbit')
        self.b.click('#reset')
        self.mode('edit')
        self.panel(False)
        target = HERO_CENTER if rig else PAINT_CENTER
        self.mini(target)
        assert abs(self.pose()['distance']-310) < .1, self.pose()
        for delta in ([-457,-457,-457,-100] if rig else [-457,-457]):
            self.cdp('Input.dispatchMouseEvent', type='mouseWheel', x=650, y=210, deltaX=0, deltaY=delta)
        self.tick()
        low, high = (39,41) if rig else (85,88)
        assert low < self.pose()['distance'] < high, self.pose()
        self.position(target, False)
        if rig or yaw != .15:
            self.b.click('#painterMove')
            self.heading(1.10 if rig else yaw, False)
            if rig:
                self.drag(0,-6,'left')
            self.b.click('#painterMove')
        assert self.b.js("return document.querySelector('#painterMove').getAttribute('aria-pressed')") == 'false'

    def street(self):
        self.mode('orbit')
        self.b.click('#reset')
        self.mode('street')
        self.panel(False)
        self.mini((1648.5,196.5))
        assert self.pose()['mode'] == 'street'
        self.position(STREET_EYE, True)
        self.heading(math.pi/2, True)
        self.drag(0,-28,'left')
        assert self.b.js("return document.querySelector('#painterTools').hidden")

    def point(self, p):
        return self.b.js("return window.__voxelProof.project(arguments[0])", p)

    def hit(self, cell, face, level, extra=None):
        p = self.b.js("""
            const [id,face,level,extra]=arguments,p=window.__voxelProof,c=p.snapshot().cells.find(v=>v.id===id),dom=document.querySelector('#world canvas');
            const h=(x,y)=>{
                if(document.elementFromPoint(x,y)!==dom)return null;
                const q=p.pick(x,y);
                return q?.cellId===id&&q.face===face&&q.level===level&&Object.entries(extra).every(([k,v])=>q[k]===v)?q:null;
            };
            const valid=(x,y)=>{
                const hit=h(x,y);
                return hit&&[[0,2],[0,-2],[2,0],[-2,0]].every(([a,b])=>h(x+a,y+b))?{x,y,hit}:null;
            };
            if(face==='ground')for(const [a,b] of [c.centroid,...c.corners.map(q=>q.map((v,i)=>(v+c.centroid[i]*3)*.25))]){
                const q=p.project([a,.20,b]);
                if(q){const r=valid(Math.round(q.x),Math.round(q.y));if(r)return r}
            }
            const pts=c.corners.flatMap(([x,z])=>[.2+3.2*level,.2+3.2*(level+1)].map(y=>p.project([x,y,z])));
            if(pts.some(q=>!q))return null;
            const [xmin,xmax]=[Math.min(...pts.map(q=>q.x)),Math.max(...pts.map(q=>q.x))];
            const [ymin,ymax]=[Math.min(...pts.map(q=>q.y)),Math.max(...pts.map(q=>q.y))];
            for(let y=Math.max(4,Math.floor(ymin)-3);y<Math.min(innerHeight-4,Math.ceil(ymax)+4);y+=2)
            for(let x=Math.max(4,Math.floor(xmin)-3);x<Math.min(innerWidth-4,Math.ceil(xmax)+4);x+=2){
                const r=valid(x,y);if(r)return r;
            }
            return null;
        """, cell, face, level, extra or {})
        assert p, ('No actual visible Painter face with ±2px margin', cell, face, level, extra, self.pose())
        return p

    def edit_step(self, name, source, face, level, target, brush=None, neighbor=None):
        before = self.state()
        if brush:
            self.b.click(f'[data-painter-brush={brush}]')
        else:
            self.b.click('#painterErase')
            assert self.b.js("return document.querySelector('#painterErase').getAttribute('aria-pressed')") == 'true'
        p = self.hit(source,face,level,{'neighborId':neighbor} if neighbor else None)
        self.b.js("""
            const d=document.querySelector('#world canvas'), proof=window.__voxelProof, trace=[], capture=new AbortController();
            window.uttaraArtInput=trace;
            window.uttaraArtStopInput=()=>capture.abort();
            for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])d.addEventListener(type,e=>{
                if(type==='pointermove'&&!trace.length)return;
                const hit=proof.pick(e.clientX,e.clientY), s=proof.snapshot();
                trace.push({type,trusted:e.isTrusted,pointer:e.pointerType,id:e.pointerId,primary:e.isPrimary,
                    x:e.clientX,y:e.clientY,button:e.button,buttons:e.buttons,canvas:e.target===d,
                    hit,meshBuilds:s.meshBuilds,voxels:s.voxels.map(v=>[v.cellId,v.level,v.swatch])});
            },{capture:true,signal:capture.signal});
        """)
        try:
            self.b.mouse(p,'click','left')
        finally:
            self.b.js('window.uttaraArtStopInput()')
        self.tick()
        events = self.b.js('return window.uttaraArtInput')
        expected = before.copy()
        if brush:
            assert target not in before
            expected[target] = brush
        else:
            assert target in before
            del expected[target]
        aim = p
        if self.plant_wrong_target and not self.receipt['pointers']:
            aim = {**p, 'hit': {**p['hit'], 'cellId': C if source != C else A}}
        verify_desktop_edit(events, aim, before, expected)
        builds = self.b.snapshot()['meshBuilds']
        assert builds > events[0]['meshBuilds'], ('Expected an updated Painter mesh after the edit', builds, events[0]['meshBuilds'])
        for e in events:
            e['pieceCount'] = len(e.pop('voxels'))
        raw = self.persisted(expected)
        status = self.b.js("return document.querySelector('#painterStatus').textContent")
        self.receipt['pointers'].append({'stage':name,'source':[source,face,level],'target':target,'brush':brush,
                                        'events':events,'consumedEvent':'pointerdown','finalMeshBuilds':builds,
                                        'saveSHA256':self.sha(raw.encode()),'status':status})
        return expected, raw, status

    def world_front(self, cell, t, y, inset=0):
        a, b, d, f = [self.cells[cell]['corners'][(3+i)%4] for i in range(4)]
        x,n = [((1-t)*a[i]+t*b[i])*(1-inset)+((1-t)*f[i]+t*d[i])*inset for i in range(2)]
        return [x,y,n]

    def capture(self, variant, stage, view, key):
        start = monotonic()
        self.light(key)
        self.b.mouse(self.b.js("const r=document.querySelector('#panelToggle').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}"),'hover')
        self.tick()
        assert not self.b.snapshot()['preview']
        points = [self.world_front(c,t,y) for c in IDS for t in (0,1) for y in (.20,6.6)]
        vertices = [[x,y,n] for c in IDS for x,n in self.cells[c]['corners'] for y in (.20,6.6)] if view=='edit' else points
        data = self.b.js("""
            const p=window.__voxelProof,d=document.querySelector('#world canvas'),r=d.getBoundingClientRect(),pose=p.snapshot().pose;
            delete pose.lighting;
            const anchor=arguments[1].map(v=>p.project(v));if(anchor.some(v=>!v))return null;
            return {pose,anchors:arguments[0].map(v=>p.project(v)),bounds:anchor,canvas:[r.x,r.y,r.width,r.height],
                    size:[innerWidth,innerHeight,devicePixelRatio]};
        """, points, vertices)
        assert data and data['size'] == [WIDTH,HEIGHT,1] and data['canvas'] == [0,0,WIDTH,HEIGHT]
        bound = data.pop('bounds')
        l = math.floor(min(p['x'] for p in bound)) - 7
        t = math.floor(min(p['y'] for p in bound)) - 7
        r = math.ceil(max(p['x'] for p in bound)) + 7
        d = math.ceil(max(p['y'] for p in bound)) + 7
        assert 5 < l < r < WIDTH-5 and 73 < t < d < HEIGHT-35, (view,(l,t,r,d),data)
        ui = self.b.js("""
            const [l,t,r,b]=arguments[0];
            return [...document.querySelectorAll('.identity,.modes,.navtray,#panel,#painterTools,#painterReticle,#selection,footer,#tip')].filter(k=>{
                const p=k.getBoundingClientRect();return p.width&&p.height&&p.left<r&&p.right>l&&p.top<b&&p.bottom>t;
            }).map(k=>k.id||k.className);
        """, [l,t,r,d])
        assert not ui, ('UI would intrude in unlabeled scene crop',view,[l,t,r,d],ui)
        data['clip'] = {'x':l,'y':t,'width':r-l,'height':d-t,'scale':1}
        data['fronts'] = {name:[self.point(self.world_front(cell, u, y)) for u,y in [
                                   (lo,y0),(hi,y0),(hi,y1),(lo,y1)]]
                          for name,cell,lo,hi,y0,y1 in [
                              ('shop',A,.10,.90,.53,2.63),('occupied-upper',A,.15,.85,3.84,5.75),
                              ('passage',B,.05,.95,.45,2.94)]}
        if view not in self.receipt['views']:
            self.receipt['views'][view] = data
        assert self.receipt['views'][view] == data, (variant,stage,view,'Camera or anchors changed',data,self.receipt['views'][view])
        base = f'{variant}-{stage}-{view}-{key}'
        shot = self.cdp('Page.captureScreenshot',format='png',fromSurface=True,clip=data['clip'],captureBeyondViewport=False)['data']
        raw = base64.b64decode(shot,validate=True)
        assert raw.startswith(b'\x89PNG\r\n\x1a\n') and len(raw)>2000
        (self.out/(base+'.png')).write_bytes(raw)
        self.receipt['frames'][base] = {'sha256':self.sha(raw),'preset':LIGHTS[key],'uiExcluded':True,
                                       'captureSec':round(monotonic() - start, 3)}
        self.checkpoint('frame:'+base)
        return base

    def takes(self, variant, stage):
        self.edit(True)
        for light in LIGHTS:
            self.capture(variant,stage,'edit',light)
        self.street()
        for light in LIGHTS:
            self.capture(variant,stage,'street',light)
            if variant != 'stock':
                self.capture(variant,stage+'-repeat','street',light)

    def empty_controls(self, helpers):
        blank = None
        by_arm = {'stock': [], 'off': [], 'on': []}
        loads = []
        orders = (('stock', 'off', 'on'), ('off', 'on', 'stock'))
        for round_no, arms in enumerate(orders, 1):
            for variant in arms:
                self.load(variant)
                pathname, kit = self.b.js("return [location.pathname,new URLSearchParams(location.search).get('kit')]")
                assert pathname == ('/stock/index.html' if variant == 'stock' else '/new/index.html')
                assert kit == ('uttara' if variant == 'on' else None)
                actual = self.state()
                assert len(actual) == 508 and not any(c in IDS for c,l in actual)
                if blank is None:
                    blank = actual
                assert actual == blank
                time_origin = self.b.js('return performance.timeOrigin')
                assert time_origin not in [load['timeOrigin'] for load in loads], 'Expected fresh document'
                assert self.b.js('return localStorage.getItem(arguments[0])', SAVE) is None
                self.edit(True)
                names = [self.capture(variant, f'untouched-{round_no}-{take}', 'edit', 'day') for take in (1, 2)]
                assert self.state() == blank
                assert self.b.js('return localStorage.getItem(arguments[0])', SAVE) is None
                by_arm[variant].extend(names)
                loads.append({'arm': variant, 'round': round_no, 'timeOrigin': time_origin, 'frames': names})
        comparisons = {}
        for variant, names in by_arm.items():
            comparisons[variant] = [helpers.compare_pixels(self.b, self.out, names[0], name) for name in names[1:]]
        comparisons['buildDrift'] = helpers.compare_pixels(self.b, self.out, by_arm['stock'][0], by_arm['off'][0])
        comparisons['kitToggle'] = helpers.compare_pixels(self.b, self.out, by_arm['off'][0], by_arm['on'][0])
        frames = self.receipt['frames']
        # Preserve the exact old-vs-on PNG check, including its original on-then-stock load order.
        old, new = (by_arm[variant][2] for variant in ('stock', 'on'))
        png_equal = frames[old]['sha256'] == frames[new]['sha256']
        stable = all(not c['changed'] for variant in by_arm for c in comparisons[variant])
        verdict = 'inconclusive' if not stable else (
            'changed' if comparisons['buildDrift']['changed'] or comparisons['kitToggle']['changed'] else 'equal')
        self.receipt['untouchedControls'] = {'loads': loads, 'comparisons': comparisons,
                                            'decodedVerdict': verdict, 'legacyPngEqual': png_equal}
        self.checkpoint('untouched-comparisons')
        return blank, verdict == 'equal' and png_equal

    def stored_record(self, name, rows, raw):
        self.receipt['drafts'][name] = {'floors':len(rows),'bytes':len(raw.encode()),'sha256':self.sha(raw.encode()),
                                       'painted':sorted([c,l,k] for (c,l),k in rows.items() if c in IDS)}
        self.checkpoint('draft:'+name)

    def passage_picks(self):
        self.street()
        marks = [(t,1.12,.216) for t in (.111,.891)] + [(t,y,.216) for t in (.29,.50,.71) for y in (.67,1.18,2.18)]
        points = [self.point(self.world_front(B,*mark)) for mark in marks]
        assert all(self.over_canvas(p) for p in points)
        return [{'point':p,'hit':self.b.pick(p)} for p in points]

    def run(self, helpers):
        if self.plant_wrong_target:
            self.load('stock')
            self.edit(False)
            self.edit_step('old-shop-ground',A,'ground',0,(A,0),'shop')
            raise AssertionError('The wrong-target plant reached the end of a trusted edit')
        # Keep collecting artifacts on a pixel mismatch, but do not pass the gate.
        blank, empty_ok = self.empty_controls(helpers)
        visual_failures = [] if empty_ok else ['untouched-controls']

        # Real edits in the earlier build, followed by loading the same origin/browser save, not a synthetic import.
        self.edit(False)
        self.edit_step('old-shop-ground',A,'ground',0,(A,0),'shop')
        shop, old_raw, _ = self.edit_step('old-occupied-upper',A,'top',0,(A,1),'residence')
        assert shop == {**blank,(A,0):'shop',(A,1):'residence'}
        self.stored_record('old-draft',shop,old_raw)
        self.takes('stock','old-draft')
        self.load('off',shop,old_raw)
        self.takes('off','old-draft')
        self.load('on',shop,old_raw)
        self.takes('on','old-draft')

        # Work with the opt-in geometry: renew real targets after every click.
        self.edit(False)
        self.edit_step('middle-lower',B,'ground',0,(B,0),'residence')
        self.edit(False,2.18)
        self.edit_step('side-grow-middle-upper',A,'side',1,(B,1),'residence',neighbor=B)
        self.edit(False,1.10)
        self.edit_step('far-end-lower',C,'ground',0,(C,0),'residence')
        filled, filled_raw, _ = self.edit_step('far-end-upper',C,'top',0,(C,1),'residence')
        assert filled == {**shop,(B,0):'residence',(B,1):'residence',(C,0):'residence',(C,1):'residence'}
        self.stored_record('filled',filled,filled_raw)
        self.edit(True)
        self.capture('on','filled','edit','day')
        carved, carved_raw, status = self.edit_step('carve-supported-middle',B,'side',0,(B,0))
        assert status.startswith('Removed; span stays connected'), status
        assert carved == {k:v for k,v in filled.items() if k!=(B,0)}
        self.stored_record('carved',carved,carved_raw)
        for selector, rows, raw in [('#painterUndo',filled,filled_raw),('#painterRedo',carved,carved_raw)]:
            self.b.click(selector)
            self.tick()
            assert self.persisted(rows) == raw
        self.takes('on','carved')
        passage = self.passage_picks()
        stop = lambda v: v['hit'] and (v['hit']['cellId'],v['hit']['face'],v['hit']['level'],v['hit']['edge']) == (B,'side',1,3)
        blocked_center = lambda v: v['hit'] and v['hit']['cellId']==B and v['hit']['face']!='ground'
        assert all(stop(v) for v in passage[:2]) and not any(blocked_center(v) for v in passage[2:]), passage
        self.receipt['passagePicks'] = passage
        self.checkpoint('passage-picks')
        self.load('off',carved,carved_raw)
        self.takes('off','carved')
        self.load('on',carved,carved_raw)
        self.edit(True)
        replay = self.capture('on','carved-reloaded','edit','day')
        frames = self.receipt['frames']
        if frames[replay]['sha256'] != frames['on-carved-edit-day']['sha256']:
            visual_failures.append('carved-reload')

        self.receipt['pixelChecks'] = {}
        for view, cam in self.receipt['views'].items():
            ox, oy = cam['clip']['x'], cam['clip']['y']
            for light in LIGHTS:
                suffix = f'{view}-{light}'
                if frames[f'stock-old-draft-{suffix}']['sha256'] != frames[f'off-old-draft-{suffix}']['sha256']:
                    visual_failures.append(f'old-draft-{suffix}-stock-off')
                for region, stage in [('shop','old-draft'),('occupied-upper','old-draft'),('passage','carved')]:
                    polygon = [{'x':p['x']-ox,'y':p['y']-oy} for p in cam['fronts'][region]]
                    v = helpers.compare_pixels(self.b,self.out,f'off-{stage}-{suffix}',f'on-{stage}-{suffix}',polygon)
                    if not (v['count'] >= 300 and v['changed'] >= max(24,.008*v['count'])):
                        visual_failures.append(f'{suffix}-{region}')
                    self.receipt['pixelChecks'][f'{suffix}-{region}'] = v
                    self.checkpoint(f'pixels:{suffix}-{region}')
            if frames[f'on-old-draft-{view}-day']['sha256'] == frames[f'on-old-draft-{view}-night']['sha256']:
                visual_failures.append(f'{view}-day-night')

        repeat_checks = {}
        for stage in ('old-draft', 'carved'):
            for variant in ('off', 'on'):
                for light in LIGHTS:
                    first = f'{variant}-{stage}-street-{light}'
                    v = helpers.compare_pixels(self.b, self.out, first, f'{variant}-{stage}-repeat-street-{light}')
                    repeat_checks[first] = v
                    if v['changed']:
                        visual_failures.append(first+'-unstable')
        self.receipt['streetRepeatChecks'] = repeat_checks
        self.receipt['visualFailures'] = visual_failures
        self.checkpoint('visual-verdict')
        assert not visual_failures, visual_failures

        assert all(carved.get(k)==v for k,v in blank.items())
        self.receipt.update({'completed':True,'exactOldDraftBytesInBothKitModes':True,'exactUndoRedoAndReopen':True,
                             'untouchedSeedRows':len(blank),'sourceRoad':'w24565914','frontEdge':3,'lotIds':IDS,
                             'cameraAndCropMatched':True,'lightingPresets':LIGHTS})
        self.checkpoint('complete')
        return self.receipt


def main():
    p = argparse.ArgumentParser()
    p.add_argument('output',type=Path)
    p.add_argument('baseline',type=Path,help=f'Git checkout of {BASE}; must not contain the preview')
    p.add_argument('--preview',type=Path,default=ROOT,help='Preview checkout (defaults to this script’s repository)')
    p.add_argument('--plant-wrong-target',action='store_true',help='Reject the first real mouse edit against a wrong expected cell')
    args = p.parse_args()
    baseline, preview, out = args.baseline.resolve(),args.preview.resolve(),args.output.resolve()
    out.mkdir(parents=True,exist_ok=True)
    import importlib.util
    import sys
    def module(name,path):
        spec=importlib.util.spec_from_file_location(name,path)
        m=importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        return m
    sys.path.insert(0,str(preview/'tests/kit-browser'))
    helpers=module('carve_helpers',preview/'tests/painter-carve-browser.py')
    m=helpers.load_browser(preview/'tests/painter-voxel-browser.py')
    assert helpers.head(baseline)==BASE, 'Wrong previously verified interaction baseline'
    baseline_diff = subprocess.check_output(['git','-C',str(baseline),'diff','--name-only','HEAD','--','site'],text=True)
    assert not baseline_diff,baseline_diff
    assert not (baseline/'site/painter-draft-architecture.js').exists()
    same = {}
    for rel in ('data/world.json','data/street-evidence.json','painter-voxel-controls.js','app.js','style.css'):
        old, new = ((path/'site'/rel).read_bytes() for path in (baseline,preview))
        assert old==new, f'{rel} is not protected by this art-only witness'
        same[rel]=helpers.SHA(old)
    source={name:helpers.SHA((preview/'site'/name).read_bytes()) for name in
            ('painter-draft-architecture.js','painter-voxel-mesh.js','painter-voxels.js','renderer.js')}
    chrome, driver = m.matching_binaries()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(helpers.SiteHandler,directory=str(preview),mounts={
            'stock':baseline/'site','new':preview/'site'})) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        origin=f'http://127.0.0.1:{http.server_port}'
        endpoint=f'http://127.0.0.1:{m.free_port()}'
        with TemporaryDirectory(prefix='uttara-draft-kit-') as profile, (out/'driver.log').open('w') as log:
            with subprocess.Popen([str(driver),'--port='+endpoint.rsplit(':',1)[1],'--allowed-ips=127.0.0.1'],
                                  stdout=log,stderr=subprocess.STDOUT) as proc:
                try:
                    remote=m.Browser(endpoint,'')
                    def ready():
                        try:
                            return remote.request('/status').get('ready')
                        except URLError:
                            return False
                    m.wait(ready,'ChromeDriver start',10)
                    opts={'binary':str(chrome),'args':['--headless=new','--mute-audio','--no-first-run','--disable-background-networking',
                         '--force-device-scale-factor=1','--use-gl=angle','--use-angle=swiftshader',
                         '--enable-unsafe-swiftshader','--window-size=2048,820',f'--user-data-dir={profile}']}
                    s=remote.request('/session',{'capabilities':{'alwaysMatch':{'browserName':'chrome','goog:chromeOptions':opts}}})
                    b=m.Browser(endpoint,'/session/'+s['sessionId'])
                    journey=Journey(m,helpers,b,origin,out,args.plant_wrong_target)
                    preview_head = subprocess.run(['git','-C',str(preview),'rev-parse','--verify','HEAD'],
                                                  capture_output=True,text=True,check=False)
                    journey.receipt.update({'previousInteractionHead':BASE,'previewHead':preview_head.stdout.strip() or None,
                                            'sameFilesSha256':same,'previewRendererSha256':source,
                                            'chrome':s.get('capabilities',{}).get('browserVersion')})
                    journey.checkpoint('session-ready')
                    try:
                        journey.run(helpers)
                    finally:
                        b.request('',method='DELETE')
                finally:
                    proc.terminate()


if __name__ == '__main__':
    main()
