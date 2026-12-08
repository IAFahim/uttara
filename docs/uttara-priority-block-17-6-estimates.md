# Priority block −17,6: verified exterior wall estimates

Baseline: commit `dd178c189fdc1f4c749d6e7e717220102a3f160a`, tree `ab0f0208622bad4601a4104e4d57721172504cf6`. The seven positive cross-boundary estimates previously supplied by −17,7 are included in the base 54 and retained byte-for-byte.

Of 72 previously unmodeled façades, 54 have clear unchanged opaque designs. The six-edge mapped ring `w593327262` is exact-pinned at edge 5 / t=.871 under the normal complete inward half-plane and 2 m exterior band rules; its minimum signed backing-corner margin is 2.31650 m². It is not a relaxation for other outlines.

−17,6 goes from 54/126 to 108/126. The remaining 18 are blocked, and all other 1,007 rows (including −17,7) are unchanged. The scene adds 54 style estimates, 105 opaque panels and 1,680 triangles, with no openings or verified real building identities. No mapped footprint, road, terrain, roof, water, height or palette texture was changed.

Seventeen complete mapped footprints already overlap rendered pavement. None of the immutable mapped road centerlines enters those problematic footprints; the compact test preserves the actual estimate width, projected route distance, and measured clipped area for each. The prior held shared overlap `w593327791` remains held. Surveyed pavement edges or corrected source outlines are required to settle those disagreements.

The last hold `w593327266` is a clear complete footprint, but all four local wall corridors fail neighbor clearance across 801 sampled offsets per edge. The midpoint samples overlap source buildings `w593327267`, `w593327265`, `w593327248` and `w593327268` by 1.27812, 5.32068, 2.40191 and 0.17368 m² respectively. Its failure is separate from the road-width conflicts. Removing neighbors in a diagnostic restores the center candidates; suppressing them in the actual map or reducing the clearance would be a different policy and is not done.

`node tests/dense-block-17-6.mjs [frozen-ledger updated-ledger]` verifies all changes, held geometry and exact old/new coverage. `python3 tests/dense-block-17-6-native.py <frozen-tree> <results-dir>` compares each changed wall in the actual renderer with matched camera and draw calls, including a closer orbit where needed. It checks source and texture bytes and does not assert camera access on the ground.
