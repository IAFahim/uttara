# Block [-12,-13] façade sweep

Five exact four-edge mapped footprints now receive a guarded opaque masonry recess. The positions did not require any exception to the existing width, water, road or wall-clearance guards. Roads, walls outside the original selected plane, roofs, shadows, utility layout and the three palette textures were not changed. These are modeled style estimates only.

| Cell | Before | After | Missing |
|---|---:|---:|---:|
| [-12,-13] | 49/81 | 54/81 | 27 |
| [-12,-12] | 35/64 | 36/64 | 28 |

Twenty-four footprints are held because their digitized envelopes intersect 25 rendered road pieces at positive area. This does not establish the actual road edge or road access. Two further envelopes, w1019047927 and w1019047930, lack a clear strip across 801 offsets per edge and have no opening in an independent projected-neighbor screen. The last unresolved source w593322123 also intersects [-11,-13] and is reserved for that block's lane to avoid duplicate pins. Its absence here is not an individual fidelity claim.

The five native GLES A/B controls held all other pins, poses and draw calls fixed and changed 75,654–77,376 pixels by more than ten intensity levels. Geometry adds 10 opaque panels, 160 net triangles and 11,040 packed bytes. Run `node tests/dense-block-n12-n13.mjs --installed` and `python tests/dense-block-n12-n13-native.py /tmp/uttara-n12-n13 --all`. Generate both exact ledgers and run `node tests/dense-block-n12-n13-ledger.mjs BEFORE AFTER` for per-cell accounting and unchanged-row coverage. `tests/dense-block-n12-n13-receipt.json` lists mapped IDs and their positive-area or local wall-strip checks.
