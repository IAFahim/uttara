# Road 10 modular-building pilot

Evidence for [issue #84](https://github.com/IAFahim/uttara/issues/84). Same Street-mode camera at the owner's Road 10 spot near Mirpur DOHS, in the wider map study area rather than an Uttara Model Town sector: source building `w904367954` (1284); road segment `w441943620:3639344628:4396310084`.

![Before: existing street with undecorated buildings reaching asphalt](before-live-baseline.png)

![After: the same camera and pavement with set-back lot-based modular façades](after-kit-pilot.png)

Original baseline `c0b8c1097c548704ac3cfc1333cf5331a578364b`. After: an opt-in, 14-lot experiment. Road, camera uniforms, and the three palette textures matched the baseline across five paired views. Offscreen GLES2 draw-call replay on native EGL, 864 × 486, same 480 m scene crop; approximate sky composite. No browser capture or motion test. Estimated lots and façades, not surveyed parcels or verified likenesses. This branch changes no runtime or deployed asset.

| Image | SHA-256 |
|---|---|
| Before | `b25df49d153f28b69a4935602383e5a9cd0872df9ed86972440be6a80d9abe8f` |
| After | `d211f86d9afa992d2f2751e4ca23c703c0403405a62eb5d59633ae51488345d5` |

Prepared with ChatGPT Dot
