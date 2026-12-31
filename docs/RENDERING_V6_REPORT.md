# VelocityX — Advanced Photorealistic Rendering Engine Report (v6.0.0)

**Developer:** Ayush Bhushan (`Codewizard1312`)  
**Production URL:** https://velocityx-beta.vercel.app  
**Repository:** https://github.com/Codewizard1312/VelocityX  

## 1. Twelve Implemented Rendering Techniques (Verified Status)

| # | Technique | Real Implementation | File(s) |
| --- | --- | --- | --- |
| 1 | **Procedural Noise** | Deterministic 2D Perlin gradient, fBM, Voronoi/Worley, and domain-warped fBM baked once into cached textures (metallic flake normal map, radial-faded puddle wetness mask, 2×2 twill carbon weave, road wear/crack overlay) | `src/rendering/core/noise.ts` |
| 2 | **Normal Maps** | 6 real Poly Haven CC0 scanned tangent-space normal maps (roads, concrete, rock, grass, sand) + procedural metallic paint flake & carbon weave normal maps | `src/rendering/trackBuilder.ts`, `src/rendering/vehicleAssetLoader.ts`, `src/rendering/core/noise.ts` |
| 3 | **Roughness Maps** | Real Poly Haven CC0 roughness maps + physically plausible PBR roughness ranges + dynamic rain wetting/drying transition (`0.86 → 0.28` + clearcoat sheen) | `src/rendering/materials/surfaceMaterials.ts`, `src/rendering/weather/wetnessAndPuddles.ts` |
| 4 | **Ambient Occlusion** | Under-car soft contact shadows + optional Babylon `SSAO2RenderingPipeline` on `HIGH`/`ULTRA` (safely guarded for unsupported backends) | `src/rendering/postprocessing/renderPipeline.ts`, `src/rendering/shadows/contactShadows.ts` |
| 5 | **HDRI Sky & IBL** | 4 real Poly Haven CC0 1K `.hdr` environments (`studio_small_09`, `daylight`, `sunset`, `night`) via Babylon `HDRCubeTexture` | `src/rendering/environmentIBL.ts` |
| 6 | **Soft Shadows** | Weather-responsive PCF/blur directional shadow generator with tuned bias/normalBias + soft tyre/underbody contact shadow | `src/rendering/shadows/contactShadows.ts` |
| 7 | **Planar Reflections** | Shared reduced-resolution `PlanarReflectionSystem` (`MirrorTexture` + adaptive blur + limited render list) on showroom floor | `src/rendering/reflections/planarReflections.ts`, `src/engine/showroomController.ts` |
| 8 | **Subsurface Scattering** | Lightweight Babylon PBR translucency (`subSurface.isTranslucencyEnabled`) on pine/palm foliage and tail-light lenses only (not opaque paint/asphalt) | `src/rendering/materials/surfaceMaterials.ts`, `src/rendering/trackBuilder.ts`, `src/rendering/vehicleAssetLoader.ts` |
| 9 | **Advanced Particle System** | Wind-influenced elongated rain streaks (tunnel-suppressed), 4 independent per-wheel water splash emitters (speed/wetness/slip/steering driven), dry smoke vs wet mist, exhaust/nitro bursts, collision sparks | `src/rendering/particles/raceParticles.ts`, `src/rendering/weather/wetnessAndPuddles.ts` |
| 10 | **Volumetric Lighting** | Localized Fresnel-softened additive cones for headlights through rain/fog, urban streetlights, and showroom skylight shafts + smooth weather/tunnel `applyFogController` | `src/rendering/lighting/volumetricLighting.ts` |
| 11 | **Motion Blur** | Real Babylon `MotionBlurPostProcess` driven by speed ramp (`0–40` off, `40–100` subtle, `100–180` moderate, `180–260+` cinematic + nitro boost), honoring `reducedMotion` and keeping React HUD razor-sharp | `src/rendering/postprocessing/renderPipeline.ts` |
| 12 | **Cinematic Colour Grading** | Single-pass ACES Filmic tone mapping + 4 distinct `ColorCurves` profiles (`studio`, `neon`, `alpine`, `sunset`) + controlled bloom | `src/rendering/postprocessing/renderPipeline.ts` |

## 2. Additional Systems Added
- **Developer Graphics Diagnostic Mode (`F3`):** Live per-channel inspection overrides (`final`, `albedo`, `normal`, `roughness`, `metallic`, `ao`, `wetness`, `depth`) + live metrics bar (FPS, frame time, active meshes, triangles, wetness %, particle count).
- **Professional Cinematic Pause & Resume Menu:** Blurred live frame, real-time race snapshot (`SPEED`, `POS`, `LAP`, `WET%`, live weather label), tabbed `RACE MENU` / `GFX & DEBUG`, and smooth **3-2-1 resume countdown**.
- **Individual Graphics Controls** in Settings persisted via IndexedDB (`colorGradingProfile`, `motionBlurQuality`, `ambientOcclusion`, `volumetricLighting`, `proceduralNoise`, `subsurfaceScattering`, `adaptiveResolution`, `devDebugView`, `showDevDiagnostics`).

## 3. Verified Screenshots (Playwright Chromium WebGL 2)
- `docs/screenshots/v6-menu-studio.png` — Showroom with `studio` grading, metallic flake paint, volumetric skylight shafts & `MirrorTexture` floor reflection
- `docs/screenshots/v6-himalaya-alpine.png` — Alpine/Himalaya rain, scanned PBR asphalt, radial-faded puddle mask, rain streaks & `alpine` grading
- `docs/screenshots/v6-debug-normal.png` — Live `NORMAL` diagnostic debug view
- `docs/screenshots/v6-debug-wetness.png` — Live `WETNESS` diagnostic debug view (`85%`)
- `docs/screenshots/v6-pause-menu.png` — Cinematic Pause & Resume menu (`RAIN`, `WET 85%`)

## 4. Test & Build Results
- `npm run typecheck`: **0 errors**
- `npm run lint`: **0 errors** (4 pre-existing `exhaustive-deps` warnings)
- `npm run test`: **20/20 passed** (`velocityx.test.ts` 16 + `rendering.test.ts` 4)
- `npm run build`: **Succeeded** (`index` 191.05 kB gzip, `babylon` 1,137.09 kB gzip, `rapier` lazy chunk)
- Playwright live checks: **0 console errors, 0 page errors**

## 5. Honest Remaining Limitations
- **Real 3D Vehicle Assets:** 1 of 15 catalog cars (*Velocity HyperX*) uses a real downloaded GLB model (Khronos `CarConcept.glb`, CC BY 4.0, keeping its original rear `KHRONOS` plate). The other 14 cars and AI opponents still use procedural fallback meshes. We did **not** bundle copyrighted BMW/Nissan/Ferrari/Lamborghini/Ford/Chevrolet/Audi/SRT models.
- **Audio:** Remains procedural Web Audio API synthesis (0 recorded engine/ambient audio files bundled).
- **Environment Props:** Road and terrain surfaces use scanned Poly Haven CC0 PBR maps, while roadside buildings, alpine trees, and props remain primarily procedural.
- **Global Leaderboard:** Supabase 7-table schema is ready in `supabase/migrations/001_velocityx_leaderboard.sql`, pending an available free-tier project slot (existing org has 2/2 active projects).
- **Software Rendering FPS:** Headless Chromium SwiftShader reads `0 FPS` during countdown; this is software rasterization and does **not** represent real GPU/iGPU frame rates. Hardware Intel i5 11th Gen testing requires a physical browser.
