# Uttara static inset batch

V12 retains the existing 11 rendered insets. The next batch freezes 64 additional OpenStreetMap building IDs in `site/data/inset-static-64.js`. It does not change the original inset eligibility, the three PixPal sources, or any road or footprint. No surveyed location, identity, address, exact appearance, or storey evidence is inferred. These remain regional style estimates on mapped masses. Each prior-blank, eligible building gets one recessed wall with three window cavities. Bad clearance, a conflicting footprint or prior façade geometry (including sparse-frontage fallback) still prevent the inset.

Selection was rerun on V12 (`15525e0afbee45f69df16d31edb808798812b42a`), excluding its rendered inset IDs. Of 5,149 eligible buildings left, choose blocked cells with fewest missing non-candidates first, breaking ties by descending count of remaining candidates and then numeric cell coordinates. Take all unselected candidates in that cell only if they fit the remaining 64 slots. Positive-area overlap counts a footprint in every cell it enters. The sorted newline-terminated manifest SHA-256 is `248338f300d3fea3a139f0da55ba31c9eb15e079548fb8c346d9b11ab9d8024e`. The V12 Sector 18 example `w988076685` is not in this batch.

The 64 façades add 192 openings across 53 blocked 256 m cells (83 total incidences), complete zero of them, and leave 39 of the 801 occupied cells style-complete, 762 still incomplete, and none individually verified. They do not cover the 207 cells without source footprints. Boundaries, roof vertices, shadow buffers, existing insets and other geometry are unchanged. The 34 affected 512 m building groups add 3,072 triangles, 6,912 vertices and exactly 211,968 GPU buffer bytes (0.202 MiB); the largest affected group has 42,719 vertices, below the 16-bit cutoff. No additional draw chunks are created. This is a finite static batch, not a device performance benchmark or runtime LOD feature.

Run `node tests/inset-static-64.mjs --verify-ledger` after regenerating the production coverage ledger. The test independently identifies exact changed triangle sets, verifies no old solid walls remain, and checks all 1,008 rows against a frozen V12 input census.

For native before/after regression, set `V12_SITE` to an exact V12 checkout's `site` directory and use two empty output directories:

```sh
python3 tests/renderer-capture.py /tmp/uttara-v12 --site "$V12_SITE" --scenes-json tests/inset-static-64-scenes.json --street-evidence site/data/street-evidence.json --width 480 --height 320
python3 tests/renderer-capture.py /tmp/uttara-static-64 --scenes-json tests/inset-static-64-scenes.json --street-evidence site/data/street-evidence.json --width 480 --height 320
python3 tests/inset-static-64-native.py /tmp/uttara-v12 /tmp/uttara-static-64
```

Five sampled street fronts and the same areas from orbit show the added recesses; the preexisting Sector 18 control is pixel-identical from both views. All 12 matched view poses and draw counts are unchanged on native Mesa EGL.
