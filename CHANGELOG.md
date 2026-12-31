# Changelog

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
