# Uttara #91: inert capture isolation prototype

Operator-only prototype. This docs-only source is not a Pages change, accepted screenshot result, or native Chrome proof. Keep the kit disabled. Exact isolated runner invocation when authorized: `python3 -B painter-capture-stability-diagnostic.py on-carved-street-night NEW_DIAGNOSTIC_DIR STOCK_CHECKOUT --preview PREVIEW_CHECKOUT`. A shorter first trial is `stock-untouched-1-1-edit-day`. The output directory must not exist. The checkouts must be clean in `site` and `tests`, respectively at `9429d6cff6390ec7b329cb284559a22556bcf143` and `4d578dcc10fb651cf071126a4dface39697c9abd`.

The operator script is the content of the following code fence with a final LF. SHA-256 `f8b864e309ebc9b81852c537e391596ba1cc3e1ecc1b59261d4a399b381eec7f`. Mock exact Journey constructor/run/CLI contracts: 4/4. Checkout preflight controls: 5/5. Both renderer versions expose `streetLife()` and use the same full-frame WebGL clear mask; both share the actual light panel and button handler source. No browser, runner, threshold, or production change.

```python
"""Optional capture-path diagnostic. Never completes the graphics witness."""
import argparse
import base64
import importlib.util
import json
from pathlib import Path
import os
import subprocess
import sys

STOCK = "9429d6cff6390ec7b329cb284559a22556bcf143"
PREVIEW = "4d578dcc10fb651cf071126a4dface39697c9abd"
TARGETS = ("stock-untouched-1-1-edit-day", "off-untouched-2-1-edit-day",
           "on-untouched-2-1-edit-day", "on-carved-street-night")
INSTALL = """
const c=document.querySelector('#world canvas'), gl=c?.getContext('webgl');
if(!gl||gl.isContextLost()||window.__uttaraCaptureProbe)return false;
const saved=Object.getOwnPropertyDescriptor(gl,'clear'), clear=gl.clear,
      mask=gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT;
let draws=0;
Object.defineProperty(gl,'clear',{configurable:true,writable:true,value:function(bits){
    const result=Reflect.apply(clear,this,[bits]);
    if(this===gl&&bits===mask)draws++;
    return result;
}});
window.__uttaraCaptureProbe={
    read(save,key){
        const p=window.__voxelProof,s=p.snapshot();
        return {draws,valid:c.isConnected&&!gl.isContextLost()&&!s.animation&&!s.preview&&
            document.querySelector('#panel').hidden&&document.visibilityState==='visible'&&
            matchMedia('(prefers-reduced-motion: reduce)').matches&&s.pose.lighting===key,
            visual:[s.pose,s.meshBuilds,s.groundBuilds,s.buildingUploads,s.visibleGround,
                p.streetLife(),c.width,c.height,devicePixelRatio,c.style.background,
                localStorage.getItem(save)]};
    },
    close(){
        if(saved)Object.defineProperty(gl,'clear',saved);else delete gl.clear;
        delete window.__uttaraCaptureProbe;
    }
};
return true;
"""
READ = "return window.__uttaraCaptureProbe.read(arguments[0],arguments[1])"
CLICK = """
const key=arguments[0],b=document.querySelector('#panel [data-light="'+key+'"]');
if(!b||!document.querySelector('#panel').hidden||b.getAttribute('aria-pressed')!=='true')return false;
b.click();
return true;
"""
CLOSE = "window.__uttaraCaptureProbe.close()"


def isolation(states, clicked):
    if not clicked or not all(s["valid"] for s in states):
        return "capture-state-invalid"
    if any(s["visual"] != states[0]["visual"] for s in states[1:]):
        return "visual-state-changed"
    if [s["draws"] for s in states] != [0, 0, 0, 1, 1, 1]:
        return "unexpected-WebGL-clear-sequence"
    return None


def compare_paths(journey, helpers, save, key, clip):
    assert journey.b.js(INSTALL), "Could not observe this canvas's WebGL clears"
    filenames = [f"capture-diagnostic-{label}" for label in ("quiet-a","quiet-b","redraw-a","redraw-b")]
    hashes = {}

    def read():
        state = journey.b.js(READ, save, key)
        saved = state["visual"].pop()
        state["visual"].append(journey.sha(saved.encode()) if saved is not None else None)
        return state

    def take(name):
        shot = journey.cdp("Page.captureScreenshot",format="png",fromSurface=True,clip=clip,
                           captureBeyondViewport=False)["data"]
        raw = base64.b64decode(shot,validate=True)
        assert raw.startswith(b"\x89PNG\r\n\x1a\n") and len(raw)>2000
        (journey.out/(name+".png")).write_bytes(raw)
        hashes[name] = journey.sha(raw)

    try:
        states = [read()]
        for name in filenames[:2]:
            take(name)
            states.append(read())
        clicked = journey.b.js(CLICK,key)
        journey.tick()
        states.append(read())
        for name in filenames[2:]:
            take(name)
            states.append(read())
    finally:
        journey.b.js(CLOSE)

    pixels={}
    for label,i,j in (("before-still",0,1),("after-still",2,3),("around-redraw",1,2)):
        pixels[label] = helpers.compare_pixels(journey.b,journey.out,filenames[i],filenames[j])
    reason = isolation(states,clicked)
    if reason:
        verdict = "inconclusive"
    elif pixels["before-still"]["changed"] or pixels["after-still"]["changed"]:
        verdict = "no-input-drift"
    elif pixels["around-redraw"]["changed"]:
        verdict = "same-light-redraw-associated"
    else:
        verdict = "stable-in-this-probe"
    return dict(verdict=verdict,reason=reason,clicked=clicked,states=states,pixels=pixels,
                frames=hashes,clip=clip,acceptance=False)


class DiagnosticSaved(Exception):
    pass


def verify_checkout(root, pin):
    env = dict(os.environ, GIT_NO_REPLACE_OBJECTS="1", GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="")

    def git(*args):
        return subprocess.check_output(["git","--no-optional-locks","-C",str(root),*args],
                                       text=True,env=env).strip()

    if Path(git("rev-parse","--show-toplevel")).resolve()!=root or git("rev-parse","--verify","HEAD")!=pin:
        raise ValueError(f"expected exact {pin} checkout: {root}")
    if git("status","--porcelain=v1","--untracked-files=all","--","site","tests"):
        raise ValueError(f"expected unmodified site and tests: {root}")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("frame",choices=TARGETS)
    p.add_argument("output",type=Path,help="new standalone diagnostic directory")
    p.add_argument("baseline",type=Path)
    p.add_argument("--preview",required=True,type=Path)
    args=p.parse_args()
    stock,preview=args.baseline.resolve(),args.preview.resolve()
    try:
        verify_checkout(stock,STOCK)
        verify_checkout(preview,PREVIEW)
    except (OSError,ValueError,subprocess.CalledProcessError) as error:
        p.error(str(error))
    witness=preview/"tests"/"painter-draft-kit-browser.py"
    spec=importlib.util.spec_from_file_location("painter_witness",witness)
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    base=mod.Journey

    class Diagnostic(base):
        def __init__(self,*pos,**kwargs):
            super().__init__(*pos,**kwargs)
            self.receipt["diagnosticOnly"]=True

        def run(self, helpers):
            self.capture_helpers=helpers
            return super().run(helpers)

        def checkpoint(self,phase):
            if phase=="complete":
                raise RuntimeError("Target was not reached; this diagnostic cannot complete the witness")
            super().checkpoint(phase)

        def capture(self,variant,stage,view,key):
            name=super().capture(variant,stage,view,key)
            if name==args.frame:
                result=compare_paths(self,self.capture_helpers,mod.SAVE,key,self.receipt["views"][view]["clip"])
                result.update(target=name,sourcePngSha256=self.receipt["frames"][name]["sha256"],
                              previewHead=self.receipt["previewHead"])
                pending=self.out/"capture-diagnostic.tmp"
                pending.write_text(json.dumps(result,indent=2)+"\n")
                pending.replace(self.out/"capture-diagnostic.json")
                raise DiagnosticSaved(result["verdict"])
            return name

    args.output.mkdir(exist_ok=False)
    mod.Journey=Diagnostic
    old_argv=sys.argv
    sys.argv=[str(witness),str(args.output),str(stock),"--preview",str(preview)]
    try:
        mod.main()
    except DiagnosticSaved as result:
        print(f"Capture diagnostic saved: {result}. Not an acceptance result.")
    else:
        raise RuntimeError("Diagnostic did not reach its target")
    finally:
        sys.argv=old_argv


if __name__=="__main__":
    main()
```
