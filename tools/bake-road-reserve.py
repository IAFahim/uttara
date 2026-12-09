import base64
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
from collections import defaultdict
import shapely as s
from shapely.geometry import Point, LineString, Polygon

root = Path(__file__).resolve().parents[1]
pinned = "4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc"
raw = (root/"site/data/world.json").read_bytes()
assert hashlib.sha256(raw).hexdigest() == pinned
world = json.loads(raw)
roads = {r["id"]: r for r in world["roads"]}
shapes = [Polygon(b["pts"], b.get("holes", [])) for b in world["buildings"]]
tree = s.STRtree(shapes)
geo = {}
regions = {}
lanes = {}
repairs = {}
policy = {}
nodes = defaultdict(list)

def setback(g,d):
    return g.buffer(d / math.cos(math.pi / 8), quad_segs=2)

def polys(g):
    return [g] if g.geom_type == "Polygon" and not g.is_empty else [p for i in getattr(g,"geoms",()) for p in polys(i)]

def surface(buf):
    return s.union_all([p for t in buf if (p:=Polygon(list(zip(t[::2], t[1::2])))).area > 0])

def region(p, radius):
    return [g for g in polys(p.buffer(-radius)) if g.area > .05]

def fits(p, arr, rad, width):
    return any(c.buffer(width*1.5+rad+.025).covers(arr) for c in polys(p.buffer(.003).buffer(-rad)))

def coverage(p):
    return p.area > .00001 and not p.is_empty

def add(id_, missing, reason):
    if not coverage(missing):
        return
    reserve = repairs.get(id_, s.Polygon()).union(missing)
    repairs[id_] = reserve
    policy.setdefault(id_,set()).add(reason)
    geo[id_][1] = geo[id_][1].union(missing)

proc = subprocess.Popen(["node","tools/export-road-candidates.mjs"], cwd=root, stdout=subprocess.PIPE, text=True)
for row in proc.stdout:
    id_, original, candidate, heights = json.loads(row)
    road = roads[id_]
    base, fit = surface(original), surface(candidate)
    geo[id_] = [base,fit]
    for k, key in ((0,"startNode"),(-1,"endNode")):
        if road.get(key) is not None:
            nodes[(road[key],tuple(road["pts"][k]), heights[k])].append(id_)
    if base.is_empty or base.equals(fit):
        continue
    solid = s.union_all([shapes[i] for i in tree.query(base.buffer(16).envelope)])
    nominal = base.difference(setback(solid,.03))
    if nominal.is_empty:
        continue
    axis = LineString(road["pts"])
    width = road["width"]
    radius = min(width,.9 if road["highway"] in ("steps","footway","path","pedestrian","cycleway","bridleway") else 2.7)/2-.015
    far = nominal if solid.is_empty else nominal.difference(solid.buffer(15, quad_segs=2))
    missing = far.difference(fit)
    if missing.area>.005:
        add(id_,missing,"preserve-unconstrained-carriageway")
    fit=geo[id_][1]
    if not fits(fit,axis,radius,width):
        exact=base.difference(solid.buffer(.025))
        if fits(exact,axis,radius,width):
            lanes[id_]=(axis,radius,width,solid,fit)
    if not fits(fit,axis,radius,width) and fits(fit.union(nominal),axis,radius,width):
        for margin in (1.5,1.0,.5,.2,.03):
            available = base.difference(setback(solid,margin))
            if fits(fit.union(available),axis,radius,width):
                add(id_,available.difference(fit),"preserve-passable-lane")
                break
    fit=geo[id_][1]
    for component in polys(nominal):
        if component.area<.25 or not region(component,.35 if radius<.5 else .75):
            continue
        inner=component.buffer(-(.35 if radius<.5 else .75))
        pieces=[x for x in polys(fit.buffer(.003)) if x.intersection(inner).area>.1]
        if len(pieces)!=1:
            add(id_,component.difference(fit),"retain-clear-component")
    radius = .35 if road["highway"] in ("steps","footway","path","pedestrian","cycleway","bridleway") else .75
    for component in polys(nominal):
        seeds = [x for x in polys(component.buffer(-radius)) if x.area>.25]
        if seeds: regions.setdefault(id_,[]).append((component,seeds))
proc.stdout.close()
if proc.wait():
    raise SystemExit("road triangulation failed")

for (_,xy,_),ids in nodes.items():
    ids=list(dict.fromkeys(ids))
    if len(ids)<2:
        continue
    vicinity=Point(xy).buffer(max(8,1.5*max(roads[i]["width"] for i in ids)+2))
    solid=s.union_all([shapes[i] for i in tree.query(vicinity.envelope)])
    for j,a in enumerate(ids):
        for b in ids[:j]:
            src_a,now_a=geo[a];src_b,now_b=geo[b]
            if not s.dwithin(src_a.intersection(vicinity),src_b.intersection(vicinity),.004) or s.dwithin(now_a.intersection(vicinity),now_b.intersection(vicinity),.004):
                continue
            for margin in (1.5,1.,.5,.2,.03):
                avail=vicinity.difference(setback(solid,margin))
                aa=src_a.intersection(avail);bb=src_b.intersection(avail)
                if not s.dwithin(now_a.union(aa).intersection(vicinity),now_b.union(bb).intersection(vicinity),.004):
                    continue
                add(a,aa.difference(now_a),"retain-source-junction");add(b,bb.difference(now_b),"retain-source-junction")
                break

for id_,components in regions.items():
    for component,seeds in components:
        fit=geo[id_][1]
        portions=[g for g in polys(fit.buffer(.003)) if g.area>.25]
        if any(sum(g.intersects(seed) and g.intersection(seed).area>.1 for g in portions)!=1 for seed in seeds):
            add(id_,component.difference(fit),"retain-clear-component")

def write_patches():
    out={}
    for id_,shape in sorted(repairs.items()):
        ox,oz=roads[id_]["pts"][0]
        def ring(r):
            p=[]
            for x,z in list(r.coords)[:-1]:
                xy=(round((x-ox)*1000),round((z-oz)*1000))
                if not p or p[-1]!=xy:p.append(xy)
            if len(p)>1 and p[0]==p[-1]:p.pop()
            return [k for xy in p for k in xy] if len(p)>=3 else []
        faces=[]
        for poly in polys(shape):
            if poly.area<.000001:continue
            r=ring(poly.exterior)
            if r: faces.append([r,*filter(None,map(ring,poly.interiors))])
        if faces:out[id_]=faces
    def pack(faces):
        raw=bytearray()
        def var(n):
            while n>=128:
                raw.append(128+(n&127));n>>=7
            raw.append(n)
        def signed(n):
            var(n*2 if n>=0 else -2*n-1)
        for face in faces:
            var(len(face))
            for ring in face:
                var(len(ring)//2)
                x=z=0
                for a,b in zip(ring[::2],ring[1::2]):
                    signed(a-x);signed(b-z);x,z=a,b
        return base64.b64encode(raw).decode("ascii")

    target=root/"site/data/road-clearance-reserve.js"
    directory=target.parent
    chunks=[{} for _ in range(4)];loads=[0]*4
    for id_,faces in sorted(out.items()):
        i=loads.index(min(loads));encoded=pack(faces);chunks[i][id_]=encoded;loads[i]+=len(encoded)
    for i,chunk in enumerate(chunks):
        (directory/f"road-reserve-{i}.js").write_text("export default "+json.dumps(chunk,separators=(",",":"))+"\n")
    key=subprocess.check_output(["node","--input-type=module","-e",
        "import{readFileSync}from'node:fs';import{roadInputKey}from'./site/road-input-key.js';console.log(roadInputKey(JSON.parse(readFileSync('site/data/world.json'))))"],cwd=root,text=True).strip()
    target.write_text("".join(f"import r{i} from './road-reserve-{i}.js'\n" for i in range(4))+f"export const reserveKey='{key}'\nexport const reserveSource="+json.dumps(world["metadata"]["regionalInputSha256"])+"\nexport const reservePatches=Object.assign(r0,r1,r2,r3)\n")
    return len(out),sum(f.stat().st_size for f in [target,*directory.glob('road-reserve-*.js')])

def rendered(ids,final=False):
    args=[] if final else ["--reserve-only"]
    job=subprocess.Popen(["node","tools/export-road-candidates.mjs","--rendered",*args],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
    job.stdin.write(json.dumps(list(ids)));job.stdin.close()
    seen=set()
    for row in job.stdout:
        key,buffer=json.loads(row);seen.add(key);yield key,surface(buffer)
    job.stdout.close()
    if job.wait() or seen!=set(ids):
        raise SystemExit("incomplete post-quantization rendered-road check")

count,size=write_patches()
changed=[]
for key,actual in rendered(lanes):
    axis,radius,width,solid,preferred=lanes[key]
    if fits(actual,axis,radius,width):continue
    base=geo[key][0]
    for margin in (1.5,1,.5,.2,.025):
        corridor=base.difference(solid.buffer(margin))
        if margin==.025 or fits(corridor,axis,radius+.015,width):
            add(key,corridor.difference(preferred),"retain-rounded-output-lane")
            changed.append(key);break
if changed:
    count,size=write_patches()
    for key,actual in rendered(changed):
        axis,radius,width,_,_=lanes[key]
        if not fits(actual,axis,radius,width):
            raise SystemExit("recoverable lane still absent from actual triangles: "+key)
subprocess.run([sys.executable,"tools/bake-road-fillets.py"],cwd=root,check=True)
for key,actual in rendered(lanes,final=True):
    axis,radius,width,_,_=lanes[key]
    if not fits(actual,axis,radius,width):
        raise SystemExit("fillet ownership broke a recoverable road: "+key)
print(json.dumps({"source":pinned,"roads":len(geo),"roadRepairs":count,"verifiedRoundedLanes":len(lanes),"bytes":size,"reasons":{k:sum(k in v for v in policy.values()) for k in sorted(set().union(*policy.values()))}},indent=2))
