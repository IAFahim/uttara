import copy
import hashlib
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

world_path = Path(__file__).resolve().parents[2] / "site" / "data" / "world.json"
snap_cmd = ["dotnet", str(dll), str(source_path), "--world", str(world_path)]
packed = subprocess.run(snap_cmd, capture_output=True, check=True, timeout=90)
snapshot = json.loads(packed.stdout)
need(snapshot["proof"] == result, "snapshot changed the headless solve")
district_rows = snapshot["snapshot"]["buildings"]
with world_path.open("rb") as f:
    world = json.load(f)
raw_buildings = {row["id"]: row for row in world["buildings"]}
need((snapshot["snapshot"]["retained"], snapshot["snapshot"]["fitted"], snapshot["snapshot"]["floors"]) ==
     (538, 102, 508), "snapshot lost or added mapped buildings or floors")
need(len({row["id"] for row in district_rows}) == len(district_rows) == 640, "incomplete raw census")
census = sorted((row["id"], row["classification"], sorted(row["faces"])) for row in district_rows)
need(hashlib.sha256(json.dumps(census, separators=(",", ":")).encode()).hexdigest() ==
     "5e719ac61c4a1e794b7848bce5b63104a59b8e9f0fa7738116e5b1b2f7f2e7b7", "raw building IDs or road-face memberships changed")
need(all(row["source"] == raw_buildings[row["id"]] for row in district_rows), "raw geometry or metadata changed")
by_handle = {c["handle"]: c["building"] for c in occupied}
flatten = {(f["handle"], f["level"]): (row["id"], f["lotId"], f["variantId"])
           for row in district_rows for f in row["generated"] or []}
need(flatten == {key: (by_handle[key[0]], *value) for key, value in canonical.items()}, "snapshot reassigned a fitted floor")
outside_fit_selector = {"w1432467034", "w1432585843", "w1432585846", "w1432585876",
                        "w1432949164", "w1450322929", "w351312965"}
need(outside_fit_selector <= {row["id"] for row in district_rows if row["generated"] is None}, "raw-only footprint dropped")
context = snapshot["snapshot"].get("context")
need(context is not None, "missing district feature context")
context_counts = {"roads": 139, "water": 1, "waterways": 0, "green": 0}
context_ids = {}
reference = context["reference"]
need(reference == {"origin": world["origin"], "metersPerDegree": world["metersPerDegree"],
                    **{k: world["metadata"][k] for k in ("source", "sourceTimestamp", "projection", "elevation",
                                                       "attribution", "license", "licenseUrl", "copyrightUrl")}},
     "missing or changed context source reference")
for kind, count in context_counts.items():
    rows = context[kind]
    source_by_id = {row["id"]: row for row in world[kind]}
    ids = [r["id"] for r in rows]
    need(len(ids) == len(set(ids)) == count and ids == sorted(ids), f"wrong context count or order for {kind}")
    need(all(row["source"] == source_by_id[row["id"]] for row in rows), f"changed source record: {kind}")
    context_ids[kind] = ids
need(hashlib.sha256("\n".join(context_ids["roads"]).encode()).hexdigest() ==
     "50bfb8d5750c70cad73890da32ed1c6292f20159d41b649ff64531e50a14e07e", "intersecting road IDs changed")
need("w141697308:1551032719:3572364443" in context_ids["roads"], "crossing road missing")
need("w1061585920:266684839:9753401431" in context_ids["roads"], "point-touch road missing")
need("w10101976:12852854781:12918041877" not in context_ids["roads"], "bbox-only road leaked")
need(context_ids["water"] == ["w502051081"], "unexpected water area")
bridges = [r["source"] for r in context["roads"] if r["source"]["bridge"]]
need([(r["name"], r["layer"]) for r in bridges] == [("Raj Laxmi Over Bridge, Uttara", 1)], "changed bridge context")
(evidence / "complete-district.json").write_bytes(packed.stdout)

def rejects(cmd, cause):
    p = subprocess.run(cmd, capture_output=True, timeout=90)
    need(p.returncode == 2 and not p.stdout and cause in p.stderr, "snapshot accepted changed input")

variant_source = evidence / "snapshot-wrong-fit.json"
original_source = source_path.read_bytes()
pattern = b'"building":"w502051101"'
need(original_source.count(pattern) == 1, "missing canonical fit plant")
variant_source.write_bytes(original_source.replace(pattern, b'"building":"w1017622622"'))
rejects([*snap_cmd[:2], str(variant_source), *snap_cmd[3:]], b"canonical fitted adapter geometry or associations changed")

variant_world = evidence / "snapshot-wrong-world.json"
variant_world.write_bytes(world_path.read_bytes() + b" ")
rejects([*snap_cmd[:-1], str(variant_world)], b"raw atlas bytes changed")
overlay_path = evidence / "designer-lots.json"
overlay_cmd = [*snap_cmd[:3], str(registry), "--design-overlay", str(overlay_path), str(world_path)]
parent = next(c for c in occupied if c["building"] == "w502051101")
handle = parent["face"] + ":test-annex"
annex = {"handle": handle, "face": parent["face"], "corners": [*parent["corners"][1::-1], handle+":2", handle+":3"],
         "points": [*parent["points"][1::-1], [2061.19, 242.82], [2084.09, 240.42]]}
overlay_path.write_text(json.dumps([annex]), encoding="utf-8")
designed = json.loads(subprocess.run(overlay_cmd, capture_output=True, check=True, timeout=90).stdout)
proof = designed["proof"]
need(designed.get("designerLots") == [handle] and "snapshot" not in designed and proof["witness"] == result["witness"]
     and len(proof["replay"]["lots"]) == 390 and proof["replay"]["seed"] == result["replay"]["seed"],
     "clear designer annex lost a source floor or failed to add exactly one lot")
rejects([*overlay_cmd[:2], str(variant_source), *overlay_cmd[3:]], b"canonical fitted adapter")
rejects([*overlay_cmd[:-1], str(variant_world)], b"raw atlas bytes changed")
for index in (3, 5):
    bad_path = overlay_cmd.copy()
    bad_path[index] = str(evidence)
    rejects(bad_path, b"")
invalid_registry = evidence / "invalid-ledger.json"
for key in ("lots", "vertices"):
    broken = {"version": 1, "frame": source["frame"], "lots": [], "vertices": []}
    broken[key] = [None]
    invalid_registry.write_text(json.dumps(broken), encoding="utf-8")
    rejects([*overlay_cmd[:3], str(invalid_registry), *overlay_cmd[4:]], b"Invalid persistent ID ledger")
invalid_registry.unlink()
print("Directory paths and null ledger rows rejected with exit 2 and no output")
annex["points"][2:] = [[2061.08, 241.82], [2083.98, 239.42]]
overlay_path.write_text(json.dumps([annex]), encoding="utf-8")
rejects(overlay_cmd, b"overlaps mapped building w502051135")
print("Designer annex: clear lot kept all 508 floors; extended lot hitting w502051135 refused")
variant_world.unlink()
print("Complete snapshot: 640 raw buildings, 538 retained and 102 fitted; mismatched map and fit rejected")
print("Source context: 139 road segments (including the overbridge), one water area, no waterways or green areas in the frame")

jitter = json.loads(original_source)
corner = "sector3-road-frame:w24525346:11106946393:266684321:266684321:corner:8:7"
occurrences = 0
for cell in jitter["cells"]:
    for index, key in enumerate(cell["corners"]):
        if key == corner:
            need(cell["points"][index][1] == 262.125, "half-centimetre test point drifted")
            cell["points"][index][1] = 262.12499951
            occurrences += 1
need(occurrences == 4, "half-centimetre test lost a shared corner")
jitter_path = evidence / "snapshot-same-seal-corner.json"
jitter_path.write_text(json.dumps(jitter, separators=(",", ":")), encoding="utf-8")
jittered = subprocess.run([*snap_cmd[:2], str(jitter_path), str(registry), *snap_cmd[3:]],
                          capture_output=True, timeout=90)
need(jittered.returncode == 0 and jittered.stdout == packed.stdout,
     "equal sealed coordinates changed replay or falsely required migration")
print("Shared half-centimetre corner: same sealed coordinates yield byte-identical snapshot")

geometry_check = Path(__file__).with_name("checks") / "ContextChecks.csproj"
subprocess.run(["dotnet", "run", "--project", str(geometry_check), "-c", "Release", "--no-launch-profile"],
               check=True, timeout=90)
