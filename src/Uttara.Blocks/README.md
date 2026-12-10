# Uttara.Blocks

A package-free netstandard2.1 topology and edit model. It does not import roads, derive quads, render, assign architecture, or know about Unity or the site.

- A map importer passes projected X/Z coordinates in integer centimetres within ±100,000,000, with positive stable local vertex and lot IDs independent of enumeration order. Keep original source identities in the importer/fixture rather than truncating e.g. OSM's larger IDs. Exactly equal coordinate pairs must reuse one vertex ID; never snap near coordinates. The topology rejects any positive-area overlap before a board can be created, including between protected and ordinary lots.
- Each lot has four known, distinct vertices ordered counterclockwise (X east, Z north). Edge i goes from corner i to (i+1) % 4. An adjacency requires the same two vertex IDs in opposite order. Boundary-only contact is legal, but corners and partial sides do not form adjacency. An x-sorted bounding-box sweep stops at disjoint x bounds and tests remaining x/z overlaps by exact long-integer separating axes for convex quads. Construction uses O(n log n + k) time and O(n) scratch, where k is the number of overlapping x intervals scanned; k can be quadratic for pathological layouts.
- The importer decides road, water and metro exclusions, including conservative corridor buffers if applicable. Any exclusion prohibits occupancy, including a seed. Do not use a label or nominal height to override a protected lot.
- A block is (lotId, level, kind). Level 0 is ground; the supported range is 0–127. Kind is a nonnegative caller-owned classification. Quads and kinds are not metric floor heights or rendered forms.

PlaceGround adds at level 0; GrowSide adds through the selected shared edge at the source level; Stack adds above the selected block. Existing occupied destinations are not overwritten. Use EditResult.Code and Exclusion for explicit feedback. Carve removes one block only when every remaining component still connects to occupied ground along top/bottom or same-level shared lot edges. This permits a supported span and blocks a detached one without cascading deletion. Connectivity is a topology rule, not a structural simulation or building-safety assessment.

A valid seed is accepted unchanged. An invalid, duplicate, excluded or unsupported seed is rejected, not migrated. Each successful edit is one Undo/Redo entry. A failed edit or empty history command changes neither occupancy nor history. Only a new successful edit discards redo. Snapshot() returns an independent array sorted by lot ID and then level. Topology reads are immutable; perform calls on a given mutable Board sequentially.

    dotnet build src/Uttara.Blocks -c Release -f netstandard2.1
    dotnet run --project tests/Uttara.Blocks.Tests -c Release
