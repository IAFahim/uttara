import json
from pathlib import Path
import subprocess

import shapely

root = Path(__file__).resolve().parents[1]
data = json.loads(subprocess.check_output(['node', 'tests/road-junctions.mjs', '--triangles'], cwd=root))
roads = [shapely.Polygon(p) for _, p in data['tris']]
corners = [shapely.Polygon(p) for _, p in data['pads']]
road_tree, corner_tree = shapely.STRtree(roads), shapely.STRtree(corners)
assert all(p.is_valid and p.area>0 for p in corners)
road_hits = corner_hits = 0
for i,p in enumerate(corners):
    for j in road_tree.query(p, predicate='intersects'):
        assert p.intersection(roads[j]).area < 1e-7, (data['pads'][i][0],data['tris'][j][0])
        road_hits += 1
    for j in corner_tree.query(p,predicate='intersects'):
        if i>=j: continue
        assert p.intersection(corners[j]).area < 1e-7, (i,j)
        corner_hits += 1
print(f'{len(corners)} positive-area half fillets; {len(roads)} base triangles; {road_hits} touching road pairs and {corner_hits} touching fillet pairs, zero material area overlaps above 1e-7 square metres')
