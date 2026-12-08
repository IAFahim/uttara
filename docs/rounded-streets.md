# Rounded streets without invented intersections

The 3D ground-road surface follows the archived OpenStreetMap ways. Gentle bends use a short quadratic curve bounded to 0.40 m from the original corner. Endpoints, map/picking coordinates, segment identities and the routing graph are untouched. Hairpins, very short spans, bridges, tunnels and grade transitions retain their original paths.

Corners are infilled only where the same OSM node occurs at identical endpoints of compatible streets. Half of each infill belongs to each adjacent road, so changing a road to mud changes its own half. Where there is no room, the renderer omits the infill. It checks the real road triangles, other infill, water envelopes and building envelopes before accepting it. This is plausible pavement, not a surveyed curb or traffic rule.

In the checked source extract none of the 3,572 mapped ways carries a roundabout junction tag. The two ways named Airport Circle retain their geometry and name without inventing an island or right of way. Absence of a tag in this snapshot is not evidence of absence in Uttara.

Run `node tests/road-junctions.mjs` for winding, grade, source identity, override-independent geometry and 1,000 deterministic paths. Run `python tests/road-junction-area.py` with the pinned geodata dependencies for an independent GEOS test against every ground road triangle. In V2 geography: 2,121 road pieces acquire softened bends. The 8,024 boundary half-fillets have no area overlap over 0.0000001 m² with any of 73,102 road triangles or with one another. The result still uses only the original three palette textures.
