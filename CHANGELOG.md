# Changelog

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