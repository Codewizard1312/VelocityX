# VelocityX 7.0 — Complete GLB Fleet & Hybrid Recorded Audio

[![Play Live on Vercel](https://img.shields.io/badge/PLAY%20LIVE%20NOW-velocityx--beta.vercel.app-00e5ff?style=for-the-badge&logo=vercel&logoColor=white)](https://velocityx-beta.vercel.app)
[![GitHub Release](https://img.shields.io/badge/Release-v7.0.0-ff2e93?style=for-the-badge&logo=github)](https://github.com/Codewizard1312/VelocityX/releases/tag/v7.0.0)

### 🎮 Live Game Link: **[https://velocityx-beta.vercel.app](https://velocityx-beta.vercel.app)**


> **An original, open-source 3D browser street racing game built with Babylon.js (WebGPU / WebGL 2), React, TypeScript, and Vite.**  
> **Lead Developer & Creator:** [Ayush Bhushan](https://github.com/Codewizard1312) (B.Tech CSE — AI & ML)

![VelocityX Banner](https://img.shields.io/badge/VelocityX-Ultimate%20Street%20Racing-00e5ff?style=for-the-badge&logo=webgl)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square)
![Babylon.js](https://img.shields.io/badge/Babylon.js-7.54-bb464b?style=flat-square)
![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-00e676?style=flat-square)

---

## Overview

**VelocityX** delivers real-time 3D arcade street racing directly in any modern browser — no mandatory install, no paid APIs, no ripped commercial assets, and full offline single-player progression saved locally in IndexedDB.

### Key Features

- **Dual Graphics Backend:** Auto-detects **WebGPU** on `ULTRA` preset with seamless fallback to **WebGL 2**.
- **Screenshot-Inspired Racing HUD:**
  - Top-left Pause button, slanted `DIST. XX%` indicator, interactive `TOUCHDRIVE OFF/ON` toggle badge, and slanted perspective real-time track minimap with opponent/security markers.
  - Top-center glowing magenta-bordered **Nitro Bar** with gold-to-pink energy fill, Perfect Nitro sweet-spot zone, and Hyper Shockwave animation.
  - Top-right oversized italic `KM/H` digital speedometer, split red/cyan accented stopwatch timer box, dynamic cyan triple-chevron corner arrow, and sleek `DRIFT XXX meters` pill.
- **15 Original Fictional Vehicles across 5 Classes (D, C, B, A, S):**
  - **Class D (Street):** Vortex S1, Falcon GT, Striker R
  - **Class C (Sport):** Phantom RS, Cyclone X, Venom GT
  - **Class B (Super):** Inferno V8, Tempest R, Spectre XR
  - **Class A (Elite):** Titan V12, Eclipse RS, Thunderbolt X
  - **Class S (Hyper):** Apex One, Nova R, **Velocity HyperX** (unlocked starter flagship with X-blade LED tail lights, LMP dorsal fin, dual high-mount exhausts, carbon aero & rear wing)
- **6 Distinct Environments:**
  1. **Himalayan Drift** (Alpine Coast & Peaks) — overcast cliffs, snow peaks, ocean bay, tunnels, cones/barriers, hovering patrol helicopter & security cruiser
  2. **Tokyo Neon Streets** (Shibuya Overdrive) — night wet reflective expressway & neon towers
  3. **Dubai Desert Rush** (Mirage Skyline) — sunset dunes & supertall glass skyline
  4. **Monaco Coastal Circuit** (Riviera Crown) — Mediterranean harbor chicanes & tunnel
  5. **Singapore Midnight** (Marina Voltage) — thunderstorm illuminated bayfront circuit
  6. **Grand Prix Arena** (Velocity GP Circuit) — championship grandstands & apex curbs
- **9 Playable Game Modes:** Quick Race, Career Mode (9 events / 3 chapters), Time Trial, Drift Challenge, Elimination Race, Checkpoint Rush, Championship (3-race points series), Ghost Racing, and Free Drive.
- **Fixed-Timestep (60 Hz) Arcade Physics:** Torque curves, 6–8 speed auto/manual transmission, lateral grip, handbrake drifting with combo multiplier & nitro recharge, 4-stage Nitro (**Standard**, **Perfect**, **Maximum**, **Hyper Shockwave**), ramps/airtime, boost pads, surface/weather grip, wall bounce recovery, and vehicle-to-vehicle collisions.
- **Interactive 3D Showroom Garage:** Rotate/zoom turntable, live paint/accent/caliper/wheel/decal customization, and 5-level performance tuning upgrades.
- **Controls:** Full keyboard (remappable), Gamepad API (Xbox/PS standard mapping), Mobile multitouch landscape controls (buttons, virtual wheel, tilt option), and optional TouchDrive assist.
- **Adaptive AI & Telemetry:** Rule-based spline AI opponents with 5 personalities (`aggressive`, `defensive`, `technical`, `balanced`, `risk-taking`), plus honest client-side statistical ML skill estimation, driving style classification, lap prediction, and SVG telemetry charts.
- **Procedural Web Audio Synthesizer:** RPM-mapped harmonic engine, turbo whine, nitro burst/shockwave, tire screech, wind, rain ambience, collisions, horn, countdown, and UI effects — 100% original and offline-ready.
- **IndexedDB Persistence:** Saves driver profile, credits, XP, levels, unlocked vehicles, upgrades, customizations, career stars, achievements, local leaderboards, and best-lap ghost replays. Supports JSON export/import.

---

## Controls

| Action | Default Key |
| --- | --- |
| Accelerate | `W` / `Up Arrow` |
| Brake / Reverse | `S` / `Down Arrow` |
| Steer Left / Right | `A` / `D` or `Left` / `Right` |
| Handbrake / Drift | `Space` |
| Nitro (tap = Std, sweet-spot = Perfect, double-tap = Max/Shockwave) | `Shift` |
| Toggle TouchDrive Assist | `T` |
| Switch Camera | `C` |
| Look Behind | `Q` |
| Reset Vehicle to Track | `R` |
| Toggle Headlights | `L` |
| Horn | `H` |
| Manual Upshift / Downshift | `E` / `F` |
| Pause | `P` / `Esc` |

---

## Architecture

```text
velocityx/
  src/
    engine/            # WebGPU/WebGL2 factory, RaceController, ShowroomController
    rendering/         # Procedural textures, detailed 3D hypercar & track builders
    physics/           # Fixed-timestep 60 Hz arcade vehicle physics kernel
    vehicles/          # 15-vehicle catalog & upgrade math
    tracks/            # 6 tracks + Catmull-Rom closed 3D spline engine
    opponents/         # Rule-based AI personalities & lane overtaking
    machine-learning/  # Statistical skill estimator, style classifier & telemetry coaching
    controls/          # Keyboard, Gamepad API, TouchDrive & mobile touch manager
    audio/             # Procedural Web Audio API racing sound synthesizer
    gameplay/          # Zustand store connecting UI, races & IndexedDB persistence
    progression/       # Career events, achievements, game modes & XP curve
    storage/           # IndexedDB persistence + JSON import/export + sanitization
    components/        # RaceHUD (screenshot-faithful) & TouchControls
    screens/           # Menu, Setup, Garage, RaceView, Results, Career, Settings, Credits
    types/             # Complete TypeScript domain models
    utils/             # Time, credit & upgrade formatters
  tests/               # Vitest automated unit tests
  .github/workflows/   # CI typecheck, test & build pipeline
```

### AI / ML Transparency

- **Opponents:** Rule-based spline navigation with look-ahead curvature braking, lane overtaking, collision avoidance, mild rubber-banding, and nitro logic.
- **Adaptive Skill Estimator:** Deterministic online statistical feature extractor computing a Player Skill Index (`0–100`), driving style (`Apex Precision`, `Drift Specialist`, `Nitro Aggressor`, `Balanced Racer`, `Rookie Explorer`), and adaptive opponent offset. *Offline deep reinforcement learning is intentionally not claimed here.*

---

## Getting Started

```bash
npm install
npm run dev        # Start Vite dev server at http://localhost:5173
npm run typecheck  # TypeScript check
npm run test       # Run Vitest unit tests
npm run build      # Production build to dist/
npm run preview    # Preview production bundle
```

---

## Performance Notes & Low-End Hardware

- Dedicated **`LOW` preset** disables heavy shadows, bloom, and particle limits and drops resolution scale to `72%` for **Intel Core i5 11th Gen / integrated graphics / 8 GB RAM** laptops.
- Real assets (`CarConcept.glb`, 4 HDRIs, 6 PBR texture sets — 29.09 MB total) load asynchronously with clean procedural fallbacks while keeping the core JS bundle lean.

## V5.0 Real Assets Integrated (`public/assets/` — 25 files, 29.09 MB)

- **1 Real Supercar GLB (`CC BY 4.0`):** Khronos `CarConcept.glb` (`11,502.6 KB`) integrated as the flagship **Velocity HyperX** with real recessed wheel arches, drilled brake discs, calipers, forged alloy rims, clear glass, red bucket seats, wipers, steering/spinning wheels, live paint customization, brake/headlight emissives, and nitro flames.
- **4 Real Poly Haven CC0 1K HDRIs:** `studio_small_09_1k.hdr`, `daylight_1k.hdr`, `sunset_1k.hdr`, and `night_1k.hdr` loaded via Babylon `HDRCubeTexture`.
- **6 Real Poly Haven CC0 Scanned PBR Texture Sets (18 × 1K JPEG maps):** `asphalt_pit_lane`, `asphalt_02`, `concrete_floor_worn_001`, `rock_face_03`, `aerial_grass_rock`, and `sand_02`.
- **Luxury Photography Studio Showroom:** Curved dark charcoal cyclorama, overhead softboxes, vertical cyan accent strips, ACES tone mapping, real **Babylon `MirrorTexture`** reflective concrete floor, and 4 Garage camera presets (`3/4 Front`, `Rear`, `Side`, `Wheel & Brake`).
- Full license inventory: [`ASSET_CREDITS.md`](./ASSET_CREDITS.md) and [`public/assets/manifests/asset-licenses.json`](./public/assets/manifests/asset-licenses.json).

## Known Limitations (Honest Status)

- **1 of 15 vehicles uses a real GLB model:** *Velocity HyperX* uses Khronos `CarConcept.glb` (with its original rear `KHRONOS` license plate preserved under CC BY 4.0). The other 14 selectable cars and AI opponents still use procedural fallback meshes.
- **Audio is synthesized:** Engine, turbo, nitro, screech, rain, and UI sounds are generated via Web Audio API (0 recorded audio files currently bundled).
- **Track props:** Roads and terrain use scanned Poly Haven PBR textures, while trackside buildings, alpine trees, and props are still primarily procedural.
- **Physics:** Uses a deterministic 60 Hz TypeScript arcade kernel by default with an optional lazy-loaded Rapier 3D compatibility adapter (`src/physics/rapierAdapter.ts`).
- **AI/ML:** Rule-based spline opponents + statistical skill estimator + an offline-trained OpenAI-ES neural policy (`ml/train_policy.py` → `public/assets/ml/policy_weights.json`, 486,504 steps). Not deep PPO/RLHF.
- **Leaderboards:** Local IndexedDB works offline; Supabase 7-table schema is ready in `supabase/migrations/001_velocityx_leaderboard.sql` (free-tier project slot currently full at 2/2).
- **E2E FPS Note:** Playwright screenshots run under headless Chromium SwiftShader software rendering, which does not represent real GPU frame rates.

---

## Developer & License

**Created & Developed by:** **Ayush Bhushan** (`Codewizard1312`)  
**License:** [MIT License](./LICENSE) — Open-source original code. See [ASSET_CREDITS.md](./ASSET_CREDITS.md) for asset attribution.


## V7.0 Showcase — 25 GLB Cars, Recorded Audio, 8.2 km Alpine Storm & Zero Warnings

Full asset inventory: [`docs/ASSET_INVENTORY.md`](./docs/ASSET_INVENTORY.md)

| Vanguard GTR (Featured #1 — Flush Glass GLB) | Veleno SV (Featured #7 — Yellow Wedge GLB) |
| --- | --- |
| ![Vanguard GTR](docs/screenshots/v7-garage-vanguard-gtr.png) | ![Veleno SV](docs/screenshots/v7-garage-veleno-sv.png) |

| Alpine Storm (8,191 m Spline + LOD1 GLB Opponents) |
| --- |
| ![Alpine Storm 8km](docs/screenshots/v7-alpine-storm-8km.png) |

## V6.0 Showcase — 12-Technique Rendering Engine, Wetness, Debug Mode & Pause Menu

Full engineering breakdown: [`docs/RENDERING_V6_REPORT.md`](./docs/RENDERING_V6_REPORT.md)

| Studio Showroom (Volumetric Shafts + Flake Paint) | Himalayan Rain (Wet Asphalt + Rain Streaks) |
| --- | --- |
| ![V6 Studio Menu](docs/screenshots/v6-menu-studio.png) | ![V6 Himalayan Rain](docs/screenshots/v6-himalaya-alpine.png) |

| Diagnostic View: Normal Maps | Diagnostic View: Wetness Mask (85%) |
| --- | --- |
| ![V6 Debug Normal](docs/screenshots/v6-debug-normal.png) | ![V6 Debug Wetness](docs/screenshots/v6-debug-wetness.png) |

| Cinematic Pause & Resume Menu (Live Weather & 3-2-1 Resume) |
| --- |
| ![V6 Pause Menu](docs/screenshots/v6-pause-menu.png) |

## V5.0 Showcase — Real Khronos CarConcept GLB, Poly Haven HDRIs & MirrorTexture Showroom

| Unobstructed Main Menu (Real GLB + MirrorTexture Studio) | Himalayan Drift (Real GLB + Scanned PBR Asphalt) |
| --- | --- |
| ![V5 Main Menu](docs/screenshots/v5-final-menu.png) | ![V5 Himalayan Drift](docs/screenshots/v5-final-himalaya-day.png) |

| Showroom Garage — Wheel, Drilled Brake Disc & Caliper Detail |
| --- |
| ![V5 Wheel and Brake Closeup](docs/screenshots/v5-04-wheel-brake-closeup.png) |

## Earlier Releases — Gameplay Screenshots (Captured via Playwright Chromium WebGL 2)

| Main Menu (3D Showroom) | Garage Showroom |
| --- | --- |
| ![Main Menu](docs/screenshots/v3-01-main-menu.png) | ![Garage](docs/screenshots/v3-02-garage.png) |

| Himalayan Drift (Day) | Tokyo Neon Streets (Night) |
| --- | --- |
| ![Himalayan Drift](docs/screenshots/v3-04-himalaya.png) | ![Tokyo Night](docs/screenshots/v3-05-tokyo-night.png) |

| Mobile Landscape Touch Controls | Settings & Graphics Presets |
| --- | --- |
| ![Mobile Controls](docs/screenshots/v3-10-mobile-controls.png) | ![Settings](docs/screenshots/v3-03-settings.png) |

## V2.0 Documentation
- [Production Audit](docs/PRODUCTION_AUDIT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Graphics Pipeline](docs/GRAPHICS_PIPELINE.md)
- [Physics Engine (Hybrid TS + Rapier 3D)](docs/PHYSICS_ENGINE.md)
- [AI Opponents & Neural Policy Evaluation](docs/AI_OPPONENTS.md)
- [Performance Benchmarks](docs/PERFORMANCE_BENCHMARKS.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Changelog](CHANGELOG.md)
| Dubai Desert Rush (Sunset) | Monaco Coastal Circuit |
| --- | --- |
| ![Dubai Desert](docs/screenshots/v3-06-dubai-sunset.png) | ![Monaco Coast](docs/screenshots/v3-07-monaco-coast.png) |

| Singapore Midnight | Grand Prix Arena |
| --- | --- |
| ![Singapore Midnight](docs/screenshots/v3-08-singapore-night.png) | ![Grand Prix Arena](docs/screenshots/v3-09-grand-prix.png) |

- [V3.0 Baseline Audit & Resolutions](docs/V3_BASELINE_AUDIT.md)

## V4.0 Showcase — 3 HUD Themes, 3D Racing Line, Palms & Wet Reflections

| VelocityX Sport HUD (Himalaya + 3D Racing Line) | VelocityX Street HUD (Tokyo Night + Circular Gauges) |
| --- | --- |
| ![Sport HUD](docs/screenshots/v4-01-himalaya-sport-hud.png) | ![Street HUD](docs/screenshots/v4-02-tokyo-street-hud.png) |

| VelocityX Minimal HUD (Dubai Sunset + Palms) | Monaco Coastal (Palms + Marina) |
| --- | --- |
| ![Minimal HUD](docs/screenshots/v4-03-dubai-minimal-palms.png) | ![Monaco Palms](docs/screenshots/v4-04-monaco-palms.png) |
