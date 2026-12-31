import {
  DirectionalLight,
  Scene,
  ShadowGenerator,
} from '@babylonjs/core';
import type { GraphicsSettings, WeatherType } from '../../types/game';

/**
 * Configures weather-responsive soft directional shadows (sharp clear daylight,
 * soft overcast, diffused rain, localized night) while preventing shadow acne
 * and keeping low-end laptops fast.
 */
export function createSoftShadowManager(
  sun: DirectionalLight,
  graphics: GraphicsSettings,
  weather: WeatherType,
  isNight: boolean,
): ShadowGenerator | null {
  if (
    !graphics.shadows ||
    graphics.shadowQuality === 'off' ||
    graphics.preset === 'POTATO' ||
    graphics.preset === 'LOW'
  ) {
    return null;
  }

  const mapSize =
    graphics.shadowQuality === 'ultra' || graphics.preset === 'ULTRA'
      ? 2048
      : graphics.shadowQuality === 'high' || graphics.preset === 'HIGH'
        ? 1024
        : 512;

  const shadows = new ShadowGenerator(mapSize, sun);
  const softFilter = graphics.preset !== 'MEDIUM';
  if (softFilter) {
    shadows.usePercentageCloserFiltering = true;
    shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  } else {
    shadows.useBlurExponentialShadowMap = true;
    shadows.blurKernel = 12;
  }

  // Bias tuned to avoid shadow acne & peter-panning
  shadows.bias = 0.00055;
  shadows.normalBias = 0.028;

  // Weather-responsive shadow contrast
  if (weather === 'rain' || weather === 'thunderstorm' || weather === 'fog') {
    shadows.setDarkness(0.58);
  } else if (weather === 'cloudy' || weather === 'snow') {
    shadows.setDarkness(0.45);
  } else if (isNight) {
    shadows.setDarkness(0.62);
  } else {
    shadows.setDarkness(0.28);
  }

  return shadows;
}

/** Smoothly tunes active scene shadows when weather changes dynamically */
export function updateShadowWeatherResponse(
  shadows: ShadowGenerator | null,
  weather: WeatherType,
  wetness: number,
  _scene: Scene,
) {
  if (!shadows) return;
  if (weather === 'rain' || weather === 'thunderstorm' || weather === 'fog') {
    shadows.setDarkness(0.52 + wetness * 0.14);
  } else if (weather === 'cloudy' || weather === 'snow') {
    shadows.setDarkness(0.46);
  } else {
    shadows.setDarkness(0.28 + wetness * 0.15);
  }
}
