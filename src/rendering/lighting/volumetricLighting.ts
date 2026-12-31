import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { QualityTier, TrackSpec, WeatherType } from '../../types/game';
import type { TrackSpline } from '../../tracks/spline';

export interface VolumetricSystem {
  headlightCones: Mesh[];
  updateHeadlights: (visible: boolean, wetness: number, fogBoost: number) => void;
  dispose: () => void;
}

/**
 * Localized, GPU-cheap volumetric lighting approximation using soft additive
 * light cones/shafts (headlight rain beams, showroom skylight rays, and track streetlights).
 * Automatically scales or disables cleanly on POTATO/LOW presets.
 */
export function buildShowroomVolumetricShafts(
  scene: Scene,
  parent?: TransformNode,
): Mesh[] {
  const mat = new StandardMaterial('vx-sh-shaft-mat', scene);
  mat.emissiveColor = new Color3(0.32, 0.46, 0.62);
  mat.diffuseColor = Color3.Black();
  mat.disableLighting = true;
  mat.alpha = 0.045;
  mat.backFaceCulling = false;
  mat.alphaMode = 2; // ALPHA_ADD

  const shafts: Mesh[] = [];
  for (const sx of [-2.4, 0, 2.4]) {
    const cone = MeshBuilder.CreateCylinder(
      `vx-sh-shaft-${sx}`,
      { diameterTop: 0.75, diameterBottom: 3.4, height: 5.5, tessellation: 18, cap: Mesh.NO_CAP },
      scene,
    );
    cone.position.set(sx, 2.75, 0);
    cone.isPickable = false;
    cone.material = mat;
    if (parent) cone.parent = parent;
    shafts.push(cone);
  }
  return shafts;
}

export function attachVehicleHeadlightCones(
  scene: Scene,
  vehicleRoot: TransformNode,
  quality: QualityTier,
): VolumetricSystem {
  if (quality === 'off' || quality === 'low') {
    return {
      headlightCones: [],
      updateHeadlights: () => undefined,
      dispose: () => undefined,
    };
  }

  const mat = new StandardMaterial(`vx-hl-vol-${vehicleRoot.name}`, scene);
  mat.emissiveColor = new Color3(0.75, 0.88, 1.0);
  mat.diffuseColor = Color3.Black();
  mat.disableLighting = true;
  mat.alpha = 0;
  mat.backFaceCulling = false;
  mat.alphaMode = 2; // ALPHA_ADD

  const cones: Mesh[] = [];
  const length = quality === 'ultra' ? 14 : 10.5;
  for (const side of [-0.68, 0.68]) {
    const cone = MeshBuilder.CreateCylinder(
      `vx-hl-cone-${vehicleRoot.name}-${side}`,
      { diameterTop: 0.16, diameterBottom: 2.35, height: length, tessellation: 12, cap: Mesh.NO_CAP },
      scene,
    );
    cone.rotation.x = Math.PI * 0.5 + 0.06;
    cone.position.set(side, 0.52, 2.15 + length * 0.5);
    cone.isPickable = false;
    cone.material = mat;
    cone.parent = vehicleRoot;
    cone.setEnabled(false);
    cones.push(cone);
  }

  return {
    headlightCones: cones,
    updateHeadlights: (visible: boolean, wetness: number, fogBoost: number) => {
      const alpha = (visible && (wetness > 0.2 || fogBoost > 0.25)) ? Math.min(0.16, 0.035 + wetness * 0.06 + fogBoost * 0.05) : 0;
      mat.alpha = alpha;
      for (const c of cones) c.setEnabled(visible && alpha > 0.01);
    },
    dispose: () => {
      cones.forEach((c) => c.dispose());
      mat.dispose();
    },
  };
}

/**
 * Adds sparse, localized volumetric cones under overhead streetlights along
 * nighttime or misty urban circuits (Tokyo / Singapore).
 */
export function buildTrackVolumetricStreetCones(
  scene: Scene,
  track: TrackSpec,
  spline: TrackSpline,
  isNight: boolean,
  quality: QualityTier,
  parent: TransformNode,
): Mesh[] {
  if (quality === 'off' || quality === 'low') return [];
  const isUrban = track.environmentType === 'tokyo' || track.environmentType === 'singapore';
  if (!isNight && !isUrban) return [];

  const mat = new StandardMaterial('vx-street-cone-mat', scene);
  mat.emissiveColor = isUrban
    ? Color3.FromHexString(track.environmentType === 'tokyo' ? '#4fb3ff' : '#ffd08a')
    : new Color3(0.95, 0.85, 0.68);
  mat.diffuseColor = Color3.Black();
  mat.disableLighting = true;
  mat.alpha = isNight ? 0.06 : 0.032;
  mat.backFaceCulling = false;
  mat.alphaMode = 2; // ALPHA_ADD

  const step = quality === 'ultra' ? 20 : 32;
  const cones: Mesh[] = [];
  for (let i = 0; i < spline.samples.length; i += step) {
    const s = spline.samples[i];
    if (s.tunnel) continue;
    const side = (i / step) % 2 === 0 ? -1 : 1;
    const px = s.x + s.rx * side * (s.width * 0.5 + 1.4);
    const pz = s.z + s.rz * side * (s.width * 0.5 + 1.4);
    const cone = MeshBuilder.CreateCylinder(
      `vx-sc-${i}`,
      { diameterTop: 0.4, diameterBottom: 7.2, height: 8.5, tessellation: 10, cap: Mesh.NO_CAP },
      scene,
    );
    cone.position = new Vector3(px, s.y + 4.35, pz);
    cone.isPickable = false;
    cone.material = mat;
    cone.parent = parent;
    cone.freezeWorldMatrix();
    cones.push(cone);
  }
  return cones;
}

/** Updates atmospheric fog density & color smoothly for weather/tunnel transitions */
export function applyFogController(
  scene: Scene,
  track: TrackSpec,
  weather: WeatherType,
  isNight: boolean,
  inTunnel: boolean,
  wetness: number,
) {
  let targetDensity = track.palette.fogDensity;
  if (weather === 'fog') targetDensity = Math.max(targetDensity, 0.0052);
  else if (weather === 'rain' || weather === 'thunderstorm') targetDensity = Math.max(targetDensity, 0.0029 + wetness * 0.0008);
  else if (weather === 'snow') targetDensity = Math.max(targetDensity, 0.0036);
  else if (weather === 'dust') targetDensity = Math.max(targetDensity, 0.004);
  if (inTunnel) targetDensity = Math.min(0.0085, targetDensity * 1.45);
  scene.fogDensity += (targetDensity - scene.fogDensity) * 0.08;
  if (isNight) {
    scene.fogColor = Color3.Lerp(scene.fogColor, Color3.FromHexString('#0b1326'), 0.06);
  }
}
