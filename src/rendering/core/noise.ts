import { DynamicTexture, Scene, Texture } from '@babylonjs/core';

/**
 * Deterministic procedural noise library (Perlin gradient, fBM, Worley/Voronoi,
 * and domain warping) used to enhance photographic PBR textures with subtle
 * metallic paint flakes, carbon weave micro-detail, asphalt wear, and puddle masks.
 * All expensive noise is baked once into textures (zero per-frame CPU cost!).
 */

function hash2(x: number, y: number, seed: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Tileable-friendly 2D Perlin-style gradient noise in [-1, 1] */
export function perlin2D(x: number, y: number, seed = 1): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const gradDot = (gx: number, gy: number, dx: number, dy: number) => {
    const angle = hash2(gx, gy, seed) * Math.PI * 2;
    return Math.cos(angle) * dx + Math.sin(angle) * dy;
  };

  const n00 = gradDot(xi, yi, xf, yf);
  const n10 = gradDot(xi + 1, yi, xf - 1, yf);
  const n01 = gradDot(xi, yi + 1, xf, yf - 1);
  const n11 = gradDot(xi + 1, yi + 1, xf - 1, yf - 1);

  const u = fade(xf);
  const v = fade(yf);
  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}

/** Fractal Brownian Motion (fBM) returning normalized [0, 1] */
export function fbm2D(
  x: number,
  y: number,
  octaves = 4,
  lacunarity = 2.02,
  gain = 0.5,
  seed = 1,
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let maxAmp = 0;
  for (let i = 0; i < octaves; i++) {
    sum += (perlin2D(x * freq, y * freq, seed + i * 17) * 0.5 + 0.5) * amp;
    maxAmp += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return maxAmp > 0 ? Math.max(0, Math.min(1, sum / maxAmp)) : 0.5;
}

/** Worley / Voronoi cellular noise returning distance to nearest feature point in [0, 1] */
export function voronoi2D(x: number, y: number, seed = 7): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let minDist = 10;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = xi + dx;
      const cy = yi + dy;
      const px = cx + hash2(cx, cy, seed);
      const py = cy + hash2(cx, cy, seed + 31);
      const d = Math.hypot(px - x, py - y);
      if (d < minDist) minDist = d;
    }
  }
  return Math.max(0, Math.min(1, minDist));
}

/** Domain-warped fBM for natural puddle contours & rock erosion */
export function warpedFbm2D(x: number, y: number, warpStrength = 1.6, seed = 3): number {
  const wx = fbm2D(x + 5.2, y + 1.3, 3, 2.0, 0.5, seed) - 0.5;
  const wy = fbm2D(x + 1.7, y + 9.2, 3, 2.0, 0.5, seed + 11) - 0.5;
  return fbm2D(x + wx * warpStrength, y + wy * warpStrength, 4, 2.05, 0.52, seed + 23);
}

/**
 * Bakes a subtle metallic automotive paint flake tangent-space normal map.
 * Uses deterministic high-frequency Voronoi cells with very soft perturbation
 * so metallic clear-coat sparkles realistically without looking grainy.
 */
export function bakeMetallicFlakeNormalMap(scene: Scene, size = 128): DynamicTexture {
  const tex = new DynamicTexture('vx-flake-normal', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = hash2(x, y, 101) * 2 - 1;
      const ny = hash2(x, y, 211) * 2 - 1;
      const sparkle = voronoi2D((x / size) * 28, (y / size) * 28, 37);
      const strength = sparkle < 0.35 ? 0.14 : 0.05;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * strength * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * strength * 0.5 + 0.5) * 255);
      data[idx + 2] = 250;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 14;
  tex.vScale = 14;
  tex.update(false);
  return tex;
}

/**
 * Bakes a seamless-feel domain-warped puddle wetness mask (grayscale + alpha)
 * where bright smooth centers represent standing water puddles and dark areas damp asphalt.
 */
export function bakePuddleWetnessMask(scene: Scene, size = 256, seed = 19): DynamicTexture {
  const tex = new DynamicTexture('vx-puddle-mask', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 5.0;
      const v = (y / size) * 5.0;
      const n = warpedFbm2D(u, v, 1.4, seed);
      const cell = 1 - voronoi2D(u * 0.85, v * 0.85, seed + 5);
      const dx = (x / size) * 2 - 1;
      const dy = (y / size) * 2 - 1;
      const radial = Math.max(0, 1 - Math.hypot(dx, dy) * 1.08);
      const smoothEdge = radial * radial * (3 - 2 * radial);
      const pool = Math.max(0, Math.min(1, (n * 0.72 + cell * 0.38 - 0.5) * 3.2)) * smoothEdge;
      const idx = (y * size + x) * 4;
      const c = Math.round(pool * 255);
      data[idx] = c;
      data[idx + 1] = c;
      data[idx + 2] = c;
      data[idx + 3] = c;
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.hasAlpha = true;
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.update(false);
  return tex;
}

/** Bakes a fine 2x2 twill carbon-fibre tangent-space normal map */
export function bakeCarbonWeaveNormalMap(scene: Scene, size = 64): DynamicTexture {
  const tex = new DynamicTexture('vx-carbon-normal', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cellX = Math.floor(x / 4);
      const cellY = Math.floor(y / 4);
      const isHoriz = ((cellX + cellY) % 4) < 2;
      const lx = (x % 4) / 4 - 0.5;
      const ly = (y % 4) / 4 - 0.5;
      const dx = isHoriz ? Math.sin(lx * Math.PI) * 0.35 : 0;
      const dy = isHoriz ? 0 : Math.sin(ly * Math.PI) * 0.35;
      const micro = (fbm2D(x * 0.3, y * 0.3, 2, 2.0, 0.5, 9) - 0.5) * 0.08;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((dx + micro) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((dy + micro) * 0.5 + 0.5) * 255);
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 12;
  tex.vScale = 12;
  tex.update(false);
  return tex;
}

/** Bakes a subtle asphalt wear & oil-stain decal texture using fBM + Voronoi cracks */
export function bakeRoadWearOverlay(scene: Scene, size = 256): DynamicTexture {
  const tex = new DynamicTexture('vx-road-wear', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 6;
      const v = (y / size) * 6;
      const agg = fbm2D(u * 4, v * 4, 3, 2.1, 0.5, 51);
      const crack = voronoi2D(u * 1.8, v * 1.8, 73);
      const crackMask = crack < 0.06 ? 0.35 : 0;
      const stain = Math.max(0, warpedFbm2D(u, v, 1.2, 89) - 0.6) * 0.8;
      const shade = Math.max(0.25, Math.min(1, 0.82 - crackMask - stain * 0.45 + (agg - 0.5) * 0.14));
      const idx = (y * size + x) * 4;
      const val = Math.round(shade * 255);
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = Math.round(Math.min(1, crackMask + stain) * 185);
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.hasAlpha = true;
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.update(false);
  return tex;
}
