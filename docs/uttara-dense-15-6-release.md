# Dense block [-15,6]: mapped-building façade estimates

All 202 mapped footprints that intersect the block now have a modeled façade. The batch covers 142 previously missing footprints: 15 use road-facing recessed glazing (45 apertures), and 127 use solid recessed masonry (239 panels), with no added doors or claims of building use. All are visibly modeled geometry, not flat color, but they are estimates rather than surveyed elevations.

The census counts whole buildings that intersect a cell, not just buildings anchored inside it. Nine of the added buildings are anchored in adjacent cells; six of their modeled walls sit entirely outside the target cell. Of 1,008 ledger rows, only four change:

| Block | Modeled / intersecting before | After |
|---|---:|---:|
| [-15,6] | 60 / 202 | 202 / 202 |
| [-16,6] | 69 / 152 | 74 / 152 |
| [-15,5] | 20 / 51 | 23 / 51 |
| [-15,7] | 73 / 192 | 78 / 192 |

The pinned designs apply only to the original source outlines. They check the original and rendered road bands, water, neighboring structures and both levels of projected façade detail. The 15 existing-style window walls use a dense-only index correction to preserve the original directed seams where the source wall meets the rest of the shell. Actual vertex positions, stored normals, outlines, roofs, props and shadows stay unchanged except where the intended recess replaces the wall. Evidence-only rendering is unchanged, as are all three textures.

The integrated mesh audit checks all 142 replacements, 612 other buildings in their render groups, and the 16-bit vertex limit. The two affected groups gain 4,544 triangles, 10,164 vertices and 311,856 packed bytes; no extra group or draw is required. A [separate native witness](uttara-dense-last-west-witness.md) shows the last crossing footprint from a verified southwest test pose. Native checks also exercised the window correction; these views are examples, not exhaustive public street access or all-angle likeness.

To reproduce the wider native check, render both site trees with `tests/renderer-capture.py --scenes-json tests/dense-block-15-6-scenes.json --street-evidence site/data/street-evidence.json --width 480 --height 320` and compare using `python tests/dense-block-15-6-native.py BEFORE AFTER`. Both distant control views were byte-identical. Local Node measurements put building geometry preparation across 230 groups at 1.17–1.18 s baseline and 1.28–1.40 s with the dense patch. The two touched groups took 21–50 ms versus 123–188 ms. These are scoped CPU initialization measurements, not mobile cost or per-frame performance.
