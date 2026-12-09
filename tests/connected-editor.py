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
            def move_click(x, y):
                for typ,button,buttons in [('mouseMoved','none',0),('mousePressed','left',1),('mouseReleased','left',0)]:
                    params={'type':typ,'x':x,'y':y,'button':button,'buttons':buttons,'clickCount':0 if not buttons and typ=='mouseMoved' else 1}
                    wd(sid+'/goog/cdp/execute',{'cmd':'Input.dispatchMouseEvent','params':params})
            def reported(fragment):
                return fragment in js("return document.querySelector('#draftStatus').textContent")
            def count():
                return js("return JSON.parse(localStorage.getItem('uttara:connected-build-draft:v1')).edits.length")
            def at_center(offset=0):
                x,y,w,h=js("const r=document.querySelector('#map').getBoundingClientRect();return [r.x,r.y,r.width,r.height]")
                move_click(x+w*(0.5+offset),y+h*0.5)
            try:
                wd(sid+'/url', {'url':home})
                wait(lambda: js("return document.querySelector('#startup').hidden && !!document.querySelector('#world canvas')"),'Live app did not initialize WebGL')
                click('[data-mode="map"]')
                click('#draftLocate')
                click('[data-brush="park"]')
                wait(lambda: reported('selected'), 'Park did not select')
                screenshot('plan-before')
                at_center(.22)
                wait(lambda: reported('outside the checked plot'), 'Outside click changed the plot or was not reported')
                assert count()==0
                at_center()
                wait(lambda: reported('Draft: park'), 'Park paint did not route through the real app')
                assert count()==1
                screenshot('plan-park')
                click('#draftUndo')
                assert count()==0
                click('#draftRedo')
                assert count()==1
                click('[data-mode="street"]')
                wait(lambda: js("return document.querySelector('[data-mode=street]').getAttribute('aria-pressed')==='true'"), 'Street unavailable')
                screenshot('street-park')
                wd(sid+'/refresh', {})
                wait(lambda: js("return document.querySelector('#startup').hidden && !!document.querySelector('#world canvas')"), 'Live app did not reopen')
                click('[data-mode="map"]')
                assert count()==1
                click('#draftLocate')
                wait(lambda: js("return !document.querySelector('#draftUndo').disabled"), 'Undo history did not reopen')
                screenshot('plan-reopened')
                click('#draftReset')
                assert count()==0
                wd(sid+'/url', {'url':home+'?style=reference'})
                wait(lambda: js("return document.querySelector('#startup').hidden && !!document.querySelector('#world canvas')"), 'Reference view did not open')
                click('[data-mode="map"]')
                assert js("return document.querySelector('#buildDraft').hidden")
                (out/'receipt.json').write_text(json.dumps({'scope':'real app; one Road 6 plot','renderer':'Chrome SwiftShader','checks':['outside-plot rejection','park brush','undo/redo','street','reopen','reference locked'],'notMeasured':['road shop or mall placement','whole city','frame pace']})+'\n')
            finally:
                wd(sid, method='DELETE')
        finally:
            proc.terminate()
            http.shutdown()
