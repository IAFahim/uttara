# Uttara #84: test-only Road 10 browser pilot

This test does **not** install the kit, modify site assets, update the ledger, deploy anything, or verify city-wide stability. Road 10 way `904367954` is the owner's requested spot in the wider map area, near Mirpur DOHS, not an Uttara Model Town sector.

The dedicated Linux job checks out the existing V3 study's public baseline at `c0b8c1097c548704ac3cfc1333cf5331a578364b`. The overlay contains only the three exact V3 scene assets: renderer, lot kit, and plot data. It applies to a temporary snapshot. Staging verifies the 155 original Git blobs, makes an independent copy of the one original that can change, limits git apply to those three paths, then verifies the 154 unchanged blobs and all three exact V3 SHA-256 pins. Other source files are linked read-only by the harness or copied when necessary. The temporary site is not used by Pages.

## Commands

Run in an isolated workspace with a matching preinstalled Chrome and ChromeDriver milestone/build, normal browser sandbox and ANGLE WebGL/stencil support. No browser or Python packages are installed by the proof. Disabling sandbox or retrying other browsers is not an accepted replacement.

    python3 tests/kit-browser/run.py --baseline /path/to/pinned/checkout --preflight
    python3 tests/kit-browser/run.py --baseline /path/to/pinned/checkout --artifacts /path/to/new/output

The browser test starts a fixture-only loopback server. It renders with the actual V3 WebGL module at 864×486 DPR 1, opt-in off and on. The target must select distinct exact source and kit rings. It verifies expected cameras, a nonempty draw, no WebGL error, rendered changes with kit on, five exact matching-pose pairs in both framebuffer bytes and composed PNGs, four distinct composed snapshots across the kit street and three orbit distances, and an actual browser control in which disabled WebGL is rejected. Any missing WebGL, mismatched browser binary, failed frame, or missing result fails the required job. The expected negative run is not a substitute for the positive test.

Synthetic pointer events exercise the exact street camera, not real pointer capture behavior. The orbit distances are 39→37→34→37→39→39 m. The snapshots don't prove animation continuity between samples, wide-range LOD, recognition, frame-time targets, or eight-location coverage. No previous native EGL frame is reused as a browser artifact. Only PNGs, receipts, and driver logs are retained; not browser profiles.
