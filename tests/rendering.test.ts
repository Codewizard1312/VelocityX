import { describe, expect, it } from 'vitest';
import { fbm2D, perlin2D, voronoi2D, warpedFbm2D } from '../src/rendering/core/noise';
import { ROUGHNESS_RANGES } from '../src/rendering/materials/surfaceMaterials';
import {
  computeMotionBlurStrength,
  resolveColorGradingProfile,
} from '../src/rendering/postprocessing/renderPipeline';
import { TRACK_CATALOG } from '../src/tracks/trackCatalog';

describe('V6 Photorealistic Rendering Engine core math', () => {
  it('generates deterministic bounded procedural noise (Perlin, fBM, Voronoi, warped fBM)', () => {
    const p1 = perlin2D(1.37, 2.91, 5);
    const p2 = perlin2D(1.37, 2.91, 5);
    expect(p1).toBe(p2);
    expect(p1).toBeGreaterThanOrEqual(-1);
    expect(p1).toBeLessThanOrEqual(1);

    const f = fbm2D(3.2, 4.7, 4, 2.02, 0.5, 3);
    expect(f).toBeGreaterThanOrEqual(0);
    expect(f).toBeLessThanOrEqual(1);

    const v = voronoi2D(2.5, 1.8, 11);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);

    const w1 = warpedFbm2D(1.1, 2.2, 1.5, 9);
    const w2 = warpedFbm2D(6.4, 7.8, 1.5, 9);
    expect(w1).toBeGreaterThanOrEqual(0);
    expect(w1).toBeLessThanOrEqual(1);
    expect(w1).not.toBe(w2);
  });

  it('maintains physically plausible PBR roughness ordering', () => {
    expect(ROUGHNESS_RANGES.glass.default).toBeLessThan(ROUGHNESS_RANGES.clearCoat.default);
    expect(ROUGHNESS_RANGES.clearCoat.default).toBeLessThan(ROUGHNESS_RANGES.automotivePaintGloss.default);
    expect(ROUGHNESS_RANGES.standingWater.default).toBeLessThan(ROUGHNESS_RANGES.wetAsphalt.default);
    expect(ROUGHNESS_RANGES.wetAsphalt.default).toBeLessThan(ROUGHNESS_RANGES.dryAsphalt.default);
  });

  it('resolves all 4 distinct colour grading profiles accurately', () => {
    const tokyo = TRACK_CATALOG.find((t) => t.id === 'tokyo-neon')!;
    const himalaya = TRACK_CATALOG.find((t) => t.id === 'himalayan-drift')!;
    expect(resolveColorGradingProfile('auto', null, 'day', 'clear')).toBe('studio');
    expect(resolveColorGradingProfile('auto', tokyo, 'night', 'rain')).toBe('neon');
    expect(resolveColorGradingProfile('auto', himalaya, 'day', 'rain')).toBe('alpine');
    expect(resolveColorGradingProfile('auto', himalaya, 'sunset', 'clear')).toBe('sunset');
    expect(resolveColorGradingProfile('neon', himalaya, 'day', 'clear')).toBe('neon');
  });

  it('computes speed-dependent motion blur ramp and honors reduced motion', () => {
    expect(computeMotionBlurStrength(20, false, 'high', false)).toBe(0);
    const s80 = computeMotionBlurStrength(80, false, 'medium', false);
    const s160 = computeMotionBlurStrength(160, false, 'medium', false);
    const s280 = computeMotionBlurStrength(280, false, 'medium', false);
    const sNitro = computeMotionBlurStrength(280, true, 'medium', false);
    expect(s80).toBeGreaterThan(0);
    expect(s160).toBeGreaterThan(s80);
    expect(s280).toBeGreaterThan(s160);
    expect(sNitro).toBeGreaterThan(s280);
    expect(computeMotionBlurStrength(320, true, 'high', true)).toBe(0);
    expect(computeMotionBlurStrength(320, true, 'off', false)).toBe(0);
  });
});
