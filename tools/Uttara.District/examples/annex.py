"""Rebuild the fictional annex on the pinned Sector 3 map, with original lot IDs."""
import argparse
import json
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path, help="new directory for the recipe and its solved board")
parser.add_argument("--two-storey", action="store_true")
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=False)
here = Path(__file__).resolve().parent
district = here.parent
world = district.parents[1] / "site/data/world.json"

def save(name, value):
    path = args.output / name
    path.write_text(json.dumps(value, separators=(",", ":")) + "\n", encoding="utf-8")
    return path

def run(tool, *args):
    dll = district.parent / tool / f"bin/Release/net10.0/{tool}.dll"
    return json.loads(subprocess.check_output(["dotnet", dll, *args]))

source = args.output / "source.json"
with source.open("wb") as output:
    subprocess.run(["node", district / "export-sector3.mjs"], stdout=output, check=True)
canonical = run("Uttara.District", source, "--world", world)["proof"]
prior = save("base-registry.json", canonical["registry"])
overlay = run("Uttara.District", source, prior, "--design-overlay", here / "annex.json", world)
proof = overlay["proof"]
save("registry.json", proof["registry"])
lots = {row["handle"]: row["id"] for row in proof["registry"]["lots"]}
annex = lots[overlay["designerLots"][0]]
replay = proof["replay"]
edits = [dict(op="growSide", lotId=178, level=0, edge=0, kind=21 if args.two_storey else 20)]
if args.two_storey:
    edits.append(dict(op="stack", lotId=annex, level=0, kind=23))
edited = run("Uttara.Cli", "replay", save("edit.json", dict(replay, edits=edits)))
request = dict(replay, seed=edited["blocks"], edits=[], assignment=dict(seed=42, palette=proof["palette"]))
solved = run("Uttara.Cli", "solve", save("solve.json", request))
save("result.json", solved)
print(f'{solved["lotCount"]} lots, {len(solved["assignment"]["placements"])} placements')
print("Map:", solved["topologySha256"])
print("Placements:", solved["assignment"]["placementsSha256"])
