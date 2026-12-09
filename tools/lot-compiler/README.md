# Offline road-bounded lot proof

Step 1 of [Uttara #84](https://github.com/IAFahim/uttara/issues/84). This compiler
proposes estimated parcels and inset building envelopes. No input or output of
this tool replaces world data, changes the renderer, or deploys to Pages.

- Ground blocks are components of the input domain after subtracting actual
  ground pavement and explicitly separating reservations. A crop edge is not a
  road. Elevated surfaces do not split ground blocks, but their projections
  still exclude lots. Existing visible structures and verified landmarks are
  obstacles unless an explicit observation is successfully replaced.
- Plot templates are fixed at 3, 5, or 7.5 katha (201, 335, or 502.5 square
  metres). Use a 1.5 m inward building-envelope setback. These are not surveyed
  sizes or local construction requirements. The [RAJUK project
  report](https://rajuk.gov.bd/sites/default/files/files/rajuk.portal.gov.bd/annual_reports/d4a00d67_b3b8_485c_9ae5_9e262410d820/2022-06-23-09-56-6995a7590d0b5f4ea932190b21561bea.pdf#page=70)
  documents 3 and 5 katha lots in Phase 3. 7.5 katha and 67 m²/katha are
  explicit modelling estimates. Old building footprints are not lot sizes.
- Input is a pinned local-metre geometry registry with typed pavement,
  observations, protected reservations, and retained obstacles. A held
  observation explicitly retains the current source building. Unknown crop
  boundaries do not get invented parcels.

Run `python -m pip install numpy==2.3.5 shapely==2.1.2` with Python 3.12,
then `bash tools/lot-compiler/verify.sh` from the repository root. The harness
unpacks the fixtures into a temporary directory, verifies the original bytes,
runs 11 tests, and checks each output independently. The Road 10 crop accepts
9 estimated lots while preserving 157 other structures. The separately
preregistered populated dead end accepts none and preserves all 43 structures.
The zero-intersection checks are about accepted lots/envelopes, not existing
buildings elsewhere in those crops.

Fixture source: the actual original drawn pavement and mapped structures at
`c0b8c1097c548704ac3cfc1333cf5331a578364b`, coordinates in the repository
map's local metric frame. Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright);
see [repository data attribution](../../data/ODbL.md). The reduced source
does not prove complete rail or airport reservations. Those boundaries,
citywide coverage, renderer integration, motion and frame time are separate
release gates.
