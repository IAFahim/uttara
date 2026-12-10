from collections import deque
from contextlib import contextmanager
from hashlib import file_digest
from pathlib import Path
from threading import Lock,Thread
import json
import os
import subprocess
import sys

CHROME=Path('/opt/google/chrome/chrome')
DRIVER=Path('/usr/local/share/chromedriver-linux64/chromedriver')
EXPECTED={
    'RUNNER_OS':'Linux',
    'RUNNER_ARCH':'X64',
    'ImageOS':'ubuntu24',
    'ImageVersion':'20261129.29.1',
}
CHROME_VERSION='Google Chrome 158.0.8127.88'
DRIVER_VERSION='ChromeDriver 158.0.8127.88 (0cefb18236a23db1ebb6b2bc040fbbaf8cbe759e-refs/branch-heads/8127_36@{#32})'
CHILD_BASE={'PATH':'/usr/bin:/bin','LANG':'C.UTF-8'}

def check_host(observed):
    bad={k:(v,observed.get(k)) for k,v in EXPECTED.items() if observed.get(k)!=v}
    assert not bad, ('Unverifiable or changed runner identity',bad)

def check_paths(chrome,driver):
    assert (chrome,driver)==(CHROME,DRIVER),'Unexpected browser binary paths'
    for p in (chrome,driver):
        assert p.is_file() and p.resolve()==p and os.access(p,os.X_OK),p
        st=p.stat()
        assert st.st_uid==0 and not st.st_mode&0o022,('Browser file must be image-owned',str(p))

def describe(output):
    receipt={'observed':{k:os.environ.get(k) for k in EXPECTED},'required':EXPECTED,
             'chromePath':str(CHROME),'driverPath':str(DRIVER)}
    p=output/'host-browser.json'
    try:
        check_host(receipt['observed'])
        check_paths(CHROME,DRIVER)
        for name,exe,expected in [('chrome',CHROME,CHROME_VERSION),('driver',DRIVER,DRIVER_VERSION)]:
            version=subprocess.check_output([exe,'--version'],text=True,timeout=10,env=CHILD_BASE).strip()
            receipt[name+'Version']=version
            assert version==expected,(name,expected,version)
            with exe.open('rb') as fp: receipt[name+'SHA256']=file_digest(fp,'sha256').hexdigest()
        package=subprocess.check_output(['/usr/bin/dpkg-query','-S',str(CHROME)],text=True,timeout=10,env=CHILD_BASE).strip()
        receipt['chromePackageOwner']=package
        assert package=='google-chrome-stable: '+str(CHROME),package
        receipt['status']='matched'
    except Exception as err:
        receipt['status']='mismatch'
        receipt['reason']=str(err)
        raise
    finally:
        p.write_text(json.dumps(receipt,indent=2)+'\n')

def options(chrome,profile):
    assert chrome==CHROME
    return {
      'binary':str(chrome),
      'args':['--headless=new','--no-first-run','--mute-audio','--disable-background-networking',
              '--window-size=1440,560','--force-device-scale-factor=1','--use-gl=angle','--use-angle=swiftshader',
              '--user-data-dir='+str(profile),'--disable-component-update','--enable-logging=stderr',
              '--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=127.0.0.1'],
    }

class Log:
    HEAD=128*1024
    TAIL=384*1024
    def __init__(self):
        self.head=bytearray()
        self.tail=deque()
        self.n=0
        self.total=0
        self.lock=Lock()
    def put(self,data):
        with self.lock:self._put(data)
    def _put(self,data):
        self.total+=len(data)
        n=min(len(data),self.HEAD-len(self.head))
        self.head.extend(data[:n])
        if n==len(data):return
        data=data[n:]
        self.tail.append(data);self.n+=len(data)
        while self.n>self.TAIL:
            chunk=self.tail.popleft();over=self.n-self.TAIL
            if len(chunk)>over:
                self.tail.appendleft(chunk[over:]);self.n-=over
            else:self.n-=len(chunk)
    def write(self,path):
        with self.lock:
            skipped=self.total-len(self.head)-self.n
            marker=f'\n[omitted {skipped} intermediate bytes]\n'.encode() if skipped else b''
            receipt=bytes(self.head)+marker+b''.join(self.tail)
        path.write_bytes(receipt)

@contextmanager
def start(driver,port,profile,log):
    assert driver==DRIVER
    env={**CHILD_BASE,'HOME':str(profile.parent),'XDG_CONFIG_HOME':str(profile.parent/'config'),
         'XDG_CACHE_HOME':str(profile.parent/'cache')}
    proc=subprocess.Popen([str(driver),'--port='+str(port),'--allowed-ips=127.0.0.1','--verbose'],
                          stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env=env)
    buf=Log()
    def drain():
        while data:=proc.stdout.read1(8192):buf.put(data)
    reader=Thread(target=drain,daemon=True);reader.start()
    try:
        yield proc
    finally:
        if proc.poll() is None:proc.terminate()
        try:proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill();proc.wait(timeout=5)
        reader.join(timeout=1)
        buf.write(log)

if __name__=='__main__':
    out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);describe(out)
