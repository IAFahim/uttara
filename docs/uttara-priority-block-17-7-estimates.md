# Priority block −17,7: safe façade estimates

Exact base tree: `69533693a875c7dae55d4c32d310bd324fee108e`. All 73 missing façades were inspected. Sixty-three passed both the existing clear local band and an independent whole-footprint comparison against rendered roads, channels and water and neighboring footprints. Each adds one or two opaque masonry panels to the existing mapped building. No real appearance, shop, building entrance or public access is inferred.

| Cell | Modeled / mapped intersecting buildings | Result |
| --- | --- | --- |
| −17,7 | 52 → 115/125 | BLOCKED: ten pavement-width conflicts remain |
| −17,6 | 47 → 54/126 | BLOCKED: 72 façades remain |
| −18,7 | 32 → 36/69 | BLOCKED: 33 façades remain |
| −18,6 | 36 → 37/74 | BLOCKED: 37 façades remain |

These are cross-cell positive footprint areas, never duplicated in the citywide total. All 1,004 other rows remain unchanged, with 125 additional panels, zero openings, and 2,000 additional triangles. No pixel texture, mapped outline, road, roof, or height changed.

## Held pavement conflicts in −17,7

All affected named OSM ways have a class-estimated 5.5 m render width in this build. None of the tested projected source centerlines enters the building footprint. The disagreement is between the mapped building outlines and the estimated-width rendered surface. The source map did not establish either a narrower road or an offset pavement envelope; authoritative width or corrected footprints are the next way to resolve these conservatively.

| Building | Road way | Rendered intersection m² | Minimum distance to mapped line m |
| --- | --- | ---: | ---: |
| w593326731 | w593328740 | 5.92146 | 2.04638 |
| w593326911 | w593328740 | 1.74603 | 2.09289 |
| w593326988 | w593328740 | 7.75054 | 1.99283 |
| w593326995 | w593328740 | 13.79985 | 1.59426 |
| w593327001 | w593328736 | 0.15831 | 2.50000 |
| w593327007 | w593328740 | 8.14257 | 1.33351 |
| w593327008 | w593328740 | 8.96028 | 1.49303 |
| w593327016 | w593328738 | 0.12025 | 2.52990 |
| w593327038 | w593328738 | 6.63129 | 1.95420 |
| w593327791 | w593328738 | 2.56824 | 1.49222 |

Run `node tests/dense-block-17-7.mjs [frozen-ledger new-ledger]` for outline, complete local clearance, actual source conflicts, welds and optional all-row comparison. `python3 tests/dense-block-17-7-native.py <frozen-tree> <results-dir>` pairs 63 native isolated before/after renders under the same respective cameras and draw counts. Each has 355–1,690 pixels with a channel delta greater than ten, and 16 or 32 additional triangles. Six views require a closer higher orbit to avoid foreground obstruction; that verifies visibility in the renderer, not street-level accessibility. The baseline texture bytes are checked.
