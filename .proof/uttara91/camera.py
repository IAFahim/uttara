import base64,math
PREFIX = 'sector3-road-frame:w24525346:11106946393:266684321:266684321:'
A, B, C = IDS = tuple(PREFIX + f'{n}:0' for n in range(3))
LIGHTS = {'day': 'Day', 'night': 'Night'}

WIDTH,HEIGHT=1440,560
STREET_EYE=(1632.5,197.82)
class Journey:
    def __init__(self, m, helpers, b, origin, out, plant_wrong_target=False):
        self.m, self.b, self.origin, self.out = m, b, origin, out
        self.plant_wrong_target = plant_wrong_target
        self.sha = helpers.SHA
        self.receipt = {'pointers': [], 'views': {}, 'frames': {}, 'drafts': {}}
        self.cdp('Emulation.setDeviceMetricsOverride', width=WIDTH, height=HEIGHT, deviceScaleFactor=1, mobile=False)
        self.cdp('Emulation.setEmulatedMedia', features=[{'name':'prefers-reduced-motion','value':'reduce'}])

    def cdp(self, cmd, **params):
        return self.b.request('/goog/cdp/execute', {'cmd': cmd, 'params': params})

    def pose(self):
        return self.b.js('return window.__voxelProof.snapshot().pose')

    def tick(self):
        self.m.stable(self.b)

    def paint(self, light, after):
        def current():
            return self.b.js('''
                const [after,light]=arguments, q=window.__voxelProof, p=q.snapshot(),r=window.proofPaint.at(-1);
                if(p.animation||!r||r.done<=after||p.pose.lighting!==light||JSON.stringify(p.pose)!==JSON.stringify(r.pose))return null;
                return r;
            ''',after,light)
        self.m.wait(current,'no completed real draw with requested light and exact pose',12)
        return current()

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
        p=self.b.js("""
            const [dx,dy]=arguments, c=document.querySelector('#world canvas');
            for(const off of [0,-40,40,-80,80]) for(const side of [0,-120,120,-240,240]){
               const x=Math.round(innerWidth/2-dx/2+side),y=Math.round(innerHeight/2-dy/2+off);
               if(document.elementFromPoint(x,y)===c&&document.elementFromPoint(x+dx,y+dy)===c) return [x,y];
            }return null;
        """,dx,dy)
        assert p,('no visible canvas drag path',dx,dy)
        x,y=p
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
            print('PAN',_,[p['x'],p['north']],target,flush=True)
            if math.hypot(x,n) <= .10:
                return
            h = math.radians(p['heading'])
            step = .04 if street else p['distance']*.00135
            dx = round(-(math.cos(h)*x-math.sin(h)*n)/step)
            dy = round((math.sin(h)*x+math.cos(h)*n)/step)
            self.drag(max(-300,min(300,dx)), max(-210,min(210,dy)), 'middle')
        raise AssertionError(('Camera pan failed', target, self.pose()))

    def heading(self, angle, street):
        for _ in range(4):
            delta = (angle-math.radians(self.pose()['heading'])+math.pi)%(2*math.pi)-math.pi
            if abs(delta) <= .0028:
                return
            self.drag(max(-360,min(360,round(delta/(.0055 if street else -.0055)))), 0, 'left')
        raise AssertionError(('Camera turn failed', angle, self.pose()))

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

    def world_front(self, cell, t, y, inset=0):
        a, b, d, f = [self.cells[cell]['corners'][(3+i)%4] for i in range(4)]
        x,n = [((1-t)*a[i]+t*b[i])*(1-inset)+((1-t)*f[i]+t*d[i])*inset for i in range(2)]
        return [x,y,n]

    def capture(self, variant, stage, view, key):
        readyAfter=self.b.js('return performance.now()')
        if self.pose()['lighting']==key: self.light('night' if key=='day' else 'day')
        self.light(key)
        rendered=self.paint(key,readyAfter)
        print('PAINT_COMPLETE',view,key,rendered,flush=True)
        # A street camera has no brush. Keep the preview assertion for both modes.
        if self.b.snapshot().get('preview'):
            self.b.mouse(self.b.js("const r=document.querySelector('#panelToggle').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}"),'hover')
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
        print('CROP',view,key,[l,t,r,d], 'pose',data['pose'],flush=True)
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
        again=self.cdp('Page.captureScreenshot',format='png',fromSurface=True,clip=data['clip'],captureBeyondViewport=False)['data']
        assert raw==base64.b64decode(again,validate=True), 'unstable captured pixels'
        assert self.paint(key,readyAfter)['pose']==rendered['pose'], 'draw pose changed between matching pixels'
        assert raw.startswith(b'\x89PNG\r\n\x1a\n') and len(raw)>2000
        (self.out/(base+'.png')).write_bytes(raw)
        self.receipt['frames'][base] = {'sha256':self.sha(raw),'preset':LIGHTS[key],'uiExcluded':True}
        return base

