import type { GraphicsPreset, GraphicsSettings } from '../types/game';

export interface HardwareProfile {
  webgpuSupported: boolean;
  webgl2Supported: boolean;
  rendererName: string;
  cpuCores: number;
  deviceMemoryGb: number | null;
  screenWidth: number;
  screenHeight: number;
  devicePixelRatio: number;
  isSoftwareRenderer: boolean;
  isIntegratedLikely: boolean;
  recommendedPreset: GraphicsPreset;
}

export function detectHardwareProfile(): HardwareProfile {
  const webgpuSupported = typeof navigator !== 'undefined' && 'gpu' in navigator;
  let webgl2Supported = false;
  let rendererName = 'Unknown GPU';
  let isSoftwareRenderer = false;

  if (typeof document !== 'undefined') {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') as WebGL2RenderingContext | null;
      if (gl) {
        webgl2Supported = true;
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || 'WebGL2 GPU');
        }
        isSoftwareRenderer = /swiftshader|llvmpipe|software/i.test(rendererName);
      }
    } catch {
      // ignore probe failure
    }
  }

  const cpuCores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  const deviceMemoryGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as any).deviceMemory)
      : null;

  const isIntegratedLikely =
    isSoftwareRenderer ||
    /intel|uhd|iris|radeon(tm) graphics|adreno|mali|apple gpu/i.test(rendererName) ||
    (deviceMemoryGb !== null && deviceMemoryGb <= 8);

  let recommendedPreset: GraphicsPreset = 'MEDIUM';
  if (isSoftwareRenderer) {
    recommendedPreset = 'POTATO';
  } else if (/intel.*uhd|iris xe/i.test(rendererName) || (deviceMemoryGb !== null && deviceMemoryGb <= 8)) {
    recommendedPreset = 'LOW';
  } else if (/rtx|rx 6|rx 7|rx 9|radeon pro|m[234] (pro|max)/i.test(rendererName)) {
    recommendedPreset = webgpuSupported ? 'ULTRA' : 'HIGH';
  } else if (!isIntegratedLikely) {
    recommendedPreset = 'HIGH';
  }

  return {
    webgpuSupported,
    webgl2Supported,
    rendererName,
    cpuCores,
    deviceMemoryGb,
    screenWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
    screenHeight: typeof window !== 'undefined' ? window.innerHeight : 720,
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : 1,
    isSoftwareRenderer,
    isIntegratedLikely,
    recommendedPreset,
  };
}

export const GRAPHICS_PRESETS: Record<GraphicsPreset, Partial<GraphicsSettings>> = {
  POTATO: {
    preset: 'POTATO',
    resolutionScale: 0.58,
    shadows: false,
    bloom: false,
    motionBlur: false,
    particles: false,
    reflections: false,
    weatherIntensity: 0.25,
    opponentCount: 3,
    shadowQuality: 'off',
    reflectionQuality: 'off',
    particleQuality: 'off',
    antialiasing: false,
    depthOfField: false,
    adaptiveResolution: true,
  },
  LOW: {
    preset: 'LOW',
    resolutionScale: 0.72,
    shadows: false,
    bloom: false,
    motionBlur: false,
    particles: true,
    reflections: false,
    weatherIntensity: 0.45,
    opponentCount: 3,
    shadowQuality: 'off',
    reflectionQuality: 'low',
    particleQuality: 'low',
    antialiasing: false,
    depthOfField: false,
    adaptiveResolution: true,
  },
  MEDIUM: {
    preset: 'MEDIUM',
    resolutionScale: 0.88,
    shadows: true,
    bloom: true,
    motionBlur: false,
    particles: true,
    reflections: true,
    weatherIntensity: 0.7,
    opponentCount: 4,
    shadowQuality: 'low',
    reflectionQuality: 'medium',
    particleQuality: 'medium',
    antialiasing: true,
    depthOfField: false,
    adaptiveResolution: true,
  },
  HIGH: {
    preset: 'HIGH',
    resolutionScale: 1.0,
    shadows: true,
    bloom: true,
    motionBlur: true,
    particles: true,
    reflections: true,
    weatherIntensity: 0.88,
    opponentCount: 5,
    shadowQuality: 'medium',
    reflectionQuality: 'high',
    particleQuality: 'high',
    antialiasing: true,
    depthOfField: false,
    adaptiveResolution: false,
  },
  ULTRA: {
    preset: 'ULTRA',
    resolutionScale: 1.12,
    shadows: true,
    bloom: true,
    motionBlur: true,
    particles: true,
    reflections: true,
    weatherIntensity: 1.0,
    opponentCount: 7,
    shadowQuality: 'high',
    reflectionQuality: 'ultra',
    particleQuality: 'ultra',
    antialiasing: true,
    depthOfField: true,
    adaptiveResolution: false,
  },
};
