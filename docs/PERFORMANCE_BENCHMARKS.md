# VelocityX 3.0 — Performance Benchmarks

## 1. Automated Headless Browser Comparison (Measured, CPU SwiftShader)
- **Test Harness:** Playwright Chromium `1280×720` (`--use-angle=swiftshader`, software WebGL 2 — **no dedicated GPU**)
| Metric | V2.0 Baseline | V3.0 Overhaul | Improvement |
| --- | --- | --- | --- |
| Himalaya Software FPS | `1 FPS` | `2 FPS` | **2×** |
| Monaco Software FPS | `1 FPS` | `3 FPS` | **3×** |
| Mobile Controls E2E Duration | `22.5 s` | `10.2 s` | **2.2× faster** |
| Full 6-Track E2E Runtime | 2 tracks in `2.9 m` | **All 6 tracks** in `2.3 m` | **~3.7× throughput** |
| Vite Production Build Time | `38.04 s` | `16.92 s` | **2.2× faster** |
| Active Scene Meshes / Triangles (HIGH) | Unmerged track loops | `349–355 M / 32k–41k tris` | Merged static track + frozen world matrices |

## 2. Production Bundle Sizes (Vite 6 Measured)
- `dist/index.html`: `1.45 kB` (`0.67 kB` gzip)
- `dist/assets/index.css`: `6.99 kB` (`2.32 kB` gzip)
- `dist/assets/react.js`: `23.41 kB` (`7.57 kB` gzip)
- `dist/assets/index.js`: `421.44 kB` (`129.97 kB` gzip)
- `dist/assets/rapier.js`: `4,336.69 kB` (`1,645.15 kB` gzip, lazy async chunk)
- `dist/assets/babylon.js`: `5,072.30 kB` (`1,121.79 kB` gzip)

## 3. Physical Hardware Targets (Intel Core i5 11th Gen / 8 GB RAM)
- Use **`POTATO`** or **`LOW`** preset (or click **Auto Detect** in Settings) for 30+ FPS target on integrated graphics. Real GPU measurements require running on physical hardware and inspecting `window.__VELOCITYX_METRICS__`.
