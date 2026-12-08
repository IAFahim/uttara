# Uttara 192 additional inset façades

This batch starts from V13 (`83f5c8b1333a08d25ab98098cbc3ff4bc7a77cdd`). It retains all 75 previously rendered insets and all projecting detail. The existing gates still reject source ambiguity, unsafe/inadequate clearance, and existing façades. Each admitted wall is a regional, procedural style estimate, not a surveyed or individually recognizable front. The three PixPal textures and all roads, footprints, roofs and shadows stay the same.

The 5,085 eligible candidates were counted after existing façades. The deterministic greedy rule ranks cells by ascending number of missing buildings outside the eligible set, then descending count of eligible buildings not yet picked, then numeric cell coordinates. At each step, take the remaining candidates in the highest-ranked cell that fits the cap. A footprint intersecting multiple cells counts once in the manifest but updates every intersected cell. The 192-ID newline-terminated sorted manifest SHA-256 is `2f82dffdb40c25bbcd5e67dfed30a36f7305aa0b227b16874421cc7affc2b5ad`.

The result adds 576 recessed openings across 94 affected cells (224 building-cell incidences). Seven cells now have at least some modeled front where they previously had none. **Zero cells become fully façade-complete:** 39 of 801 occupied cells still meet the style requirement, 762 remain incomplete, and no cell qualifies as individually verified. The 207 cells with no mapped footprints are unchanged. A block's count reduction is not a claim of completion.

The 59 affected 512 m building groups add 9,216 triangles and 20,736 vertices: 15,068,110 → 15,704,014 packed main-buffer bytes, a 635,904 B increase (0.606 MiB). The largest affected group has 43,475 vertices, no index promotion or draw chunk, and all shadow/prop buffers compare equal. All 75 previous inset receipts and another 9,707 unchanged single-building meshes were checked. The old two-triangle solid wall is absent on all 192 replaced façades. The static main-buffer budget is not a device timing claim.

Run `node tests/inset-static-192.mjs --verify-ledger` with the regenerated production ledger. The test reranks from the immutable V13 census, uses production geometry receipts, checks intersecting and anchored classifications and examples for all 1,008 cells, and rejects any unexpected metadata change. `node tests/inset-static-64.mjs` still tests the older 64-wall subset including its exact bytes and original receipts; its `--verify-ledger` mode needs the V13-era ledger.

Five real mapped places were rendered from street and orbit at 480×320 in native Mesa EGL. Both poses at each site keep the same draw count; five sampled road views visibly add geometry without changing their roof silhouettes. The previous Sector 18 control remains pixel-identical in both views. For the paired native check, set `V13_SITE` to the exact V13 checkout's `site` directory:

```sh
python3 tests/renderer-capture.py /tmp/uttara-v13 --site "$V13_SITE" --scenes-json tests/inset-static-192-scenes.json --street-evidence site/data/street-evidence.json --width 480 --height 320
python3 tests/renderer-capture.py /tmp/uttara-static192 --scenes-json tests/inset-static-192-scenes.json --street-evidence site/data/street-evidence.json --width 480 --height 320
python3 tests/inset-static-64-native.py /tmp/uttara-v13 /tmp/uttara-static192
```
