# Cell [2,-2]: mapped façade estimates

50 unchanged, unverified map footprints received opaque masonry estimates. There are no openings, shop claims, road-access claims or measured-height claims. Outlines, roofs, shadows, props, streets and all three palette textures are unchanged. Stage advances cover the model style ledger only, not all-side individual fidelity.

| Intersected cell | Before | After | Missing |
|---|---:|---:|---:|
| [2,-2] | 40/109 | 90/109 | 19 |
| [3,-2] | 90/209 | 97/209 | 112 |

Seven source footprints straddle the adjacent cell. The remaining 1,006 rows are unchanged on base tree `ab0f0208622bad4601a4104e4d57721172504cf6`. In total: 50 opaque estimates, 100 panels, 1,600 net triangles, no added openings or draw calls.

The 19 remaining footprints overlap the rendered road envelope by 0.07503–35.63713 m². Every involved width is a 5.5 m class estimate, not a surveyed width. In 15 cases only the rendered edge overlaps; reassess with a credible road edge or corrected footprint. In 4 cases even the mapped centerline enters (`w1082057953`, `w502281000`, `w502281001`, `w502283582`); the centerline or footprint alignment needs checking. Do not narrow or shift a road by guesswork.

| Rendered road ID | Holds |
|---|---:|
| `w34151797:391694071:4928049349` | 13 |
| `w496413368:4881226373:4881226375` | 4 |
| `w496413694:4881229139:4881226375` | 1 |
| `w496413603:4881228057:4881227857` | 1 |

`node tests/dense-block-priority-2m2.mjs` independently tests the whole source footprint, padded road/neighbor/utility clearances, opaque mesh, unchanged roofs, shadows and props, and the exact remaining hold IDs. Pass before/after coverage JSON paths to verify all 1,008 rows. `python tests/dense-block-priority-2m2-native.py /tmp/uttara-2m2-render --all` proves same-camera visibility with a single admitted pin enabled at a time. All 50 changed 61,878–85,904 pixels above 10/255 channel difference at 400 × 300 and kept the same draw counts. The diagnostic camera is not a mapped public viewpoint.
