# Uttara modular detail kit

The road graph, footprints, and mapped point features own **placement**. This kit owns only their optional near-view, procedural appearance. Façades, kerb dimensions, street-furniture dimensions and vegetation are representative unless the caller supplies a measured value. The source data do not prove a particular wall colour, number of windows or shop sign. No added image textures, road centrelines, buildings or fictional POIs.

`emitDetail(kind, spec, emitBox)` emits a bounded sequence of boxes with unique stable part IDs, world-space centre `x,y,z`, positive `w,h,d`, `yaw` in radians, and semantic `swatch`. Coordinates are metres: +x east, +z north, y up. Origin and rotation are applied once. Local x is along a linear component; local +z points out from a façade or towards the roadway for a lamp/sign. Supply an identity unique to the actual placement (e.g. OSM type/id plus edge index). Sorting by ID makes it straightforward to diff regenerated parts; geometry does not depend on invocation order, clocks, or ambient random state.

| kind | anchor and geometry | evidence boundary |
|---|---|---|
| facade | midpoint of a straight footprint edge at base elevation; `width` edge length and `height` actual extrusion are required. `levels` optional. `variant: 'retail'` gives glazed shopfront, `'glass'` adds a curtain-wall rhythm; otherwise simple flat bays, sunshades and a roof-edge parapet. | Use only on eligible straight edges, with outward normal and sufficient clearance. Never put an independent rectangular building atop the mapped footprint. High rows are a limited representative selection, not surveyed floors. Projecting shop awning requires caller-supplied outward `clearance` in metres. |
| curb | midpoint of a known curb segment; mandatory `length`, optional `width` | Zero generated curbs where none are provided. |
| median | midpoint, mandatory `length`, optional `width`; raised island, optional `planted` bed | Do not infer a median from a road name, class, or lane count. |
| railing | midpoint, `length`, optional `height`; repeated posts, top and mid rail | For a tagged barrier/railing or explicit authored edge. Not a canal boundary claim. |
| lamp | surveyed point or a user-placed item; optional `height` | Uses one actual emissive swatch on the lens; never imply that an untagged placement was surveyed. |
| tree | mapped point, optional `height,width`; stable silhouettes | Placed only when map or editor provides one. |
| bus-stop | mapped point; optional `shelter`, `width,depth` | Marker only by default. Do not invent a shelter for every bus stop. |

Detail level `lod: 0|1|2` controls detail and requires no texture variant. Do not expand every block to maximum detail simultaneously. A façade accepts an edge 2–140 m long and a building 2–240 m tall. It emits no more than 78 parts, even with extreme input storey counts. Linear pieces accept 0.3–256 m segments; cut long authored paths into true source segments upstream. Each descriptor is a bounding box and offers an optional `shape`: box, shaft (low-sided cylinder), or crown (low-poly ellipsoid). A basic client may render box proxies. Batch by shape and swatch. The world mesh and collision remain external; these boxes are cosmetic. `emitDetail()` returns zero for an unsupported or invalid placement. Regression sweep: 12,474 generated cases across all seven kinds, 62,691 finite positive-sized instances with unique per-feature IDs and no duplicate bounds in the same feature. Repeated generations were identical; quarter-turn lamp geometry and unsheltered bus-stop omission were checked separately. Different subparts may intersect intentionally (e.g. a rail through a post) but no coincident same-facing surface is required for signage or panels.

## Three input textures

These are the exact 128×128 RGBA PNGs previously supplied by the owner and used in the private Zamzam model (source revision `41fa91dc6d63d10010d5bf5f08ebdf3ca8294167`). No re-encoding or substitutes. The creator documents [PixPal](https://imphenzia.com/imphenzia-pixpal) as CC0. One shared UV lookup at texel centre, nearest sampling: colour and emission in sRGB; packed attributes are data. The matching reference renderer interprets R as metallic, G as smoothness (roughness = 1−G), and excludes swatches with nonzero B from the static colour search. These are not meant to be tiled high-frequency photographic materials.

| local path | bytes | SHA-256 |
|---|---:|---|
| site/textures/base.png | 31033 | 9e6beb12e22bfe6eb5feb4d7cfe8f70ccbdd2fa9cf591bc2831faa66ca240eca |
| site/textures/emission.png | 9165 | ad1cc9093eb8c4a65cdfa9054e3e854ba3cb0df5dd71fe8a2139536d1f7c4dda |
| site/textures/attributes.png | 734 | 0e0a343e8d40354fcb89f3c46e873cf22366376627b9a61e19c7b5bad1a205fa |
