# Three pinned concave envelopes in [-4,9]

Baseline combined East tree `85018bb55c08be0f83ea7f064c70dd6214b24a1f`. Three standalone anonymous six-point outlines can receive opaque recessed masonry without changing the ordinary quadrilateral kernel or creating a general concave exception. No new windows, entrances, signs, access, surveyed appearance, or observed use are implied. Their existing envelope, roof, roads, utility evidence and three palette textures are unchanged.

| Exact outline | Source edge | Treated subsection | Positive view-strip margin: building / road | Render-mesh water bound |
|---|---|---:|---:|---:|
| `w1432500726` | north edge 0 | 2.96 m | 11.536 m / 28.593 m | ≥128.945 m |
| `w502257856` | east edge 0 | 6.30 m | 4.096 m / 32.209 m | ≥91.262 m |
| `w991188574` | west edge 4 | 2.96 m | 2.454 m / 27.963 m | ≥47.270 m |

The leaf pins the exact ordered mapped vertices and original height. Triangulated clipping verifies that the padded 0.205 m pocket is entirely in the actual concave polygon and the 2.18 m foreground strip stays outside the owner. It checks both nearby detail densities, actual road mesh and unchanged source/rendered road bands with padding, and actual water triangles. Water distances are separately measured bounds on the inspected nearby terrain; no legal access or surveyed setback is asserted.

The 0.16 m cuts are three solid-backed masonry courses per wall. They remove both old surface triangles and reuse all four original boundary edges. Exact source-outline tests sample the complete wall patch and preserve the untouched walls, roof and cast shadow. Six native centered/oblique before/after pairs verified 23,580–26,790 visibly changed pixels per wall and stable draw counts. The additions total nine opaque panels, 144 triangles and 9,936 packed bytes, with zero new draws or index promotion.

Only `[-4,9]` changes in the full 1,008-row coverage differential, from 128/132 to 131/132 modeled envelopes. `w502257874` remains blocked because no known side has conservative clearance, and no building gains individually verified status.

Run `node tests/east-notches.mjs --installed`, `python tests/east-notches-native.py /tmp/uttara-east-notches-native`, and `node tests/east-notches-ledger.mjs <new_coverage> [exact_prior_coverage]`. The integration should fingerprint `architecture-east-notches.js`.
