# Two narrow north-side wall estimates

Two anonymous mapped footprints receive one blind recessed masonry panel each: OpenStreetMap ways `w593266715` and `w593266708`. Both northern wall segments face away from the nearby mapped road. Neither is an observed facade, glass window, doorway or access claim. The earlier obstruction on the road-facing side remains valid. The new estimate uses the existing regional palette and leaves the outline, height, roof, road shape and geometry outside the replaced wall untouched.

Each new opaque recess is 0.12 m inward, with a tested two-metre clear band outside that wall. The same fail-closed geometric test checks the inset against the footprint and its cleared band against neighboring polygons, water and modeled source/rendered road ribbons. It rejects altered source geometry or an obstruction added along the estimate.

The coverage audit counts every positive overlap, not just footprint centers. `[-14,6]` and `[-14,7]` become style-ready at 7/7 each. `[-15,6]` overlaps one of the same buildings and improves to 60/202, but remains incomplete. No survey or individual fidelity is inferred. `node tests/north-estimate.mjs` compares all 1,008 ledger rows against the prior frozen state.
