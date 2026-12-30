# VelocityX V2.0 — Graphics Pipeline

- **Backend Selection:** Attempts `WebGPUEngine` when preset is `ULTRA` and `navigator.gpu` is present; gracefully falls back to `WebGL 2`.
- **PBR & Clear-Coat Materials:** Metallic/roughness car paint with `clearCoat` (`indexOfRefraction: 1.65`), carbon-fiber weave texture, tinted glass canopy, disc brakes, calipers.
- **Procedural IBL & Sky Dome:** Dynamic canvas gradient sky dome with stars (night), sun/moon halo, and layered clouds paired with a 6-face procedural `CubeTexture` reflection map (`scene.environmentTexture`).
- **Shadows & Grounding:** Soft radial contact shadows beneath every vehicle plus optional `ShadowGenerator` (`512`–`2048` px, blur exponential on `HIGH`/`ULTRA`).
- **Post-Processing:** `DefaultRenderingPipeline` with FXAA, Bloom (threshold `0.62` night / `0.82` day), **ACES Filmic tone mapping**, contrast grading (`1.14`), and subtle vignette.
- **Particles & FX:** Drift tyre smoke, rain/snow/dust weather emitter, collision sparks, exhaust nitro flames, Hyper Shockwave aura torus, speed lines, and dynamic FOV.