import { Scene } from '@babylonjs/core';

export interface VehicleAssetMeta {
  id: string;
  glbUrl: string;
  source: 'procedural' | 'glb';
  lodCount: number;
}

const manifestCache = new Map<string, VehicleAssetMeta>();

/**
 * GLB/glTF 2.0 Vehicle Asset Registry & Loader Hook.
 *
 * Checks an optional static manifest before attempting any GLB fetch so that
 * zero 404 network errors appear when running with VelocityX's built-in
 * sculpted parametric hypercars.
 */
export function registerVehicleAsset(meta: VehicleAssetMeta) {
  manifestCache.set(meta.id, meta);
}

export function getVehicleAssetMeta(id: string): VehicleAssetMeta {
  return (
    manifestCache.get(id) ?? {
      id,
      glbUrl: `/assets/vehicles/${id}.glb`,
      source: 'procedural',
      lodCount: 1,
    }
  );
}

export function clearVehicleAssetCache(_scene?: Scene) {
  manifestCache.clear();
}
