import base64
from functools import partial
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

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tests/kit-browser'))
from proof import free_port
from run import matching_binaries

out = Path(sys.argv[1])
out.mkdir(parents=True)
chrome, driver = matching_binaries()
http = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=root))
threading.Thread(target=http.serve_forever, daemon=True).start()
port = free_port()
endpoint = f'http://127.0.0.1:{port}'
home = f'http://127.0.0.1:{http.server_port}/site/index.html'

def wd(route, command=None, method=None):
    data = None if command is None else json.dumps(command).encode()
    request = urllib.request.Request(endpoint + route, data, {'Content-Type': 'application/json'}, method=method)
    with urllib.request.urlopen(request, timeout=45) as response:
        return json.load(response)['value']

def wait(probe, description):
    for _ in range(240):
        if probe():
            return
        time.sleep(0.5)
    raise AssertionError(description)

with TemporaryDirectory(prefix='uttara-real-ui-') as tmp, (out / 'driver.log').open('w') as log:
    with subprocess.Popen([str(driver), '--port='+str(port), '--allowed-ips=127.0.0.1'], stdout=log, stderr=subprocess.STDOUT) as proc:
        try:
            for _ in range(100):
                try:
                    if wd('/status').get('ready'):
                        break
                except urllib.error.URLError:
                    pass
                time.sleep(0.1)
            else:
                raise AssertionError('ChromeDriver did not start')
            session = wd('/session', {'capabilities': {'alwaysMatch': {'browserName': 'chrome', 'goog:chromeOptions': {'binary': str(chrome), 'args': ['--headless=new', '--no-first-run', '--disable-background-networking', '--window-size=1280,820', '--force-device-scale-factor=1', '--use-gl=angle', '--use-angle=swiftshader', '--user-data-dir='+tmp]}}}})
            sid = '/session/' + session['sessionId']
            def js(script):
                return wd(sid+'/execute/sync', {'script': script, 'args': []})
            def element(selector):
                return wd(sid+'/element', {'using':'css selector', 'value':selector})['element-6066-11e4-a52e-4f735466cecf']
            def click(selector):
                return wd(sid+'/element/'+element(selector)+'/click', {})
            def screenshot(label):
                png = base64.b64decode(wd(sid+'/screenshot'), validate=True)
                assert png.startswith(b'\x89PNG\r\n\x1a\n') and len(png) > 4000, label
                (out/(label+'.png')).write_bytes(png)
            def ready():
                return js("return document.querySelector('#startup').hidden && !!document.querySelector('#world canvas')")
            def close_side():
                if js("return !document.querySelector('#panel').hidden"):
                    click('#panelToggle')
            def shots(label):
                wait(lambda: js("return document.querySelector('#world canvas')?.width>100"), 'Map canvas unavailable')
                time.sleep(.45)
                screenshot(label)
            try:
                wd(sid+'/url', {'url':f'http://127.0.0.1:{http.server_port}/baseline/site/index.html'})
                wait(ready, 'Live baseline did not initialize WebGL')
                close_side()
                shots('before-live-aerial')
                wd(sid+'/url', {'url':home})
                wait(ready, 'Painter candidate did not initialize WebGL')
                close_side()
                assert js("return !document.querySelector('[data-mode=edit]').disabled"), 'The real painter grid was not installed'
                shots('after-aerial-45')
                if js("return document.querySelector('#panel').hidden"):
                    click('#panelToggle')
                click('#painterStreet')
                shots('after-street')
                click('[data-mode="edit"]')
                assert js("return !document.querySelector('#painterTools').hidden")
                click('[data-painter-brush="apartment"]')
                wd(sid+'/element/'+element('#world canvas')+'/value', {'text':'\ue007','value':['\ue007']})
                wait(lambda: js("return document.querySelector('#painterStatus').textContent.includes('Painted apartment')"), 'Apartment brush did not apply')
                shots('after-edit-swatches')
                click('#painterNextBlock')
                wait(lambda: js("return document.querySelector('#painterStatus').textContent.includes('Block 2 of 2')"), 'Keyboard focus cannot reach the second block')
                assert js("return document.activeElement===document.querySelector('#world canvas')")
                click('[data-painter-brush="residence"]')
                wd(sid+'/element/'+element('#world canvas')+'/value', {'text':'\ue007','value':['\ue007']})
                wait(lambda: js("return document.querySelector('#painterStatus').textContent.includes('Painted residence')"), 'Keyboard did not paint in the second block')
                click('[data-painter-brush="clear"]')
                left,top,width,height=js("const r=document.querySelector('#world canvas').getBoundingClientRect();return [r.x,r.y,r.width,r.height]")
                x,y=left+.38*width,top+.50*height
                for event,offset,button,pressed in [('mousePressed',0,'left',1),('mouseMoved',width*.24,'none',1),('mouseReleased',width*.24,'left',0)]:
                    wd(sid+'/goog/cdp/execute',{'cmd':'Input.dispatchMouseEvent','params':{'type':event,'x':x+offset,'y':y,'button':button,'buttons':pressed,'clickCount':0 if event=='mouseMoved' else 1}})
                wait(lambda: js("return document.querySelector('#painterStatus').textContent.includes('Painted clear')"), 'The actual drag did not clear any cell')
                shots('after-edit-clear')
                wd(sid+'/goog/cdp/execute',{'cmd':'Emulation.setDeviceMetricsOverride','params':{'width':390,'height':844,'deviceScaleFactor':1,'mobile':True}})
                wd(sid+'/goog/cdp/execute',{'cmd':'Emulation.setTouchEmulationEnabled','params':{'enabled':True,'maxTouchPoints':2}})
                wait(lambda: js("return innerWidth<=390"), 'Portrait viewport did not initialize')
                click('[data-painter-brush="shop"]')
                left,top,width,height=js("const r=document.querySelector('#world canvas').getBoundingClientRect();return [r.x,r.y,r.width,r.height]")
                for side in (.29,.71):
                    painted=False
                    for ratio in (.48,.43,.53,.38):
                        wd(sid+'/goog/cdp/execute',{'cmd':'Input.dispatchTouchEvent','params':{'type':'touchStart','touchPoints':[{'x':left+side*width,'y':top+ratio*height}]}})
                        wd(sid+'/goog/cdp/execute',{'cmd':'Input.dispatchTouchEvent','params':{'type':'touchEnd','touchPoints':[]}})
                        painted=js("return document.querySelector('#painterStatus').textContent.includes('Painted shop')")
                        if painted: break
                    assert painted, 'Portrait touch cannot paint both sides of the pilot'
                    click('[data-painter-brush="shop"]')
                shots('after-edit-portrait')
                (out/'receipt.json').write_text(json.dumps({'scope':'actual Pages application; two complete road-bounded blocks in the Sector 3 pilot','before':'live baseline checkout e2c38359','shots':['before-live-aerial','after-aerial-45','after-street','after-edit-swatches','after-edit-clear']})+'\n')
            finally:
                wd(sid, method='DELETE')
        finally:
            proc.terminate()
            http.shutdown()
