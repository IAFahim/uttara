import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.error import HTTPError
from proof import ATLAS, CLIENT, check, digest, http, png, prepare, require_distinct_views, same
from stage import OVERLAY, inventory, patch_scope, verify

def fails(action,what):
    try:action()
    except RuntimeError as error:
        check(what in str(error),str(error))
        return
    raise RuntimeError('Expected strict rejection at '+what)

site=Path(sys.argv[1])
world,evidence=prepare(site)
server,hits=http(site,world,evidence)
u=f'http://127.0.0.1:{server.server_port}'
try:
    for route in ('/','/proof.mjs','/world.json','/evidence.json','/site/renderer.js','/site/textures/emission.png'):
        with CLIENT.open(u+route,timeout=2) as response:
            check(response.status==200 and bool(response.read()),route)
    check(hits['/site/renderer.js']==ATLAS['renderer.js'] and hits['/site/textures/emission.png']==ATLAS['textures/emission.png'],'Served byte identity changed')
    try:CLIENT.open(u+'/site/../proof.py',timeout=2)
    except HTTPError as error:check(error.code==404,'Unexpected denial status')
    else:raise RuntimeError('Server exposed a nonfixture path')
finally:
    server.shutdown()
    server.server_close()
fake=lambda w,h:b'\x89PNG\r\n\x1a\n'+b'\0\0\0\x0dIHDR'+struct.pack('>II',w,h)+b'\0'*90
check(png(fake(864,486))==digest(fake(864,486)),'PNG dimensions check')
fails(lambda:png(fake(864,485)),'Incorrect composed PNG dimensions')
fails(lambda:png(b''),'Missing composed PNG')
row={'pose':{'x':0,'z':0,'heading':0,'distance':39,'mode':'orbit','lighting':'gold'},'eye':[1,2,3],
     'rgbaSHA256':'a','pngSHA256':'b','stats':{'triangles':12}}
same({'a':row,'b':dict(row)},'a','b')
for k in ('eye','rgbaSHA256','pngSHA256','stats'):
    fails(lambda:same({'a':row,'b':{**row,k:'bad'}},'a','b'),k)
fails(lambda:same({'a':row,'b':{**row,'pose':{**row['pose'],'distance':34}}},'a','b'),'pose')
orbit=('orbit-39-in','orbit-37-in','orbit-34')
varied={'kit-street':{**row,'pose':{**row['pose'],'mode':'street'}}}
for i,name in enumerate(orbit):
    varied[name]={**row,'rgbaSHA256':'orbit-rgba-'+str(i),'pngSHA256':'orbit-png-'+str(i)}
require_distinct_views(varied)
stale={name:{**frame,'pngSHA256':varied['kit-street']['pngSHA256']} for name,frame in varied.items()}
for left,right in [('kit-street','street-repeat'),('kit-street','street-return'),('orbit-37-in','orbit-37-out'),('orbit-39-in','orbit-39-out'),('orbit-39-in','orbit-39-repeat')]:
    stale[right]=dict(stale[left])
    same(stale,left,right)
check(len({stale[name]['rgbaSHA256'] for name in orbit})==3,'Stale compositor control also froze the WebGL hashes')
fails(lambda:require_distinct_views(stale),'Compositor did not capture four distinct')
if len(sys.argv)==3:
    originals=inventory(Path(sys.argv[2]).resolve())
    staged=site.parent
    verify(staged,originals)
    module=site/'road10-lots.js'
    original=module.read_bytes()
    try:
        module.write_bytes(original+b'\n')
        fails(lambda:verify(staged,originals),'Staged V3 byte hash mismatch')
    finally:module.write_bytes(original)
    verify(staged,originals)
    with TemporaryDirectory() as folder:
        wrong=Path(folder)/'out-of-scope.overlay'
        wrong.write_bytes(OVERLAY.read_bytes().replace(b'site/road10-lots.js',b'site/unexpected.js'))
        fails(lambda:patch_scope(staged,wrong),'Fixture overlay is not limited')
print('LOCAL NONBROWSER PREFLIGHT: pins, crawl scope, static responses, rejection controls, comparison checks passed')
