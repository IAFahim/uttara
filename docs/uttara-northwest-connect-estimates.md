# North-west follow-on: close [-16,2] and [-16,3]

- **READY modeled style `[-16,2]`:** 11→15/15 after the first north-west batch.
- **READY modeled style `[-16,3]`:** 0→7/7.
- **BLOCKED `[-15,3]`:** 17→20/60; 40 façades still missing.

Ten distinct OpenStreetMap outlines account for eleven target-block overlaps. `w587699841` overlaps both completed blocks. The three footprints shared with `[-15,3]` are `w587699840`, `w587699952` and `w587699954`. Two also anchor there; all three selected wall centres are east of the shared block boundary. The ledger uses positive footprint overlap, not the wall centre. Only these three block rows change.

All ten retain their existing mapped outlines and modeled heights. One bounded wall per footprint receives two splayed brick panels and a concrete division following the [mapped-region masonry references](uttara-residential-bd.md). This adds 20 opaque panels, 320 triangles, 720 vertices, and no texture, roof, street or evidence changes. No road or water intersects any affected footprint or its padded relief band in the exact source/render test. Nothing is asserted about individual current façade appearance, ownership, use or access; the mapped-shell source height remains an estimate. Detailed and coarse neighbouring boxes also pass the existing protected-band test.

`node tests/dense-block-northwest-connect.mjs` tests the source evidence, actual receipt for each pin, full selected wall/backing/winding, immutable other walls and mesh layers, and rendered/raw/widened-road and water clearance. `node tests/dense-block-northwest-connect-ledger.mjs AFTER BEFORE` checks all 1,008 rows. Its optional `--legacy` emits the ledger with only this follow-on undone for the earlier north-west regression. `python tests/dense-block-northwest-connect-native.py /tmp/northwest-connect-native` compares 20 real GLES captures. The paired local close-ups validate visible material and depth changes at fixed poses, not the existence of public access to those poses.
