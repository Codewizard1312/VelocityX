# Asset Credits & Licensing

VelocityX v5.0 combines **real, legally redistributable 3D/HDRI/PBR assets** (listed below and tracked in [`public/assets/manifests/asset-licenses.json`](./public/assets/manifests/asset-licenses.json)) with original runtime-generated fallback models and procedural Web Audio synthesis. Zero commercial game assets, ripped models, logos, or copyrighted music are bundled.

## Real Downloaded Assets (`public/assets/`)

| Asset | File / Directory | Size | Creator | Source | License | Attribution / Modifications |
| --- | --- | --- | --- | --- | --- | --- |
| **CarConcept** (Flagship *Velocity HyperX*) | `public/assets/vehicles/velocity-hyperx/model.glb` | 11,502.6 KB | Eric Chadwick / Darmstadt Graphics Group GmbH (from CC0 base by Unity Fan) | [Khronos glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) | **CC BY 4.0** | © 2024 Darmstadt Graphics Group GmbH — Eric Chadwick (CC BY 4.0). Loaded via `@babylonjs/loaders/glTF`; normalized scale/orientation, customized metallic paint/accent/caliper/rim PBR materials, wheel steer/spin nodes, brake/headlight emissives, nitro flames. Original rear `KHRONOS` plate preserved. |
| `studio_small_09_1k.hdr` | `public/assets/hdri/studio/studio_small_09_1k.hdr` | 1,577.4 KB | Poly Haven (Sergej Majboroda) | [polyhaven.com/a/studio_small_09](https://polyhaven.com/a/studio_small_09) | **CC0 1.0** | None required — showroom IBL & reflections |
| `daylight_1k.hdr` (`kloofendal_48d_partly_cloudy_puresky`) | `public/assets/hdri/daylight/daylight_1k.hdr` | 1,401.5 KB | Poly Haven | [polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | **CC0 1.0** | None required — daytime track IBL & skybox |
| `sunset_1k.hdr` (`venice_sunset`) | `public/assets/hdri/sunset/sunset_1k.hdr` | 1,406.6 KB | Poly Haven | [polyhaven.com/a/venice_sunset](https://polyhaven.com/a/venice_sunset) | **CC0 1.0** | None required — sunset track IBL & skybox |
| `night_1k.hdr` (`shanghai_bund`) | `public/assets/hdri/night/night_1k.hdr` | 1,601.9 KB | Poly Haven | [polyhaven.com/a/shanghai_bund](https://polyhaven.com/a/shanghai_bund) | **CC0 1.0** | None required — night track IBL & skybox |
| `asphalt_pit_lane` PBR set (diffuse/normal/roughness) | `public/assets/textures/asphalt/pit_lane/` | 2,466.4 KB | Poly Haven | [polyhaven.com/a/asphalt_pit_lane](https://polyhaven.com/a/asphalt_pit_lane) | **CC0 1.0** | None required — circuit asphalt |
| `asphalt_02` PBR set (diffuse/normal/roughness) | `public/assets/textures/asphalt/highway/` | 2,457.0 KB | Poly Haven | [polyhaven.com/a/asphalt_02](https://polyhaven.com/a/asphalt_02) | **CC0 1.0** | None required — highway/street asphalt |
| `concrete_floor_worn_001` PBR set (diffuse/normal/roughness) | `public/assets/textures/concrete/showroom/` | 402.0 KB | Poly Haven | [polyhaven.com/a/concrete_floor_worn_001](https://polyhaven.com/a/concrete_floor_worn_001) | **CC0 1.0** | None required — showroom floor underneath `MirrorTexture` |
| `rock_face_03` PBR set (diffuse/normal/roughness) | `public/assets/textures/terrain/rock/` | 2,649.2 KB | Poly Haven | [polyhaven.com/a/rock_face_03](https://polyhaven.com/a/rock_face_03) | **CC0 1.0** | None required — rock & cliff terrain |
| `aerial_grass_rock` PBR set (diffuse/normal/roughness) | `public/assets/textures/terrain/grass/` | 1,888.4 KB | Poly Haven | [polyhaven.com/a/aerial_grass_rock](https://polyhaven.com/a/aerial_grass_rock) | **CC0 1.0** | None required — alpine/coastal terrain |
| `sand_02` PBR set (diffuse/normal/roughness) | `public/assets/textures/terrain/sand/` | 2,429.4 KB | Poly Haven | [polyhaven.com/a/sand_02](https://polyhaven.com/a/sand_02) | **CC0 1.0** | None required — desert terrain |

**Total real asset files:** 1 GLB supercar + 4 HDRIs + 6 PBR texture sets (18 × 1K JPEG maps) + license manifest & ES neural policy = **25 files (29.09 MB)**.

## Original Procedural / Runtime Assets & Software

| Asset Category | Creator | Source | License | Notes |
| --- | --- | --- | --- | --- |
| Fallback 3D Vehicle Models (14 non-flagship cars + AI opponents + Security Cruiser) | Ayush Bhushan | `src/rendering/vehicleBuilder.ts` | MIT | Parametric geometry with widened bright alloy rims; used when no per-car GLB is assigned |
| 3D Environments, Track Geometry & Props (6 circuits + Helicopter) | Ayush Bhushan | `src/rendering/trackBuilder.ts` | MIT | Spline-generated tracks paired with Poly Haven scanned PBR asphalt & terrain textures |
| Supplementary Procedural Canvas Textures (lane markings, curbs, neon signs, carbon, particles) | Ayush Bhushan | `src/rendering/textures.ts` | MIT | Synthesized in-browser |
| Engine, Turbo, Nitro, Screech, Rain & UI Audio | Ayush Bhushan | `src/audio/audioEngine.ts` | MIT | **Synthesized** via Web Audio API (0 recorded audio files currently bundled) |
| Offline ES Racing Policy Weights | Ayush Bhushan | `ml/train_policy.py` → `public/assets/ml/policy_weights.json` | MIT | Trained offline via OpenAI Evolution Strategies |
| UI Icons | Lucide Contributors | `lucide-react` | ISC | Used in UI navigation & buttons |
| Web Fonts (`Orbitron`, `Chakra Petch`, `Rajdhani`) | Google Fonts Authors | Google Fonts CSS | SIL OFL 1.1 | Loaded via `<link>` with system fallbacks |

## V7.0 Recorded Audio & Offline-Authored GLB Fleet

| Asset | File | Creator / Source | License | Notes |
| --- | --- | --- | --- | --- |
| `rain_loop.ogg` | `public/assets/audio/weather/rain_loop.ogg` | [Wikimedia Commons: File:Rain.ogg](https://commons.wikimedia.org/wiki/File:Rain.ogg) | **Public Domain** | Real ambient rain loop (reduced under tunnel cover) |
| `rain_thunder.ogg` | `public/assets/audio/weather/rain_thunder.ogg` | [Wikimedia Commons: File:Rain_and_thunder.ogg](https://commons.wikimedia.org/wiki/File:Rain_and_thunder.ogg) | **Public Domain** | Real thunderstorm ambience |
| `sport_exhaust.opus` | `public/assets/audio/engines/sport_exhaust.opus` | [Wikimedia Commons: Abarth 695 engine & exhaust](https://commons.wikimedia.org/wiki/File:Abarth_695_-_engine_and_exhaust_sound_(YouTube_1nsmaF5tl4I).opus) | **CC BY 3.0** | Real recorded engine/exhaust loop blended by RPM |
| `roadster_exhaust.opus` | `public/assets/audio/engines/roadster_exhaust.opus` | [Wikimedia Commons: Abarth 124 Spider exhaust](https://commons.wikimedia.org/wiki/File:Abarth_124_Spider_(Record_Monza_exhaust,_Abarth_option)_-_engine_and_exhaust_sound_(YouTube_a0vXoNOtP5s).opus) | **CC BY 3.0** | Real recorded exhaust layer |
| **BMW M4 Competition M Package** (*Vanguard GTR*) | `public/assets/vehicles/vanguard-gtr/model.glb` | [SRT Performance™ via Sketchfab](https://skfb.ly/oyM8P) ([mirror](https://github.com/coopercodes/bmwGLB)) | **CC BY 4.0** | 206,593 tris, 28 PBR materials, 12 embedded textures, interior, alloy rims, brake calipers, transparent glass. Tinted metallic silver-blue clearcoat on `Meshesbody151Mtl`. |
| 23 Remaining Parametric Vehicles + 23 LOD1 GLBs (10 Featured + 14 Legacy) | `public/assets/vehicles/*/model.glb`, `lod1.glb` | Ayush Bhushan (`tools/build_vehicle_glbs.py` v2) | **MIT** | Original offline-authored parametric GLB meshes (NOT downloaded artist cars) |
