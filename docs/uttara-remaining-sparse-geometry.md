# Two remaining Uttara block witnesses

Run `node tests/remaining-sparse-geometry.mjs`. Input is the same OpenStreetMap snapshot as PR #8 and sparse frontages. The proof pins the world SHA-256, uses source polygons (including holes), checks actual production street ribbons and corner triangles, and measures exact segment-to-envelope clearance against all nearby nominal widths. This is a geometry check, not a source change, individual recognition, or an instruction to build a candidate over the road. This proof changes no source footprint, road, or texture. See below for the separate validated inset candidate. The tested widths below are model estimates, not surveyed distances.

| Cell | Exact source footprint | Decision and next requirement |
|---|---|---|
| `[-10,-4]` | [`w988076683`](https://www.openstreetmap.org/way/988076683) | Candidate geometrically clear: edge 0, fraction 0.50, 3.30 m wide, 0.37 m maximum projection. Three samples 8.865–9.005 m from the same ground asphalt road centreline, and the whole safety band is at least 5.262 m beyond every tested nominal road half-width. Footprint overlaps this block and `[-9,-4]`. It is a 2,152.51 m² unnamed shell. A neutral local architectural detail can be tested, but do not claim it is a residential building or that the façade was observed. |
| `[-10,-4]` | [`w988076685`](https://www.openstreetmap.org/way/988076685) | **BLOCKED for projecting treatment.** Edge 3, fraction 0.25, 2.80 m trial band, 0.09 m projection. Three samples are only 3.540–3.573 m from the same road centreline. The 6.4 m road width comes from lane count, and the existing 0.86 m setback fails. The measured 0.219 m nominal gap of the trial band does not justify relaxing the gate. A validated wholly inset detail or an exact as-built reference plus surveyed clearances could unblock it. |
| `[-8,4]` | [`w1127331091`](https://www.openstreetmap.org/way/1127331091) | **BLOCKED by conflicting source geometry and no exact identity.** The 42.5 × 97.5 m unnamed shell overlaps the rendered [`w502023494`](https://www.openstreetmap.org/way/502023494) residential road by 122.414 m² of ribbon triangles. Its east-wall midpoint is 1.495 m from the road centreline, inside the model's 2.75 m half-width. The [dated follow-up](uttara-diabari-width-witness.md) confirms the mapped centreline itself remains outside the building. The shell also reaches `[-8,5]`, `[-7,4]`, `[-7,5]`. Do not shift the road, fabricate a building use, or add façade projection. First obtain an exactly georeferenced as-built footprint/road source or verified building evidence. |

The common ground road for the Sector 18 pair is [`w1387959664`](https://www.openstreetmap.org/way/1387959664), compiled segment `w1387959664:12848432164:12848432163`. The different projecting envelopes tested above share no area with their own footprints, another mapped building, mapped water, or nearby street-ribbon/corner triangles padded by 0.18 m per side. This is not a recommendation to ship the tight option: the existing conservative street-allowance rule remains additional to the footprint and ribbon checks.

[RAJUK's official Uttara Apartment Project profile](https://rajuk.gov.bd/pages/projects/6922d97adbfbab28ce04d069) and [its January 2024 project report](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-rajuk/2024/12/51a8ac5dda394684899f498d795ec78d.pdf#page=8) corroborate Block A's area and mix of community facilities. The report does not georeference its building photographs to either unnamed footprint. The [Bangladesh Public Procurement Authority public tender](https://www.bppa.gov.bd/advertisement-works/details-98628.html) confirms the Diabari MRT-6 depot address near the second witness, but not the identity or elevation of the unnamed shell. No copyright-controlled photos, plan drawings or imagery are included.


## Bounded Sector 18 wall replacement

The unchanged V11 rule selects three 0.22 m deep, fully inward recesses on edge 3 of `w988076685`. Normal-mode geometry gains 48 triangles and 108 vertices. Roof, shadows, source identities, and evidence-only mode stay unchanged. No actual building name, glazing, number of windows, or street-facing appearance was verified. The larger `w988076683` is outside the existing narrow-bay rule (2,152.51 m² versus 480 m² maximum, and its clear wall edge is 36.36 m versus 32 m maximum). No threshold was changed.

The candidate changes only `[-10,-4]`, from 14/16 to 15/16 modeled footprints. All 1,007 other cells are byte-for-byte equivalent when comparing rows. This block is **BLOCKED** until the large shell gets an appropriate evidence-matched or clearly documented non-residential treatment. The city remains at 39 style-ready occupied cells and zero individually verified all-angle cells.

On 400×272 native EGL captures from the two real road positions in [the view manifest](../tests/sector18-v12-scenes.json), the inset changes 2,173 and 3,768 pixels by more than 10 on at least one channel at street level, and 28 and 32 in elevated views. The changed pixels agree with the window reveal, not a different roof; paired cameras and draw-call counts match. These are rendering checks, not measured likeness, hardware timing, or shadow fidelity at all views.

Reproduce the numerical and native checks against the exact V11 checkout, with its frozen ledger:

```sh
node tests/remaining-sparse-geometry.mjs
node tests/inset-bd.mjs
node tools/check-city-buildings.mjs --out /tmp/uttara-sector18-v12-ledger.json
node tests/sector18-v12-inset.mjs "$V11/site/data/city-building-coverage.json" /tmp/uttara-sector18-v12-ledger.json
python3 tests/renderer-capture.py /tmp/uttara-v11-sector18 --site "$V11/site" --scenes-json tests/sector18-v12-scenes.json --street-evidence "$V11/site/data/street-evidence.json" --width 400 --height 272
python3 tests/renderer-capture.py /tmp/uttara-v12-sector18 --scenes-json tests/sector18-v12-scenes.json --street-evidence site/data/street-evidence.json --width 400 --height 272
```
