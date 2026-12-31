import { DynamicTexture, Scene, Texture } from '@babylonjs/core';
import type { TrackSpec } from '../types/game';

export interface TextureBundle {
  road: DynamicTexture;
  roadNormal: DynamicTexture;
  roadRoughness: DynamicTexture;
  carbon: DynamicTexture;
  carbonNormal: DynamicTexture;
  curb: DynamicTexture;
  building: DynamicTexture;
  buildingNeon: DynamicTexture;
  startBanner: DynamicTexture;
  plate: DynamicTexture;
  policeDecal: DynamicTexture;
  barrier: DynamicTexture;
  particleSoft: DynamicTexture;
  skidMark: DynamicTexture;
  ground: DynamicTexture;
  foliage: DynamicTexture;
  sponsor: DynamicTexture;
}

// Fast deterministic pseudo-random generator (zero GC overhead)
function hash2d(x: number, y: number, seed = 1337): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function buildNormalFromHeight(
  scene: Scene,
  name: string,
  size: number,
  heights: Float32Array,
  strength: number,
): DynamicTexture {
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const i = (y * size + x) * 4;
      data[i] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.update(true);
  return tex;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const n = parseInt(c, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createRoadTextures(scene: Scene, track: TrackSpec) {
  const size = 256; // crisp + fast CPU generation & GPU memory friendly
  const tex = new DynamicTexture(`road-${track.id}`, { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const roughTex = new DynamicTexture(`road-r-${track.id}`, { width: size, height: size }, scene, true);
  const rctx = roughTex.getContext() as unknown as CanvasRenderingContext2D;
  const rImg = rctx.createImageData(size, size);
  const rd = rImg.data;

  const heights = new Float32Array(size * size);
  const [br, bg, bb] = hexToRgb(track.palette.roadColor);
  const isWet = track.surface === 'wet';

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const fine = hash2d(x, y, 17);
      const med = hash2d(x >> 2, y >> 2, 41);
      const coarse = hash2d(x >> 4, y >> 4, 97);

      // Tire wear dark strips in left & right lanes
      const wearL = Math.exp(-Math.pow((u - 0.27) / 0.11, 2));
      const wearR = Math.exp(-Math.pow((u - 0.73) / 0.11, 2));
      const shoulder = Math.exp(-Math.pow(u / 0.06, 2)) + Math.exp(-Math.pow((u - 1) / 0.06, 2));
      const darken = 1 - (wearL + wearR) * 0.22 - shoulder * 0.3;

      const grit = (fine - 0.5) * 26 + (med - 0.5) * 14;
      const puddleMask =
        isWet && Math.sin(u * Math.PI * 6 + v * Math.PI * 2) * Math.cos(v * Math.PI * 4 - u * 3) > 0.38
          ? 1
          : 0;

      // Subtle hairline crack line
      const crack =
        Math.abs(Math.sin((u + coarse * 0.04) * 18) * 0.06 + (u - 0.38)) < 0.004 && med > 0.45 ? 0.55 : 1;

      const hVal = fine * 0.55 + med * 0.3 + coarse * 0.15 - (puddleMask ? 0.35 : 0);
      heights[y * size + x] = hVal * crack;

      const idx = (y * size + x) * 4;
      const pDark = puddleMask ? 0.72 : 1.0;
      d[idx] = Math.max(0, Math.min(255, Math.round((br + grit) * darken * pDark * crack)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round((bg + grit) * darken * pDark * crack)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round((bb + grit + (puddleMask ? 14 : 0)) * darken * pDark * crack)));
      d[idx + 3] = 255;

      // Roughness map (lower value = shinier reflection)
      const roughVal = puddleMask
        ? 68
        : isWet
          ? Math.round(125 + fine * 28)
          : Math.round(205 + fine * 22 - (wearL + wearR) * 20);
      rd[idx] = roughVal;
      rd[idx + 1] = roughVal;
      rd[idx + 2] = roughVal;
      rd[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  // Subtle asphalt patch rectangle for realism
  ctx.fillStyle = 'rgba(15,18,24,0.22)';
  ctx.fillRect(size * 0.16, size * 0.32, size * 0.14, size * 0.18);

  // Drainage grate along shoulder edges
  ctx.fillStyle = 'rgba(20,24,30,0.65)';
  ctx.fillRect(4, size * 0.45, 7, 16);
  ctx.fillRect(size - 11, size * 0.12, 7, 16);

  // Crisp outer white reflective shoulder stripes
  ctx.fillStyle = track.palette.lineColor;
  ctx.fillRect(14, 0, 5, size);
  ctx.fillRect(size - 19, 0, 5, size);

  // Center & lane markings
  if (track.environmentType === 'gp') {
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    for (let y = 0; y < size; y += 64) {
      ctx.fillRect(size * 0.5 - 2, y + 8, 4, 34);
    }
  } else {
    ctx.fillStyle = track.environmentType === 'tokyo' || track.environmentType === 'singapore' ? '#60d6ff' : '#f4b942';
    ctx.fillRect(size * 0.5 - 5, 0, 3, size);
    ctx.fillRect(size * 0.5 + 2, 0, 3, size);
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    for (let y = 0; y < size; y += 48) {
      ctx.fillRect(size * 0.27, y, 2.5, 22);
      ctx.fillRect(size * 0.72, y, 2.5, 22);
    }
  }

  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  tex.update(true);

  roughTex.wrapU = Texture.CLAMP_ADDRESSMODE;
  roughTex.wrapV = Texture.WRAP_ADDRESSMODE;
  roughTex.update(true);

  const roadNormal = buildNormalFromHeight(scene, `road-n-${track.id}`, size, heights, 0.25);
  return { road: tex, roadNormal, roadRoughness: roughTex };
}

export function createCarbonTextures(scene: Scene) {
  const size = 64;
  const tex = new DynamicTexture('carbon', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const heights = new Float32Array(size * size);
  const step = 8;
  ctx.fillStyle = '#12161f';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const alt = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = alt ? '#282f3d' : '#10141c';
      ctx.fillRect(x, y, step / 2, step);
      ctx.fillStyle = alt ? '#1b202b' : '#31394a';
      ctx.fillRect(x + step / 2, y, step / 2, step / 2);
      for (let yy = 0; yy < step; yy++) {
        for (let xx = 0; xx < step; xx++) {
          heights[(y + yy) * size + (x + xx)] = alt ? (xx < step / 2 ? 0.85 : 0.35) : (yy < step / 2 ? 0.85 : 0.3);
        }
      }
    }
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 5;
  tex.vScale = 5;
  tex.update(true);
  const carbonNormal = buildNormalFromHeight(scene, 'carbon-n', size, heights, 2.2);
  carbonNormal.uScale = 5;
  carbonNormal.vScale = 5;
  return { carbon: tex, carbonNormal };
}

export function createCurbTexture(scene: Scene, colorA: string, colorB: string): DynamicTexture {
  const tex = new DynamicTexture('curb', { width: 64, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, i * 32, 64, 32);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, i * 32, 8, 32);
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.update(true);
  return tex;
}

export function createBuildingTexture(scene: Scene, track: TrackSpec, isNight: boolean, neon: boolean): DynamicTexture {
  const tex = new DynamicTexture(neon ? 'bldg-neon' : 'bldg', { width: 256, height: 256 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const base =
    track.environmentType === 'monaco'
      ? '#d8c3a5'
      : track.environmentType === 'dubai'
        ? '#48607e'
        : track.environmentType === 'himalaya'
          ? '#6f675e'
          : isNight
            ? '#0c1222'
            : '#3e4c62';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Architectural mullions / spandrel bands
  ctx.fillStyle = isNight ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.14)';
  for (let y = 0; y < 256; y += 22) ctx.fillRect(0, y, 256, 3);

  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 8; col++) {
      const x = 8 + col * 30;
      const y = 6 + row * 22;
      const r = hash2d(col, row, neon ? 7 : 3);
      if (isNight) {
        if (r > 0.34) {
          ctx.fillStyle = neon
            ? r > 0.8
              ? '#00e5ff'
              : r > 0.64
                ? '#ff3ea5'
                : '#ffd98e'
            : r > 0.72
              ? '#9ed4ff'
              : '#ffe6ad';
        } else {
          ctx.fillStyle = '#151e32';
        }
      } else if (track.environmentType === 'monaco') {
        ctx.fillStyle = r > 0.5 ? '#5b768f' : '#3a4a5a';
      } else {
        ctx.fillStyle = r > 0.45 ? '#8fc3e6' : '#2a3c54';
      }
      ctx.fillRect(x, y, 21, 13);
    }
  }

  // Original fictional neon storefront band for Tokyo/Singapore
  if (neon) {
    ctx.fillStyle = '#ff2e93';
    ctx.fillRect(0, 216, 256, 26);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(8, 220, 240, 18);
    ctx.fillStyle = '#00f0ff';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VX-09 · NEO DRIVE · KINETIC', 128, 234);
  }

  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.update(true);
  return tex;
}

export function createStartBannerTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('start-banner', { width: 512, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 128);
  const sq = 16;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 72; x += sq) {
      ctx.fillStyle = ((x + y) / sq) % 2 === 0 ? '#ffffff' : '#111622';
      ctx.fillRect(x, y, sq, sq);
      ctx.fillRect(512 - 72 + x, y, sq, sq);
    }
  }
  const grad = ctx.createLinearGradient(72, 0, 440, 0);
  grad.addColorStop(0, '#00e5ff');
  grad.addColorStop(0.5, '#ff2e93');
  grad.addColorStop(1, '#00e5ff');
  ctx.fillStyle = grad;
  ctx.fillRect(72, 0, 368, 7);
  ctx.fillRect(72, 121, 368, 7);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 44px Orbitron, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VELOCITY X', 256, 66);
  tex.update(true);
  return tex;
}

export function createSponsorTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('sponsor', { width: 512, height: 96 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#0e1524';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#00e5ff';
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillStyle = '#ff1744';
  ctx.fillRect(0, 88, 512, 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX AERO   ·   VELOCITY X', 256, 48);
  tex.update(true);
  return tex;
}

export function createPlateTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('vx-plate', { width: 256, height: 64 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#0c1018';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#ff1744';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.font = 'italic 900 32px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('VELOCITY', 108, 34);
  ctx.fillStyle = '#ff1744';
  ctx.fillText('X', 210, 34);
  tex.update(true);
  return tex;
}

export function createPoliceDecalTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('police-decal', { width: 256, height: 96 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 78, 256, 18);
  ctx.fillStyle = '#111827';
  ctx.font = '900 36px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SECURITY', 128, 49);
  tex.update(true);
  return tex;
}

export function createBarrierTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('barrier', { width: 256, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1d4ed8';
  for (let x = -64; x < 320; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 32, 0); ctx.lineTo(x, 128); ctx.lineTo(x - 32, 128); ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.arc(128, 64, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(114, 59, 28, 10);
  tex.update(true);
  return tex;
}

export function createParticleSoftTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('particle-soft', { width: 64, height: 64 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  tex.hasAlpha = true;
  tex.update(true);
  return tex;
}

export function createSkidMarkTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('skid-mark', { width: 64, height: 64 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(8,8,10,0)');
  g.addColorStop(0.2, 'rgba(8,8,10,0.75)');
  g.addColorStop(0.8, 'rgba(8,8,10,0.75)');
  g.addColorStop(1, 'rgba(8,8,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  tex.hasAlpha = true;
  tex.update(true);
  return tex;
}

export function createFoliageTexture(scene: Scene, track: TrackSpec): DynamicTexture {
  const tex = new DynamicTexture('foliage', { width: 64, height: 64 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const img = ctx.createImageData(64, 64);
  const base = track.environmentType === 'himalaya' ? [34, 62, 42] : [44, 96, 50];
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const n = (hash2d(x, y, 55) - 0.5) * 34;
      const i = (y * 64 + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, base[0] + n));
      img.data[i + 1] = Math.max(0, Math.min(255, base[1] + n * 1.2));
      img.data[i + 2] = Math.max(0, Math.min(255, base[2] + n * 0.7));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.update(true);
  return tex;
}

export function createGroundTexture(scene: Scene, track: TrackSpec): DynamicTexture {
  const size = 128;
  const tex = new DynamicTexture(`ground-${track.id}`, { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  const [br, bg, bb] = hexToRgb(track.palette.groundColor);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = (hash2d(x, y, 19) - 0.5) * 24 + (hash2d(x >> 3, y >> 3, 73) - 0.5) * 20;
      const i = (y * size + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, br + n));
      img.data[i + 1] = Math.max(0, Math.min(255, bg + n));
      img.data[i + 2] = Math.max(0, Math.min(255, bb + n));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 56;
  tex.vScale = 56;
  tex.update(true);
  return tex;
}

export function createTextureBundle(
  scene: Scene,
  track: TrackSpec,
  isNight: boolean,
): TextureBundle {
  const { road, roadNormal, roadRoughness } = createRoadTextures(scene, track);
  const { carbon, carbonNormal } = createCarbonTextures(scene);
  return {
    road,
    roadNormal,
    roadRoughness,
    carbon,
    carbonNormal,
    curb: createCurbTexture(scene, track.palette.curbA, track.palette.curbB),
    building: createBuildingTexture(scene, track, isNight, false),
    buildingNeon: createBuildingTexture(scene, track, true, true),
    startBanner: createStartBannerTexture(scene),
    plate: createPlateTexture(scene),
    policeDecal: createPoliceDecalTexture(scene),
    barrier: createBarrierTexture(scene),
    particleSoft: createParticleSoftTexture(scene),
    skidMark: createSkidMarkTexture(scene),
    ground: createGroundTexture(scene, track),
    foliage: createFoliageTexture(scene, track),
    sponsor: createSponsorTexture(scene),
  };
}
