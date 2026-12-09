# Game façade estimates in [6,-2]

Game view has four modeled façades on the four original mapped footprints in this block; canonical source coverage remains zero of four. Three formerly unstyled mapped hangar-type footprints now have sealed opaque game-only cladding reliefs. The building footprint, roof, height, road geometry, and source tags are unchanged. The cladding has no openings, inferred entrances or building-interior details. Selecting one in 3D labels the façade estimate as not surveyed.

Each new treatment uses a 12.8 m-wide segment on one exact original exterior wall, with three horizontal recess bands no more than 0.16 m inward. A 6.18 m clearance band is checked against actual modeled roads, water, neighboring geometry and mapped utilities before placing the geometry. All three native before/after views use the same camera, drawing order, and original source selections. At least one anchor outside the focal block shares source extent; each placement is still authored once.

Run `node tests/game-facade-closure-6-n2.mjs` for source and game geometry assertions. The optional EGL/Pillow diagnostic is `python tests/game-facade-closure-6-n2-native.py OUTPUT_DIRECTORY`.
