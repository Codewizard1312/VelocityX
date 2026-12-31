import {
  Color3,
  Color4,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  PBRMaterial,
  Scene,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { QualityTier, TrackSpec, WeatherType } from '../../types/game';
import type { TrackSpline } from '../../tracks/spline';
import { bakePuddleWetnessMask } from '../core/noise';
import { applyWetRoadShading } from '../materials/surfaceMaterials';

/**
 * Controls dynamic road wetness, differential drying, puddle accumulation,
 * and surface roughness transitions during rainfall.
 */
export class WetnessController {
  public wetness = 0; // 0 = dry, 1 = soaked
  private targetWetness = 0;
  private roadMat: PBRMaterial | null = null;
  private puddleMat: PBRMaterial | null = null;
  private baseRoughness = 0.86;

  constructor(initialWetness: number, roadMat: PBRMaterial | null, puddleMat: PBRMaterial | null) {
    this.wetness = Math.max(0, Math.min(1, initialWetness));
    this.targetWetness = this.wetness;
    this.roadMat = roadMat;
    this.puddleMat = puddleMat;
    this.baseRoughness = roadMat?.roughness ?? 0.86;
    this.apply();
  }

  setWeather(weather: WeatherType, intensity = 0.85) {
    if (weather === 'thunderstorm') this.targetWetness = Math.max(0.75, intensity);
    else if (weather === 'rain') this.targetWetness = Math.max(0.55, intensity * 0.9);
    else if (weather === 'fog') this.targetWetness = 0.35;
    else if (weather === 'snow') this.targetWetness = 0.42;
    else this.targetWetness = 0;
  }

  update(dt: number) {
    // Gradual wetting during rain, slower drying when rain stops
    const rate = this.targetWetness > this.wetness ? 0.085 : 0.028;
    const diff = this.targetWetness - this.wetness;
    if (Math.abs(diff) > 0.002) {
      this.wetness += Math.sign(diff) * Math.min(Math.abs(diff), dt * rate);
      this.apply();
    }
  }

  private apply() {
    if (this.roadMat) applyWetRoadShading(this.roadMat, this.wetness, this.baseRoughness);
    if (this.puddleMat) {
      this.puddleMat.alpha = Math.max(0, Math.min(0.32, this.wetness * 0.32));
      this.puddleMat.roughness = 0.04 + (1 - this.wetness) * 0.25;
      this.puddleMat.environmentIntensity = 0.35 + this.wetness * 0.45;
    }
  }
}

/**
 * Generates domain-warped puddle decals concentrated along plausible road
 * low spots using procedural Worley/fBM wetness masks.
 */
export function buildPuddleSystem(
  scene: Scene,
  track: TrackSpec,
  spline: TrackSpline,
  root: TransformNode,
  enableNoise: boolean,
): { material: PBRMaterial | null; meshes: Mesh[]; maskTex: DynamicTexture | null } {
  if (!enableNoise) return { material: null, meshes: [], maskTex: null };
  const maskTex = bakePuddleWetnessMask(scene, 256, track.environmentType === 'himalaya' ? 41 : 19);
  const mat = new PBRMaterial('vx-puddle-mat', scene);
  mat.albedoColor = Color3.FromHexString(track.environmentType === 'tokyo' ? '#0c1624' : '#101822');
  mat.opacityTexture = maskTex;
  mat.opacityTexture.getAlphaFromRGB = true;
  mat.metallic = 0.22;
  mat.roughness = 0.14;
  mat.clearCoat.isEnabled = true;
  mat.clearCoat.intensity = 0.45;
  mat.clearCoat.roughness = 0.03;
  mat.environmentIntensity = 0.58;
  mat.alpha = track.surface === 'wet' ? 0.28 : 0.0;
  mat.zOffset = -2;
  mat.backFaceCulling = false;

  const meshes: Mesh[] = [];
  const step = Math.max(8, Math.floor(spline.samples.length / 26));
  for (let i = 4; i < spline.samples.length; i += step) {
    const s = spline.samples[i];
    if (s.tunnel || s.ramp) continue;
    const side = ((i * 7) % 3 - 1) * (s.width * 0.22);
    const p = MeshBuilder.CreatePlane(`vx-puddle-${i}`, { width: 5.5 + (i % 4), height: 9.5 + (i % 5) * 1.4 }, scene);
    p.position.set(s.x + s.rx * side, s.y + 0.038, s.z + s.rz * side);
    p.rotation.set(Math.PI * 0.5, Math.atan2(s.tx, s.tz), 0);
    p.isPickable = false;
    p.material = mat;
    p.parent = root;
    p.freezeWorldMatrix();
    meshes.push(p);
  }
  return { material: mat, meshes, maskTex };
}

/**
 * 4-wheel independent water splash / spray emitter system reacting to
 * vehicle speed, road wetness, slip/drift angle, and steering angle.
 */
export class WaterSplashSystem {
  private emitters: ParticleSystem[] = [];
  private wheelAnchors: Vector3[] = [
    new Vector3(-0.92, 0.14, 1.32), // FL
    new Vector3(0.92, 0.14, 1.32),  // FR
    new Vector3(-0.96, 0.16, -1.35), // RL
    new Vector3(0.96, 0.16, -1.35),  // RR
  ];
  public activeCount = 0;

  constructor(scene: Scene, particleTex: Texture, quality: QualityTier) {
    if (quality === 'off') return;
    const cap = quality === 'ultra' ? 90 : quality === 'high' ? 65 : quality === 'medium' ? 42 : 24;

    for (let i = 0; i < 4; i++) {
      const ps = new ParticleSystem(`vx-splash-${i}`, cap, scene);
      ps.particleTexture = particleTex;
      ps.emitter = new Vector3();
      ps.minEmitBox = new Vector3(-0.14, -0.02, -0.2);
      ps.maxEmitBox = new Vector3(0.14, 0.08, 0.1);
      ps.color1 = new Color4(0.84, 0.92, 1.0, 0.44);
      ps.color2 = new Color4(0.7, 0.84, 0.96, 0.28);
      ps.colorDead = new Color4(0.6, 0.72, 0.86, 0);
      ps.minSize = 0.22;
      ps.maxSize = 0.95;
      ps.minLifeTime = 0.16;
      ps.maxLifeTime = 0.42;
      ps.gravity = new Vector3(0, -6.5, 0);
      ps.emitRate = 0;
      ps.start();
      this.emitters.push(ps);
    }
  }

  update(
    x: number,
    y: number,
    z: number,
    yaw: number,
    speedKmh: number,
    wetness: number,
    driftAngleDeg: number,
    steer: number,
    inTunnel: boolean,
  ) {
    if (this.emitters.length === 0) {
      this.activeCount = 0;
      return;
    }
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const speedFactor = Math.max(0, Math.min(1, (speedKmh - 24) / 180));
    const slipBoost = 1 + Math.min(1.4, Math.abs(driftAngleDeg) / 22);
    const effWet = inTunnel ? wetness * 0.22 : wetness;
    let total = 0;

    for (let i = 0; i < 4; i++) {
      const a = this.wheelAnchors[i];
      const wx = x + a.x * cosY + a.z * sinY;
      const wz = z - a.x * sinY + a.z * cosY;
      const ps = this.emitters[i];
      (ps.emitter as Vector3).set(wx, y + a.y, wz);

      const isRear = i >= 2;
      const sideSign = a.x < 0 ? -1 : 1;
      const steerBias = i < 2 ? Math.abs(steer) * 0.35 : 0;
      const rate =
        effWet > 0.12 && speedFactor > 0.04
          ? Math.round((isRear ? 65 : 38) * effWet * speedFactor * slipBoost * (1 + steerBias))
          : 0;
      ps.emitRate = rate;
      // Trail splash backward & outward relative to vehicle heading
      const bx = -sinY * (3 + speedFactor * 8) + cosY * sideSign * (1.2 + Math.abs(driftAngleDeg) * 0.08);
      const bz = -cosY * (3 + speedFactor * 8) - sinY * sideSign * (1.2 + Math.abs(driftAngleDeg) * 0.08);
      ps.direction1.set(bx - 0.8, 1.4, bz - 0.8);
      ps.direction2.set(bx + 0.8, 3.2 + speedFactor * 1.4, bz + 0.8);
      total += rate;
    }
    this.activeCount = total;
  }

  dispose() {
    this.emitters.forEach((e) => e.dispose());
    this.emitters = [];
  }
}
