import { Color3, DynamicTexture, PBRMaterial } from '@babylonjs/core';
import type { PaintFinish } from '../../types/game';

/** Physically plausible PBR roughness reference ranges */
export const ROUGHNESS_RANGES = {
  automotivePaintGloss: { min: 0.15, max: 0.3, default: 0.21 },
  clearCoat: { min: 0.05, max: 0.18, default: 0.08 },
  automotivePaintMatte: { min: 0.45, max: 0.7, default: 0.58 },
  polishedAluminium: { min: 0.15, max: 0.35, default: 0.22 },
  chrome: { min: 0.05, max: 0.15, default: 0.09 },
  glass: { min: 0.02, max: 0.12, default: 0.05 },
  carbonFibre: { min: 0.2, max: 0.45, default: 0.32 },
  tyreRubber: { min: 0.65, max: 0.95, default: 0.82 },
  dryAsphalt: { min: 0.7, max: 0.95, default: 0.86 },
  wetAsphalt: { min: 0.2, max: 0.55, default: 0.28 },
  standingWater: { min: 0.03, max: 0.15, default: 0.06 },
  concrete: { min: 0.6, max: 0.9, default: 0.74 },
} as const;

/**
 * Applies physically based automotive paint properties with optional
 * subtle metallic flake normal perturbation & Fresnel clear-coat layer.
 */
export function tuneAutomotivePaint(
  mat: PBRMaterial,
  hexColor: string,
  finish: PaintFinish = 'metallic',
  metallic = 0.88,
  clearcoat = 1.0,
  flakeNormal?: DynamicTexture | null,
) {
  mat.albedoColor = Color3.FromHexString(hexColor);
  if (finish === 'matte') {
    mat.metallic = Math.min(0.28, metallic * 0.32);
    mat.roughness = ROUGHNESS_RANGES.automotivePaintMatte.default;
    mat.clearCoat.isEnabled = false;
    mat.bumpTexture = null;
  } else if (finish === 'pearlescent') {
    mat.metallic = Math.max(0.75, metallic);
    mat.roughness = ROUGHNESS_RANGES.automotivePaintGloss.min + 0.02;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = clearcoat;
    mat.clearCoat.roughness = ROUGHNESS_RANGES.clearCoat.default;
    mat.clearCoat.isTintEnabled = true;
    mat.clearCoat.tintColor = Color3.Lerp(Color3.FromHexString(hexColor), new Color3(1, 1, 1), 0.35);
    if (flakeNormal) {
      mat.bumpTexture = flakeNormal;
      mat.bumpTexture.level = 0.12;
    }
  } else {
    mat.metallic = Math.max(0.78, metallic);
    mat.roughness = ROUGHNESS_RANGES.automotivePaintGloss.default;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = Math.max(0.85, clearcoat);
    mat.clearCoat.roughness = ROUGHNESS_RANGES.clearCoat.default;
    if (flakeNormal) {
      mat.bumpTexture = flakeNormal;
      mat.bumpTexture.level = 0.09;
    }
  }
  mat.environmentIntensity = 1.35;
}

/**
 * Lightweight subsurface scattering / translucency approximation for pine needles,
 * palm leaves, and thin alpine vegetation (NOT applied to opaque car paint or asphalt!).
 */
export function applyVegetationTranslucency(
  mat: PBRMaterial,
  enabled: boolean,
  tintHex = '#5fa85a',
) {
  if (!enabled) {
    mat.subSurface.isTranslucencyEnabled = false;
    return;
  }
  mat.subSurface.isTranslucencyEnabled = true;
  mat.subSurface.translucencyIntensity = 0.42;
  mat.subSurface.tintColor = Color3.FromHexString(tintHex);
}

/**
 * Translucent lens glow approximation for tail-lights & indicators.
 */
export function applyTailLightTranslucency(
  mat: PBRMaterial,
  enabled: boolean,
  emissiveHex = '#ff1744',
) {
  if (!enabled) {
    mat.subSurface.isTranslucencyEnabled = false;
    return;
  }
  mat.subSurface.isTranslucencyEnabled = true;
  mat.subSurface.translucencyIntensity = 0.65;
  mat.subSurface.tintColor = Color3.FromHexString(emissiveHex);
}

/**
 * Dynamically shifts asphalt PBR material between dry and wet/rain states
 * without turning the entire road into a uniform mirror.
 */
export function applyWetRoadShading(mat: PBRMaterial, wetness: number, baseRoughness = 0.86) {
  const w = Math.max(0, Math.min(1, wetness));
  mat.roughness = baseRoughness + (ROUGHNESS_RANGES.wetAsphalt.default - baseRoughness) * w;
  mat.metallic = 0.03 + 0.14 * w;
  mat.environmentIntensity = 0.48 + 0.72 * w;
  mat.clearCoat.isEnabled = w > 0.12;
  if (mat.clearCoat.isEnabled) {
    mat.clearCoat.intensity = w * 0.72;
    mat.clearCoat.roughness = 0.24 - w * 0.14;
  }
  // Slightly darken damp asphalt albedo naturally
  const dark = 1.0 - w * 0.28;
  mat.albedoColor = new Color3(dark, dark, dark * (1.0 + w * 0.04));
}
