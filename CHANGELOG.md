# Changelog

## v7.1.0 — 2026-12-31
### Artist-Authored CC BY 4.0 GLB Upgrade — Vanguard GTR
- Replaced **only** `vanguard-gtr` with the real artist-authored **BMW M4 Competition M Package** GLB (`22,739,084 bytes`, **206,593 triangles**, 30 meshes, 28 PBR materials, 12 embedded textures, **CC BY 4.0** by SRT Performance™ via Sketchfab `oyM8P` / `coopercodes/bmwGLB`). Zero `build_vehicle_glbs.py` / primitive geometry used for `vanguard-gtr`.
- Removed obsolete parametric `public/assets/vehicles/vanguard-gtr/lod1.glb`.
- Wired real material slots (`Meshesbody151Mtl`, `Meshesm8rim*`, `Caliper1Mtl`, `Mesheswindows1Mtl`, `Meshesheadlight*`, `Meshesredlight*` / `Meshestail*`), auto X/Z orientation handling, and `loadToken` async guard in `ShowroomController` to prevent empty turntable races.
- Added full CC BY 4.0 attribution in `ASSET_CREDITS.md`, `public/assets/manifests/asset-licenses.json`, and `docs/ASSET_INVENTORY.md`.
- Polished Showroom key light (`1.75`) and started volumetric headlight cones disabled during dry daylight countdowns.
- Captured real before/after proof screenshots: `v7-garage-vanguard-gtr.png` (before) → `v8-vanguard-front34.png`, `v8-vanguard-wheel.png`, `v8-vanguard-race.png` (after).

## v7.0.0 — 2026-12-31
### GLB Fleet, Real Recorded Audio, Extended Tracks & Zero-Warning Lint
- Authored **24 distinct multi-part smooth-shaded GLB vehicles + 24 LOD1 opponent variants (48 `.glb` files)** via `tools/build_vehicle_glbs.py` v2 (flush curved glass carved from body shell, outward-normal winding, recessed wheel arches, separate tire/rim/disc/caliper nodes). Preserved Khronos `CarConcept.glb` (CC BY 4.0) for flagship `velocity-hyperx`.
- Added **10 Featured Identities** (`Vanguard GTR`, `Raijin R34`, `Kitsune Z35`, `Aether LM`, `Tempest ZR`, `Dominion GT`, `Veleno SV`, `Rosso TR`, `Venom GTS`, `Falcon WRC`) while preserving all 15 legacy catalog cars, unlocks, and IndexedDB saves (**25 total vehicles**).
- Wired AI opponents to load real **`LOD1` GLB models** (`fallbackCount: 0` verified in Playwright).
- Downloaded & integrated **4 real Wikimedia Commons `OggS`/`Opus` audio recordings** (`rain_loop.ogg`, `rain_thunder.ogg`, `sport_exhaust.opus`, `roadster_exhaust.opus`) decoded cleanly in Chromium Web Audio API with tunnel acoustics and synth fallback.
- Expanded **Alpine Storm** (`himalayan-drift`) to **8,191 m (`8.19 km`)** and **Neon Heights** (`tokyo-neon`) to **~6.5 km** while preserving legacy route/ghost IDs and tightening scenery/fog bounds.
- Fixed all **4 React hook `exhaustive-deps` warnings** cleanly via refs (**0 errors, 0 warnings**!).
- Added versioned single-player **`raceSnapshot.ts`**, hardened **`globalLeaderboard.ts`** (`LOCAL ONLY` label + opt-in dedup queue), and upgraded **`PerfMonitor`** (`warmingUp`, `p95`/`p99`, slow frames, one-click JSON export).
- Added `tests/v7_systems.test.ts` (**27/27 unit tests passed**), `docs/ASSET_INVENTORY.md`, and real gameplay clip `docs/media/v7-gameplay-demo.webm`.

## v6.0.0 — 2026-12-31
### Advanced Photorealistic Rendering Engine (12 Techniques)
- Added modular rendering architecture under `src/rendering/{core,materials,lighting,shadows,reflections,weather,particles,postprocessing,optimization}/`.
- **Procedural Noise (`core/noise.ts`):** Perlin gradient, fBM, Worley/Voronoi & domain-warped fBM texture bakers (metallic flake normal, radial-faded puddle mask, carbon weave normal, road wear overlay).
- **Surface Materials (`materials/surfaceMaterials.ts`):** Physically based roughness ranges, automotive paint clear-coat/flake tuning, dynamic wet-road shading, and lightweight **subsurface translucency** for foliage & tail-light lenses.
- **Volumetric Lighting (`lighting/volumetricLighting.ts`):** Localized additive light cones for headlights in rain/fog, urban streetlights, and showroom skylight shafts + smooth weather/tunnel fog controller.
- **Soft Shadows (`shadows/contactShadows.ts`):** Weather-responsive PCF/blur directional shadows with tuned bias/normalBias.
- **Planar Reflections (`reflections/planarReflections.ts`):** Shared reduced-resolution `MirrorTexture` manager.
- **Dynamic Weather & Splash (`weather/wetnessAndPuddles.ts`):** `WetnessController` (gradual wetting & differential drying), domain-warped radial-faded `PuddleSystem`, and 4-wheel independent `WaterSplashSystem`.
- **Upgraded Particles (`particles/raceParticles.ts`):** Wind-influenced rain streaks (automatically suppressed inside tunnels) and exhaust/nitro bursts.
- **Unified Post-Processing (`postprocessing/renderPipeline.ts`):** Single-pass ACES Filmic tone mapping, 4 colour grading profiles (`studio`, `neon`, `alpine`, `sunset`), controlled bloom, optional `SSAO2RenderingPipeline`, and speed-dependent `MotionBlurPostProcess` (HUD stays sharp).
- **Developer Graphics Diagnostics (`optimization/debugInspector.ts`):** `F3` live debug channel overrides (`final`, `albedo`, `normal`, `roughness`, `metallic`, `ao`, `wetness`, `depth`).
- **Professional Pause & Resume Menu (`RaceView.tsx`):** Live telemetry bar (`SPEED`, `POS`, `LAP`, `WET%`, live weather label), `RACE MENU` / `GFX & DEBUG` tabs, and smooth **3-2-1 resume countdown**.
- Added individual V6 graphics controls in Settings persisted to IndexedDB + unit tests in `tests/rendering.test.ts` (**20/20 passed**).
- Added [`docs/RENDERING_V6_REPORT.md`](./docs/RENDERING_V6_REPORT.md) and verified Playwright screenshots (`v6-menu-studio.png`, `v6-himalaya-alpine.png`, `v6-debug-normal.png`, `v6-debug-wetness.png`, `v6-pause-menu.png`).

## v5.0.0 — 2026-12-31
### Real Asset Integration & Showroom Overhaul
- Installed `@babylonjs/loaders@7.54.3` matching `@babylonjs/core@7.54.3` and built async glTF/GLB vehicle loader (`src/rendering/vehicleAssetLoader.ts`) with live PBR paint/accent/caliper/rim customization, animated wheel steering & spinning, brake/headlight emissives, and nitro exhaust flames.
- Integrated **Khronos `CarConcept.glb`** (CC BY 4.0, `11.2 MB`) as the real 3D flagship **Velocity HyperX** in both the Showroom Garage and live races (proper `+Z` forward orientation, grounded at `y=0`, zero wheel-arch clipping, visible interior seats, wipers, drilled brake discs & red calipers).
- Replaced procedural cube reflections with **4 real Poly Haven CC0 1K HDRIs** (`studio_small_09_1k.hdr`, `daylight_1k.hdr`, `sunset_1k.hdr`, `night_1k.hdr`) via `HDRCubeTexture` in `src/rendering/environmentIBL.ts`.
- Integrated **6 real Poly Haven CC0 scanned PBR texture sets (18 × 1K JPEG maps)**: `asphalt_pit_lane`, `asphalt_02`, `concrete_floor_worn_001`, `rock_face_03`, `aerial_grass_rock`, and `sand_02` across tracks and showroom floor.
- Rebuilt **Showroom Studio** (`src/engine/showroomController.ts`) with dark charcoal curved cyclorama, 3 glowing overhead rectangular softboxes, vertical cyan accent strips, ACES tone mapping + subtle bloom, real **Babylon `MirrorTexture`** polished concrete floor, and 4 camera presets (`3/4 Front`, `Rear`, `Side`, `Wheel & Brake`).
- Redesigned **Main Menu** (`src/screens/MainMenuScreen.tsx`) into an unobstructed cinematic showcase leaving ~75% of the screen open around the real supercar.
- Updated flagship Velocity HyperX defaults to metallic electric blue (`#0e4fd8`), stealth carbon accent (`#111827`), and brushed alloy silver rims (`#cfd8e3`); brightened procedural fallback rims (`#cbd5e1`) with wider clearance.
- Added `public/assets/manifests/asset-licenses.json` and full CC BY 4.0 / CC0 attribution in `ASSET_CREDITS.md`.
- Captured verified Playwright WebGL 2 screenshots: `v5-final-menu.png`, `v5-final-himalaya-day.png`, `v5-02-garage-front34.png`, `v5-03-garage-rear34.png`, `v5-04-wheel-brake-closeup.png`.

### Honest Remaining Limitations
- Only the flagship **Velocity HyperX** currently uses a real GLB model; the other 14 selectable cars and AI opponents still use procedural fallback meshes.
- Audio remains procedural Web Audio API synthesis (0 recorded engine/ambient audio files bundled).
- Roadside buildings and alpine trees in tracks remain largely procedural.
- Global Supabase leaderboard schema is ready in `supabase/migrations/001_velocityx_leaderboard.sql`, pending an available free-tier project slot (existing org has 2/2 active projects).

## v2.0.0 — 2026-12-30
### Added
- Procedural atmospheric **sky dome** with horizon gradient, sun/moon glow, stars, and layered clouds (`src/rendering/environmentIBL.ts`).
- Procedural **IBL CubeTexture environment reflections** for metallic clear-coat hypercars and garage showroom.
- **ACES Filmic tone mapping** and refined color grading / vignette / bloom.
- Under-car **soft contact shadows**, aerodynamic side mirrors, side intakes, and front canards on all 15 vehicles.
- **Collision spark burst particles** and **in-game PerfMonitor** (`window.__VELOCITYX_METRICS__` tracking avg/median/1%-low FPS, frame time, physics time, meshes, triangles, memory, load duration).
- Modular **Rapier 3D compatibility adapter** (`@dimforge/rapier3d-compat`) synced at 60 Hz with pure-TS fallback (`src/physics/rapierAdapter.ts`).
- **Offline Python Neural Policy Trainer** (`ml/train_policy.py`) using OpenAI Evolution Strategies (486,504 env steps, 100% held-out completion, `17.14 µs` inference latency) + browser inference module (`src/machine-learning/neuralPolicy.ts`).
- Ready-to-apply **Supabase 7-table global leaderboard schema** with RLS (`supabase/migrations/001_velocityx_leaderboard.sql`) and optional client (`src/storage/globalLeaderboard.ts`).
- **Playwright E2E test & screenshot suite** (`tests/e2e/velocityx.spec.ts`) capturing real rendered screenshots in `docs/screenshots/`.
- Complete V2.0 engineering docs and Vercel production deployment integration.

## v1.0.0 — 2026-12-30
- Initial playable release: Babylon.js WebGPU/WebGL2, 15 fictional cars (D/C/B/A/S), 6 spline circuits, 9 game modes, screenshot-faithful HUD, TouchDrive, mobile controls, Gamepad API, Web Audio synth, IndexedDB persistence, Garage showroom, telemetry & replay.
