import {
  Camera,
  Color4,
  ColorCurves,
  DefaultRenderingPipeline,
  ImageProcessingConfiguration,
  MotionBlurPostProcess,
  Scene,
  SSAO2RenderingPipeline,
} from '@babylonjs/core';
import type {
  ColorGradingProfile,
  GraphicsSettings,
  MotionBlurQuality,
  TimeOfDay,
  TrackSpec,
  WeatherType,
} from '../../types/game';

export type ResolvedGradingProfile = 'studio' | 'neon' | 'alpine' | 'sunset';

export function resolveColorGradingProfile(
  setting: ColorGradingProfile | undefined,
  track: TrackSpec | null,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
): ResolvedGradingProfile {
  if (setting && setting !== 'auto') return setting;
  if (!track) return 'studio';
  if (timeOfDay === 'sunset' || timeOfDay === 'sunrise' || weather === 'dust') return 'sunset';
  if (timeOfDay === 'night' || track.environmentType === 'tokyo' || track.environmentType === 'singapore') {
    return 'neon';
  }
  return 'alpine';
}

/**
 * Speed-dependent motion blur strength matching the cinematic ramp:
 * 0-40 km/h off, 40-100 subtle, 100-180 moderate, 180-260 strong, >260 cinematic.
 */
export function computeMotionBlurStrength(
  speedKmh: number,
  nitroActive: boolean,
  quality: MotionBlurQuality | undefined,
  reducedMotion: boolean,
): number {
  if (reducedMotion || !quality || quality === 'off') return 0;
  const maxStr = quality === 'high' ? 0.85 : quality === 'medium' ? 0.55 : 0.3;
  let base = 0;
  if (speedKmh <= 40) base = 0;
  else if (speedKmh <= 100) base = ((speedKmh - 40) / 60) * 0.14;
  else if (speedKmh <= 180) base = 0.14 + ((speedKmh - 100) / 80) * 0.24;
  else if (speedKmh <= 260) base = 0.38 + ((speedKmh - 180) / 80) * 0.28;
  else base = Math.min(1, 0.66 + ((speedKmh - 260) / 180) * 0.22);
  if (nitroActive) base = Math.min(1, base + 0.18);
  return base * maxStr;
}

/**
 * Unified post-processing pipeline combining ACES Filmic tone mapping,
 * 4 cinematic colour grading profiles, controlled bloom, optional SSAO2,
 * and velocity-based MotionBlurPostProcess (HUD remains 100% razor-sharp).
 */
export class RenderPipeline {
  public pipeline: DefaultRenderingPipeline | null = null;
  public ssao: SSAO2RenderingPipeline | null = null;
  public motionBlur: MotionBlurPostProcess | null = null;
  public profile: ResolvedGradingProfile = 'studio';

  constructor(
    scene: Scene,
    camera: Camera,
    graphics: GraphicsSettings,
    profile: ResolvedGradingProfile,
    enableMotionBlur = true,
  ) {
    this.profile = profile;
    if (graphics.preset === 'POTATO' || graphics.preset === 'LOW') return;

    const pipe = new DefaultRenderingPipeline('vx-render-pipe', true, scene, [camera]);
    pipe.fxaaEnabled = graphics.antialiasing;
    pipe.bloomEnabled = graphics.bloom;
    pipe.bloomKernel = profile === 'studio' ? 32 : 52;
    pipe.bloomScale = 0.5;
    pipe.imageProcessingEnabled = true;
    pipe.imageProcessing.toneMappingEnabled = true;
    pipe.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    pipe.imageProcessing.vignetteEnabled = profile !== 'studio';
    pipe.imageProcessing.vignetteWeight = profile === 'neon' ? 1.8 : 1.25;
    pipe.imageProcessing.vignetteColor = new Color4(0.02, 0.04, 0.08, 0);

    const curves = new ColorCurves();
    if (profile === 'studio') {
      pipe.bloomThreshold = 0.98;
      pipe.bloomWeight = 0.14;
      pipe.imageProcessing.exposure = 1.12;
      pipe.imageProcessing.contrast = 1.1;
      curves.globalSaturation = 6;
      curves.shadowsSaturation = -4;
    } else if (profile === 'neon') {
      pipe.bloomThreshold = 0.62;
      pipe.bloomWeight = graphics.preset === 'ULTRA' ? 0.44 : 0.34;
      pipe.imageProcessing.exposure = 1.16;
      pipe.imageProcessing.contrast = 1.16;
      curves.shadowsHue = 220;
      curves.shadowsDensity = 24;
      curves.shadowsSaturation = 22;
      curves.highlightsHue = 192;
      curves.highlightsDensity = 12;
      curves.globalSaturation = 10;
    } else if (profile === 'sunset') {
      pipe.bloomThreshold = 0.78;
      pipe.bloomWeight = 0.28;
      pipe.imageProcessing.exposure = 1.06;
      pipe.imageProcessing.contrast = 1.12;
      curves.highlightsHue = 32;
      curves.highlightsDensity = 26;
      curves.highlightsSaturation = 28;
      curves.shadowsHue = 215;
      curves.shadowsDensity = 14;
      curves.globalSaturation = 8;
    } else {
      // Alpine Storm — cool overcast sky, preserved road contrast & natural greens
      pipe.bloomThreshold = 0.86;
      pipe.bloomWeight = 0.2;
      pipe.imageProcessing.exposure = 1.05;
      pipe.imageProcessing.contrast = 1.12;
      curves.midtonesHue = 205;
      curves.midtonesDensity = 8;
      curves.shadowsHue = 210;
      curves.shadowsDensity = 12;
      curves.globalSaturation = 4;
    }
    pipe.imageProcessing.colorCurvesEnabled = true;
    pipe.imageProcessing.colorCurves = curves;
    this.pipeline = pipe;

    // Optional SSAO2 on HIGH/ULTRA (guarded safely against unsupported backends)
    const aoTier = graphics.ambientOcclusion ?? (graphics.preset === 'ULTRA' ? 'high' : 'off');
    if ((aoTier === 'high' || aoTier === 'ultra') && (graphics.preset === 'HIGH' || graphics.preset === 'ULTRA')) {
      try {
        const ssao = new SSAO2RenderingPipeline(
          'vx-ssao',
          scene,
          { ssaoRatio: 0.5, blurRatio: 0.5 },
          [camera],
        );
        ssao.radius = 1.4;
        ssao.totalStrength = aoTier === 'ultra' ? 0.85 : 0.55;
        ssao.expensiveBlur = false;
        ssao.samples = aoTier === 'ultra' ? 12 : 8;
        this.ssao = ssao;
      } catch {
        this.ssao = null;
      }
    }

    // Optional speed-aware Motion Blur (racing only — never blurs React HUD!)
    const mbQ = graphics.motionBlurQuality ?? (graphics.motionBlur ? 'medium' : 'off');
    if (enableMotionBlur && mbQ !== 'off' && !graphics.reducedMotion) {
      try {
        const mb = new MotionBlurPostProcess('vx-motion-blur', scene, 1.0, camera);
        mb.motionStrength = 0;
        mb.motionBlurSamples = mbQ === 'high' ? 16 : mbQ === 'medium' ? 10 : 6;
        mb.isObjectBased = false;
        this.motionBlur = mb;
      } catch {
        this.motionBlur = null;
      }
    }
  }

  updateSpeedBlur(
    speedKmh: number,
    nitroActive: boolean,
    quality: MotionBlurQuality | undefined,
    reducedMotion: boolean,
  ) {
    if (!this.motionBlur) return;
    this.motionBlur.motionStrength = computeMotionBlurStrength(speedKmh, nitroActive, quality, reducedMotion);
  }

  dispose() {
    this.motionBlur?.dispose();
    this.ssao?.dispose();
    this.pipeline?.dispose();
    this.motionBlur = null;
    this.ssao = null;
    this.pipeline = null;
  }
}
