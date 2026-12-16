# Road-edge lot preview

Use CITY mode with the query parameter road-edge-lots=1. Off by default; never active in the Sector 3 road-frame Painter. Selection distinguishes estimates from surveys. Source footprints, authored façades and the default view are preserved. The table below describes the initial cut-only version. See [whole-shell placement](#whole-shell-placement) for the current preview, including the intervening pavement changes.

| Whole-map asphalt audit | Default | Preview |
| --- | ---: | ---: |
| Building footprints | 67,067 | 67,067 |
| Buildings overlapping asphalt, all projected grades | 11,619 | 7,208 |
| Buildings overlapping ground-grade asphalt | 11,351 | 6,931 |
| Buildings crossing a ground-grade centerline | 1,177 | 1,158 |
| Blank masses, excluding parapet-only models | 5,195 | 6,060 |
| Road 10 example w904367954, pavement overlap | 24.75 m² | 0 m² |

The initial 4,420 proposed rings retain at least 75% of their original area. They are clipped **inside** existing source rings away from the measured road triangle mesh. They do not approximate an official lot boundary and do not replace a documented building. For ambiguous centerline crossings, the preview leaves the source alone; the only exceptions are 19 short corner crossings of local-road segments whose ends are outside the building, with the same area and pavement-clearance limits. No road movement or building was deleted. The raw all-grade projection does not prove physical collision at elevated roads.

The audit compares 102,835 rendered asphalt triangles against the 67,067 building loops with the same intersection threshold. The renderer and picker both consume the same candidate loop; displaced strips no longer pick the old shell. The same native EGL pose below keeps the original asphalt geometry. It is a fixed witness, not browser acceptance, not a claim that the whole map is finished.

![Matched EGL frame: original at left, road-edge estimate at right](road10-matched-before-after.png)

Map data © OpenStreetMap contributors, ODbL.

## Repeat the audit

Use Node.js and Python with NumPy and Shapely 2. Run the same exporter against both arms from this checkout. The default arm is unaffected by the opt-in.

```sh
node docs/road-edge/export.mjs . > /tmp/uttara-default.json
node docs/road-edge/export.mjs . --setbacks > /tmp/uttara-setback.json
python docs/road-edge/overlaps.py /tmp/uttara-default.json
python docs/road-edge/overlaps.py /tmp/uttara-setback.json
```

Positive area means more than 10⁻⁷ m² after Float32 vertex rounding. The ground subset uses an asphalt-triangle ceiling of 0.1101 m, and a centerline hit uses more than 0.006 m of intersection length. These thresholds aid reproducibility and are not survey tolerances.

## Road-corner follow-up

Compared with the original opt-in preview at `7bbfc9b`, a second pass selects 26 additional clips. A disconnected clip keeps only the dominant connected polygon, and complex corners get simplified only when the final Float32 polygon still fits inside the source footprint (1 mm tolerance) and stays at least 1.5 m from paved triangles. Accepted polygons keep ≥75% of the source area; the road mesh and original footprint records are unchanged. The same audit gives 6,957 → 6,931 ground-pavement conflicts and 1,177 → 1,158 centerline conflicts, without adding a road/building or building/building intersection. Neither the default plain boxes nor unsurveyed street widths are fixed by this preview.

![Same native-renderer camera, original preview and revised corner estimate](road-corner-matched.jpg)

## Atipara pavement profiles

The same opt-in now replaces the uniform 9 m ribbons on two straight pieces of Atipara Termukh Road with narrower sections traced inside visible pavement. Source: [DNCC / Geo Planning for Advanced Development, via OpenAerialMap](https://api.openaerialmap.org/meta/6555f9bc3aa0a7000131665f), November 2023 catalog acquisition, 3 cm raster spacing, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Raster spacing is not survey accuracy. The trace shows an approximate paved core, not the exact curb line, a legal right of way, or a current survey. No source imagery is bundled.

The 51.7 m and 59.4 m pieces keep their original endpoints, surrounding junctions, OSM IDs and source centerlines. Only the rendered strip and its local Street-mode placement change; the tapered ends rejoin the original width. Measured interior sections in the preview are 4.25–5.28 m. The preview rejects any profile that puts pavement outside the original ribbon; an exploratory wider, shifted profile registered against the opposite bank introduced five new overlaps and was excluded. This is an opt-in rendering correction, not a change to OSM data, source footprints, default City or Painter.

| Same whole-map audit, 67,067 building records | Previous opt-in | With Atipara profiles |
| --- | ---: | ---: |
| Buildings overlapping ground pavement | 6,931 | 6,928 |
| Ground pavement building–road pairs | 7,831 | 7,828 |
| All-grade projected overlaps | 7,208 | 7,205 |
| Buildings crossing a source centerline | 1,158 | 1,158 |
| Added building–road overlap pairs | | 0 |

The two changed road pieces have 264.63 → 119.36 m² of summed footprint intersection area. For three affected buildings: `w501659535` 2.34 → 0 m², `w502002109` 38.99 → 0 m², and `w502013026` 11.39 → 0 m². The other 7,864 road records and all 67,067 building loops are unchanged. The same exporter measures both arms:

```sh
node docs/road-edge/export.mjs . --setbacks > /tmp/uttara-lots.json
node docs/road-edge/export.mjs . --setbacks --pavement > /tmp/uttara-pavement.json
python docs/road-edge/overlaps.py /tmp/uttara-lots.json
python docs/road-edge/overlaps.py /tmp/uttara-pavement.json
node tests/pavement-preview.mjs
```

![Matched Atipara renderer frames, same camera and light](atipara-pavement-matched.jpg)

## Atipara extension

Three more pieces (35.5 m, 44.0 m and 79.0 m) use the same November 2023 [DNCC/GPAD source imagery](https://api.openaerialmap.org/meta/6555f9bc3aa0a7000131665f). Both visible edges were checked at cross-sections; interior samples trace a 4.25–5.45 m paved core. The ends of each piece return to the original mesh width and endpoints. Adjacent candidates where roofing, vegetation or a displaced mapped centerline obscured the two edges were not used. OSM source geometry and the opt-in gate are unchanged. This is a historical rendering estimate, not a surveyed curb, a footpath width, or a present-day condition claim.

| Same audit, previous opt-in vs extension | Previous | With extension |
| --- | ---: | ---: |
| Buildings overlapping ground pavement | 6,928 | 6,926 |
| Ground pavement building–road pairs | 7,828 | 7,826 |
| All-grade projected building overlaps | 7,205 | 7,203 |
| Buildings crossing a source centerline | 1,158 | 1,158 |
| Footprint intersection area on the three edited strips | 285.23 m² | 138.59 m² |

No new building–road pairs were introduced. All 67,067 exported building loops and the other 7,326 asphalt-export road records are unchanged. Two witnesses are `w501965063` (21.61 → 0 m²) and `w501988744` (16.48 → 0 m²). The paired captures use the same camera coordinates, light and renderer; default-mode captures at these poses were byte-identical before and after.

![Atipara extension, fixed Street and overhead comparisons](atipara-pavement-extension.jpg)

## Atipara east side lane

The November 2023 DNCC/GPAD orthophoto resolves the gap between the side lane and the east wall of `w502002093`. The opt-in lane trace narrows only the last leg of the three-point OSM line. Its endpoints and original bend cross-sections stay fixed. Two near-collinear, independently traced main-road segments share one identical cross-section at their mapped node, eliminating the over-wide endpoint tapers beside the same building. The 3.15–3.45 m side-lane samples describe the visible paved core, not surveyed curb lines or a current road width.

The same Float32 whole-map audit finds **6,926 → 6,925** ground-pavement buildings, **7,826 → 7,824** ground building–road pairs, and no new pairs. The two intersections at `w502002093` total **37.53 → 0 m²**; all three edited road records total **195.96 → 113.17 m²**. The 67,067 building loops, all source axes, the other 7,326 asphalt-export records, and default export are unchanged. The nearby `w502002106` remains unresolved: its mapped edge overlaps the pale road margin, and the imagery alone does not justify moving it.

![Fixed overhead renderer screenshot of the Atipara junction, before and after](atipara-side-lane.jpg)


## Shah Kabir Mazar Road: RHD carriageway width

The [RHD width inventory](https://rhd.gov.bd/OnlineRoadNetwork/road_width.asp?RoadID=2475&RoadNo=Z3012&RoadName=Uttara%2DTairmukh+Road) reports Z3012 as a 5.50 m single carriageway from chainage 0.071–3.397 km, distinct from the first 71 m of split carriageway. The [RHD reference points](https://rhd.gov.bd/OnlineRoadNetwork/roadlrp.asp?RoadID=2475&RoadNo=Z3012&RoadName=Uttara%2DTairmukh+Road) place the rail crossing and the 1 km and 2 km posts within 5.1, 0.9 and 10.1 m of the same continuous OSM way, mapped locally as Shah Kabir Mazar Road. Only the 27 mapped records on that way (1.817 km) use the inventory width. This is an estimate centered on the mapped axis, not a curb survey or a claim about the whole route. The Atipara imagery profiles are unchanged.

| Same Float32 rendered audit, 67,067 buildings | Previous opt-in | With inventory preview |
| --- | ---: | ---: |
| Buildings overlapping ground asphalt | 6,925 | 6,904 |
| Ground building–road pairs | 7,824 | 7,800 |
| All-grade projected overlapping buildings | 7,202 | 7,181 |
| Buildings crossing a ground centerline | 1,158 | 1,158 |

No new pairs. All building loops, raw widths and mapped axes stay unchanged. Only the 27 carriageway records and rounding at 15 adjoining road records change. At the pictured stretch, overlap is 30.50 → 0 m² for `w500647030` and 26.68 → 0 m² for `w500642699`. The default export remains byte-identical.

```sh
node docs/road-edge/export.mjs . --setbacks --pavement > /tmp/uttara-before.json
node docs/road-edge/export.mjs . --setbacks --pavement --inventory > /tmp/uttara-after.json
python docs/road-edge/overlaps.py /tmp/uttara-before.json
python docs/road-edge/overlaps.py /tmp/uttara-after.json
```

![Matched native-renderer views of Shah Kabir Mazar Road before and after](shah-kabir-rhd-width.jpg)

## Atipara Termukh Road: RHD carriageway width

The [RHD width inventory](https://rhd.gov.bd/OnlineRoadNetwork/road_width.asp?RoadID=2467&RoadName=Abdullahpur-Tairmukh-Ulukhola+Road&RoadNo=Z3003) lists a 7 m single carriageway for Z3003 from chainage 0.000–4.999 km. Its [reference points](https://rhd.gov.bd/OnlineRoadNetwork/roadlrp.asp?RoadID=2467&RoadName=Abdullahpur-Tairmukh-Ulukhola+Road&RoadNo=Z3003) at 1.000 km, 1.966 km, and the Z3012 junction at 2.148 km are within 0.96, 4.77, and 2.42 m of the mapped Atipara Termukh Road. Only ten contiguous, previously untraced records of OSM way `w367608775` (869 m) use the 7 m centered estimate in opt-in City. The other sections and seven existing imagery-traced road profiles keep their prior geometry. This is not a current curb survey.

| Same rendered audit, 67,067 buildings | Previous opt-in | Updated opt-in |
| --- | ---: | ---: |
| Buildings overlapping ground asphalt | 6,904 | 6,898 |
| Ground building–road pairs | 7,800 | 7,792 |
| All-grade projected overlapping buildings | 7,181 | 7,175 |
| Buildings crossing a ground centerline | 1,158 | 1,158 |

No new pairs. Twelve asphalt-export records changed, including corner geometry on two adjoining records. The raw axes, building loops, default export, and all seven imagery-traced asphalt records are unchanged. At the pictured location, footprint `w502529179` goes from 7.41 m² of ground-asphalt overlap to zero.

To reproduce, run the same `--setbacks --pavement --inventory` export and `overlaps.py` on both this tree and `f3c4f2c4`.

![Matched Street and overhead views of the Atipara inventory width estimate](atipara-rhd-z3003.jpg)

## Local road bends: keep pavement at its intended radius

At sharp turns, two offset pavement edges met at a point well beyond the intended half-width. On the mapped 5.5 m residential bend beside `w503115406`, the generated tip extended **1.952 m** beyond that radius. The building is not on the intended ribbon: its nearest wall already had 1.55 m of room.

In opt-in City, eligible residential, living-street and unclassified outer corners now use short tangent segments rather than a spike. The inner intersection, section width, axis, terminal sections and junction geometry are not moved. The arc uses exterior tangents rather than inscribed chords so the approximation does not trim into the road. Ordinary joins under 20 cm of excess, capped hairpins, adjoining capped sections, legs with insufficient room, bridges, tunnels and protected Painter bounds are excluded. This corrects the rendering of an estimated width; it is not new evidence about the physical curb.

Using the same `--setbacks --pavement --inventory` export and Float32 audit as above, against `292a1a8c`:

| 67,067 unchanged building loops | Previous preview | With round exterior joins |
| --- | ---: | ---: |
| Buildings on ground asphalt | 6,898 | 6,892 |
| Ground building–road pairs | 7,792 | 7,786 |
| All-grade projected overlaps, buildings | 7,175 | 7,169 |
| Ground centerline conflicts, buildings | 1,158 | 1,158 |
| Rendered asphalt triangles | 102,947 | 109,266 |

No new building–road pairs. Six cleared walls are at least 15 cm outside the unchanged nominal half-width. On the 371 changed asphalt records, total ground intersection area fell by about 65.6 m². Straight edges can shift by fractions of a millimetre from Float32 rounding when endpoint triangles change. The default export remains byte-identical.

`node tests/exterior-road-bends.mjs` checks the real road and wall witness, both turn directions, preserved corner coverage and the exclusion cases. The images use the local WebGL renderer with the same day lighting and camera per row. Street: (29.7, 2956.3), look at (25, 2958.7), pitch −0.52 rad. Orbit: (26.7, 2957.6), distance 10 m, pitch 1.515 rad, heading 0.28 rad.

![Matched views of the exterior bend before and after](round-exterior-bends.png)

## Retain the frontage when setting back a rear or side wall

The opt-in preview has **4,518** estimated loops, up from 4,420. The 98 additions affect only anonymous single-ring ways tagged solely `building=yes`. They leave the source and default renderer untouched. This is a proposed rendering setback, not a revised survey. Neither nominal road widths nor mapped centerlines were adjusted.

For each remaining ground overlap, subtract the rendered ground pavement buffered by 1.51 m and check the resulting loop after Float32 rounding. Reject centerline crossings, holes, narrow slivers, neighboring building contacts, attached shops, authored walls and the Sector 3 Painter frame with a 30 m margin. Keep only loops retaining ≥75% area, a consistent roof type and ≥1.5 m of space from the rendered road surfaces. Against the 98 accepted estimates, the minimum retained area was 75.17% and the minimum asphalt clearance exceeded 1.501 m. Containment was checked to 0.4 mm on rounded vertices.

The existing façade and window placements must still fit. Re-evaluating near and far detail against each replacement loop on the same indexed feature emitted the same **10,614** detail boxes across 73 buildings, none on the removed strip. The other 25 shells had no emitted façade in either arm. No new building-to-building or building-to-road pair. The full 109,266 asphalt triangles and the other 66,969 building loops are unchanged.

| Same Float32 audit of all 67,067 buildings | `882bf7c9` opt-in | Updated opt-in |
| --- | ---: | ---: |
| Buildings overlapping ground asphalt | 6,892 | 6,794 |
| Ground building–road pairs | 7,786 | 7,687 |
| Projected all-grade buildings | 7,169 | 7,071 |
| Ground centerline conflicts | 1,158 | 1,158 |
| Missing modeled façade or placed study | 32,992 | 32,992 |
| Of those, plain masses without parapets | 6,060 | 6,060 |

The earlier **5,195** plain-mass figure is the default game ledger. Applying the lot preview before measuring the generated roofs gives **6,060**; the earlier cuts lose some parapets. This change does not repair that prior limitation or resolve the missing façades.

Repeat the `--setbacks --pavement --inventory` export and `overlaps.py` above for each revision. For the façade rows, use the game coverage procedure with inventory widths, lot setbacks and imagery pavement applied to the model in that order before the building loop. `node tests/road-edge-lots.mjs` checks a real Road 11 point: the picker returns the road rather than the wall, roof and wall vertices clear the pavement, and both frontage detail levels are retained.

At `w904367944`, the footprint overlap on Road 11 drops **15.75 → 0 m²**. Matched daylight WebGL views: Street (−1470, −2747.55), target (−1462, −2745), pitch −0.31; overhead (−1462, −2745.2), distance 19, pitch 1.519, heading 0.0126 rad. Adjacent unresolved walls remain visible.

![Road 11: retained front, corrected rear wall. Matched Street and overhead screenshots.](road11-retained-front.png)

## Fitted fronts on road-edge lots

Thirty anonymous, height-estimated lots now use the same clipped ring for the wall and its estimated windows, posts and balconies. The optional fourth row field `fit-front` tells the renderer which outlines are qualified. For the opt-in audit, pass those features through `emitRenderedFacades` in `site/renderer.js` just as Street does. Direct `emitCityFacades` queries stay on the mapped footprint, including for Painter. Both detail settings retain the original indexed owner for neighbor checks. Prior rows still use their original façade rules. No source footprint, verified landmark, marked shop, road width, mapped axis or Painter geometry changes.

Each selected shell retains at least 75.27% of its source area. After allowing 1.24 m for projections, the closest actual detail box is 1.516 m from ground road geometry. The 25 previously furnished fronts retain their orientation within 15° and keep at least as many boxes at both detail levels. Five previously bare fronts now qualify for the existing residential estimates; this does not assert surveyed use. An initial edge-only calculation left the alternate front checking an obsolete wall. The final placement checks the new ring in both the primary and alternate paths. The production regression asserts the anchored posts and bounded projections on each fitted lot, plus the Road 3A witness.

| Same 67,067 records, opt-in City | Before `a376e5ee` | Fitted fronts |
| --- | ---: | ---: |
| Buildings on ground asphalt | 6,794 | 6,764 |
| Ground building–road pairs | 7,687 | 7,655 |
| Buildings overlapping asphalt in projection | 7,071 | 7,041 |
| Ground centerline conflicts | 1,158 | 1,158 |
| No modeled façade or placed study | 32,992 | 32,987 |
| Plain masses without parapet | 6,060 | 6,056 |

No new asphalt-overlap pairs. The opt-in game coverage audit uses the production model with the inventory, lot and pavement previews applied before mesh generation, not the default ledger. On Road 3A, `w502337317` drops from 31.65 m² of asphalt overlap to zero. On Fulbaria Road, `w502540306` clears two pavement records and gains its first modeled front. The arithmetic does not combine these estimates with other draft branches.

![Same Street and overhead cameras, previous opt-in at left and fitted fronts at right](fitted-fronts.png)

## Recover the roof deck on cut walls

Some clipped residential estimates lost their parapet entirely. The source ring had a roof deck, but a short edge or shallow inward bend in the clipped ring made the original convex-only roof builder fall back to a bare solid. The road-edge preview now offsets the **clipped** wall inward by the original 12.5 cm, rejecting folded offsets. It retains the source massing height and does not change the lot or push a wall back into traffic.

Only 855 previously blank, anonymous clipped estimates pass the recovery checks. Of these, 816 also have a new cut edge with a clear path toward a street. They gain a masonry stair screen with two or three modeled lights on each floor. Each opening has four reveals and glass set back 18 cm from the wall. The window motifs either side are shading, not additional modeled openings. The other 39 get only their parapet back. These are estimates of a local building form, not claims about where real stairwells or windows are. Existing detailed fronts, fitted lots, shops, source geometry and the default renderer are excluded.

| Same opt-in Game audit, 67,067 buildings | Before (2c9557e8) | After |
| --- | ---: | ---: |
| Plain masses | 6,056 | 5,201 |
| No modeled façade or placed study, including parapet only | 32,987 | 32,171 |
| Buildings with a parapet | 57,487 | 58,342 |
| Modeled inset openings | 856 | 8,035 |
| Main building triangles | 1,766,372 | 1,905,260 |
| Ground pavement overlaps / pairs | 6,764 / 7,655 | 6,764 / 7,655 |

The **opt-in** building mesh grows by 7.86%. At the matched Street views GPU buffer use grew by 7,002,960 bytes, with unchanged draw calls (330 on Shah Kabir Mazar Road, 352 on Link Road 9). The default Game ledger still has 5,195 plain masses. This recovery does not address the remaining road crossings.

To reproduce the coverage comparison, use the Game pass of `tools/check-city-buildings.mjs` on both revisions, applying inventory, lots and imagery as in `previewLotSetbacks` before iterating features. Use `emitRenderedFacades` for the drawing pass as above, and the preview's `lotInsetWalls` instead of `cityInsetWalls` when available, with the same arguments and inset receipt callback. Do not overwrite the default ledgers with the optional counts. The same Float32 road audit gave byte-identical footprint, asphalt and pair exports. The 855 roofs tessellated to the original cut outlines; the minimum ground-asphalt clearance for this group was 1.501 m. The 816 screens had no corridor intersections with their own adjacent walls or neighboring shells.

`node tests/road-edge-lots.mjs` checks the lost deck at `w904367962`, the recessed panes, unchanged source queries and opt-out, shop and reference guards. The daylight WebGL screenshots use Street at (3421.7, 569.2) toward (3412.7, 575.87), pitch 0.22; Street at (−1480, −2849.5) toward (−1475, −2841), pitch 0.24; and orbit at (−1476, −2837), distance 34 m, pitch 1.28, heading 0.04 rad.

![Shah Kabir Mazar Road and Link Road 9, matched before and after views of cut wall and roof recovery](cut-wall-roofs.png)

## Whole-shell placement

With `?road-edge-lots=1`, 52 more anonymous game buildings clear 51 road segments without cutting a wall, deleting a building or changing a road. Selection labels these **FICTIONAL GAME PLACEMENT · NOT SURVEYED**. The source map stays put. There are **zero verified real-world relocations**: the PBF supplies outlines and neighboring buildings, not property lines, yards, legal setbacks or surveyed road widths.

| Whole-map comparison, same opt-in settings | d8b06301 | Whole shells |
| --- | ---: | ---: |
| Buildings overlapping ground asphalt / pairs | 6,764 / 7,655 | 6,712 / 7,603 |
| Buildings overlapping projected asphalt, all grades / pairs | 7,041 / 7,973 | 6,989 / 7,921 |
| Ground centerline crossings / pairs | 1,158 / 1,256 | 1,158 / 1,256 |
| Plain masses / main building triangles | 5,201 / 1,905,260 | 5,201 / 1,905,260 |

The same 67,067 buildings and 109,266 Float32 asphalt triangles lost 52 pairs and gained none. The removed ground intersection area was 197.72 m². At Road 27, `w444132706` formerly picked as a building on 16.14 m² of pavement. Its 239.70 m² shell now sits 2.82 m farther west. Pick (1794.1, 1173.66) for the street or (1776.94, 1173.91) for the new rear strip. The visual mesh, shadow and picker move together. The 6,995 façade parts across the two detail levels retain their local geometry and materials.

**How the snapshot was selected.** Use only uncut one-ring PBF ways tagged solely `building=yes`, without mapped shops, references, authored replacements or known elevations. Require one ground overlap, no centerline crossing and a nearby flanking building on the same side of the actual segment. These streets retain their existing class-estimated widths. Each `whole` record pins the exact outline, road ID, local axis endpoints, existing width, game clearance and flanking ID. The game translates perpendicular to the axis, not along the street. The chosen clearances (1.52, 1.85 or 2.08 m) allow for protruding details; they are not surveyed distances. No outline moves over 32% of its depth. Both centroids remain inside both footprints and at least 70% of the source area stays common. No other mapped shell is nearer to the destination than the translation length. Recheck the full snapshot if changing any record; the runtime guards do not recompute this spatial audit.

**Clearance checks.** Screen the swept outline against other mapped buildings and green/water areas, including a 6 m channel buffer. Exclude the Painter area, mapped reservations and rail corridors. Project both detail levels onto the final outlines. The minimum resulting gap to any of 113,620 upward road triangles, including paths, was 1.519 m; the nearest other building with nearby detail was 1.749 m away. Check a 0.76 m radius on the nearest approach to each affected street and against 618 entry/shop projections, 816 existing stair-screen clearances and 337 previously open neighboring approaches. None became blocked. These are geometric checks, not a walkable-route guarantee.

**Cost and reproduction.** The optional plan grew 9,352 uncompressed bytes. Seven matched daylight WebGL views had unchanged draw calls, triangles and buffer bytes. The first row below used 341 draws and 140,744,214 buffer bytes in both runs. The additional work is placement validation and translating the affected detail boxes, not extra mesh. No frame-time claim. Seven corresponding default PNGs were byte-identical.

Run `node tests/road-edge-lots.mjs`. On each revision, from its root, run `node docs/road-edge/export.mjs . --setbacks --pavement --inventory > /tmp/whole.json`, then `python docs/road-edge/overlaps.py /tmp/whole.json /tmp/pairs.json`. Save the first pair lists before comparing sets. Use day lighting at 1000 × 650: Street (1796.6, 1188.4) toward (1793, 1178), pitch 0.11; orbit (1794, 1174), distance 26, pitch 1.515, heading 0.02 rad; Street (−691.5, 3022) toward (−709, 3021.6), pitch 0.135.

![Matched views of Road 27 and an unnamed northern lane, before and after the opt-in game placement](whole-shells.png)
