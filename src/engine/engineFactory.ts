import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  Engine,
  HemisphericLight,
  ImageProcessingConfiguration,
  Scene,
  ShadowGenerator,
  Vector3,
  WebGPUEngine,
} from '@babylonjs/core';
import type {
  GraphicsSettings,
  RenderBackend,
  TimeOfDay,
  TrackSpec,
  WeatherType,
} from '../types/game';
import { applyProceduralIBL, buildProceduralSkyDome } from '../rendering/environmentIBL';

export interface EngineInstance {
  engine: Engine | WebGPUEngine;
  backend: RenderBackend;
  dispose: () => void;
}

export async function createGraphicsEngine(
  canvas: HTMLCanvasElement,
  graphics: GraphicsSettings,
): Promise<EngineInstance> {
  const tryWebGPU =
    graphics.preset === 'ULTRA' &&
    typeof navigator !== 'undefined' &&
    'gpu' in navigator;

  if (tryWebGPU) {
    try {
      const wgpu = new WebGPUEngine(canvas, {
        antialias: true,
        adaptToDeviceRatio: true,
      });
      await wgpu.initAsync();
      wgpu.setHardwareScalingLevel(1 / Math.max(0.5, Math.min(1.25, graphics.resolutionScale)));
      return {
        engine: wgpu,
        backend: 'WebGPU',
        dispose: () => wgpu.dispose(),
      };
    } catch {
      // Gracefully fall back to WebGL 2
    }
  }

  const gl = new Engine(canvas, graphics.antialiasing && graphics.preset !== 'POTATO' && graphics.preset !== 'LOW', {
    preserveDrawingBuffer: true,
    stencil: false,
    powerPreference: 'high-performance',
    adaptToDeviceRatio: true,
  });
  gl.setHardwareScalingLevel(1 / Math.max(0.5, Math.min(1.25, graphics.resolutionScale)));
  return {
    engine: gl,
    backend: 'WebGL2',
    dispose: () => gl.dispose(),
  };
}

export function applyEnvironmentLighting(
  scene: Scene,
  track: TrackSpec,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
  graphics: GraphicsSettings,
): { sun: DirectionalLight; hemi: HemisphericLight; shadows: ShadowGenerator | null; isNight: boolean } {
  const isNight = timeOfDay === 'night';

  let skyTop = track.palette.skyTop;
  let skyHex = track.palette.skyHorizon;
  let fogHex = track.palette.fogColor;
  let fogDensity = track.palette.fogDensity;
  let sunDir = new Vector3(-0.45, -0.78, -0.35);
  let sunColor = Color3.FromHexString(track.palette.sunColor);
  let sunIntensity = track.palette.sunIntensity;
  let hemiColor = Color3.FromHexString(track.palette.ambientColor);
  let hemiIntensity = 0.96;

  if (timeOfDay === 'sunrise') {
    skyTop = '#2a3f72';
    skyHex = '#df9a78';
    fogHex = '#d1987e';
    sunDir = new Vector3(-0.7, -0.32, 0.5);
    sunColor = Color3.FromHexString('#ffc084');
    sunIntensity = 1.75;
    hemiIntensity = 0.88;
  } else if (timeOfDay === 'sunset') {
    skyTop = '#1e2c52';
    skyHex = '#e68c5c';
    fogHex = '#c87e62';
    sunDir = new Vector3(0.65, -0.28, -0.6);
    sunColor = Color3.FromHexString('#ffa35c');
    sunIntensity = 1.85;
    hemiIntensity = 0.82;
  } else if (timeOfDay === 'night') {
    skyTop = '#040814';
    skyHex = '#101d38';
    fogHex = '#0d1428';
    sunDir = new Vector3(0.3, -0.75, 0.45);
    sunColor = Color3.FromHexString('#7ab0ff');
    sunIntensity = 0.92;
    hemiColor = Color3.FromHexString('#344e82');
    hemiIntensity = 0.72;
  }

  if (weather === 'fog') {
    fogDensity = Math.max(fogDensity, 0.0052);
  } else if (weather === 'dust') {
    fogHex = '#c79564';
    fogDensity = Math.max(fogDensity, 0.0038);
  } else if (weather === 'snow') {
    fogHex = '#ccd6e0';
    fogDensity = Math.max(fogDensity, 0.0034);
  } else if (weather === 'rain' || weather === 'thunderstorm') {
    fogDensity = Math.max(fogDensity, 0.0029);
    sunIntensity *= 0.8;
  } else if (weather === 'cloudy') {
    fogDensity = Math.max(fogDensity, 0.0021);
  }

  const clear = Color3.FromHexString(skyHex);
  scene.clearColor = new Color4(clear.r, clear.g, clear.b, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = Color3.FromHexString(fogHex);
  scene.fogDensity = fogDensity;

  // V2.0: Sky dome with atmospheric gradient, sun halo, stars & procedural clouds
  buildProceduralSkyDome(scene, track, timeOfDay, weather);

  // V2.0: Real procedural IBL CubeTexture reflections for metallic clearcoat paint!
  applyProceduralIBL(
    scene,
    skyTop,
    skyHex,
    track.palette.groundColor,
    track.palette.accentColor,
    graphics.reflections ? (isNight ? 0.95 : 1.1) : 0.55,
  );

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.diffuse = hemiColor;
  hemi.groundColor = Color3.FromHexString(track.palette.groundColor).scale(0.5);
  hemi.intensity = hemiIntensity;

  const sun = new DirectionalLight('sun', sunDir, scene);
  sun.position = new Vector3(120, 180, 120);
  sun.diffuse = sunColor;
  sun.specular = sunColor.scale(1.2);
  sun.intensity = sunIntensity;

  let shadows: ShadowGenerator | null = null;
  if (graphics.shadows && graphics.shadowQuality !== 'off' && graphics.preset !== 'LOW' && graphics.preset !== 'POTATO') {
    const mapSize = graphics.preset === 'ULTRA' ? 2048 : graphics.preset === 'HIGH' ? 1024 : 512;
    shadows = new ShadowGenerator(mapSize, sun);
    shadows.useBlurExponentialShadowMap = graphics.preset !== 'MEDIUM';
    shadows.blurKernel = 16;
  }

  // V2.0: ACES Filmic Tone Mapping + Cinematic Color Grading + Bloom + FXAA
  if (graphics.preset !== 'LOW' && graphics.preset !== 'POTATO') {
    const pipeline = new DefaultRenderingPipeline('vx-pipeline', true, scene, scene.cameras);
    pipeline.fxaaEnabled = graphics.antialiasing;
    pipeline.bloomEnabled = graphics.bloom;
    pipeline.bloomThreshold = isNight ? 0.62 : 0.82;
    pipeline.bloomWeight = graphics.preset === 'ULTRA' ? 0.45 : isNight ? 0.36 : 0.24;
    pipeline.bloomKernel = 56;
    pipeline.bloomScale = 0.5;
    pipeline.imageProcessingEnabled = true;
    pipeline.imageProcessing.toneMappingEnabled = true;
    pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    pipeline.imageProcessing.contrast = 1.14;
    pipeline.imageProcessing.exposure = isNight ? 1.18 : 1.05;
    pipeline.imageProcessing.vignetteEnabled = true;
    pipeline.imageProcessing.vignetteWeight = 1.5;
    pipeline.imageProcessing.vignetteColor = new Color4(0.02, 0.04, 0.08, 0);
  }

  return { sun, hemi, shadows, isNight };
}
