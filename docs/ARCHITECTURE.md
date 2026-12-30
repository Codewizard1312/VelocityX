# VelocityX V2.0 — Architecture

```text
React 19 UI Layer (Main Menu, Garage, Setup, RaceHUD, Results, Settings, Credits)
        │
        ▼
Zustand Store (src/gameplay/useGameStore.ts) ──► IndexedDB (saveManager.ts)
        │                                     └─► Optional Supabase (globalLeaderboard.ts)
        ▼
RaceController / ShowroomController (src/engine/)
  ├── Babylon.js 7 (WebGPU on ULTRA / WebGL 2 fallback)
  │     ├── environmentIBL.ts (Sky Dome, Procedural CubeTexture IBL, Contact Shadows)
  │     ├── textures.ts (Procedural Canvas PBR/Emissive Textures)
  │     ├── vehicleBuilder.ts (15 Hypercars + Security Cruiser)
  │     └── trackBuilder.ts (6 Spline Circuits + Helicopter + Neon Props)
  ├── Physics Kernel (60 Hz Fixed Timestep)
  │     ├── vehiclePhysics.ts (Deterministic TS Arcade Kernel)
  │     └── rapierAdapter.ts (@dimforge/rapier3d-compat Sync Adapter)
  ├── AI / ML
  │     ├── opponentAI.ts (5 Rule-Based Spline Personalities)
  │     ├── aiEngine.ts (Statistical Skill Estimator & Telemetry Coaching)
  │     └── neuralPolicy.ts (Browser MLP Inference from ml/train_policy.py)
  ├── InputManager (Keyboard, Gamepad API, Touch, TouchDrive)
  ├── AudioEngine (Web Audio API Procedural Synth)
  └── PerfMonitor (Avg/Median/1% Low FPS, Frame Time, Physics Time, Meshes, Triangles)
```