#!/usr/bin/env python3
import argparse
import base64
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import socket
import struct
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request

ROOT=Path(__file__).resolve().parent
ATLAS={
 'renderer.js':'99042437c9470e088e4749b0545382f9116eaf4ed65a1d027af4d24292b2cdf8',
 'road10-lots.js':'5616ed0d6a078a6437bcf7af625cb712d68fb38b4055ddb1c5f7215559675030',
 'data/road10-lot-plots.js':'4306dc7982802d4a69fff4d18d638c19d355ec0d038a15ab93221870807b745f',
 'data/world.json':'4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc',
 'data/street-evidence.json':'8ab5690aefe6dbc8e12bf18cc7e9dda2b930b19c89f5e53507aae232b328ca2c',
 'textures/base.png':'9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca',
 'textures/emission.png':'ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda',
 'textures/attributes.png':'0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa'
}
SECTOR3_ATLAS={
 **ATLAS,
 'renderer.js':'568e9651db271586a0c2b96afe6ed7f9d58f20659d2c13ab9f67f3e21cc25dde',
 'road10-lots.js':'416b04d8284932f4bd0eae9b063fcca5cf82f6d6741d26969c070d20ab4ef8d0',
 'data/road10-lot-plots.js':'5785b6271d285bf8d61c17fbe4795ebd55087c240f89237fda3f22a20e786378'
}
SECTOR3={'target':'w351315313','sameRing':True,'height':9.3,
    'sourceRing':[[1883.2,135.6],[1906.4,135.4],[1907.5,125.8],[1883.0,126.5]]}
SCENES={
 'road10':{'anchor':{'x':-1439.5,'z':-2797.343588417787,'heading':278.26328401320575},
    'aim':[-1451.85,-2795.55],'target':'w904367954','sameRing':False,'census':[80,324]},
 'sector3-front':{**SECTOR3,'anchor':{'x':1877.1,'z':131.05,'heading':90},
    'aim':[1883.1,131.05],'census':[69,354]},
 'sector3-approach':{**SECTOR3,'anchor':{'x':1877.1,'z':121.25,'heading':35.737911852784556},
    'aim':[1883.9,130.7],'census':[70,358]}
}

def atlas(scene):
    return SECTOR3_ATLAS if SCENES[scene]['sameRing'] else ATLAS

PAGE=b'<!doctype html><meta charset=utf-8><link rel=icon href=data:,><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#111}</style><script type=module src=/proof.mjs></script>'
CLIENT=urllib.request.build_opener(urllib.request.ProxyHandler({}))

def check(ok,msg):
    if not ok:raise RuntimeError(msg)

def digest(data):
    return sha256(data).hexdigest()

def prepare(site,scene='road10'):
    for name,want in atlas(scene).items():
        check(digest((site/name).read_bytes())==want,'Pinned source changed: '+name)
    world=json.loads((site/'data/world.json').read_bytes())
    evidence=json.loads((site/'data/street-evidence.json').read_bytes())
    config=SCENES[scene]
    x,z,r=config['anchor']['x'],config['anchor']['z'],240
    xl,zl,xh,zh=world['bounds']=[x-r,z-r,x+r,z+r]
    def relevant(f):
        p=f.get('pts',[])
        if p:return max(q[0] for q in p)>=xl and min(q[0] for q in p)<=xh and max(q[1] for q in p)>=zl and min(q[1] for q in p)<=zh
        a,b=f.get('center',(f.get('x',x),f.get('z',z)))
        return abs(x-a)<=r and abs(z-b)<=r
    for k in ('roads','buildings','water','green','waterways','props','landmarks','trees'):
        if k in world:world[k]=[f for f in world[k] if relevant(f)]
    present={f['id'] for f in world['buildings']}
    inside=lambda p:xl<=p[0]<=xh and zl<=p[1]<=zh
    evidence.update(shops=[s for s in evidence['shops'] if inside(s['center']) and (s['buildingId'] is None or s['buildingId'] in present)],
        poles=[s for s in evidence['poles'] if inside(s['pt'])],
        lines=[s for s in evidence['lines'] if all(inside(p) for p in s['pts'])],
        junctions=[s for s in evidence['junctions'] if all(inside(p) for p in s.get('pts',[s.get('center')]))])
    check([len(world['roads']),len(present)]==config['census'] and len(present)==len(world['buildings']) and config['target'] in present,'Pinned crop census changed')
    if config['sameRing']:
        source=next(f for f in world['buildings'] if f['id']==config['target'])
        check(source['pts']==config['sourceRing'] and source['height']==config['height'] and source['heightSource']=='type-estimate','Source footprint or estimated height changed')
    return world,evidence

def http(site,world,evidence,scene='road10'):
    blob=lambda o:json.dumps(o,separators=(',',':')).encode()
    files={'/':('text/html',PAGE),'/favicon.ico':('image/x-icon',b''),
        '/proof.mjs':('text/javascript',(ROOT/'proof.mjs').read_bytes()),
        '/world.json':('application/json',blob(world)),
        '/evidence.json':('application/json',blob(evidence)),
        '/scene.json':('application/json',blob(SCENES[scene]))}
    for p in site.rglob('*'):
        if p.is_file() and p.suffix in {'.js','.png'}:
            files['/site/'+p.relative_to(site).as_posix()]=('text/javascript' if p.suffix=='.js' else 'image/png',p)
    proof={}
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path not in files:
                self.send_error(404)
                return
            mime,data=files[self.path]
            if isinstance(data,Path):
                data=data.read_bytes()
                proof[self.path]=digest(data)
            self.send_response(200)
            self.send_header('Content-Type',mime)
            self.send_header('Content-Length',str(len(data)))
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'unsafe-inline'")
            self.end_headers()
            self.wfile.write(data)
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server,proof

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        return s.getsockname()[1]

def png(raw):
    check(len(raw)>100 and raw[:8]==b'\x89PNG\r\n\x1a\n' and raw[12:16]==b'IHDR','Missing composed PNG')
    check(struct.unpack('>II',raw[16:24])==(864,486),'Incorrect composed PNG dimensions')
    return digest(raw)

def same(frames,left,right):
    a,b=frames[left],frames[right]
    for k in ('rgbaSHA256','pngSHA256','eye','stats'):
        check(a[k]==b[k],left+' != '+right+': '+k)
    check(all(abs(a['pose'][k]-b['pose'][k])<1e-8 for k in ('x','z','heading','distance'))
          and all(a['pose'][k]==b['pose'][k] for k in ('mode','lighting')),left+' != '+right+': pose')

def require_distinct_views(frames):
    orbit=('orbit-39-in','orbit-37-in','orbit-34')
    check(all(frames[n]['pose']['mode']=='orbit' for n in orbit),'Missing orbit step')
    check(len({frames[n]['rgbaSHA256'] for n in orbit})==len(orbit),'Orbit inputs did not create three distinct views')
    composed=('kit-street',*orbit)
    check(len({frames[n]['pngSHA256'] for n in composed})==len(composed),'Compositor did not capture four distinct street and orbit screenshots')

def require_retained_context(scene,base,kit):
    if not SCENES[scene]['sameRing']:return
    check(base['stats']['drawCalls']==kit['stats']['drawCalls'],'Sector 3 draw count changed')
    check(base['contextParts']>0 and base['contextParts']==kit['contextParts']
          and base['contextSHA256']==kit['contextSHA256'],'Non-target procedural context changed or was not observed')

def run(a,world,evidence):
    a.out.mkdir(parents=True)
    site,served=http(a.site,world,evidence,a.scene)
    port=free_port()
    def wd(url,value=None,method=None):
        raw=None if value is None else json.dumps(value).encode()
        req=urllib.request.Request('http://127.0.0.1:'+str(port)+url,raw,{'Content-Type':'application/json'},method=method)
        try:
            with CLIENT.open(req,timeout=40) as response:return json.load(response)['value']
        except urllib.error.HTTPError as e:
            raise RuntimeError(url+': '+e.read().decode(errors='replace')[:1800]) from e
    sid=None
    try:
        with (a.out/'chromedriver.log').open('w') as log, subprocess.Popen([str(a.driver),'--port='+str(port),'--allowed-ips=127.0.0.1'],stdout=log,stderr=subprocess.STDOUT) as proc:
            try:
                for _ in range(80):
                    check(proc.poll() is None,'ChromeDriver exited before serving')
                    try:
                        if wd('/status').get('ready'):break
                    except urllib.error.URLError:pass
                    time.sleep(.1)
                else:raise RuntimeError('ChromeDriver not ready')
                opts={'binary':str(a.chrome),'args':['--headless=new','--no-first-run','--no-default-browser-check',
                    '--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding',
                    '--window-size=864,486','--force-device-scale-factor=1','--use-gl=angle','--use-angle=swiftshader',
                    '--user-data-dir='+str((a.out/'profile').resolve())]}
                if a.negative_webgl:opts['args'].append('--disable-webgl')
                session=wd('/session',{'capabilities':{'alwaysMatch':{'browserName':'chrome','goog:chromeOptions':opts,'goog:loggingPrefs':{'browser':'ALL'}}}})
                sid='/session/'+session['sessionId']
                wd(sid+'/timeouts',{'script':24000,'pageLoad':24000})
                wd(sid+'/goog/cdp/execute',{'cmd':'Emulation.setDeviceMetricsOverride','params':{'width':864,'height':486,'deviceScaleFactor':1,'mobile':False}})
                wd(sid+'/url',{'url':'http://127.0.0.1:'+str(site.server_port)+'/'})
                def js(expression,args=()):
                    s='const end=arguments[arguments.length-1];Promise.resolve().then(()=>'+expression+').then(v=>end({ok:true,v}), e=>end({ok:false,error:String(e.stack||e)}))'
                    result=wd(sid+'/execute/async',{'script':s,'args':list(args)})
                    check(result['ok'],result.get('error','Missing proof result'))
                    return result.get('v')
                for _ in range(80):
                    if wd(sid+'/execute/sync',{'script':'return Boolean(window.proof)','args':[]}):break
                    time.sleep(.1)
                else:raise RuntimeError('Browser did not import proof modules: '+json.dumps(wd(sid+'/log',{'type':'browser'}))[:3000])
                if a.negative_webgl:
                    try:js('window.proof.start(true)')
                    except RuntimeError as e:
                        check('WebGL is unavailable' in str(e),'Negative run failed before the expected renderer error: '+str(e))
                        print('PASS NEGATIVE CONTROL ONLY: actual browser WebGL disabled; exact V3 renderer explicitly rejected startup')
                        return
                    raise RuntimeError('V3 incorrectly accepted missing WebGL')
                frames={}
                def capture(name,kind,dist=None):
                    frame=js('window.proof.stage(arguments[0],arguments[1])',(kind,dist))
                    image=base64.b64decode(wd(sid+'/screenshot'),validate=True)
                    frame['pngSHA256']=png(image)
                    (a.out/(name+'.png')).write_bytes(image)
                    frames[name]=frame
                js('window.proof.start(false)')
                capture('base-street','street')
                js('window.proof.start(true)')
                capture('kit-street','street')
                capture('street-repeat','repeat')
                for name,dist in [('orbit-39-in',39),('orbit-37-in',37),('orbit-34',34),('orbit-37-out',37),('orbit-39-out',39),('orbit-39-repeat',39)]:
                    capture(name,'orbit',dist)
                capture('street-return','street')
                for left,right in [('kit-street','street-repeat'),('kit-street','street-return'),('orbit-37-in','orbit-37-out'),('orbit-39-in','orbit-39-out'),('orbit-39-in','orbit-39-repeat')]:
                    same(frames,left,right)
                require_distinct_views(frames)
                base,kit=frames['base-street'],frames['kit-street']
                check(base['rgbaSHA256']!=kit['rgbaSHA256'] and base['pngSHA256']!=kit['pngSHA256'] and base['stats']['triangles']<kit['stats']['triangles'],'Kit had no rendered footprint/geometry effect')
                require_retained_context(a.scene,base,kit)
                pins=atlas(a.scene)
                check(all(served.get('/site/'+k)==v for k,v in pins.items() if not k.endswith('.json')),'Tracked V3 asset identity mismatch')
                logs=wd(sid+'/log',{'type':'browser'})
                check(not any(c['level']=='SEVERE' for c in logs),'Browser errors: '+json.dumps(logs)[:3000])
                result={'scope':'one pinned 480 m crop; one recorded street camera and one sampled orbit round trip','scene':a.scene,
                    'browserVersion':session['capabilities']['browserVersion'],'sourceSHA256':pins,'servedSHA256':served,'worldCount':{'roads':len(world['roads']),'buildings':len(world['buildings'])},'frames':frames}
                (a.out/'receipt.json').write_text(json.dumps(result,indent=2)+'\n')
                print('PASS: real browser V3 proof, 10 captured WebGL and composed frames, 5 exact repeated-frame pairs')
            finally:
                try:
                    if sid:wd(sid,method='DELETE')
                finally:
                    if proc.poll() is None:
                        proc.terminate()
                        try:proc.wait(timeout=4)
                        except subprocess.TimeoutExpired:proc.kill()
    finally:site.shutdown();site.server_close()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--site',type=Path,required=True)
    p.add_argument('--scene',choices=SCENES,default='road10')
    p.add_argument('--chrome',type=Path)
    p.add_argument('--driver',type=Path)
    p.add_argument('--out',type=Path)
    modes=p.add_mutually_exclusive_group()
    modes.add_argument('--fixture-only',action='store_true')
    modes.add_argument('--negative-webgl',action='store_true')
    a=p.parse_args()
    world,evidence=prepare(a.site,a.scene)
    if a.fixture_only:
        print('Fixture preflight only, NOT browser evidence:',len(world['roads']),'roads',len(world['buildings']),'footprints')
    else:
        check(a.chrome and a.driver and a.out and a.chrome.is_file() and a.driver.is_file(),'Actual matching Chrome and ChromeDriver paths and a new output directory are required')
        run(a,world,evidence)
