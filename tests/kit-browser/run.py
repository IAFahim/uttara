import argparse
import json
import os
from pathlib import Path
import re
from shutil import which
import subprocess
import sys
from tempfile import TemporaryDirectory

from proof import SCENES,check
from stage import stage

ROOT=Path(__file__).resolve().parent

def matching_binaries():
    chrome=which('google-chrome-stable') or which('google-chrome') or which('chromium')
    driver=which('chromedriver')
    if not driver and os.environ.get('CHROMEWEBDRIVER'):
        driver=str(Path(os.environ['CHROMEWEBDRIVER'])/'chromedriver')
    check(chrome and driver and os.access(chrome,os.X_OK) and os.access(driver,os.X_OK),'Hosted runner lacks real Chrome/ChromeDriver binaries')
    def version(exe):
        text=subprocess.check_output([exe,'--version'],timeout=10,text=True).strip()
        check(text.startswith(('Google Chrome ','Chromium ','ChromeDriver ')), 'Unrecognized browser executable: '+text)
        number=re.search(r'\b\d+\.\d+\.\d+\.\d+\b',text)
        check(number,'Unrecognized browser build: '+text)
        return number.group(),text
    c,ct=version(chrome)
    d,dt=version(driver)
    check(c.split('.')[:3]==d.split('.')[:3],'Chrome and ChromeDriver milestone/build mismatch')
    print(ct+'; '+dt,flush=True)
    return chrome,driver

def call(*args):
    subprocess.run([sys.executable,*map(str,args)],check=True)

def main(a):
    home=str(a.scratch.resolve()) if a.scratch else None
    with TemporaryDirectory(prefix=a.scene+'-kit-',dir=home) as folder:
        tmp=Path(folder)
        stage(a.baseline.resolve(),tmp/'snapshot',a.scene)
        site=tmp/'snapshot'/'site'
        subprocess.run(['node','--check',str(ROOT/'proof.mjs')],check=True)
        call(ROOT/'proof.py','--site',site,'--scene',a.scene,'--fixture-only')
        call(ROOT/'test_nonbrowser.py',site,a.baseline.resolve(),a.scene)
        if a.preflight:return
        chrome,driver=matching_binaries()
        check(a.artifacts,'Browser mode requires a new artifact directory')
        a.artifacts.mkdir(parents=True)
        req=[ROOT/'proof.py','--site',site,'--scene',a.scene,'--chrome',chrome,'--driver',driver]
        try:
            call(*req,'--out',tmp/'enabled')
            call(*req,'--negative-webgl','--out',tmp/'disabled')
        finally:
            for name in ('enabled','disabled'):
                run=tmp/name
                for src in [*run.glob('*.png'),run/'chromedriver.log',run/'receipt.json']:
                    if src.is_file():
                        (a.artifacts/(name+'-'+src.name)).write_bytes(src.read_bytes())
        receipt=json.loads((a.artifacts/'enabled-receipt.json').read_bytes())
        check(len(receipt['frames'])==len(list(a.artifacts.glob('enabled-*.png')))==10,'Hosted screenshot artifacts incomplete')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--baseline',type=Path,required=True)
    p.add_argument('--scene',choices=SCENES,default='road10')
    p.add_argument('--artifacts',type=Path)
    p.add_argument('--scratch',type=Path)
    p.add_argument('--preflight',action='store_true')
    main(p.parse_args())
