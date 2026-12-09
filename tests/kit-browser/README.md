# Uttara #84: test-only Road 10 and Road 6 browser pilots

This test does **not** install the kit, modify site assets, update the ledger, deploy anything, or verify city-wide stability. Road 10 way `904367954` is the owner's requested spot in the wider map area, near Mirpur DOHS, not an Uttara Model Town sector.

Each dedicated Linux job checks out the existing V3 study's public baseline at `c0b8c1097c548704ac3cfc1333cf5331a578364b`. Each overlay contains only three exact, scene-specific test assets: renderer, lot kit, and plot data. It applies to a temporary snapshot. Staging verifies the 155 original Git blobs, makes an independent copy of the one original that can change, limits git apply to those three paths, then verifies the 154 unchanged blobs and all three exact SHA-256 pins for that scene. Other source files are linked read-only by the harness or copied when necessary. The temporary site is not used by Pages.

The matrix keeps the prior Road 10 pilot and adds a frontage view and an approach view of Road 6 in actual Uttara Model Town Sector 3. The Road 6 preview is for way `w351315313`. It constrains both the source and selected rings to the original outline, preserves the 9.3 m wall-height input (a type estimate) and compares unchanged draw count and non-target procedural descriptors. The kit adds a guessed façade, gates, windows and a parapet; the outermost kit details are not a claim that every vertex is inside the ring. The plot estimate does not replace the mapped footprint. No photograph establishes that this is the real façade. The temporary overlay is not a source-backed façade or a change to the source ledger.

## Commands

Run in an isolated workspace with a matching preinstalled Chrome and ChromeDriver milestone/build, normal browser sandbox and ANGLE WebGL/stencil support. No browser or Python packages are installed by the proof. Disabling sandbox or retrying other browsers is not an accepted replacement.

    python3 tests/kit-browser/run.py --baseline /path/to/pinned/checkout --preflight
    python3 tests/kit-browser/run.py --baseline /path/to/pinned/checkout --scene sector3-front --artifacts /path/to/new/output

The browser test starts a fixture-only loopback server. It renders with the actual V3 WebGL module at 864×486 DPR 1, opt-in off and on. Road 10 must select distinct exact source and kit rings. In the two Sector 3 lanes, both renders must select the same pinned source ring and estimated height. It verifies expected cameras, a nonempty draw, no WebGL error, rendered changes with kit on, five exact matching-pose pairs in both framebuffer bytes and composed PNGs, four distinct composed snapshots across the kit street and three orbit distances, and an actual browser control in which disabled WebGL is rejected. Any missing WebGL, mismatched browser binary, failed frame, or missing result fails the required job. The expected negative run is not a substitute for the positive test.

Synthetic pointer events exercise the exact street camera, not real pointer capture behavior. The orbit distances are 39→37→34→37→39→39 m. The snapshots don't prove animation continuity between samples, wide-range LOD, recognition, frame-time targets, or eight-location coverage. No previous native EGL frame is reused as a browser artifact. Only PNGs, receipts, and driver logs are retained; not browser profiles.
