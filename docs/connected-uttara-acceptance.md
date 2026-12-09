# Connected Uttara map and brushes

- Production map, not a separate demo: the owner-selected street and at least one entire verified real-lot block render through the existing app while preserving roads, rail, lakes, stable landmark identifiers, and existing names.
- Tool choice, not randomness, decides what a click or drag does: road, residence, shop, mall, park, or clear. These produce distinguishable edits; a mall requires a fitting plot. Building pieces use stable adjacency and local orientation. Clear makes deliberate space, not an unexplained missing building.
- Existing sourced map stays read-only; local draft overlay with undo/redo, reset and persist/reopen. Label edited or estimated geometry. Read-only overview and street views plus an edit view with shared location, touch and keyboard controls.
- Failing-first controls: a planted building-and-road intersection must fail the geometry gate. Route the selected shop brush to a different type and confirm the browser test fails before accepting the real behavior.
- Record before/after screenshots at the exact owner witness and the selected block; add label-hidden comparison and held-out source-visible features, without claiming unseen faces match. Preserve the existing visual gates.
- Measure startup separately from moving camera p50/p95 and worst frame pace. Record render resolution, draw calls and case on the same route before/after. Do not trade correctness for a hiding/LOD trick. Do not merge a partial win as complete city coverage.
- No Townscaper code or game assets copied. No changes to Pages settings.
