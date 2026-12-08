# Western edge: finish the block at [-18,8]

- **READY modeled style `[-18,8]`:** 10→29/29, with 19 new estimates.
- **BLOCKED `[-18,7]`:** 30→32/69, with two shared positive-area footprints and 37 still missing.
- **BLOCKED `[-17,1]`:** 11/37 unchanged; this batch adds no geometry to the separate partial block.

The 19 original building envelopes receive 38 opaque recessed masonry panels, with no inferred windows, doorway, use, address or access. The original roof geometry, outlines, source heights, mapped streets, utilities, water, and original three palette textures are unchanged. The candidate adds 608 main triangles and 1,368 vertices.

One source outline, OSM way `w593328375`, has a six-point concave ring. It uses the existing exact concave policy, not a new approximation or general exception. The only admitted pin is original edge 4 at 54% of its original edge length, with a 1.48 m half-width and a 0.16 m inward backing. The panel plus padded corners passes every local inward half-plane, and the full two-metre exterior strip passes neighboring mapped shells and building details, raw and rendered roads, channels and water. Moving the chosen edge, fraction or source ring causes abstention. This is a modeled estimate, not surveyed architecture.

The unchanged class-estimated 5.5 m rendered roadway `w593328736:5660572286:5660572233` overlaps approximately 11.639 m² of the original `w593326762` shell and 0.741 m² of `w593326751`. Its raw centerline does not cross either outline and remains approximately 1.485 m and 2.451 m away respectively. The rendered/padded pavement does not contact any new relief or its protected band. Existing pavement-width overlaps have not been altered. The nearby `[-17,1]` remains incomplete because unchanged strict placement did not accept the distinct six-corner source `w587809908`; no unsafe fallback from this batch applies there.

`node tests/dense-block-northwest-kernel.mjs` checks exact source evidence, one true geometry receipt per pin, directed seam preservation, coverage of the selected wall, clearance and protected source layers. `node tests/dense-block-northwest-kernel-ledger.mjs AFTER BEFORE` compares 1,008 cells with tree `8f2b64c391025031b701aea20e663cb3c0ea47c5`; optional `--legacy` produces the earlier coverage report with only this leaf reverted. `python tests/dense-block-northwest-kernel-native.py /tmp/northwest-kernel-native` compares 19 paired native GLES close-ups (38 images) with fixed camera poses and draw counts. These diagnostic cameras do not imply public access.
