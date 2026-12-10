from hashlib import sha256
from pathlib import Path
import json
import runpy
import sys

def load(baseline):
    root=baseline.resolve()
    package=Path(__file__).resolve().parent
    pin=json.loads((package/'pin.json').read_text())
    assert len(pin['browserHelpers'])==4
    for name,digest in pin['browserHelpers'].items():
        path=root/name
        assert path.is_file(), f'Pinned browser helper missing from baseline archive: {name}'
        assert sha256(path.read_bytes()).hexdigest()==digest, f'Wrong pinned browser helper: {name}'
    kit=root/'tests/kit-browser'
    names=('proof','run','stage')
    assert not set(names).intersection(sys.modules), 'Baseline browser modules already loaded'
    initial=sys.path[:]
    try:
        helpers=runpy.run_path(str(root/'tests/painter-voxel-browser.py'))
        for name in names:
            assert Path(sys.modules[name].__file__).resolve()==kit/(name+'.py'), name
        assert callable(helpers['Browser']) and callable(helpers['wait']) and callable(helpers['stable'])
        assert helpers['free_port'] is sys.modules['proof'].free_port
        assert helpers['matching_binaries'] is sys.modules['run'].matching_binaries
        return helpers
    finally:
        sys.path[:]=initial
