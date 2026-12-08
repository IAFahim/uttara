# Sector 18: mapped northern wall, not the photographed façade

This estimate uses **only the existing north edge** of [mapped way 988076683](https://www.openstreetmap.org/way/988076683). It does not register the published exterior onto the map. The dated photograph and [RAJUK layout discussed in the detached study](sector18-community-reference.md) supply a brick and pale-frame precedent, not dimensions, access, or current observations for this northern edge. The external source photographs and drawings are not redistributed. The detached study and its curved corner are unchanged; no part of its cylinder is imported, moved, fitted or shrunk for this placement.

The original 36.355 m wall is replaced, not covered by another wall. The single replacement surface uses the original unsplit perimeter edges. It has seven estimated glazed apertures and fourteen separate opaque brick/terracotta recessed panels, all with observable 0.24 m depth. These rows do not assert actual floors, openings, doors, or use. Brick, glazing and pale framing use the existing three palette textures only. The mapped footprint, other walls, roof, original 9.3 m height estimate, and street alignment stay unchanged.

The named source-way ID for the facing lane is `w1387959664`; the pavement width is a model estimate. Actual rendered street triangles on the pinned source reach within **4.965 m** of the mapped wall. The stricter production guard also evaluates source and rendered pavement with an additional 0.14 m margin per side plus junction corners, giving at least **4.825 m**. It requires continuous road coverage along the edge and keeps the full neighbor sight band clear through the 13.061 m far side of the padded road. The independent test also checked 110 existing neighboring projected parts against that band. The numbers describe the model and mapped data, not a site survey.

**Style status after this isolated change:** `[-10,-4]` has 16 of 16 façades and becomes READY for modeled style only. Because this footprint crosses a cell boundary, `[-9,-4]` improves from six of eight to seven of eight but remains BLOCKED on the separate eastern building `w988076682`. Both remain unverified for individual likeness. Against the generated V15 ledger, only these two rows change. The new north wall costs 424 net triangles, 548 net vertices and 17,888 packed bytes, without a new draw chunk.

Run `node tests/sector18-flat-estimate.mjs --installed --verify-ledger` on the integrated V15 successor to check actual map receipts and exact coverage change. It verifies the original solid triangles are absent, all 21 recesses with rays, four unchanged wall seams, disjoint road and neighboring geometry, and the detached source's unchanged digest.

To replay the six native before/after views, use the prior checkout's `site` directory as `V15_SITE`:

```sh
python3 tests/renderer-capture.py /tmp/uttara-flat-before --site "$V15_SITE" --scenes-json tests/sector18-flat-scenes.json --street-evidence site/data/street-evidence.json --width 560 --height 360
python3 tests/renderer-capture.py /tmp/uttara-flat-after --scenes-json tests/sector18-flat-scenes.json --street-evidence site/data/street-evidence.json --width 560 --height 360
python3 tests/sector18-flat-native.py /tmp/uttara-flat-before /tmp/uttara-flat-after
```
