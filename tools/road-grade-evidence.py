import hashlib
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]
pbf = root / "data/uttara-source.osm.pbf"
digest = hashlib.sha256(pbf.read_bytes()).hexdigest()
if digest != "2364513b2d9f5ed33619e19666d1b5d0c11191a649ad945b8d420009ccc31df0":
    raise SystemExit("wrong source snapshot")

for layer, key, ids in [
    ("multipolygons", "osm_way_id", (1014195292, 143950720)),
    ("lines", "osm_id", (1428939530, 1428939531, 143950728, 143950731, 143950735)),
]:
    fields = f"{key},name," + ("building" if layer == "multipolygons" else "highway") + ",other_tags"
    sql = f"SELECT {fields} FROM {layer} WHERE {key} IN (" + ",".join(f"'{x}'" for x in ids) + ")"
    data = json.loads(subprocess.check_output(["ogr2ogr", "-f", "GeoJSON", "/vsistdout/", str(pbf), "-sql", sql]))
    if sorted(int(row["properties"][key]) for row in data["features"]) != sorted(ids):
        raise SystemExit("incomplete source evidence")
    for row in sorted(data["features"], key=lambda r: int(r["properties"][key])):
        print(json.dumps(row["properties"], ensure_ascii=False, sort_keys=True))
