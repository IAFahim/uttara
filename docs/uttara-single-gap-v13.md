# V13 single-façade gaps

**Current interpretation:** this is the frozen V13 evidence audit. Labeled estimates now cover the single missing footprint in `[-16,1]`, `[-5,-12]` and `[1,-3]`; their independent photographic verification remains blocked.

This audit is pinned to the 64-building batch at `83f5c8b`. Run `node tests/inset-single-gap-v13.mjs` on that renderer with its generated ledger. The test counts polygon overlap rather than building centers, then calls production projecting-detail and inset-geometry paths to find what actually remains. It requires exactly one missing façade in each of the twelve audited cells. Only `building=yes` was tagged on these twelve ways in the pinned regional PBF; none had a covered tagged node or belonged to a mapped relation there. No audited footprint has a directly attached shop record, a verified façade, or a use that justifies guessing a building style.

| Block | Remaining way | Why it stays blocked |
|---|---|---|
| `[-16,1]` | `w587809874` | No compatible ground road within the 38 m facing search. |
| `[-16,12]` | `w593240034` | Only road-facing corridor intersects `w593240036` (0.163 m²). |
| `[-15,-13]` | `w593598873` | Facing wall is inside the estimated road band; verify the actual curb and building placement. |
| `[-14,6]` | `w593266715` | Corridor intersects `w593266714` (4.475 m²). This footprint contributes 0.630 m² in this cell without its center in it. |
| `[-14,7]` | `w593266708` | Corridor intersects `w593266707` (4.793 m²). |
| `[-6,11]` | `w502251246` | 606.260 m² exceeds the anonymous-building constraints; verify the structure before choosing detailed geometry. |
| `[-5,-12]` | `w1420796802` | 11.305 m² is below the minimum anonymous-building area. No use or height observed to justify a model. |
| `[-5,-3]` | `w988163008` | Corridor intersects `w988163007` (14.277 m²). |
| `[-5,1]` | `w1127331071` | Facing midpoint is 0.158 m inside the estimated road edge. |
| `[-5,10]` | `w507890230` | Short walls have no compatible road within search; the long walls are outside the inset width domain. |
| `[-3,-6]` | `w502253561` | Facing midpoint is only about 1 mm outside the estimated road edge, below the required clearance. The footprint contributes 0.631 m² in this cell without its center in it. |
| `[1,-3]` | `w1127330897` | 800.920 m² exceeds the anonymous-building size limit. A clear corridor on one short wall does not establish architecture or use. |

## Best next evidence targets

- **`[-6,11]`: verify the specific frontage of [OSM way 502251246](https://www.openstreetmap.org/way/502251246).** This footprint in Dhour has an approximately 16.405 m street-facing edge 6.502 m from the mapped road centerline, with no modeled building obstruction along the inset sight corridor. A second edge faces another mapped lane 13.034 m away. This gives a clear place to acquire a dated south/east street view, plan or survey, not a reason to alter the anonymous size limit. The [OSM way response](https://api.openstreetmap.org/api/0.6/way/502251246.json) still identifies only a footprint. A bounded [KartaView search](https://api.kartaview.org/2.0/photo/?lat=23.8902867&lng=90.3642578&radius=250) and [Wikimedia Commons geosearch](https://commons.wikimedia.org/w/api.php?action=query&format=json&list=geosearch&gscoord=23.8902867%7C90.3642578&gsradius=250&gsnamespace=6&gslimit=20) returned no records within 250 m. The [RAJUK public catalog query](https://masterplan.rajuk.gov.bd/portal/sharing/rest/search?f=json&q=title%3Abuilding%20OR%20title%3Astructure&num=50) returned only generic styles/templates. The [OpenAerialMap catalog response](https://api.openaerialmap.org/meta?bbox=90.362,23.888,90.367,23.892&limit=10) identifies one 0.30 m Maxar mosaic from August 2019. It offers historical overhead context, not a photograph of the current front or reliable evidence of type, height, apertures, wall material, or identity. The individual item is marked CC BY-NC 4.0 in the response; no imagery is included, traced into geometry, or shipped. Do not infer ownership or commercial use.
- **`[-15,-13]`: verify the road alignment evidence first.** The unrounded source centerline of `w593598872` does **not** cross `w593598873`; its minimum polygon distance is about 1.279 m. Applying the renderer’s class-derived 2.75 m half-width would overlap about 23.72 m² of the footprint. The source way itself has no width or lanes value; the modeled overlap is therefore not a claim that the building is in the actual road. Keep both geometries unchanged until a current surveyed width or an independently aligned curb and footprint confirms what should be corrected.

Neither block becomes ready through this audit. No runtime rules, assets, or ledger classifications change.
