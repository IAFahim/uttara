import sys,json,math
import numpy as np
import shapely as sh
from shapely.geometry import Polygon, LineString
from shapely.strtree import STRtree
from collections import defaultdict
d=json.load(open(sys.argv[1]))
bs=d["buildings"]; rs=d["roads"]
bp=np.array([Polygon(b[1][0], b[1][1:]) for b in bs], dtype=object)
invalid=np.where(~sh.is_valid(bp))[0]
if len(invalid): bp[invalid]=sh.make_valid(bp[invalid])
assert np.all(sh.is_valid(bp)) and np.all(sh.area(bp)>0)
tmp=[(i,[q[:2] for q in t], max(q[2] for q in t)) for i,r in enumerate(rs) for t in r[2]]
tp=sh.polygons(np.asarray([x[1] for x in tmp]))
good=sh.area(tp)>1e-10
tp=tp[good]; ti,gh=[np.array([x[j] for x in tmp])[good] for j in (0,2)]
i,j=STRtree(tp).query(bp,predicate="intersects")
positive=sh.area(sh.intersection(bp[i],tp[j]))>1e-7
i,j=i[positive],j[positive]
pairs=list(zip(i.tolist(),ti[j].tolist()))
ground=gh[j]<=.1101
g_pairs=list(zip(i[ground].tolist(),ti[j[ground]].tolist()))
strict_build={p[0] for p in pairs};ground_build={p[0] for p in g_pairs}
axes={k:LineString(rs[k][3]) for _,k in g_pairs}
center=[(b,r) for b,r in set(g_pairs) if sh.length(sh.intersection(bp[b],axes[r]))>.006]
pick=next(n for n,b in enumerate(bs) if b[0]=="w904367954")
w=[(rs[r][0],round(sh.area(sh.intersection(bp[pick],sh.union_all(tp[ti==r]))),5)) for b,r in set(pairs) if b==pick]
summary={"buildings":len(bp),"invalidInputsRepairedForAudit":len(invalid),"roadRecordsWithAsphalt":len(rs),"roadAsphaltTriangles":len(tp),"consideredTriangleIntersections":len(i),"strictUniqueBuildings":len(strict_build),"strictUniqueBuildingRoadPairs":len(set(pairs)),"groundUniqueBuildings":len(ground_build),"groundUniqueBuildingRoadPairs":len(set(g_pairs)),"groundCenterlineUniqueBuildings":len({p[0] for p in center}),"groundCenterlineRoadPairs":len(center),"road10OwnerBuilding":w}
print(json.dumps(summary,sort_keys=True))
if len(sys.argv)>2:
 json.dump({"summary":summary,"strict":[[bs[b][0],rs[r][0]] for b,r in sorted(set(pairs))],"ground":[[bs[b][0],rs[r][0]] for b,r in sorted(set(g_pairs))],"center":[[bs[b][0],rs[r][0]] for b,r in sorted(center)]},open(sys.argv[2],"w"))
