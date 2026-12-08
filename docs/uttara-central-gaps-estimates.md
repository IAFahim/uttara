# Central one-gap blocks: four opaque estimates, one hold

- **READY modeled style `[-11,-3]`:** 21→22/22. New relief is on `w1130591140`.
- **BLOCKED `[-10,-5]`:** still 13/14. The 189.11 m² `w493743834` has 11 vertices and three reflex corners. An independent sweep at integer percentage offsets 10–90 on every wall finds 299 too narrow and all remaining 592 failing the unchanged inward half-plane kernel. Its stock mass remains. Revisit only with a separately tested exact source-shape method, not by weakening the default guard.
- **READY modeled style `[-10,-2]`:** 2→3/3, with the guarded estimate on `w1450322927`. See the pavement caveat below.
- **READY modeled style `[-9,8]`:** 0→1/1, source `w501890831`. Near-wall diagnostic witness, not verified access from its one mapped road segment.
- **READY modeled style `[-9,11]`:** 0→1/1, source `w991162388`. No mapped road in this cell and no inferred public access.

All four new estimates reuse the unchanged opaque concrete/brick guard. Each active relief, its backing and its original outline stay entirely in its target cell. These are eight filled panels, at most 0.16 m inward: no windows, doors, signs, uses, new source inputs, or survey assertions. Eight new opaque panels add 128 main triangles and 288 vertices, and all other 1,004 grid rows remain equal, including the held cell. Individual fidelity remains blocked. Mapped roads/footprints/water/utility evidence and three palette PNGs stay unchanged.

The estimated 5.5 m paved width for `w502038787` already overlaps about 10.762 m² of `w1450322927`'s unchanged outline, but the nearest mapped centerline stays about 1.831 m from the outline and does not cross it. The proposed wall, its backing and the full 2 m protected exterior band have zero intersection with any rendered pavement or widened raw/smoothed street geometry in the exact replay. This existing estimated-width overlap was neither corrected nor concealed. The other three admitted footprints have no packed road/water contact in the checked neighborhood; no claim about measured current widths or access is made.

Baseline tree: `a58b8b1c99b15ddf236ff452195c6d602b9cc55c`. Run `node tests/dense-block-central-gaps.mjs`, the full ledger and `node tests/dense-block-central-gaps-ledger.mjs`, and `python tests/dense-block-central-gaps-native.py /tmp/central-gaps-native --all` for four production-renderer witnesses. Native camera comparisons are localized diagnostic views.
