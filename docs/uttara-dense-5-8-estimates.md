# Block [-5,8]: complete modeled local-style coverage

**READY for modeled style: 38/38 intersecting outlines, up from 20/38. Individual fidelity still BLOCKED.** This adds 18 opaque concrete-and-brick estimates by the unchanged wall guard. Source outlines, height tags and openings remain unchanged. The 36 filled relief panels are at most 0.16 m inset and lie entirely inside the target block, along with their backing. This does not name a property or claim its use, a surveyed exterior, glazing, an entrance or public access.

All 34 anchored outlines in the target block now have modeled facades. Three original straddling outlines account for adjacent intersection-count changes: `[-5,7]` 47→48/95 and `[-4,8]` 73→75/122. Their active relief is still inside `[-5,8]`. The remaining 1,005 rows, source road/water/utility geometry, and the three original palette images are unchanged. The native before/after views look at the actual source mesh through the production renderer at local guarded positions; these diagnostic views do not certify a public route.

Baseline is prepared North Close tree `42e4c414941fbc405d930180b026d36de3a4fab8`. Run `node tests/dense-block-5-8.mjs`, the full city ledger plus `node tests/dense-block-5-8-ledger.mjs`, and `python tests/dense-block-5-8-native.py /tmp/dense-5-8-native --all`. This batch adds 576 active main triangles and 1,296 vertices.
