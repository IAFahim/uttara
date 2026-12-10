#!/usr/bin/env python3
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import tempfile


def need(condition, detail):
    if not condition:
        raise AssertionError(detail)


def digest(rows):
    return hashlib.sha256(b"".join(struct.pack("<iii", *row) for row in rows)).hexdigest()


def map_digest(doc):
    flags = {"road": 1, "water": 2, "metro": 4}
    vertices = sorted(doc["vertices"], key=lambda row: row["id"])
    lots = sorted(doc["lots"], key=lambda row: row["id"])
    raw = struct.pack("<i", len(vertices))
    raw += b"".join(struct.pack("<iii", v["id"], v["x"], v["z"]) for v in vertices)
    raw += struct.pack("<i", len(lots))
    raw += b"".join(struct.pack("<iiiiii", lot["id"], *lot["corners"],
                                sum(flags[s] for s in lot.get("exclusions", []))) for lot in lots)
    return hashlib.sha256(raw).hexdigest()


def paired_edges(doc):
    sides = {}
    pairs = []
    for lot in sorted(doc["lots"], key=lambda row: row["id"]):
        corners = lot["corners"]
        for i, a in enumerate(corners):
            b = corners[(i + 1) % 4]
            if (b, a) in sides:
                pairs.append([*sides.pop((b, a)), lot["id"], i])
            else:
                sides[(a, b)] = (lot["id"], i)
    return sorted(pairs)


def row(lot, level, kind):
    return {"lotId": lot, "level": level, "kind": kind}


def check_replay(doc, receipt, expected):
    need(receipt["command"] == "replay" and receipt["version"] == 1, receipt)
    need(receipt["blocks"] == expected, f"wrong replay blocks: {receipt['blocks']}")
    need(receipt["lotCount"] == len(doc["lots"]), receipt)
    need(receipt["topologySha256"] == map_digest(doc), "topology hash disagrees with independent encoder")
    rows = [(r["lotId"], r["level"], r["kind"]) for r in expected]
    need(receipt["blocksSha256"] == digest(rows), "blocks hash disagrees with independent encoder")
    ground = sum(r["level"] == 0 for r in expected)
    need(receipt["invariants"] == {
        "valid": True, "groundBlocks": ground, "upperBlocks": len(expected) - ground,
        "restrictedBlocks": 0, "unsupportedBlocks": 0, "invalidBlocks": 0,
    }, f"bad invariant receipt: {receipt['invariants']}")
    need([s["index"] for s in receipt["steps"]] == list(range(len(doc["edits"]))), receipt)
    need([s["code"] for s in receipt["steps"]] == [e.get("expect", "applied") for e in doc["edits"]], receipt)


def synthetic_map():
    return {
        "version": 1,
        "vertices": [{"id": z * 6 + x + 1, "x": x * 948, "z": z * 948}
                     for z in range(2) for x in range(6)],
        "lots": [
            {"id": 1, "corners": [1, 2, 8, 7]},
            {"id": 2, "corners": [8, 2, 3, 9]},
            {"id": 3, "corners": [3, 4, 10, 9], "exclusions": ["road"]},
            {"id": 4, "corners": [4, 5, 11, 10], "exclusions": ["water"]},
            {"id": 5, "corners": [5, 6, 12, 11], "exclusions": ["metro", "road"]},
        ],
        "edits": [
            {"op": "undo", "expect": "noHistory"},
            {"op": "placeGround", "lotId": 1, "kind": 10},
            {"op": "stack", **row(1, 0, 11)},
            {"op": "carve", "lotId": 1, "level": 0, "expect": "wouldFloat"},
            {"op": "growSide", **row(1, 0, 12), "edge": 1},
            {"op": "growSide", **row(1, 1, 13), "edge": 1},
            {"op": "carve", "lotId": 1, "level": 0},
            {"op": "undo"},
            {"op": "placeGround", "lotId": 3, "kind": 14, "expect": "restricted"},
            {"op": "redo"},
            {"op": "growSide", **row(2, 0, 15), "edge": 2, "expect": "restricted"},
            {"op": "placeGround", "lotId": 4, "kind": 16, "expect": "restricted"},
            {"op": "placeGround", "lotId": 5, "kind": 17, "expect": "restricted"},
        ],
    }


def overlap_controls(invoke):
    road = [(0, 0), (1000, 0), (1000, 1000), (0, 1000)]
    cases = [(road, "Duplicate vertex coordinates"),
             ([(700, -100), (1350, 400), (700, 1100), (50, 400)], "overlap in positive area")]
    for other, diagnostic in cases:
        invalid = {
            "version": 1,
            "vertices": [{"id": i + 1, "x": x, "z": z} for i, (x, z) in enumerate(road + other)],
            "lots": [
                {"id": 1, "corners": [1, 2, 3, 4], "exclusions": ["road"]},
                {"id": 2, "corners": [5, 6, 7, 8]},
            ],
            "edits": [{"op": "placeGround", "lotId": 2, "kind": 1}],
        }
        invoke("replay", invalid, 2, diagnostic)

    points = [(0, -100), (100, 0), (0, 100), (-100, 0), (200, 100),
              (100, 200), (300, 0), (400, 100), (300, 200)]
    touching = {
        "version": 1,
        "vertices": [{"id": i + 1, "x": x, "z": z} for i, (x, z) in enumerate(points)],
        "lots": [
            {"id": 1, "corners": [1, 2, 3, 4]},
            {"id": 2, "corners": [2, 5, 6, 3]},
            {"id": 3, "corners": [7, 8, 9, 5]},
        ],
        "edits": [
            {"op": "placeGround", "lotId": 1, "kind": 7},
            {"op": "growSide", **row(1, 0, 8), "edge": 1},
            {"op": "growSide", **row(2, 0, 9), "edge": 0, "expect": "noNeighbor"},
            {"op": "placeGround", "lotId": 3, "kind": 10},
        ],
    }
    check_replay(touching, json.loads(invoke("replay", touching)), [row(1, 0, 7), row(2, 0, 8), row(3, 0, 10)])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("assembly", type=Path)
    parser.add_argument("--dotnet", default="dotnet")
    parser.add_argument("--real", type=Path)
    parser.add_argument("--real-expected", type=Path)
    parser.add_argument("--real-solve", type=Path)
    parser.add_argument("--real-solve-expected", type=Path)
    parser.add_argument("--evidence", type=Path)
    args = parser.parse_args()
    need(bool(args.real) == bool(args.real_expected), "real witness needs independently frozen expected blocks")
    need(bool(args.real_solve) == bool(args.real_solve_expected), "solve witness needs frozen expected placements")
    need(not args.real_solve or args.real, "solve witness must derive from the real replay fixture")

    def invoke(command, doc, exit_code=0, contains="", stdin=True):
        raw = doc if type(doc) is bytes else json.dumps(doc).encode()
        if stdin:
            proc = subprocess.run([args.dotnet, str(args.assembly), command, "-"], input=raw,
                                  capture_output=True, timeout=15)
        else:
            with tempfile.TemporaryDirectory() as tmp:
                p = Path(tmp) / "input.json"
                p.write_bytes(raw)
                proc = subprocess.run([args.dotnet, str(args.assembly), command, str(p)], capture_output=True, timeout=15)
        need(proc.returncode == exit_code, f"{command}: {proc.returncode}, {proc.stdout!r}, {proc.stderr!r}")
        need(b"Unhandled exception" not in proc.stderr, f"uncaught CLI error: {proc.stderr!r}")
        need(contains.encode() in proc.stderr, f"missing diagnostic {contains}: {proc.stderr!r}")
        need(bool(proc.stdout) == (exit_code == 0), f"wrong stdout for {command} exit {exit_code}")
        return proc.stdout

    def save(name, raw):
        if args.evidence:
            args.evidence.mkdir(parents=True, exist_ok=True)
            (args.evidence / name).write_bytes(raw)

    doc = synthetic_map()
    expected = [row(1, 1, 11), row(2, 0, 12), row(2, 1, 13)]
    raw = invoke("replay", doc, stdin=False)
    need(raw == invoke("replay", doc), "stdin and file receipts differ")
    need(raw == invoke("replay", {**doc, "vertices": doc["vertices"][::-1], "lots": doc["lots"][::-1]}),
         "unordered topology import rewrites receipt")
    receipt = json.loads(raw)
    check_replay(doc, receipt, expected)
    restricted = {s["index"]: s["exclusions"] for s in receipt["steps"] if s["code"] == "restricted"}
    need(restricted == {8: ["road"], 10: ["road"], 11: ["water"], 12: ["road", "metro"]}, restricted)
    save("synthetic-replay.json", raw)

    clean = {key: value for key, value in doc.items() if key != "edits"}
    validation = json.loads(invoke("validate", {**clean, "seed": expected}))
    need(validation["blocks"] == expected and validation["blocksSha256"] == receipt["blocksSha256"], validation)
    invoke("validate", {**clean, "seed": [row(1, 1, 1)]}, 2)
    invoke("validate", {**clean, "seed": [row(3, 0, 1)]}, 2)
    invoke("validate", {**clean, "seed": [row(1, 0, 1), row(1, 0, 1)]}, 2)
    invoke("validate", doc, 2, "Only replay applies edits")
    invoke("replay", {**clean, "edits": [{**doc["edits"][2], "expect": "occupied"}]}, 3, "got missingBlock")
    invoke("replay", b'{"version":1,"version":1,"vertices":[],"lots":[]}', 2, "duplicated")
    for malformed in (b'\xff', b'\\ud800'):
        invoke("replay", b'{"version":1,"vertices":[],"lots":[],"' + malformed + b'":0}', 2,
               "property name with invalid Unicode")
        invoke("replay", b'{"version":1,"vertices":[],"lots":[],"edits":[{"op":"' + malformed + b'"}]}', 2,
               "$.edits[0].op has invalid Unicode")
    empty_path = subprocess.run([args.dotnet, str(args.assembly), "replay", ""], capture_output=True, timeout=15)
    need(empty_path.returncode == 2 and not empty_path.stdout and b"Input path must not be empty" in empty_path.stderr
         and b"Unhandled exception" not in empty_path.stderr, empty_path)
    invoke("replay", {**clean, "edits": [{"op": "undo", "kind": 0}]}, 2, "invalid for this operation")
    invoke("replay", {**clean, "lots": [{**doc["lots"][0], "exclusions": ["roads"]}]}, 2, "unknown label")
    invoke("solve", {**clean, "seed": expected}, 2, "assignment is required")

    palette = [
        {"id": 111, "kind": 11, "edges": [0, 13, 0, 0]},
        {"id": 120, "kind": 12, "edges": [0, 0, 0, 0], "top": 21},
        {"id": 130, "kind": 13, "edges": [13, 0, 0, 0], "bottom": 21},
        {"id": 131, "kind": 13, "edges": [13, 0, 0, 0], "bottom": 21},
        {"id": 132, "kind": 13, "edges": [93, 0, 0, 0], "bottom": 21},
    ]
    pin = {"lotId": 2, "level": 1, "variantId": 130}
    assignment = {"seed": -710, "palette": palette, "pins": [pin]}
    solve = {**clean, "seed": expected, "assignment": assignment}
    solution = invoke("solve", solve)
    need(solution == invoke("solve", {**solve, "assignment": {**assignment, "palette": palette[::-1]}}),
         "palette order changed a seeded solution")
    solved = json.loads(solution)
    need(solved["blocks"] == expected and solved["blocksSha256"] == receipt["blocksSha256"], solved)
    placements = [(1, 1, 111), (2, 0, 120), (2, 1, 130)]
    need(solved["assignment"] == {"seed": -710, "decisionLimit": 25000, "placementsSha256": digest(placements),
                                  "placements": [{"lotId": l, "level": z, "variantId": v} for l, z, v in placements]},
         f"wrong exact assignments: {solved}")
    invoke("solve", {**solve, "assignment": {**assignment, "pins": [{**pin, "variantId": 132}]}}, 5, "No variant")
    invoke("solve", {**solve, "assignment": {**assignment, "pins": [], "decisionLimit": 0}}, 6, "unknown")
    invoke("solve", {**solve, "assignment": {**assignment, "palette": palette + [palette[0]]}}, 2)
    save("synthetic-solve.json", solution)
    overlap_controls(invoke)

    if args.real:
        real_raw = args.real.read_bytes()
        real = json.loads(real_raw)
        result = invoke("replay", real_raw, stdin=False)
        need(result == invoke("replay", real_raw), "real replay file and stdin differ")
        replayed = json.loads(result)
        frozen = json.loads(args.real_expected.read_bytes())
        check_replay(real, replayed, frozen["blocks"] if type(frozen) is dict else frozen)
        if type(frozen) is dict:
            need(paired_edges(real) == frozen["neighbors"], "real edge IDs differ from independently frozen pairs")
            need([step["code"] for step in replayed["steps"]] == frozen["stepCodes"], "wrong real edit outcomes")
            road_i = [i for i, edit in enumerate(real["edits"])
                      if edit["op"] == "placeGround" and edit["lotId"] == frozen["blockedRoadLot"]]
            need(len(road_i) == 1, "missing distinct mapped-road placement attempt")
            need(replayed["steps"][road_i[0]]["exclusions"] == ["road"], "real road restriction not exercised")
        save("real-replay.json", result)
        print("Real map replay, exclusion/support invariants and independently frozen board: PASS")

        if args.real_solve:
            real_solve_raw = args.real_solve.read_bytes()
            solve_doc = json.loads(real_solve_raw)
            need(map_digest(real) == map_digest(solve_doc), "solve fixture is not on the real replay's map")
            need(solve_doc["seed"] == replayed["blocks"], "solve fixture changes the real replay's occupancy")
            result = invoke("solve", real_solve_raw, stdin=False)
            need(result == invoke("solve", real_solve_raw), "real solve file and stdin differ")
            actual = json.loads(result)
            need(actual["command"] == "solve" and actual["version"] == 1 and actual["steps"] == [], actual)
            need(all(actual[k] == replayed[k] for k in ("topologySha256", "blocksSha256", "blocks", "invariants")),
                 "solve receipt changed the real board")
            expected_placements = json.loads(args.real_solve_expected.read_bytes())
            need(actual["assignment"]["placements"] == expected_placements, "wrong real-map example variant assignment")
            triples = [(r["lotId"], r["level"], r["variantId"]) for r in expected_placements]
            need(actual["assignment"]["placementsSha256"] == digest(triples), "wrong real-map placement digest")
            save("real-solve.json", result)
            print("Same real-map board with labelled example socket palette and independently frozen placements: PASS")
    print("Synthetic seam, atomic carve/history, socket solve, deterministic hashes and CLI negatives: PASS")


if __name__ == "__main__":
    main()
