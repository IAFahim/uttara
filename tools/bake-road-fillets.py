import json
from pathlib import Path
import subprocess
from collections import defaultdict
import shapely as s
from shapely.geometry import Polygon
root=Path(__file__).resolve().parents[1]
def polys(g):
    if g.geom_type=="Polygon" and not g.is_empty:
        yield g
    else:
        for i in getattr(g,"geoms",()):
            yield from polys(i)
roads=[];caps=[]
job=subprocess.Popen(["node","tools/export-road-candidates.mjs","--fillets"],cwd=root,stdout=subprocess.PIPE,text=True)
for row in job.stdout:
    key,rings,triangles=json.loads(row)
    caps.extend((key,i,Polygon(r)) for i,r in enumerate(rings))
    roads.extend(p for t in triangles if (p:=Polygon(list(zip(t[::2],t[1::2])))).area>0)
job.stdout.close()
if job.wait():
    raise SystemExit("could not read actual road faces")
tree=s.STRtree(roads)
edits=defaultdict(dict)
before=duplicate=removed=0
for key,i,cap in caps:
    over=[roads[n] for n in tree.query(cap,predicate="intersects") if cap.intersection(roads[n]).area>1e-10]
    if not over:continue
    union=s.union_all(over)
    duplicate+=cap.intersection(union).area;before+=len(over)
    shape=cap.difference(union.buffer(.002,quad_segs=2))
    removed+=cap.area-shape.area
    parts=[]
    for p in polys(shape):
        if p.interiors:
            seq=polys(s.constrained_delaunay_triangles(p))
        else:seq=[p]
        for t in seq:
            if t.area>1e-8:
                ring=[[round(x,9),round(z,9)] for x,z in list(t.exterior.coords)[:-1]]
                q=Polygon(ring)
                if q.is_valid and q.area>0:parts.append(ring)
    edits[key][i]=parts
out=root/"site/data/road-fillet-edits.js"
out.write_text("export const filletEdits="+json.dumps(dict(sorted(edits.items())),separators=(",",":"))+"\n")
print(json.dumps({"capCount":len(caps),"affectedRoads":len(edits),"correctedCaps":sum(len(i) for i in edits.values()),"intersectionsBefore":before,"duplicateAreaM2":duplicate,"areaRemovedIncluding2mmGuardM2":removed,"bytes":out.stat().st_size}))
