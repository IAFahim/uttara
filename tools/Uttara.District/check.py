import copy
import json
import math
import os
import random
import subprocess
import sys
from pathlib import Path

dll, evidence = map(Path, sys.argv[1:])
dll = dll.resolve()
evidence.mkdir(parents=True, exist_ok=True)
source_path = evidence / "district-source.json"
with source_path.open("wb") as output:
    subprocess.run(["node", str(Path(__file__).with_name("export-sector3.mjs"))], stdout=output, check=True)
source = json.loads(source_path.read_bytes())


def need(ok, message):
    if not ok:
        raise AssertionError(message)


def run(data, registry=None, *, invalid=False, env=None):
    path = evidence / "input.json"
    path.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    result = subprocess.run(["dotnet", str(dll), str(path), *([str(registry)] if registry else [])],
                            capture_output=True, text=True, timeout=90, env=env)
    if invalid:
        need(result.returncode == 2 and "explicitly migrate" in result.stderr, "changed source geometry was accepted")
        return None
    need(result.returncode == 0, result.stderr)
    return json.loads(result.stdout)


def picks(result):
    rows = result["witness"]
    index = {(w["handle"], w["level"]): (w["lotId"], w["variantId"]) for w in rows}
    need(len(index) == len(rows), "duplicate witness position")
    return index


result = run(source)
summary = result["summary"]
occupied = [c for c in source["cells"] if c.get("building")]
coverage = source["coverage"]
need((len(summary["faces"]), summary["sourceCells"], len(result["replay"]["lots"]),
      summary["occupiedLots"], summary["blocks"]) == (38, 3009, 389, 102, 508), "pinned frame coverage changed")
need((coverage["mapped"], coverage["replaced"], coverage["retained"]) == (633, 102, 531), "source coverage changed")
need(not summary["excluded"] and sum(row["retainedConflict"] for row in summary["faces"].values()) == 2620,
     "protected or retained conflict accounting drifted")
need(sum(row["occupied"] > 0 for row in summary["faces"].values()) == 9, "occupied road-face count changed")
need(summary["knownMasks"] == {"water": 1, "road": 179, "airport": 1, "metro": 4, "rail": 1}, "map masks missing")
lot_handles = {k["id"]: k["handle"] for k in result["registry"]["lots"]}
cells = {c["handle"]: c for c in source["cells"]}
vertices = {v["id"]: (v["x"], v["z"]) for v in result["replay"]["vertices"]}


def cm(value):
    return int(math.copysign(math.floor(abs(value * 100) + .5), value))


for lot in result["replay"]["lots"]:
    cell = cells[lot_handles[lot["id"]]]
    outline = [tuple(map(cm, p)) for p in cell["points"]]
    need(not cell["blocked"] and [vertices[v] for v in lot["corners"]] == outline, "source lot footprint changed")
kinds = {v["id"]: v["kind"] for v in result["palette"]}
blocks = {(b["lotId"], b["level"]): b["kind"] for b in result["replay"]["seed"]}
need(len(blocks) == len(result["witness"]) and all(blocks.get((w["lotId"], w["level"])) == kinds[w["variantId"]]
     for w in result["witness"]), "variant moved a block or changed its kind")
expected_slots = {(c["handle"], level) for c in occupied for level in range(c["levels"])}
canonical = picks(result)
need(canonical.keys() == expected_slots, "lost or added a source-fitted floor")
need(summary["digest"] == "afdda74a618ddd3b43b19e4466293b1c2d3b907efcef32416c123ff88408b63f",
     "canonical district witness changed")
(evidence / "district-proof.json").write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
registry = evidence / "district-registry.json"
registry.write_text(json.dumps(result["registry"]), encoding="utf-8")
if sys.platform == "linux":
    for locale in ("C.UTF-8", "sv_SE.UTF-8"):
        locale_env = dict(os.environ, LANG=locale, LC_ALL=locale, DOTNET_SYSTEM_GLOBALIZATION_INVARIANT="0")
        migrated = run(source, registry, env=locale_env)
        need(migrated["registry"] == result["registry"] and picks(migrated) == canonical,
             "culture changed registry or variant picks")

changed = copy.deepcopy(source)
rng = random.Random(0xD15)
for key in ("cells", "faces", "masks"):
    rng.shuffle(changed[key])
same = run(changed, registry)
need(picks(same) == canonical and same["registry"] == result["registry"], "order permuted the district")
first = min(occupied, key=lambda c: c["handle"])
removed, remaining = first["handle"], {k: v for k, v in canonical.items() if k[0] != first["handle"]}
changed["cells"] = [c for c in changed["cells"] if c["handle"] != removed]
stable = run(changed, registry)
need(picks(stable) == remaining and stable["registry"] == result["registry"], "surviving lots changed under reimport")
dense = picks(run(changed))
rekeyed = sum(v[0] != dense[k][0] for k, v in remaining.items())
repicked = sum(v[1] != dense[k][1] for k, v in remaining.items())
need(rekeyed and repicked, "dense-rekey negative control has no effect")
changed["cells"].append(copy.deepcopy(first))
need(picks(run(changed, registry)) == canonical, "reintroduced lot lost its ID or pick")
changed["cells"][-1]["points"][0][0] += .03
run(changed, registry, invalid=True)

source["masks"].append({"kind": "road", "id": "planted-road-contact", "points": first["points"][:3]})
blocked = run(source, registry)
need(picks(blocked) == remaining and blocked["summary"]["excluded"] == {"road": 1}, "road-contact plant was not safely excluded")

print("38 road faces, 389 admitted lots, 102 occupied lots, 508 floors; 531 mapped buildings retained")
print(f"{len(remaining)} surviving floors kept IDs and variants after removal; dense rekey changed {rekeyed} IDs and {repicked} variants")
print("Order/reintroduction stable; moved handle rejected; planted road contact safely excluded")
