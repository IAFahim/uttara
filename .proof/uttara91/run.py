from pathlib import Path
import functools,subprocess,sys,runpy,http.server,threading,tempfile,hashlib,json,urllib.error,os,time
import argparse
from baseline_import import load
ap=argparse.ArgumentParser();ap.add_argument('--baseline',required=True,type=Path);ap.add_argument('--site',required=True,type=Path);ap.add_argument('--chrome',required=True,type=Path);ap.add_argument('--driver',required=True,type=Path);ap.add_argument('--out',type=Path,required=True);ap.add_argument('--kit',choices=('off','on'),required=True);ap.add_argument('--preview',choices=('off','on'),default='on');ap.add_argument('--validate-only',action='store_true');ap.add_argument('--smoke-import-only',action='store_true');args=ap.parse_args()
root=args.baseline.resolve();site=args.site.resolve();here=args.out.resolve();here.mkdir(parents=True,exist_ok=True)
pin=json.loads(Path(__file__).with_name('pin.json').read_text())
h=load(root); Browser,wait=h['Browser'],h['wait']
if args.smoke_import_only:
 print('run.py: pinned baseline browser helper import passed');sys.exit(0)
def blob(p):
 b=p.read_bytes();return hashlib.sha1(b'blob '+str(len(b)).encode()+bytes([0])+b).hexdigest()
for name,oldsha,newsha in pin['entries']:
 if oldsha:assert blob(root/name)==oldsha,name
 assert blob(site/name.removeprefix('site/'))==newsha,name
for name,size,digest in pin['runtime']:
 b=(site/'structure-preview/_framework'/name).read_bytes();assert (len(b),hashlib.sha256(b).hexdigest())==(size,digest),name
if args.validate_only: print('Validated all',len(pin['entries']),'tracked sources and',len(pin['runtime']),'runtime assets.');sys.exit(0)
assert not list(here.glob('*.png')) and not (here/'frames.json').exists(), 'use a fresh output folder'

old='uttara-painter-sector3-road-frame-v1';new=old+'-structure-preview-v1'; standard=old+'-ground-v2'
raw=(root/'tests/fixtures/uttara-blocks/road15.preview-legacy.json').read_text(); rows=json.loads(raw)['voxels']; assert len(rows)==510
sha=lambda s:hashlib.sha256(s.encode()).hexdigest()
assert sha(raw)=='3a5648cebddd2bf5e6002e6b23a89df0cd66c8c7057861f6982b5cd0984ec31b'
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
http=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=site));threading.Thread(target=http.serve_forever,daemon=True).start()
port=h['free_port']();uri='http://127.0.0.1:'+str(port);base='http://127.0.0.1:'+str(http.server_port);url=base+'/index.html?voxel-proof=1&painter-area=sector3-road-frame&structure-preview=1&kit=uttara'
chrome=args.chrome.resolve();driver=args.driver.resolve()
snapjs='return window.__voxelProof?.snapshot().voxels??null'
def run(b):
 def init(url): print('NAV',url,flush=True); b.request('/url',{'url':url}); print('NAVIGATED',flush=True)
 def ready():
  print('READY?',flush=True)
  wait(lambda:b.js("return document.querySelector('#startup')?.hidden && !!window.__voxelProof?.mapAuto()?.cells"),'no real WebGL snapshot',90)
 def read(): return b.js('return arguments[0].map(k=>localStorage.getItem(k))',[old,new,standard])
 def match(v): assert b.js(snapjs)==v
 def install(): b.request('/goog/cdp/execute',{'cmd':'Page.addScriptToEvaluateOnNewDocument','params':{'source':"window.auditWrites=[];const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.auditWrites.push(k);return original.call(this,k,v)};\nwindow.proofPaint=[];\nconst nativeRAF=window.requestAnimationFrame;\nfor(const T of [WebGLRenderingContext,WebGL2RenderingContext]){\n const stencil=T.prototype.stencilMask, draw=T.prototype.drawElements;\n T.prototype.stencilMask=function(v){if(this.canvas.parentElement?.id==='world'&&window.paintPass&&v===255)window.paintPass.stencil++;return Reflect.apply(stencil,this,arguments)};\n T.prototype.drawElements=function(){if(this.canvas.parentElement?.id==='world'&&window.paintPass)window.paintPass.draws++;return Reflect.apply(draw,this,arguments)};\n}\nwindow.requestAnimationFrame=function(f){\n if(f.name!=='render')return Reflect.apply(nativeRAF,this,arguments);\n return Reflect.apply(nativeRAF,this,[function(t){\n  const r={t,stencil:0,draws:0};\n  window.paintPass=r;\n  try{Reflect.apply(f,this,arguments)}finally{window.paintPass=null}\n  if(r.draws>0&&r.stencil>=2){\n   const c=document.querySelector('#world canvas'),q=window.__voxelProof;\n   window.proofPaint.push({...r,done:performance.now(),background:c.style.background,size:[c.width,c.height],pose:q?.snapshot()?.pose??null});\n  }\n }]);\n};\n"}})
 def writes():return b.js('return window.auditWrites')
 import types
 mod=runpy.run_path(str(Path(__file__).with_name('camera.py')))
 Journey=mod['Journey']; nm=types.SimpleNamespace(**h)
 v=args.kit;view='street';preview=args.preview=='on'; sourceMode=url if preview else url.replace('&structure-preview=1','')
 current=json.loads(raw);A=mod['A']; rr=current['voxels']; index=next(i for i,e in enumerate(rr) if e['cellId']==A and e['level']==1)
 rr.insert(index,dict(cellId=A,level=0,swatch='shop')); saved=json.dumps(current,separators=(',',':'),ensure_ascii=False)
 assert sha(saved)=='34132fb9ba3d8dbfd657f948dc455fc761496cdd476dc56d634911687ab71503'
 init(base+'/style.css'); b.js('localStorage.setItem(arguments[0],arguments[1]);localStorage.setItem(arguments[2],arguments[3])',old,raw,new if preview else standard,saved);install()
 # Size chosen for clickable minimap and canvas coverage in both street and edit.
 Journey.__init__.__globals__['WIDTH']=1440
 Journey.__init__.__globals__['HEIGHT']=560
 md=types.SimpleNamespace(SHA=lambda b:hashlib.sha256(b).hexdigest())
 art=Journey(nm,md,b,base,here)
 init(sourceMode if v=='on' else sourceMode.replace('&kit=uttara',''));ready();match(rr)
 assert read()==([raw,saved,None] if preview else [raw,None,saved]) and writes()==[]
 b.click('[data-mode=edit]')
 st=b.js("return document.querySelector('#painterStatus').textContent");assert ('C# structure preview' in st)==preview and 'unavailable' not in st,st
 wasm=b.js("return performance.getEntriesByType('resource').map(x=>new URL(x.name).pathname.split('/').pop()).filter(x=>x.endsWith('.wasm')).sort()")
 assert wasm==(sorted(n for n,_,_ in pin['runtime'] if n.endswith('.wasm')) if preview else []),(wasm,preview)
 assert b.js("return new URLSearchParams(location.search).get('kit')==='uttara'")==(v=='on')
 ss=b.snapshot();art.cells={c['id']:c for c in ss['cells'] if c['id'] in mod['IDS']}
 art.grid=ss['cells'];art.bounds=json.loads((root/'site/data/world.json').read_text())['bounds']
 assert len(art.grid)==389 and len(art.cells)==3
 art.tick()
 browser_origin=b.js("return location.origin"); assert browser_origin==base,browser_origin
 external=b.js("const h=location.origin; return performance.getEntriesByType('resource').map(r=>r.name).filter(n=>!(n.startsWith(h+'/')||n.startsWith('data:')||n.startsWith('blob:'+h+'/')))"); assert external==[],external
 print('READY for actual camera',flush=True)
 art.street()
 for light in ['day','night']:
  print('CAPTURE',view,light,flush=True)
  art.capture(v,'repaired-shop',view,light)
  (here/'paint.json').write_text(json.dumps(b.js('return window.proofPaint.slice(-96)'),indent=2)+'\n')
  (here/'frames.json').write_text(json.dumps(art.receipt,indent=2)+'\n')
 assert read()==([raw,saved,None] if preview else [raw,None,saved]) and writes()==[]
 return dict(sourceTree=pin['site'],browserVersion=sess['capabilities']['browserVersion'],writes=writes(),status=st,wasm=wasm,preview=preview,kit=v,view=view,confirmedSHA=sha(saved),frames=art.receipt['frames'])

with tempfile.TemporaryDirectory(dir=here) as tmp, (here/'driver-preview.log').open('w') as log:
 proc=subprocess.Popen([driver,'--port='+str(port),'--allowed-ips=127.0.0.1'],stdout=log,stderr=subprocess.STDOUT)
 try:
  remote=Browser(uri,'')
  def started():
   try:return remote.request('/status')['ready']
   except urllib.error.URLError:return False
  wait(started,'driver not started',10)
  flags=['--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=127.0.0.1','--disable-component-update','--headless=new','--disable-dev-shm-usage','--disable-breakpad','--disable-crash-reporter','--renderer-process-limit=1','--num-raster-threads=2','--enable-unsafe-swiftshader','--no-first-run','--mute-audio','--disable-background-networking','--disk-cache-size=2097152','--media-cache-size=2097152','--window-size=1440,560','--force-device-scale-factor=1','--use-gl=angle','--use-angle=swiftshader','--user-data-dir='+tmp]
  sess=remote.request('/session',{'capabilities':{'alwaysMatch':{'browserName':'chrome','goog:loggingPrefs':{'browser':'ALL'},'goog:chromeOptions':{'binary':str(chrome),'args':flags}}}})
  b=Browser(uri,'/session/'+sess['sessionId'])
  try:
   print('Chrome',sess['capabilities']['browserVersion'],flush=True); result=run(b);(here/'chrome-preview.json').write_text(json.dumps(result,indent=2)+'\n'); print(json.dumps(result,indent=2))
  finally:b.request('',method='DELETE')
 finally:proc.terminate();proc.wait(timeout=5);http.shutdown()
