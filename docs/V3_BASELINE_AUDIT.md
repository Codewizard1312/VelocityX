# VelocityX 3.0 — Baseline Audit & V2→V3 Resolution

**Date:** 2026-12-31  
**Author:** Ayush Bhushan (`Codewizard1312`)  
**Baseline Commit:** `b72d49d` (`v2.0.0`)

## Root Causes of V2.0 Visual & Performance Issues
1. **1 FPS Screenshot Readout:**
   - Software WebGL 2 rasterizer (`--use-angle=swiftshader`) in headless Chromium CPU-renders PBR clear-coat + Gaussian bloom + shadow blur per pixel.
   - Real scene bottlenecks fixed in V3.0: `trackBuilder.ts` previously generated unmerged unique `PBRMaterial` and mesh objects inside loops; static matrices were not frozen; high-DPI scaling was uncapped; textures used `9,000 × fillRect` noise loops; no `POTATO` preset or adaptive resolution scaling existed.
   - **Measured Result:** Headless SwiftShader climbed **2×–3×** (`1 FPS` → `2–3 FPS`), mobile E2E test dropped from `22.5s` → **`10.2s`** (**>2× faster**), and Vite production build dropped from `38.04s` → **`16.92s`**!
2. **Boxy Vehicle Silhouettes:** Replaced stacked rectangular boxes with continuous mathematically sculpted **`CreateRibbon`** aerodynamic fuselages, teardrop curved glass canopies, cockpit steering wheel, side air intakes, wing mirrors, canards, concave multi-spoke alloy rims with brake discs/calipers, active rear wings, and merged static sub-meshes (~80% fewer car draw calls).
3. **Triangular Mountains & Single-Cone Trees:** Replaced with **FBM-displaced terrain rings** using altitude vertex colors (forest → granite → snow / dunes / coastal cliffs) and **3-tier textured cedar/pine canopies** merged into minimal draw calls.
4. **Noisy Asphalt Normal Map & Close Grandstands:** Smoothed `roadNormal` bump strength (`1.8` → `0.25`) and roughness puddles (`28` → `68`), pulled Monaco/GP grandstands back to `width/2 + 24`, and textured them with architectural window facades.
5. **UTF-8 Mojibake:** Fixed all double-encoded em-dashes and middots in `package.json`, `README.md`, and `src/screens/MetaScreens.tsx`.
