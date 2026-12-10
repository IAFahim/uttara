from pathlib import Path
from urllib.request import build_opener, HTTPRedirectHandler
import hashlib,json,re,shutil,sys
p=Path(__file__).resolve().parent
pin=json.loads((p/'pin.json').read_text())
public='https://iafahim.github.io/uttara/'
def assert_file(path,size,sha):
    assert path.stat().st_size==size,path
    with path.open('rb') as fp: actual=hashlib.file_digest(fp,'sha256').hexdigest()
    assert actual==sha,path
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):return None
opener=build_opener(NoRedirect)
def fetch(url,path,limit):
    with opener.open(url,timeout=45) as fp,path.open('xb') as out:
        assert fp.status==200,url
        n=0
        while b:=fp.read(1024*1024):
            n+=len(b)
            assert n<=limit,url
            out.write(b)
if len(sys.argv)==3 and sys.argv[1]=='--validate-offline':
    offline=Path(sys.argv[2])
    for name,size,sha in pin['runtime']: assert_file(offline/name,size,sha)
    print('Existing pinned runtime bytes verified in place.')
    sys.exit(0)
dest=Path(sys.argv[1]); dest.mkdir()
offline=Path(sys.argv[2]) if len(sys.argv)==3 else None
assert len(sys.argv) in (2,3)
def input_file(name, origin, where, lim):
    assert re.fullmatch(r'[a-zA-Z0-9_.-]+',name)
    if offline: shutil.copyfile(offline/name,where)
    else: fetch(origin+name,where,lim)
def stamp(path):
    assert json.loads(path.read_text()).get('source')==pin['main'], 'site deployment advanced'
if offline is None:
    input_file('build.json',public,dest/'build.json',512);stamp(dest/'build.json')
framework=dest/'framework';framework.mkdir()
for name,size,sha in pin['runtime']:
    output=framework/name;input_file(name,public+'structure-preview/_framework/',output,size);assert_file(output,size,sha)
if offline is None:
    input_file('build.json',public,dest/'build-after.json',512);stamp(dest/'build-after.json')
print('Exact public .NET runtime bytes verified ('+('offline' if offline else 'public pinned URLs')+').')
