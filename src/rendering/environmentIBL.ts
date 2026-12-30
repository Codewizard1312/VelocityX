import {
  Color3,
  CubeTexture,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Texture,
} from '@babylonjs/core';
import type { TimeOfDay, TrackSpec, WeatherType } from '../types/game';

/**
 * Creates a procedural sky dome with vertical atmospheric gradient, sun glow,
 * horizon haze, and layered soft procedural clouds (zero external HDR downloads).
 */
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

  const tex = new DynamicTexture('vx-sky-tex', { width: 1024, height: 512 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  let topCol = track.palette.skyTop;
  let midCol = '#5c7ea3';
  let horCol = track.palette.skyHorizon;
  let sunCol = '#fff6dc';
  let cloudAlpha = weather === 'cloudy' ? 0.62 : weather === 'thunderstorm' ? 0.72 : weather === 'clear' ? 0.25 : 0.48;

  if (timeOfDay === 'sunrise') {
    topCol = '#2a3e6b';
    midCol = '#9b6b84';
    horCol = '#f8b27c';
    sunCol = '#ffe0a3';
  } else if (timeOfDay === 'sunset') {
    topCol = '#1c284f';
    midCol = '#8a4c6e';
    horCol = '#f79557';
    sunCol = '#ffcc80';
  } else if (timeOfDay === 'night') {
    topCol = '#03060f';
    midCol = '#0b142c';
    horCol = track.environmentType === 'tokyo' ? '#23163b' : '#13243e';
    sunCol = '#a8ccff';
    cloudAlpha = 0.16;
  } else if (weather === 'thunderstorm' || weather === 'rain') {
    topCol = '#1b2434';
    midCol = '#344156';
    horCol = '#5b6b80';
    sunCol = '#c8d6e5';
  } else if (weather === 'dust') {
    topCol = '#5c6478';
    midCol = '#b88b62';
    horCol = '#e6b888';
  }

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topCol);
  grad.addColorStop(0.36, midCol);
  grad.addColorStop(0.54, horCol);
  grad.addColorStop(0.66, horCol);
  grad.addColorStop(1, '#121824');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Stars at night
  if (timeOfDay === 'night') {
    for (let i = 0; i < 240; i++) {
      const sx = Math.random() * 1024;
      const sy = Math.random() * 230;
      const r = Math.random() * 1.3 + 0.4;
      ctx.fillStyle = `rgba(220,238,255,${0.25 + Math.random() * 0.7})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun / Moon radial glow halo
  const sunX = 720;
  const sunY = timeOfDay === 'day' ? 148 : 226;
  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 155);
  sg.addColorStop(0, sunCol);
  sg.addColorStop(0.18, `${sunCol}aa`);
  sg.addColorStop(0.55, `${horCol}44`);
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 155, 0, Math.PI * 2);
  ctx.fill();

  // Layered soft procedural clouds
  for (let i = 0; i < 56; i++) {
    const cx = Math.random() * 1024;
    const cy = 65 + Math.random() * 185;
    const rx = 55 + Math.random() * 140;
    const ry = 14 + Math.random() * 34;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    const bright = timeOfDay === 'night' ? '140,170,220' : timeOfDay === 'sunset' ? '255,210,175' : '242,246,252';
    cg.addColorStop(0, `rgba(${bright},${cloudAlpha * (0.45 + Math.random() * 0.45)})`);
    cg.addColorStop(1, `rgba(${bright},0)`);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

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

/**
 * Generates an equirectangular-style procedural environment reflection map
 * using a Babylon CubeTexture from 6 canvas faces (zero network fetch, genuine IBL!).
 */
export function applyProceduralIBL(
  scene: Scene,
  topHex: string,
  horizonHex: string,
  groundHex: string,
  accentHex: string,
  intensity = 1.0,
) {
  const size = 64;
  const makeFace = (type: 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz'): string => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    if (type === 'py') {
      const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size * 0.75);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, topHex);
      g.addColorStop(1, horizonHex);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    } else if (type === 'ny') {
      ctx.fillStyle = groundHex;
      ctx.fillRect(0, 0, size, size);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, topHex);
      g.addColorStop(0.46, horizonHex);
      g.addColorStop(0.54, accentHex);
      g.addColorStop(0.64, groundHex);
      g.addColorStop(1, groundHex);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      // Soft studio strip reflection highlight
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(size * 0.12, size * 0.2, size * 0.76, size * 0.08);
    }
    return c.toDataURL('image/png');
  };

  const faces = [
    makeFace('px'),
    makeFace('py'),
    makeFace('pz'),
    makeFace('nx'),
    makeFace('ny'),
    makeFace('nz'),
  ];
  try {
    const envTex = CubeTexture.CreateFromImages(faces, scene, true);
    envTex.level = intensity;
    scene.environmentTexture = envTex;
    scene.environmentIntensity = intensity;
  } catch {
    scene.environmentIntensity = 0.75;
  }
}

export function createContactShadowTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('vx-contact-shadow', { width: 128, height: 256 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 128, 256);
  const g = ctx.createRadialGradient(64, 128, 18, 64, 128, 118);
  g.addColorStop(0, 'rgba(0,0,0,0.88)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.52)');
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
