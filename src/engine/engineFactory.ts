import {
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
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
import { applyRealHDRI, buildHdriSkyBox, pickHdriForTrack } from '../rendering/environmentIBL';
import { createSoftShadowManager } from '../rendering/shadows/contactShadows';
import {
  RenderPipeline,
  resolveColorGradingProfile,
} from '../rendering/postprocessing/renderPipeline';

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
): {
  sun: DirectionalLight;
  hemi: HemisphericLight;
  shadows: ShadowGenerator | null;
  pipeline: RenderPipeline | null;
  isNight: boolean;
} {
  const isNight = timeOfDay === 'night';

  let skyHex = track.palette.skyHorizon;
  let fogHex = track.palette.fogColor;
  let fogDensity = track.palette.fogDensity;
  let sunDir = new Vector3(-0.45, -0.78, -0.35);
  let sunColor = Color3.FromHexString(track.palette.sunColor);
  let sunIntensity = track.palette.sunIntensity;
  let hemiColor = Color3.FromHexString(track.palette.ambientColor);
  let hemiIntensity = 0.96;

  if (timeOfDay === 'sunrise') {
    skyHex = '#df9a78';
    fogHex = '#d1987e';
    sunDir = new Vector3(-0.7, -0.32, 0.5);
    sunColor = Color3.FromHexString('#ffc084');
    sunIntensity = 1.75;
    hemiIntensity = 0.88;
  } else if (timeOfDay === 'sunset') {
    skyHex = '#e68c5c';
    fogHex = '#c87e62';
    sunDir = new Vector3(0.65, -0.28, -0.6);
    sunColor = Color3.FromHexString('#ffa35c');
    sunIntensity = 1.85;
    hemiIntensity = 0.82;
  } else if (timeOfDay === 'night') {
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
    sunIntensity *= 0.78;
  } else if (weather === 'cloudy') {
    fogDensity = Math.max(fogDensity, 0.0021);
  }

  const clear = Color3.FromHexString(skyHex);
  scene.clearColor = new Color4(clear.r, clear.g, clear.b, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = Color3.FromHexString(fogHex);
  scene.fogDensity = fogDensity;

  // Real Poly Haven CC0 HDRI environment lighting + matching skybox
  const hdriIntensity = graphics.hdriQuality === 'low' ? 0.9 : isNight ? 1.15 : 1.25;
  const hdriTex = applyRealHDRI(scene, pickHdriForTrack(timeOfDay, weather), hdriIntensity, 0);
  buildHdriSkyBox(scene, hdriTex, track, timeOfDay, weather);

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.diffuse = hemiColor;
  hemi.groundColor = Color3.FromHexString(track.palette.groundColor).scale(0.5);
  hemi.intensity = hemiIntensity;

  const sun = new DirectionalLight('sun', sunDir, scene);
  sun.position = new Vector3(120, 180, 120);
  sun.diffuse = sunColor;
  sun.specular = sunColor.scale(1.2);
  sun.intensity = sunIntensity;

  // Weather-responsive soft shadows (PCF / blur exponential + tuned bias)
  const shadows = createSoftShadowManager(sun, graphics, weather, isNight);

  // Unified RenderPipeline: ACES Filmic, 4 colour grading profiles, Bloom, SSAO2 & Motion Blur
  let pipeline: RenderPipeline | null = null;
  if (scene.activeCamera) {
    const profile = resolveColorGradingProfile(graphics.colorGradingProfile, track, timeOfDay, weather);
    pipeline = new RenderPipeline(scene, scene.activeCamera, graphics, profile, true);
  }

  return { sun, hemi, shadows, pipeline, isNight };
}
