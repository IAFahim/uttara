# Uttara block-level QA

The [checked block audit](../site/data/block-audit.json) checks every cell in an 8.96 × 6.87 km study window. The 256 m grid is aligned to the streaming export's local origin. Cells on the outer bounds are clipped. A road or footprint counts only where it has positive overlap length or area; a feature can count in multiple cells. Cell counts are not building or road totals, and cells are not actual street blocks or legal parcels.

The [RAJUK planning index](https://wplrs.rajuk.gov.bd/wplrs/ProjectList.aspx) is independent context for the planned residential town. Geography and labels are from the [2026-12-07 OpenStreetMap/Geofabrik Bangladesh extract](https://download.geofabrik.de/asia/bangladesh/bangladesh-261207.osm.pbf), preserved for offline validation in [the regional archive](../data/uttara-source.osm.pbf). Only Sector 9 has an OSM-named area in this snapshot; the report shows 256 m sample circles centred on all 18 mapped sector labels, not actual sector limits. Published project maps were not copied. See [ODbL attribution](../data/ODbL.md).

## Verified on the current snapshot

- 1,008 reviewed cells: 846 contain road linework, 801 intersect mapped building footprints. 83 road cells have no mapped building footprint; 162 cells contain no mapped roads. These flags do not prove something is missing: a cell may legitimately contain a field, water, or undeveloped land. Water and green coverage are separate.
- All 7,866 line segments match the geometry and grade tags of their original 3,572 OSM source ways. All 67,067 rendered footprint pieces are valid positive-area polygons and their reported height provenance matches source. 797 of 801 footprint cells have no accepted tagged height. Storey-derived values are estimates, not measurements. Three contradictory source heights are retained for inspection but not used to draw towers.
- 5,804 source street endpoints and 4,342 source junctions have verified source node IDs. The audit found 46 differently graded intersecting source segment pairs without a shared node; none is treated as a junction by the audit. It preserves 349 explicitly shared endpoint nodes across grade/tag changes as mapped transitions. This checks the topology data, not flyover clearance, lane suitability, or visual artifacts in a browser.
- Six same-grade geometric crossings without a shared OSM node in four cells are flagged for manual review, never automatically joined. Cells: `-10,-4`, `3,12`, `8,4`, `12,10`. A geometric crossing may be a mapping omission, a grade tag omission, or an intentional configuration.
- The baseline service loop `w593240072:5659977922:5659977797:1` had dropped its original start-node identity. The current report confirms that the compiler preserves the exact same original OSM node at both ends of that closed component, with 194 ordinary boundary cuts and no unresolved interior endpoints. The correction does not alter any road coordinates or create inferred connections.

## Highest-value geographic follow-ups

1. **Zam Zam / Sector 13:** the [Zam Zam source point](https://www.openstreetmap.org/node/8860021394) is a landmark label, not a building survey. Its 256 m probe contains 80 roads and 475 footprint pieces with no source height or level tag. The closest mapped footprint is [w498821922](https://www.openstreetmap.org/way/498821922), 4.57 m away; it is **not verified** as the tower. The closest mapped centreline is Road 14, 19.32 m away; that is not an address claim. Cell `4,4` contains 30 segments, 144 footprints, and 13 source junctions. For a believable hero model, obtain open/authorized footprint, floors and façade references, and use independently measured road/deck heights where height matters.
2. **Western extension:** Sector 16's sample has 51 road segments and only 2 mapped footprints. Sector 17 has 64/22, Sector 18 has 21/9. Older Sectors 12–14 samples each have 617–686 mapped footprints but no source height or level tags. Verify separately whether western sparse footprints are missing or whether the land is less developed. Sample counts include any buildings crossing the circle, including outside the named sector.
3. **Crossings and grades:** use the checker's layer evidence to prioritize the 46 separated pairs, then check the six same-grade unresolved crossings. Add measured elevations and field verification before describing roads as survey-accurate, drivable lane by lane, or visually identical.

## Repeat offline

```sh
pip install -r tools/geodata-requirements.txt
python tools/verify_world.py
python tools/audit_blocks.py
python -m unittest discover -s tools -p test_block_audit.py
git diff --exit-code -- site/data/block-audit.json
```

The report records the source and exact world-file SHA-256s. Regenerate it when the underlying source world changes.
