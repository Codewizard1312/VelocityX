import '@babylonjs/loaders/glTF';
import {
  AbstractMesh,
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  SceneLoader,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { NitroMode, VehicleCustomization, VehicleSpec } from '../types/game';
import { createContactShadowTexture } from './environmentIBL';
import { bakeMetallicFlakeNormalMap } from './core/noise';
import { applyTailLightTranslucency, tuneAutomotivePaint } from './materials/surfaceMaterials';
import type { VehicleRig } from './vehicleBuilder';

export interface VehicleAssetMeta {
  id: string;
  glbUrl: string;
  source: 'procedural' | 'glb';
  lodCount: number;
}

// Vehicles with verified real GLB models bundled in public/assets/vehicles/
const GLB_REGISTRY: Record<string, string> = {
  'velocity-hyperx': '/assets/vehicles/velocity-hyperx/model.glb',
};

export function hasRealGlbForVehicle(id: string): boolean {
  return id in GLB_REGISTRY;
}

export function getVehicleAssetMeta(id: string): VehicleAssetMeta {
  if (id in GLB_REGISTRY) {
    return { id, glbUrl: GLB_REGISTRY[id], source: 'glb', lodCount: 1 };
  }
  return { id, glbUrl: GLB_REGISTRY['velocity-hyperx'], source: 'procedural', lodCount: 1 };
}

/**
 * Loads the real Khronos CarConcept.glb (CC BY 4.0) supercar model, normalizes scale
 * & facing (+Z forward, wheels flush at y=0), wires wheel steering/spin, paint customization,
 * brake calipers, rims, brake lights, headlights, and dynamic nitro exhaust flames!
 */
export async function loadRealGlbVehicleRig(
  scene: Scene,
  spec: VehicleSpec,
  customization: VehicleCustomization,
  namePrefix = 'glb-car',
  isGhost = false,
  options?: { enableFlakeNoise?: boolean; enableSubsurface?: boolean },
): Promise<VehicleRig | null> {
  const url = GLB_REGISTRY[spec.id] ?? GLB_REGISTRY['velocity-hyperx'];
  try {
    const result = await SceneLoader.ImportMeshAsync('', url, '', scene);
    const root = new TransformNode(`${namePrefix}-root`, scene);
    const bodyTilt = new TransformNode(`${namePrefix}-tilt`, scene);
    bodyTilt.parent = root;

    const modelWrap = new TransformNode(`${namePrefix}-wrap`, scene);
    modelWrap.parent = bodyTilt;

    // Parent imported top-level nodes into modelWrap
    for (const m of result.meshes) {
      if (!m.parent || m.name === '__root__') {
        m.parent = modelWrap;
      }
    }

    // Measure raw bounds & normalize orientation (+Z forward, resting on y=0)
    // Khronos CarConcept imports with headlights toward -Z or +Z depending on glTF root matrix
    modelWrap.rotation.set(0, 0, 0);
    modelWrap.computeWorldMatrix(true);
    let min = new Vector3(Infinity, Infinity, Infinity);
    let max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const m of result.meshes) {
      if (m.getTotalVertices() === 0) continue;
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox;
      min = Vector3.Minimize(min, bb.minimumWorld);
      max = Vector3.Maximize(max, bb.maximumWorld);
    }

    const rawLen = Math.max(0.1, max.z - min.z);
    const targetLen = Math.max(4.4, spec.body.length);
    const scale = targetLen / rawLen;
    modelWrap.scaling.setAll(scale);

    // Recompute center & ground cleanly at y = 0.0
    modelWrap.computeWorldMatrix(true);
    min = new Vector3(Infinity, Infinity, Infinity);
    max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const m of result.meshes) {
      if (m.getTotalVertices() === 0) continue;
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox;
      min = Vector3.Minimize(min, bb.minimumWorld);
      max = Vector3.Maximize(max, bb.maximumWorld);
    }
    const cx = (min.x + max.x) * 0.5;
    const cz = (min.z + max.z) * 0.5;
    modelWrap.position.set(-cx, -min.y + 0.02, -cz);

    // Collect materials for live customization & lighting response
    const paintMats: PBRMaterial[] = [];
    const accentMats: PBRMaterial[] = [];
    const rimMats: PBRMaterial[] = [];
    const caliperMats: PBRMaterial[] = [];
    const brakeLightMats: PBRMaterial[] = [];
    const headLightMats: PBRMaterial[] = [];

    for (const rawMat of scene.materials) {
      if (!(rawMat instanceof PBRMaterial)) continue;
      const n = rawMat.name.toLowerCase();
      if (!result.meshes.some((m) => m.material === rawMat)) continue;
      if (n.includes('paint 1')) {
        paintMats.push(rawMat);
        rawMat.clearCoat.isEnabled = true;
        rawMat.clearCoat.intensity = customization.clearcoat;
        rawMat.clearCoat.roughness = 0.08;
        rawMat.environmentIntensity = 1.65;
      } else if (n.includes('paint 2')) {
        accentMats.push(rawMat);
      } else if (n.includes('rim')) {
        rimMats.push(rawMat);
      } else if (n.includes('brake') && !n.includes('light')) {
        caliperMats.push(rawMat);
      } else if (n.includes('brakelight')) {
        brakeLightMats.push(rawMat);
      } else if (n.includes('headlight')) {
        headLightMats.push(rawMat);
      } else if (n.includes('glass')) {
        rawMat.environmentIntensity = 1.8;
      }
      if (isGhost) rawMat.alpha = 0.35;
    }

    // Apply initial player paint customization immediately
    const flakeTex = options?.enableFlakeNoise !== false ? bakeMetallicFlakeNormalMap(scene, 128) : null;
    for (const bm of brakeLightMats) {
      applyTailLightTranslucency(bm, options?.enableSubsurface !== false, '#ff1744');
    }
    const applyPaint = (c: VehicleCustomization) => {
            const aCol = Color3.FromHexString(c.accentColor);
      const calCol = Color3.FromHexString(c.caliperColor);
      const rCol = Color3.FromHexString(c.wheelColor || '#c8d0dc');
      const isMatte = c.finish === 'matte';
      for (const m of paintMats) {
        tuneAutomotivePaint(m, c.paintColor, c.finish ?? (isMatte ? 'matte' : 'metallic'), c.metallic, c.clearcoat, flakeTex);
      }
      for (const m of accentMats) m.albedoColor = aCol;
      for (const m of caliperMats) m.albedoColor = calCol;
      for (const m of rimMats) {
        m.albedoColor = rCol;
        m.metallic = 0.95;
        m.roughness = 0.18;
      }
    };
    applyPaint(customization);

    // Collect steering wheel & front wheels
    const wheelNodesFront: TransformNode[] = [];
    const wheelNodesSpin: TransformNode[] = [];
    let steeringWheel: TransformNode | undefined;
    for (const t of result.transformNodes) {
      if (t.name === 'WheelFrontL' || t.name === 'WheelFrontR') wheelNodesFront.push(t);
      if (t.name === 'WheelFrontLRim' || t.name === 'WheelFrontRRim' || t.name === 'WheelRearLRim' || t.name === 'WheelRearRRim') {
        wheelNodesSpin.push(t);
      }
      if (t.name === 'InteriorSteeringWheel01') steeringWheel = t;
    }

    // Soft grounded contact shadow underneath tires
    if (!isGhost) {
      const csTex = (scene as any).__vxContactShadow ?? ((scene as any).__vxContactShadow = createContactShadowTexture(scene));
      const csMat = new StandardMaterial(`${namePrefix}-cs-mat`, scene);
      csMat.diffuseTexture = csTex;
      csMat.opacityTexture = csTex;
      csMat.emissiveColor = Color3.Black();
      csMat.disableLighting = true;
      const cs = MeshBuilder.CreatePlane(`${namePrefix}-cs`, { width: (max.x - min.x) * 1.18, height: (max.z - min.z) * 1.12 }, scene);
      cs.rotation.x = Math.PI * 0.5;
      cs.position.y = 0.015;
      cs.material = csMat;
      cs.parent = root;
    }

    // Exhaust nitro flame cones & shockwave aura
    const flameMat = new StandardMaterial(`${namePrefix}-flame`, scene);
    flameMat.emissiveColor = new Color3(0.15, 0.85, 1.0);
    flameMat.disableLighting = true;
    flameMat.alpha = 0;

    const rearZ = -(max.z - min.z) * 0.48;
    const flames: Mesh[] = [];
    for (const ex of [-0.42, 0.42]) {
      const fl = MeshBuilder.CreateCylinder(`${namePrefix}-fl${ex}`, { height: 1.4, diameterTop: 0.03, diameterBottom: 0.22, tessellation: 10 }, scene);
      fl.rotation.x = -Math.PI * 0.5;
      fl.position.set(ex, 0.32, rearZ - 0.6);
      fl.material = flameMat;
      fl.parent = bodyTilt;
      fl.isVisible = false;
      flames.push(fl);
    }

    const shockwaveMat = new StandardMaterial(`${namePrefix}-shock`, scene);
    shockwaveMat.emissiveColor = new Color3(0.95, 0.18, 1);
    shockwaveMat.disableLighting = true;
    shockwaveMat.alpha = 0;
    shockwaveMat.backFaceCulling = false;
    const shockwaveRing = MeshBuilder.CreateTorus(`${namePrefix}-shock`, { diameter: 2.35, thickness: 0.11, tessellation: 24 }, scene);
    shockwaveRing.position.set(0, 0.55, rearZ - 0.1);
    shockwaveRing.material = shockwaveMat;
    shockwaveRing.parent = bodyTilt;
    shockwaveRing.isVisible = false;

    // Debug metadata for acceptance checks
    const triCount = Math.round(result.meshes.reduce((sum: number, m: AbstractMesh) => sum + (m.getTotalIndices() || 0) / 3, 0));
    (scene as any).__vxVehicleAsset = {
      path: url,
      source: 'glb',
      triangles: triCount,
      meshes: result.meshes.length,
    };

    const dummyPaint = paintMats[0] ?? new PBRMaterial(`${namePrefix}-dp`, scene);
    const dummyAccent = accentMats[0] ?? new PBRMaterial(`${namePrefix}-da`, scene);
    const dummyCal = caliperMats[0] ?? new PBRMaterial(`${namePrefix}-dc`, scene);
    const dummyTail = new StandardMaterial(`${namePrefix}-dt`, scene);
    const dummyHead = new StandardMaterial(`${namePrefix}-dh`, scene);

    const rig: VehicleRig = {
      root,
      bodyTilt,
      paintMat: dummyPaint,
      accentMat: dummyAccent,
      caliperMat: dummyCal,
      tailMat: dummyTail,
      headMat: dummyHead,
      flameMat,
      shockwaveMat,
      wheelPivotsFront: wheelNodesFront,
      wheelsSpin: wheelNodesSpin,
      flames,
      shockwaveRing,
      steeringWheel,
      dispose: () => {
        result.meshes.forEach((m) => m.dispose());
        root.dispose(false, true);
      },
    };

    (rig as any).__applyRealGlbPaint = applyPaint;
    (rig as any).__brakeLightMats = brakeLightMats;
    (rig as any).__headLightMats = headLightMats;
    (rig as any).__isRealGlb = true;
    return rig;
  } catch (err) {
    console.warn('GLB load failed, falling back to procedural model:', err);
    return null;
  }
}

export function clearVehicleAssetCache() {
  // Handled by Babylon scene disposal
}
