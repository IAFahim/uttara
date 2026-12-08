# Three original outlines on [-4,-13]

Three recesses are confined to the exact mapped rings and one pinned edge per source. Two rings have a collinear fifth vertex. The third has six vertices. Each selected wall is an original uninterrupted edge; no ring was simplified. The existing local strip proof permits these three exact cases only. A drifted ring, different wall, shifted position or evidence of an authored building rejects the pin. Width, depth and clearance rules remain unchanged.

[-4,-13] stays **BLOCKED**: 460 → 463 of 573 mapped footprints have an estimated façade. All other ledger rows are identical. These three pins add four opaque panels, 64 net triangles and 4,192 packed bytes. Roof, shadow, wall seams, footprint, mapped roads and the three palette files are unchanged. The source model has no survey, use, address or public-access claim.

The 110 remaining holds break down as 57 under the minimum wall span, 38 intersecting rendered road surfaces, and 15 with no tested clear strip. Those 15 were independently rechecked at 161 offsets per wall (644 distinct trials per building, 9,660 total). This finite sweep did not rule out every possible offset. The genuine disjointness issue on the blocked positions is documented per ID in `tests/dense-block-largest-south-odd-receipt.json`.

`node tests/dense-block-largest-south-odd.mjs --installed` checks mesh deltas, unchanged roofs, and independent padding against the mapped source. `python tests/dense-block-largest-south-odd-native.py /tmp/uttara-odd --all` renders the three matched controls through native GLES. Camera and draw calls matched; each source independently changed 41,922–77,243 pixels. The camera is only a diagnostic view.

Generate full ledgers for paired revisions, then run `node tests/dense-block-largest-south-odd-ledger.mjs BEFORE AFTER` to independently reconcile ownership, source overlaps, and all unchanged rows.
