from pathlib import Path
import functools,subprocess,sys,runpy,http.server,threading,tempfile,hashlib,json,urllib.error,os,time
root=Path(__file__).resolve().parents[1]; here=Path(sys.argv[1]).resolve(); here.mkdir(parents=True,exist_ok=True)
h=runpy.run_path(str(root/'tests/painter-voxel-browser.py')); Browser,wait=h['Browser'],h['wait']
old='uttara-painter-sector3-road-frame-v1';new=old+'-structure-preview-v1'; standard=old+'-ground-v2'
raw=(root/'tests/fixtures/uttara-blocks/road15.preview-legacy.json').read_text(); rows=json.loads(raw)['voxels']; assert len(rows)==510
sha=lambda s:hashlib.sha256(s.encode()).hexdigest()
assert sha(raw)=='3a5648cebddd2bf5e6002e6b23a89df0cd66c8c7057861f6982b5cd0984ec31b'
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
http=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root));threading.Thread(target=http.serve_forever,daemon=True).start()
port=h['free_port']();uri='http://127.0.0.1:'+str(port);base='http://127.0.0.1:'+str(http.server_port);url=base+'/site/index.html?voxel-proof=1&painter-area=sector3-road-frame&structure-preview=1'
chrome,driver=h['matching_binaries']()
snapjs='return window.__voxelProof?.snapshot().voxels??null'
def run(b):
 def init(url): b.request('/url',{'url':url})
 def refresh(): b.request('/refresh',{});ready()
 def ready():
  wait(lambda:b.js("return document.querySelector('#startup')?.hidden && !!window.__voxelProof?.mapAuto()?.cells"),'no real WebGL snapshot',90)
 def read(): return b.js('return arguments[0].map(k=>localStorage.getItem(k))',[old,new,standard])
 def match(v): assert b.js(snapjs)==v
 def install(): b.request('/goog/cdp/execute',{'cmd':'Page.addScriptToEvaluateOnNewDocument','params':{'source':"""window.auditWrites=[];const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.auditWrites.push(k);return original.call(this,k,v)};"""}})
 def writes():return b.js('return window.auditWrites')
 init(base+'/site/style.css');b.js('localStorage.setItem(arguments[0],arguments[1])',old,raw); assert read()==[raw,None,None];install()
 init(url);ready();match(rows);assert read()==[raw,None,None] and writes()==[]
 refresh();match(rows);assert read()==[raw,None,None] and writes()==[]
 b.click('[data-mode=edit]');wait(lambda:b.js("return !document.querySelector('#painterTools').hidden"),'editor not active');assert 'C# structure preview' in (status:=b.js("return document.querySelector('#painterStatus').textContent")),(status,b.request('/log',{'type':'browser'}))
 b.click('[data-painter-brush="residence"]')
 p=b.js("""const f=window.__voxelProof,s=f.snapshot(),heights=new Map(),cells=new Map(s.cells.map(c=>[c.id,c])),canvas=document.querySelector('#world canvas');for(const v of s.voxels)heights.set(v.cellId,Math.max(v.level,heights.get(v.cellId)??-1));for(const [id,h] of heights){const cell=cells.get(id);if(!cell?.mappedId||h>=9)continue;const [x,z]=cell.centroid,p=f.project([x,.15+3.1*(h+1),z]);if(p&&document.elementFromPoint(p.x,p.y)===canvas){const hit=f.pick(p.x,p.y);if(hit?.face==='top'&&hit.cellId===id&&hit.level===h)return {...p,hit}}}return null""")
 assert p, 'no visible roof'
 b.click('[data-painter-brush="green"]');b.mouse(p,'click','left');match(rows);assert read()==[raw,None,None] and writes()==[];assert b.js("return document.querySelector('#painterUndo').disabled")
 b.click('[data-painter-brush="residence"]');b.mouse(p,'click','left')
 wait(lambda:(q:=read())[0]==raw and q[1] and len(json.loads(q[1])['voxels'])==511,'valid roof click did not make a new save',15)
 original,current,normal=read();assert original==raw and normal is None and writes()==[new];newrows=json.loads(current)['voxels'];match(newrows)
 ks=lambda r:{(v['cellId'],v['level'],v['swatch']) for v in r}
 assert ks(newrows)-ks(rows)=={(p['hit']['cellId'],p['hit']['level']+1,'residence')} and not ks(rows)-ks(newrows)
 refresh();match(newrows);assert read()==[raw,current,None] and writes()==[]
 def shot(name):
  import base64
  (here/(name+'.png')).write_bytes(base64.b64decode(b.request('/screenshot')))
 b.click('[data-mode=edit]')
 ids=[lot['sourceHandle'] for lot in json.loads((root/'tests/fixtures/uttara-blocks/road15.provenance.json').read_text())['lots'][:3]]
 B=ids[1]
 hit=b.js(h['FIND_HIT'],{'face':'top','cellId':B,'level':1})
 assert hit,('B roof not exposed',B)
 shot('preview-reopened')
 b.mouse(hit,'click','left')
 message=b.js("return document.querySelector('#painterStatus').textContent")
 assert 'Edit refused: connect' in message,message
 assert read()==[raw,current,None] and writes()==[];match(newrows)
 shot('preview-refusal')
 ground=b.js(h['FIND_HIT'],{'face':'ground','cellId':B,'level':0})
 if ground:
  b.mouse(ground,'click','left')
  wait(lambda:len(b.js(snapjs))==512,'explicit repair did not add the foundation')
  b.click('#painterUndo');match(newrows)
  b.click('#painterRedo');assert len(b.js(snapjs))==512
  refresh();assert len(b.js(snapjs))==512 and read()[0]==raw and read()[2] is None
  shot('preview-reconnected')
 return {'head':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'chromium':subprocess.check_output([chrome,'--version'],text=True).strip(),'oldRows':510,'afterRows':511,'writesOnUnrelatedClick':[new],'oldBytesUnchanged':True,'wouldFloatOnRealRoofClick':True,'writesOnRefusal':0,'message':message,'hit':hit,'repairClicked':bool(ground)}

with tempfile.TemporaryDirectory(dir=here) as tmp, (here/'driver-preview.log').open('w') as log:
 proc=subprocess.Popen([driver,'--port='+str(port),'--allowed-ips=127.0.0.1'],stdout=log,stderr=subprocess.STDOUT)
 try:
  remote=Browser(uri,'')
  def started():
   try:return remote.request('/status')['ready']
   except urllib.error.URLError:return False
  wait(started,'driver not started',10)
  args=['--headless=new','--remote-debugging-pipe','--enable-unsafe-swiftshader','--no-first-run','--no-sandbox','--mute-audio','--disable-background-networking','--disk-cache-size=1','--window-size=1280,820','--force-device-scale-factor=1','--use-gl=angle','--use-angle=swiftshader','--user-data-dir='+tmp]
  sess=remote.request('/session',{'capabilities':{'alwaysMatch':{'browserName':'chrome','goog:loggingPrefs':{'browser':'ALL'},'goog:chromeOptions':{'binary':str(chrome),'args':args}}}})
  b=Browser(uri,'/session/'+sess['sessionId'])
  try:
   result=run(b);(here/'chrome-preview.json').write_text(json.dumps(result,indent=2)+'\n'); print(json.dumps(result,indent=2))
  finally:b.request('',method='DELETE')
 finally:proc.terminate();proc.wait(timeout=5);http.shutdown()
