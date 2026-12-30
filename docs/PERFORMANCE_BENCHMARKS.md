# VelocityX V2.0 — Performance Benchmarks

## 1. Automated Headless Browser Run (Verified)
- **Environment:** Windows 10/11 · Playwright Chromium (Headless, `--use-angle=swiftshader` CPU software rasterizer)
- **Resolution:** `1280 × 720` (`HIGH` preset, 5 AI opponents + Security Cruiser)
- **Rendering Backend:** `WebGL 2` (SwiftShader software fallback — **no dedicated GPU active**)
- **Measured FPS (Software Rendered):** `~1 FPS` (expected for CPU SwiftShader executing PBR clear-coat + ACES bloom + shadow maps per pixel).
- **Production Bundle Sizes (Measured by Vite 6):**
  - `dist/index.html`: `1.45 kB` (`0.67 kB` gzip)
  - `dist/assets/index.css`: `6.99 kB` (`2.32 kB` gzip)
  - `dist/assets/react.js`: `23.41 kB` (`7.57 kB` gzip)
  - `dist/assets/index.js`: `406.61 kB` (`124.62 kB` gzip)
  - `dist/assets/rapier.js`: `4,336.69 kB` (`1,645.15 kB` gzip, lazy-loaded async chunk)
  - `dist/assets/babylon.js`: `5,072.30 kB` (`1,121.79 kB` gzip)

## 2. Physical Hardware Targets (Not Yet Measured on Physical Intel i5 Laptop)
| Preset | Resolution Scale | Shadows | Bloom | Particles | Opponents | Target FPS (Intel i5 11th Gen / 8 GB) |
| --- | --- | --- | --- | --- | --- | --- |
| `LOW` | `0.72` | Off | Off | Off | `3` | `30–60 FPS` (target) |
| `MEDIUM` | `0.90` | `512px` | On | On | `4` | `30–50 FPS` (target) |
| `HIGH` | `1.00` | `1024px` Blur | On | On | `5` | `45–60 FPS` (dedicated GPU target) |
| `ULTRA` | `1.15` | `2048px` Blur | On | On | `7` | `60 FPS` (WebGPU GPU target) |

## 3. Repeatable Hardware Benchmark Procedure
1. Open the live VelocityX URL in Chrome/Edge on the target machine.
2. Select a preset (`LOW`, `MEDIUM`, `HIGH`, `ULTRA`) in **Settings**.
3. Launch **Himalayan Drift** or **Tokyo Neon Streets** and drive for 30 seconds.
4. Open DevTools Console and inspect `window.__VELOCITYX_METRICS__` to read real hardware `avgFps`, `medianFps`, `low1Fps`, `frameTimeMs`, `physicsTimeMs`, `activeMeshes`, `activeTriangles`, `memoryMb`, and `assetLoadMs`.