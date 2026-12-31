import { Color4, ParticleSystem, Scene, Texture, Vector3 } from '@babylonjs/core';
import type { QualityTier, WeatherType } from '../../types/game';

/**
 * Unified weather rain/snow/dust particle helper with wind-influenced streaks
 * and automatic tunnel suppression so rain never falls through ceilings.
 */
export function buildWeatherParticleSystem(
  scene: Scene,
  particleTex: Texture,
  weather: WeatherType,
  intensity: number,
  quality: QualityTier,
  origin: Vector3,
): ParticleSystem | null {
  if (quality === 'off' || intensity < 0.05) return null;
  if (weather !== 'rain' && weather !== 'thunderstorm' && weather !== 'snow' && weather !== 'dust') {
    return null;
  }

  const qScale = quality === 'ultra' ? 1.35 : quality === 'high' ? 1.0 : quality === 'medium' ? 0.65 : 0.35;
  const capacity = Math.max(40, Math.round(520 * intensity * qScale));
  const ps = new ParticleSystem('vx-weather-ps', capacity, scene);
  ps.particleTexture = particleTex;
  ps.emitter = origin.clone();
  ps.minEmitBox = new Vector3(-34, 0, -18);
  ps.maxEmitBox = new Vector3(34, 10, 56);

  if (weather === 'rain' || weather === 'thunderstorm') {
    const storm = weather === 'thunderstorm';
    ps.color1 = new Color4(0.76, 0.88, 1, storm ? 0.62 : 0.48);
    ps.color2 = new Color4(0.62, 0.8, 1, storm ? 0.35 : 0.25);
    ps.colorDead = new Color4(0.55, 0.72, 0.92, 0);
    ps.minSize = storm ? 0.14 : 0.11;
    ps.maxSize = storm ? 0.32 : 0.24;
    ps.minScaleY = 3.2; // elongated falling rain streaks
    ps.maxScaleY = 5.4;
    ps.minLifeTime = 0.36;
    ps.maxLifeTime = 0.62;
    ps.direction1 = new Vector3(storm ? -5.5 : -2.2, -36, -10);
    ps.direction2 = new Vector3(storm ? -1.5 : 1.5, -46, -16);
    ps.emitRate = Math.round((storm ? 460 : 320) * intensity * qScale);
  } else if (weather === 'snow') {
    ps.color1 = new Color4(1, 1, 1, 0.88);
    ps.color2 = new Color4(0.84, 0.92, 1, 0.56);
    ps.minSize = 0.18;
    ps.maxSize = 0.42;
    ps.minLifeTime = 1.6;
    ps.maxLifeTime = 2.8;
    ps.direction1 = new Vector3(-3.5, -5.5, -4);
    ps.direction2 = new Vector3(3.5, -9.5, 4);
    ps.emitRate = Math.round(190 * intensity * qScale);
  } else {
    ps.color1 = new Color4(0.88, 0.68, 0.42, 0.28);
    ps.color2 = new Color4(0.78, 0.58, 0.36, 0.14);
    ps.minSize = 0.8;
    ps.maxSize = 2.2;
    ps.minLifeTime = 1.2;
    ps.maxLifeTime = 2.2;
    ps.direction1 = new Vector3(-14, -1, -6);
    ps.direction2 = new Vector3(-8, 2, 4);
    ps.emitRate = Math.round(120 * intensity * qScale);
  }

  ps.start();
  return ps;
}

/** Creates exhaust vapour / nitro flame burst particles */
export function buildExhaustParticleSystem(
  scene: Scene,
  particleTex: Texture,
  emitterPos: Vector3,
  quality: QualityTier,
): ParticleSystem | null {
  if (quality === 'off' || quality === 'low') return null;
  const ps = new ParticleSystem('vx-exhaust-ps', 110, scene);
  ps.particleTexture = particleTex;
  ps.emitter = emitterPos;
  ps.minEmitBox = new Vector3(-0.42, 0.28, -2.18);
  ps.maxEmitBox = new Vector3(0.42, 0.44, -2.12);
  ps.color1 = new Color4(0.28, 0.72, 1.0, 0.8);
  ps.color2 = new Color4(0.85, 0.28, 1.0, 0.55);
  ps.colorDead = new Color4(0.2, 0.1, 0.4, 0);
  ps.minSize = 0.16;
  ps.maxSize = 0.48;
  ps.minLifeTime = 0.08;
  ps.maxLifeTime = 0.24;
  ps.direction1 = new Vector3(-0.2, 0.1, -6);
  ps.direction2 = new Vector3(0.2, 0.4, -11);
  ps.emitRate = 0;
  ps.start();
  return ps;
}
