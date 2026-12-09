import argparse
import errno
from hashlib import sha1,sha256
import os
from pathlib import Path
import shutil
import subprocess

from proof import SCENES,atlas,check

BASE='c0b8c1097c548704ac3cfc1333cf5331a578364b'
REPLACE={'site/renderer.js','site/road10-lots.js','site/data/road10-lot-plots.js'}
OVERLAY=Path(__file__).with_name('v3.overlay')

def git(path,*args):
    env={k:v for k,v in os.environ.items() if k not in ('GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE')}
    env['GIT_CEILING_DIRECTORIES']=str(path.parent)
    return subprocess.check_output(['git','-C',str(path),*args],env=env)

def blob(file):
    check(file.is_file() and not file.is_symlink(),'Missing or nonregular pinned file: '+str(file))
    with file.open('rb') as f:
        h=sha1(('blob '+str(os.fstat(f.fileno()).st_size)+'\0').encode(),usedforsecurity=False)
        while data:=f.read(1024*1024):h.update(data)
    return h.hexdigest()

def inventory(baseline):
    check(git(baseline,'rev-parse','HEAD').decode().strip()==BASE,'Baseline checkout is not the pinned public source commit')
    records=git(baseline,'ls-tree','--full-tree','-r','-z',BASE,'--','site').split(b'\0')
    files={}
    for row in filter(None,records):
        meta,raw=row.split(b'\t',1)
        mode,kind,identity=meta.split()
        name=raw.decode()
        path=Path(name)
        check(mode==b'100644' and kind==b'blob' and path.parts[0]=='site' and '..' not in path.parts,'Invalid baseline tree entry: '+name)
        check(blob(baseline/path)==identity.decode(),'Source checkout bytes differ: '+name)
        files[name]=identity.decode()
    check(len(files)==155 and set(files)&REPLACE=={'site/renderer.js'},'Unexpected baseline site inventory')
    return files

def patch_scope(directory,overlay=OVERLAY):
    rows=git(directory,'apply','--numstat','-z','--unidiff-zero',str(overlay.resolve())).split(b'\0')
    paths=[row.split(b'\t',2)[2].decode() for row in rows if row]
    check(len(paths)==len(REPLACE) and set(paths)==REPLACE,'Fixture overlay is not limited to the three V3 scene assets')

def verify(directory,baseline_files,scene='road10'):
    contents=set(p.relative_to(directory).as_posix() for p in directory.rglob('*') if p.is_file() or p.is_symlink())
    check(contents==set(baseline_files)|REPLACE,'Unexpected files in staged fixture')
    for name,identity in baseline_files.items():
        if name not in REPLACE:check(blob(directory/name)==identity,'Unexpected change to baseline asset: '+name)
    for name in REPLACE:
        p=directory/name
        check(p.is_file() and not p.is_symlink() and sha256(p.read_bytes()).hexdigest()==atlas(scene)[name.removeprefix('site/')],'Staged V3 byte hash mismatch: '+name)

def stage(baseline,directory,scene='road10'):
    files=inventory(baseline)
    directory.mkdir()
    overlay=OVERLAY.with_name('sector3.overlay') if SCENES[scene]['sameRing'] else OVERLAY
    patch_scope(directory,overlay)
    for name in files:
        src,dst=baseline/name,directory/name
        dst.parent.mkdir(parents=True,exist_ok=True)
        if name in REPLACE:
            shutil.copyfile(src,dst)
        else:
            try:os.link(src,dst)
            except OSError as e:
                if e.errno not in (errno.EXDEV,errno.EPERM,errno.ENOTSUP):raise
                shutil.copyfile(src,dst)
    git(directory,'apply','--check','--unidiff-zero',str(overlay))
    git(directory,'apply','--unidiff-zero',str(overlay))
    verify(directory,files,scene)
    check(blob(baseline/'site/renderer.js')==files['site/renderer.js'],'Baseline renderer was modified')
    print(f'Staged exact {scene} overlay: three kit assets, 154 unchanged baseline assets')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('baseline',type=Path)
    parser.add_argument('directory',type=Path)
    parser.add_argument('--scene',choices=SCENES,default='road10')
    a=parser.parse_args()
    stage(a.baseline.resolve(),a.directory.resolve(),a.scene)
