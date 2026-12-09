import json
import sys
from pathlib import Path
from shapely.geometry import Point, Polygon
from shapely import STRtree

root=Path(__file__).resolve().parents[1]
with open(root/"site/data/world.json") as f:
    world=json.load(f)
ways={a["id"]:a for a in world["roads"]}
b=world["buildings"]
polys=[Polygon(o["pts"],o.get("holes",[])) for o in b]
tree=STRtree(polys)
with open(sys.argv[1]) as f:
    observed=json.load(f)["nodes"]
out=[]
for key, pairs in sorted(observed.items()):
    node,level=key.split("@")
    r=ways[pairs[0][0]]
    xy=r["pts"][0 if r.get("startNode")==int(node) else -1]
    p=Point(xy)
    inside=[{"footprint":b[int(i)]["id"],"distance_to_outline_m":round(polys[int(i)].boundary.distance(p),3)} for i in tree.query(p,predicate="within")]
    out.append({"node":node,"road_level_m":float(level),"coordinate_en_m":xy,"source_ways":sorted(set(k for pair in pairs for k in pair)),"inside":inside})
print(json.dumps(out,indent=2))
