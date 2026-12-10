# Uttara headless CLI

Requires the .NET 10 SDK. No browser, game engine, packages or mesh assets are used.

```sh
dotnet build tools/Uttara.Cli -c Release
dotnet tools/Uttara.Cli/bin/Release/net10.0/Uttara.Cli.dll replay map-edits.json
dotnet tools/Uttara.Cli/bin/Release/net10.0/Uttara.Cli.dll solve map-variants.json
python3 tests/uttara-cli-acceptance.py tools/Uttara.Cli/bin/Release/net10.0/Uttara.Cli.dll
```

Each command accepts a UTF-8 JSON file or `-` for stdin, up to 64 MiB. Success writes one JSON line on stdout. Diagnostics go to stderr. Nothing is written back to the source file.

- `replay` starts at `seed` and applies `edits` in order. It stops at the first unexpected result; no partial board is emitted.
- `validate` checks the map and existing `seed` without editing or assigning variants.
- `solve` assigns a socket-compatible variant to each existing seeded block, not new blocks. It requires an `assignment` and accepts no edits. To solve a replayed board, use the replay's `blocks` as the next document's `seed`.

## JSON v1

Root requires `version: 1`, `vertices` and `lots`. `seed` and `edits` default to empty arrays. Unknown or duplicate properties, invalid types, and unknown restriction flags are errors.

| Item | Fields |
| --- | --- |
| Vertex | `id`, `x`, `z`. Signed integer centimetres; vertex and lot IDs are positive local integers. |
| Lot | `id`, `corners` (four vertex IDs in counter-clockwise order), optional `exclusions` of `road`, `water` and/or `metro`. Edge 0 runs from corner 0 to corner 1; only real shared edges connect lots. |
| Seed block | `lotId`, `level` (0–127, 0 is ground), `kind` (nonnegative integer chosen by the caller). |

Edit `op` and required operands:

| op | operands |
| --- | --- |
| `placeGround` | `lotId`, `kind` |
| `growSide` | `lotId`, `level`, `edge`, `kind` on the occupied source |
| `stack` | `lotId`, `level`, `kind` on the occupied source |
| `carve` | `lotId`, `level` |
| `undo`, `redo` | none |

Every edit can specify `expect` (default `applied`). Replays can deliberately include non-mutating denials: `invalidLot`, `invalidLevel`, `invalidEdge`, `invalidKind`, `missingBlock`, `noNeighbor`, `occupied`, `restricted`, `wouldFloat` or `noHistory` (Undo/Redo only). A block is supported when a path through occupied shared faces reaches ground; diagonal contact does not count.

For `solve`, `assignment` requires an integer `seed` and `palette` (1–64 unique variant IDs), with optional `pins` and nonnegative `decisionLimit` (default 25000). A palette variant has `id`, `kind`, four `edges` in lot-edge order and optional `bottom`/`top` (default 0), all socket codes from 0–255. Adjacent codes must match, and sockets facing empty space are closed (0). A pin has `lotId`, `level`, `variantId`. The solver does not guess kinds or relax restrictions.

## Output and exits

The receipt includes blocks sorted by `lotId` then `level`, per-edit actual codes and exclusions, and invariant counts checked again over the final board. A solve receipt also includes sorted placements and their own hash. The same normalized inputs produce the same receipt, including when vertex, lot or palette array order changes. Choice order is seeded per lot and level, so an edit to a disconnected part cannot reshuffle unrelated slots in a successful solve. An edit that changes a slot's constraints can still select a different compatible variant.

- `blocksSha256`: binary little-endian signed Int32 triples `(lotId, level, kind)`, in output order; no padding or headers.
- `topologySha256`: Int32 vertex count, triples `(id,x,z)` in vertex ID order, Int32 lot count, records `(id,a,b,c,d,exclusion)` in lot ID order. Exclusion flags are road 1, water 2 and metro 4.
- `assignment.placementsSha256`: same triple encoding, replacing kind with variant ID.

Exits: 0 success; 2 invalid CLI input, invalid map, or invalid seed; 3 edit result differed from `expect`; 4 invariant violation; 5 proven unsatisfiable assignment; 6 decision limit reached (not a proof of impossibility). Failed commands do not emit a receipt.
