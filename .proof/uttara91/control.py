from pathlib import Path
from pnglite import decode
from baseline_import import load
import tempfile,subprocess,json,base64,urllib.parse,urllib.error,hashlib,time,sys
baseline,chrome,driver,cwd=[Path(v).resolve() for v in sys.argv[1:5]]
assert sys.argv[5:] in ([],['--smoke-import-only'])
original=load(baseline)
if sys.argv[5:]:
    print('control.py: pinned baseline browser helper import passed');sys.exit(0)
Browser=original['Browser']; port=original['free_port']();uri='http://127.0.0.1:'+str(port); root=Browser(uri,'')
html="""<style>*{margin:0}canvas{background:rgb(0,0,255);width:1440px;height:560px}</style><canvas width=1440 height=560></canvas><script>const c=document.querySelector('canvas'),g=c.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:false,depth:true,stencil:true});g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.SCISSOR_TEST);g.scissor(300,140,400,280);g.clearColor(1,0,0,1);g.clear(g.COLOR_BUFFER_BIT);window.ok=!!g&&!g.isContextLost();</script>"""
with tempfile.TemporaryDirectory(dir=cwd) as temp, (cwd/'control-driver.log').open('w') as log:
    proc=subprocess.Popen([driver,'--port='+str(port),'--allowed-ips=127.0.0.1'],stdout=log,stderr=subprocess.STDOUT)
    try:
        for t in range(30):
            try:
                if root.request('/status')['ready']:break
            except urllib.error.URLError:time.sleep(.1)
        args=['--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=127.0.0.1','--disable-component-update','--headless=new','--disable-dev-shm-usage','--disable-breakpad','--disable-crash-reporter','--renderer-process-limit=1','--num-raster-threads=2','--enable-unsafe-swiftshader','--no-first-run','--mute-audio','--disable-background-networking','--disk-cache-size=2097152','--media-cache-size=2097152','--window-size=1440,560','--force-device-scale-factor=1','--use-gl=angle','--use-angle=swiftshader','--user-data-dir='+temp]
        sess=root.request('/session',{'capabilities':{'alwaysMatch':{'browserName':'chrome','goog:chromeOptions':{'binary':str(chrome),'args':args}}}})
        b=Browser(uri,'/session/'+sess['sessionId']); cdp=lambda cmd,**params:b.request('/goog/cdp/execute',dict(cmd=cmd,params=params))
        cdp('Emulation.setDeviceMetricsOverride',width=1440,height=560,deviceScaleFactor=1,mobile=False)
        b.request('/url',dict(url='data:text/html,'+urllib.parse.quote(html)))
        identity=b.js("const g=document.querySelector('canvas').getContext('webgl'),e=g&&g.getExtension('WEBGL_debug_renderer_info');return [window.ok,g&&g.getParameter(g.STENCIL_BITS),e&&g.getParameter(e.UNMASKED_RENDERER_WEBGL)]")
        assert identity[0] and identity[1]>=2 and isinstance(identity[2],str) and 'SwiftShader' in identity[2],identity
        assert sess['capabilities']['browserVersion']=='158.0.8127.88',sess
        out={'renderer':identity[2],'stencilBits':identity[1],'version':sess['capabilities']['browserVersion']}
        for label,params in [('crop',dict(fromSurface=True,clip=dict(x=369,y=241,width=680,height=165,scale=1),captureBeyondViewport=False)),('view',dict(fromSurface=False))]:
            start=time.monotonic(); raw=base64.b64decode(cdp('Page.captureScreenshot',format='png',**params)['data'],validate=True)
            size,rows=decode(raw)
            assert size==((680,165) if label=='crop' else (1440,560)),size
            if label=='view': rows=[r[369*3:1049*3] for r in rows[241:406]]
            assert rows[0][:3]==bytes([255,0,0]) and rows[0][-3:]==bytes([0,0,255]),label
            out[label]={'first':[255,0,0],'last':[0,0,255],'cropRGBSHA':hashlib.sha256(b''.join(rows)).hexdigest(),'seconds':round(time.monotonic()-start,3)}
            print(label,out[label],flush=True)
        assert out['crop']['cropRGBSHA']==out['view']['cropRGBSHA']
        (cwd/'control.json').write_text(json.dumps(out,indent=2)+'\n')
        b.request('',method='DELETE')
    finally:proc.terminate();proc.wait(timeout=5)
