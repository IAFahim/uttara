# Game-only footprint estimates

These are reversible render overlays for the selected buildings listed in the estimate ledger. Each entry names one mapped source building, the exact original ring, a smaller game-only ring, the retained area fraction, and the modeled-road/water clearance. A few additionally carry a wall placement that passes the existing façade guard. The source world, OpenStreetMap attribution, IDs, height tags, and map outlines are unchanged. In 3D, selecting a changed building displays **GAME FOOTPRINT ESTIMATE · NOT SURVEYED**. The 2D source map and the canonical coverage ledger remain based on the original mapped footprints.

The replacement rings subtract displayed road/water geometry from the existing map, retaining a single supported piece with at least 80% of the original area and at least 0.10 m separation from the modeled pavement/water triangles. They do not describe surveyed building edges or real road widths. More destructive cuts and unclear cases remain untouched. No imagery or imagery-traced polygons are included. The estimate layer does not modify junctions: road generation continues to see the original footprint bounds.

`node tests/game-footprint-estimates.mjs` checks each original fingerprint, unchanged road paths and junctions, exact source containment, clear modeled surfaces, restored original selection data, and executable wall overlays. The runtime fails closed if a source ring no longer matches.

See the [game-only estimate ledger](../site/data/game-footprint-status.txt) for per-block cut and wall counts. Regenerate it with `node tools/game-footprint-status.mjs --write` after changing the estimate manifest.

Game façade coverage is audited separately through the real mesh path with the game overlays enabled. Its READY count does not rewrite the source ledger. The same mapped building membership must remain present under both modes.

Block `[6,-3]` has one mapped outline: `w502035277`. An airtight opaque recess in its original edge finishes the game façade without cutting the footprint. This is an estimate, not a building identification or evidence of a public approach. Its unchanged footprint crosses into `[6,-2]`, which remains incomplete.

Block `[7,-4]` has two mapped outlines: `w1207086859` and `w487025123`. Each receives an opaque recess in an original wall. The hangar tag, both outlines, and all existing roofs remain unchanged. The game estimates neither establish individual likeness nor claim a public approach. Shared outlines add one estimated façade each to `[7,-3]` and `[8,-4]`, both still incomplete.

Block `[-17,-7]` is completed in game mode by trimming only the corner of `w592311043` that intersects the compiled road ribbon. The game envelope retains 98.01% of the original mapped area and adds a closed opaque relief on the opposite, uncut wall. The source outline, source ledger, and modeled road remain unchanged. This is not evidence of real-world encroachment or roof, use, or access.

Block `[-7,2]` has one remaining road-contact outline, `w501645655`. Its labeled game-only trim retains 97.81% of the mapped footprint, and the opposite side carries a closed opaque relief. The unchanged source footprint remains unverified against the rendered road; no building use or access is inferred.
