import { DynamicTexture, Scene, Texture } from '@babylonjs/core';
import type { TrackSpec } from '../types/game';

export interface TextureBundle {
  road: DynamicTexture;
  carbon: DynamicTexture;
  curb: DynamicTexture;
  building: DynamicTexture;
  buildingNeon: DynamicTexture;
  startBanner: DynamicTexture;
  plate: DynamicTexture;
  policeDecal: DynamicTexture;
  barrier: DynamicTexture;
  particleSoft: DynamicTexture;
  ground: DynamicTexture;
}

function makeNoise(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number, count: number) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
    const sz = Math.random() * 2.5 + 0.5;
    ctx.fillRect(x, y, sz, sz);
  }
}

export function createRoadTexture(scene: Scene, track: TrackSpec): DynamicTexture {
  const tex = new DynamicTexture(`road-${track.id}`, { width: 512, height: 512 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const w = 512;
  const h = 512;

  ctx.fillStyle = track.palette.roadColor;
  ctx.fillRect(0, 0, w, h);

  const gradL = ctx.createLinearGradient(0, 0, w, 0);
  gradL.addColorStop(0, 'rgba(0,0,0,0.28)');
  gradL.addColorStop(0.18, 'rgba(0,0,0,0.05)');
  gradL.addColorStop(0.3, 'rgba(0,0,0,0.18)');
  gradL.addColorStop(0.5, 'rgba(255,255,255,0.03)');
  gradL.addColorStop(0.7, 'rgba(0,0,0,0.18)');
  gradL.addColorStop(0.82, 'rgba(0,0,0,0.05)');
  gradL.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = gradL;
  ctx.fillRect(0, 0, w, h);

  makeNoise(ctx, w, h, track.surface === 'wet' ? 0.14 : 0.18, 9000);

  if (track.surface === 'wet') {
    for (let i = 0; i < 18; i++) {
      const px = Math.random() * w;
      const py = Math.random() * h;
      const rx = 25 + Math.random() * 55;
      const ry = 35 + Math.random() * 85;
      const pg = ctx.createRadialGradient(px, py, 2, px, py, ry);
      pg.addColorStop(0, 'rgba(120,170,255,0.16)');
      pg.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = track.palette.lineColor;
  ctx.fillRect(26, 0, 11, h);
  ctx.fillRect(w - 37, 0, 11, h);

  if (track.environmentType === 'gp') {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let y = 0; y < h; y += 96) {
      ctx.fillRect(w * 0.5 - 4, y + 12, 8, 52);
    }
  } else {
    ctx.fillStyle = track.environmentType === 'tokyo' ? '#58c4ff' : '#f4b942';
    ctx.fillRect(w * 0.5 - 10, 0, 6, h);
    ctx.fillRect(w * 0.5 + 4, 0, 6, h);
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    for (let y = 0; y < h; y += 84) {
      ctx.fillRect(w * 0.27, y, 5, 36);
      ctx.fillRect(w * 0.72, y, 5, 36);
    }
  }

  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  tex.update(true);
  return tex;
}

export function createCarbonTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('carbon', { width: 128, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#13161c';
  ctx.fillRect(0, 0, 128, 128);
  const step = 16;
  for (let y = 0; y < 128; y += step) {
    for (let x = 0; x < 128; x += step) {
      const alt = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = alt ? '#232833' : '#0f1218';
      ctx.fillRect(x, y, step * 0.5, step);
      ctx.fillStyle = alt ? '#1a1e28' : '#2b313e';
      ctx.fillRect(x + step * 0.5, y, step * 0.5, step * 0.5);
    }
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 6;
  tex.vScale = 6;
  tex.update(true);
  return tex;
}

export function createCurbTexture(scene: Scene, colorA: string, colorB: string): DynamicTexture {
  const tex = new DynamicTexture('curb', { width: 64, height: 256 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, i * 64, 64, 64);
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.update(true);
  return tex;
}

export function createBuildingTexture(scene: Scene, isNight: boolean, neon: boolean): DynamicTexture {
  const tex = new DynamicTexture(neon ? 'bldg-neon' : 'bldg', { width: 256, height: 512 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = isNight ? '#0e1320' : '#4a5568';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = isNight ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.09)';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(0, y, 256, 4);
  }
  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 8; col++) {
      const x = 10 + col * 30;
      const y = 12 + row * 25;
      const lit = Math.random() > (isNight ? 0.35 : 0.68);
      if (isNight) {
        if (lit) {
          const r = Math.random();
          ctx.fillStyle = neon
            ? r < 0.35
              ? '#00e5ff'
              : r < 0.65
                ? '#ff3ea5'
                : '#ffe082'
            : r < 0.6
              ? '#ffe8b0'
              : '#9ad8ff';
        } else {
          ctx.fillStyle = '#182236';
        }
      } else {
        ctx.fillStyle = lit ? '#a8d5f2' : '#2d3a4e';
      }
      ctx.fillRect(x, y, 20, 14);
    }
  }
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.update(true);
  return tex;
}

export function createStartBannerTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('start-banner', { width: 1024, height: 192 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 1024, 192);
  const sq = 24;
  for (let y = 0; y < 192; y += sq) {
    for (let x = 0; x < 144; x += sq) {
      ctx.fillStyle = ((x + y) / sq) % 2 === 0 ? '#ffffff' : '#111622';
      ctx.fillRect(x, y, sq, sq);
      ctx.fillRect(1024 - 144 + x, y, sq, sq);
    }
  }
  const grad = ctx.createLinearGradient(144, 0, 880, 0);
  grad.addColorStop(0, '#00e5ff');
  grad.addColorStop(0.5, '#ff2e93');
  grad.addColorStop(1, '#00e5ff');
  ctx.fillStyle = grad;
  ctx.fillRect(144, 0, 736, 10);
  ctx.fillRect(144, 182, 736, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 84px Orbitron, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VELOCITY X', 512, 96);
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
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x, 128);
    ctx.lineTo(x - 32, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(128, 64, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(114, 59, 28, 10);
  tex.update(true);
  return tex;
}

export function createParticleSoftTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('particle-soft', { width: 128, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  tex.hasAlpha = true;
  tex.update(true);
  return tex;
}

export function createGroundTexture(scene: Scene, track: TrackSpec): DynamicTexture {
  const tex = new DynamicTexture(`ground-${track.id}`, { width: 256, height: 256 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = track.palette.groundColor;
  ctx.fillRect(0, 0, 256, 256);
  makeNoise(ctx, 256, 256, 0.16, 4500);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 50;
  tex.vScale = 50;
  tex.update(true);
  return tex;
}

export function createTextureBundle(
  scene: Scene,
  track: TrackSpec,
  isNight: boolean,
): TextureBundle {
  return {
    road: createRoadTexture(scene, track),
    carbon: createCarbonTexture(scene),
    curb: createCurbTexture(scene, track.palette.curbA, track.palette.curbB),
    building: createBuildingTexture(scene, isNight, false),
    buildingNeon: createBuildingTexture(scene, true, true),
    startBanner: createStartBannerTexture(scene),
    plate: createPlateTexture(scene),
    policeDecal: createPoliceDecalTexture(scene),
    barrier: createBarrierTexture(scene),
    particleSoft: createParticleSoftTexture(scene),
    ground: createGroundTexture(scene, track),
  };
}
