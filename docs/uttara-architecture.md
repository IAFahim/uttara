# Uttara building evidence, V3

Roof accessories are **not** a short cut for local identity. This version removes the speculative tanks, stairheads, planters and other profile-based rooftop props. Keep the mapped footprint and the roof silhouette of the base mass. An architectural reference must identify the actual site before it changes a building, and a roof detail needs its own plan or image evidence before it belongs in the model.

## Evidence levels

- `footprint-only`: OpenStreetMap supplies an outline, not the use, façade, measured height or roof detail. Render a quiet mass rather than a made-up balcony pattern, shop sign, air conditioner, rooftop tank or window grid. A generic `building=yes` stays here even with a tall estimated height or a large footprint. Reliably tagged wall material or height can still be represented as such.
- `mapped-use`: For mapped housing, use restrained window recesses, shades and measured-clearance street-edge verandas as local type studies, not records of the exact façade. These are informed by [Rumman Residence, Sector 14](https://uapaaa.org/workdetail.php?work_id=39) and [Sheltech Shreya, Sector 6, handover](https://www.sheltech-bd.com/newsletter/March_2025.pdf#page=7). Commercial, utility and office labels do not imply a street shop. Only explicitly mapped retail has shopfront glazing, and only on a clear frontage facing an actual mapped road. No fabricated signage or projecting awnings.
- `owner-reference`: Frozen allowlist requires both exact mapped footprint ID and matching name; no guessed vicinity joins or matching nearby parcels by style. Materials and scale are simplified, not surveyed.
- `reference-point`: A named location can be real even if its building outline is not matched. Do not style an adjacent building simply to give a pin something to sit on.

## Specific references retained

| Known place | Evidence | What the model may use |
|---|---|---|
| Sheltech Rosaleen, Sector 4, `w1040430990` | The [developer’s project record](https://www.sheltech-bd.com/project/sheltech-rosaleen) gives Plot 09 Shayesta Khan Avenue, G+13, residential use and [2024 handover](https://sheltech-bd.com/media-center/handover-ceremony-of-sheltech-rosaleen). The matched named OSM footprint also has 14 levels. | A distinct early high-rise residential precedent with 14 floors; approximate nominal elevation, not exact deck position, roof garden or equipment. |
| BGMEA Complex, Sector 17, `w875683199` | The [owner’s 2020 report, PDF p.25](https://download.bgmea.com.bd/BGMEA%20Sustainability%20Report%202020.pdf#page=25) identifies a 13-storey twin-tower development and shows its glass and concrete. The [owner’s address](https://bgmea.com.bd/page/ContactUs) confirms the location. The [owner’s later note](https://www.bgmea.com.bd/page/BGMEA_Complex_wins_ESSAB_Safety_Excellence_Award_2024_for_fire_safety_standards) confirms a rooftop pool, not its dimensions or position. | Keep the known floor count in the source reference and a restrained glass/concrete blockout. The mapped outline does not show which parts rise to 13 storeys, so do not apply that height to the entire footprint or guess a twin extrusion or pool. |
| Zam Zam Tower, Sector 13, `n8860021394` | The [operator](https://rafyhossain.com/ventures/zamzam-tower) describes ground and floors 1–13, an open-air roof and three basements; the headline 17 does not mean 17 above ground. The archive point has no independently matched building outline. | Keep the correct landmark identity. No arbitrary building geometry, no borrowed roof/play-area depiction. |
| RAJUK Sector 18 apartment precinct | [RAJUK's Block A layout and floor plans](https://rajuk.gov.bd/pages/static-pages/6922de63933eb65569e1a4fe) describe one specific housing project. | Reference for separately matching the mapped blocks to the drawings; not a general template for every sector or every large footprint. |

## Height and geometry contracts

`architectureProfile(building,{area,roadClass,roadDistance})` exposes confidence, tagged use, optional owner reference and preferred height provenance. A source height and level count that disagree by an implausible floor height are both retained in the source, but the model can step down to a level-derived height. Example: the source lists 260 m for the eight-level `w444145118`; the model uses 24.8 m (8 × 3.1 m), not an assertion that the correct tag was definitely 26 m. Neither source tags nor nominal heights are a survey.

`emitDetail('uttara-facade',…)` is deterministic; it only draws approved street parts on an actual mapped footprint edge. A projecting veranda requires outward clearance from the renderer. `emitDetail('uttara-roof',…)` deliberately emits **nothing** on this release. The renderer stays responsible for the base roof mesh, road grade and collision. Do not convert the absence of observed equipment into a statement that a real roof is empty.

`node tools/check-architecture.mjs` checks every mapped footprint and aggregates QA coverage by 256 m cell. Ambiguous use, bad IDs, name-only matches, false frontage, misplaced roof equipment and implausible height tags are explicit negative controls. That is a code + evidence coverage check, **not a block-by-block photographic survey**. Exact façade resemblance would require matched site references or field measurements on a subsequent pass.

All assets still use the same original three PixPal maps. No reference photos are used as textures or embedded.
