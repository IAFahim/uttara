# Six west-side one-gap cells with guarded opaque relief

Baseline exact prepared map tree `30ff37193e656e20a9205b63960e913004d413df`. Six anonymous strict four-point envelopes admit centered north/east-facing sidewall placement under the unchanged opaque kernel and an extra 0.18 m padding witness along sides and foreground. This is a local orientation only, not a street-front claim. Road surfaces, water, utility evidence, footprints, heights, roofs, shadows and all three palette textures are untouched. The original two wall triangles are removed per envelope, with unchanged boundary seams and no windows, doors or additional openings.

| Cell | Source pin | Modeled style |
|---|---|---|
| `[-18,1]` | `w587809878` | READY 1/1 |
| `[-18,3]` | `w587809867` | READY 1/1 |
| `[-17,0]` | `w592300034` | READY 1/1 |
| `[-17,3]` | `w587809866` | READY 1/1 |
| `[-16,-9]` | `w1443465043` | READY 1/1 |
| `[-16,-8]` | `w502042984` | READY 1/1 |
| `[-16,-5]` | `w1443463367` | BLOCKED 0/1; map-source restaurant annotation attached |

The last outline is an explicit no-change decision: source node `n13245692212` has a uniquely covering restaurant association. Do not use anonymous morphology to replace the source evidence. The record identifies what the snapshot says; it does not verify current use, access or appearance. Three other rows improve without closing: `[-17,1]` 9→10/37, `[-17,2]` 16→17/22 and `[-15,-9]` 0→1/4. Only nine of the 1,008 ledger rows change; individual fidelity remains unverified.

All six before/after engine camera pairs were verified individually, with 59,475–77,379 strongly changed pixels and unchanged drawing counts. Four existing chunks receive 12 opaque panels, 192 triangles, 432 vertices and 13,248 packed bytes with no index-width promotion. Run `node tests/dense-block-west-one.mjs --installed`, `node tests/dense-block-west-one-ledger.mjs <after> [exact_prior]` and `python tests/dense-block-west-one-native.py /tmp/uttara-west-one-native --all`. Production needs only the separate sibling pin import and fingerprint.
