# Southwest neighboring block closure

Frozen baseline tree: `8f2b64c391025031b701aea20e663cb3c0ea47c5`. The new manifest completes two occupied cells using 26 exact anonymous source footprints. Each new detail is a pair of blind opaque masonry recesses in a verified exterior band. These are style estimates, not actual windows, entrances, shop fronts, measured building looks, or public access claims. No data, texture, roof, mapped road, or mapped massing was edited.

| Cell | Modeled façades / mapped buildings | Result |
| --- | --- | --- |
| −17,−6 | 0 → 12/12 | READY for estimated style |
| −16,−7 | 8 → 22/22 | READY for estimated style |
| −17,−7 | 7 → 9/68 | BLOCKED, 59 façades still missing |

The two cross-cell effects in −17,−7 are independently measured footprint overlaps of 3.42 m² (`w592310913`) and 85.68942 m² (`w610208510`). They add no distinct buildings to other citywide counts. All 1,005 other rows remain byte-identical as serialized coverage data. The existing southwest road conflicts and earlier water holds remain unmodified.

`node tests/dense-block-sw-pair.mjs` checks the unchanged wall admission, no source roadway/water/neighbor overlaps, unchanged roofs and welded directed seams. Passing a frozen and a regenerated ledger checks all 1,008 rows. `python3 tests/dense-block-sw-pair-native.py <frozen-tree> <results-dir>` reproduces 26 native single-wall comparisons. All had an identical camera and draw count plus 32 triangles, and 456–1,690 pixels above a ten-level channel difference in one paired viewpoint each. A closer high orbit removes foreground occlusion for four samples. It is not a claim about public viewpoint accessibility.
