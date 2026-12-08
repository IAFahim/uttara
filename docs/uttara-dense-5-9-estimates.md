# Pinned opaque façade estimates in [-5,9]

Baseline: public #19 merge `93040ed`, tree `c8d088b0c02afa6db6fffaff4a9e96592ba60366`. This table adds 56 exact anonymous four-edge source envelopes to the existing guarded dense façade kernel. All are explicitly style estimates, with no new glazing, openings, doors, entrances, businesses or street-facing claims. Each wall is pinned to real source points, with a bounded cavity and an outboard corridor checked against the existing building masses, both detail densities, and the actual rendered and padded road bands, water and channels. The region also has no mapped shop or utility conflicts in those wall/view envelopes. Original footprint, roofs, shadows, heights, and the three palette textures are retained.

| Coverage cell | Before | After | State |
|---|---:|---:|---|
| `[-6,9]` | 17/32 | 20/32 | BLOCKED; 12 unstyled |
| `[-5,9]` | 53/110 | 109/110 | BLOCKED; concave source `w991188545` remains |
| `[-4,9]` | 69/132 | 70/132 | BLOCKED; 62 unstyled |

The 56 candidate replacements add 109 opaque panels, 1,744 triangles, 3,912 vertices and exactly 120,000 packed bytes in one existing building chunk; no index-width promotion. Original wall triangles are removed, not painted over. The native proof verifies that precisely one new wall is visible per camera pair with an unchanged draw count and all existing surrounding geometry retained. The sample includes all three narrower one-panel paths, the off-center treatment, both sides of the tile and the cells near the withheld outline.

Run `node tests/dense-block-5-9.mjs --installed` with the new manifest wired, `node tests/dense-block-5-9-ledger.mjs <candidate_coverage> [newer_prior_coverage]` for the full-row exact comparison, and `python tests/dense-block-5-9-native.py /tmp/uttara-block-5-9-native` for the seven native witness pairs (add `--all` for all 56). The runtime and audit need the sibling manifest import/fingerprint only; do not broaden the shared admission rules.
