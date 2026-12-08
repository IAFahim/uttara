# Southern sweep of [-4,-13]

96 of 491 missing façade estimates on the frozen mapped block. This first contiguous sweep follows horizontal 40 m strips from south to north, then west to east inside each strip. No footprint or road moved. The three original palette PNGs remain unchanged. Recessed, opaque masonry is an estimate, not a photographed elevation, named building, entrance, store, or street-access claim.

| Intersecting cell | Before | After | Missing |
|---|---:|---:|---:|
| [-4,-13] | 82/573 | 178/573 | 395 |
| [-4,-14] | 0/15 | 8/15 | 7 |

Both cells stay BLOCKED. Eight estimates cross the cell boundary; they are not eight extra buildings. Of the other 395 unique missing footprints, 276 passed preliminary geometry and are outside this batch, 38 have rendered road/water overlaps, 78 lack a padded wall position among the 28 tried, and three fail the original shape gate. Individual all-side fidelity remains unverified.

The wall ring, inset direction, face winding, preserved roofs and shadows, local 2.18 m padded strip, source-road/water overlap, mapped utilities, palette integrity and 16-bit group bound are checked by `node tests/dense-block-largest-south.mjs --installed`. This replaces two original triangles per source, not a detached coplanar wall. The 96 source controls added 128 inset panels, 2,048 net main triangles, 4,352 vertices and 134,144 packed bytes across one group.

`python tests/dense-block-largest-south-native.py /tmp/uttara-south --range 0:12` runs the actual native GLES before/after pair for 12 sources. Repeat in half-open slices through 96 (or use `--all`). A geometry-derived diagnostic camera is not evidence of public access. Only the tested pin is disabled in each control; the remaining 95 stay on. Every 400×300 pair had identical pose/draw-call count, its expected added triangles, and 36,479–85,904 materially changed pixels. Per-ID camera/draw receipts and the full pre-admission census are in `tests/dense-block-largest-south-receipt.json`.

Generate independent baseline and patched ledgers with `node tools/check-city-buildings.mjs --out FILE` in their respective trees. `node tests/dense-block-largest-south-ledger.mjs BEFORE AFTER` independently checks all source overlaps, owner transitions, derived examples, summary deltas and unchanged rows. Use paired revisions differing only by this batch.
