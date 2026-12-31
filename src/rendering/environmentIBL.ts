import {
  Color3,
  HDRCubeTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Texture,
  DynamicTexture,
} from '@babylonjs/core';
import type { TimeOfDay, TrackSpec, WeatherType } from '../types/game';

export type HdriPreset = 'studio' | 'daylight' | 'sunset' | 'night';

const HDRI_PATHS: Record<HdriPreset, string> = {
  studio: '/assets/hdri/studio/studio_small_09_1k.hdr',
  daylight: '/assets/hdri/daylight/daylight_1k.hdr',
  sunset: '/assets/hdri/sunset/sunset_1k.hdr',
  night: '/assets/hdri/night/night_1k.hdr',
};

/**
 * Loads a genuine Poly Haven CC0 .hdr environment map via Babylon HDRCubeTexture
 * for real high-dynamic-range image-based lighting (IBL) & crisp metallic reflections.
 */
export function applyRealHDRI(
  scene: Scene,
  preset: HdriPreset,
  intensity = 1.0,
  rotationY = 0,
): HDRCubeTexture | null {
  try {
    const url = HDRI_PATHS[preset];
    const hdr = new HDRCubeTexture(url, scene, 256, false, true, false, true);
    hdr.level = intensity;
    hdr.rotationY = rotationY;
    scene.environmentTexture = hdr;
    scene.environmentIntensity = intensity;
    (scene as any).__vxActiveHdri = url;
    return hdr;
  } catch {
    scene.environmentIntensity = 0.8;
    return null;
  }
}

export function pickHdriForTrack(timeOfDay: TimeOfDay, weather: WeatherType): HdriPreset {
  if (timeOfDay === 'night') return 'night';
  if (timeOfDay === 'sunset' || timeOfDay === 'sunrise' || weather === 'dust') return 'sunset';
  return 'daylight';
}

/**
 * Creates a skybox driven by the real loaded HDRI texture so background skies,
 * horizons, and cityscapes match the car's reflections 1:1.
 */
export function buildHdriSkyBox(
  scene: Scene,
  hdrTex: HDRCubeTexture | null,
  track: TrackSpec,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
): Mesh {
  if (hdrTex) {
    const sky = scene.createDefaultSkybox(hdrTex, true, 2400, 0.25, false);
    if (sky) {
      sky.name = 'vx-hdri-skybox';
      sky.infiniteDistance = true;
      return sky;
    }
  }
  return buildProceduralSkyDome(scene, track, timeOfDay, weather);
}

export function buildProceduralSkyDome(
  scene: Scene,
  track: TrackSpec,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
): Mesh {
  const dome = MeshBuilder.CreateSphere(
    'vx-skydome',
    { diameter: 2400, segments: 24, sideOrientation: Mesh.BACKSIDE },
    scene,
  );
  dome.isPickable = false;
  dome.infiniteDistance = true;
  const tex = new DynamicTexture('vx-sky-tex', { width: 512, height: 256 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, timeOfDay === 'night' ? '#040814' : track.palette.skyTop);
  grad.addColorStop(0.55, timeOfDay === 'night' ? '#101d38' : track.palette.skyHorizon);
  grad.addColorStop(1, '#121824');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  tex.update(true);
  const mat = new StandardMaterial('vx-sky-mat', scene);
  mat.emissiveTexture = tex;
  mat.diffuseTexture = tex;
  mat.disableLighting = true;
  mat.fogEnabled = false;
  mat.backFaceCulling = false;
  dome.material = mat;
  return dome;
}

export function createContactShadowTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('vx-contact-shadow', { width: 128, height: 256 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 128, 256);
  const g = ctx.createRadialGradient(64, 128, 20, 64, 128, 120);
  g.addColorStop(0, 'rgba(0,0,0,0.92)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.52)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(64, 128, 56, 114, 0, 0, Math.PI * 2);
  ctx.fill();
  tex.hasAlpha = true;
  tex.update(true);
  return tex;
}

export function hexToColor3(hex: string): Color3 {
  return Color3.FromHexString(hex);
}
