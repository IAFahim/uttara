# Dense priority block [-11,-12], remaining east pass

This pass applies only the 116 distinct east-side local bands from the original 316-gap census. Eight earlier east candidates were assigned to [-10,-12] in its separate pass, never duplicated here. The starting ledger includes the west 88 and the adjacent 54. The east reliefs, their backing and direct local camera witnesses are all inside [-11,-12]; all 116 source anchors are also in this focal cell. Original building outlines, height, roofs, roads, water, utilities and the three palette maps remain byte-identical as inputs. No as-built details, identities, openings or measured elevations are inferred.

| Status | Mapped cell | Modeled intersecting footprints |
|---|---|---:|
| BLOCKED | [-11,-12] | 169 → 285 of 388 |
| BLOCKED | [-11,-13] | 149 → 151 of 387 |
| BLOCKED | [-11,-11] | 30 → 31 of 58 |
| BLOCKED | [-10,-12] | 80 → 82 of 90 |

The three adjacent rows are source-outline intersections only. The two additional [-10,-12] counts are w1019082927 and w1019082929: their clear wall is in [-11,-12], as documented in that earlier block's holds. No visible relief has been shifted into another cell. The remaining 1,004 rows are unchanged.

The focal block still has 103 missing: 47 corridor conflicts, 25 nonquad source footprints, 23 original rendered pavement contacts and eight with admissible bands only beyond the focus. These are the existing documented holds, except that a ninth boundary-only footprint was validly assigned to the adjacent priority. The adjacent block [-10,-12] remains missing eight: four nonquad outlines, two pre-existing rendered road contacts, one mapped water contact, and one closed corridor. The total is style coverage, not exact individual façade fidelity.

All 116 whole envelopes have zero mapped rendered pavement, water or channel overlap. The protected backing and two-metre outer band likewise avoid rendered and widened pavement, existing buildings/parts, mapped utility/props and water. The unmodified kernel fits filled panels without changing the rest of each building's triangles or evidence-only outputs; the addition is 221 closed panels, zero openings, 3,536 net triangles and 7,912 net vertices. No source image is added.

Run `node tests/dense-block-priority-11-12-east.mjs --installed` for exact mesh and no-duplicate source proofs, and `node tests/dense-block-priority-11-12-east-ledger.mjs AFTER [BEFORE]` for the four exact changed rows. Native paired local-wall verification is `python tests/dense-block-priority-11-12-east-native.py OUTPUT --all` using bounded-size EGL contexts and same-pose/same-draw comparisons. These are local visibility witnesses only.

All 116 paired local scenes passed and showed 36,047–85,904 changed pixels.
