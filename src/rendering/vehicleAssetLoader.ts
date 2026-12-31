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
  'vanguard-gtr': '/assets/vehicles/vanguard-gtr/model.glb',
  'raijin-r34': '/assets/vehicles/raijin-r34/model.glb',
  'kitsune-z35': '/assets/vehicles/kitsune-z35/model.glb',
  'aether-lm': '/assets/vehicles/aether-lm/model.glb',
  'tempest-zr': '/assets/vehicles/tempest-zr/model.glb',
  'dominion-gt': '/assets/vehicles/dominion-gt/model.glb',
  'veleno-sv': '/assets/vehicles/veleno-sv/model.glb',
  'rosso-tr': '/assets/vehicles/rosso-tr/model.glb',
  'venom-gts': '/assets/vehicles/venom-gts/model.glb',
  'falcon-wrc': '/assets/vehicles/falcon-wrc/model.glb',
  'vortex-s1': '/assets/vehicles/vortex-s1/model.glb',
  'falcon-gt': '/assets/vehicles/falcon-gt/model.glb',
  'striker-r': '/assets/vehicles/striker-r/model.glb',
  'phantom-rs': '/assets/vehicles/phantom-rs/model.glb',
  'cyclone-x': '/assets/vehicles/cyclone-x/model.glb',
  'venom-gt': '/assets/vehicles/venom-gt/model.glb',
  'inferno-v8': '/assets/vehicles/inferno-v8/model.glb',
  'tempest-r': '/assets/vehicles/tempest-r/model.glb',
  'spectre-xr': '/assets/vehicles/spectre-xr/model.glb',
  'titan-v12': '/assets/vehicles/titan-v12/model.glb',
  'eclipse-rs': '/assets/vehicles/eclipse-rs/model.glb',
  'thunderbolt-x': '/assets/vehicles/thunderbolt-x/model.glb',
  'apex-one': '/assets/vehicles/apex-one/model.glb',
  'nova-r': '/assets/vehicles/nova-r/model.glb',
  'velocity-hyperx': '/assets/vehicles/velocity-hyperx/model.glb',
};

const LOD1_REGISTRY: Record<string, string> = {
  'raijin-r34': '/assets/vehicles/raijin-r34/lod1.glb',
  'kitsune-z35': '/assets/vehicles/kitsune-z35/lod1.glb',
  'aether-lm': '/assets/vehicles/aether-lm/lod1.glb',
  'tempest-zr': '/assets/vehicles/tempest-zr/lod1.glb',
  'dominion-gt': '/assets/vehicles/dominion-gt/lod1.glb',
  'veleno-sv': '/assets/vehicles/veleno-sv/lod1.glb',
  'rosso-tr': '/assets/vehicles/rosso-tr/lod1.glb',
  'venom-gts': '/assets/vehicles/venom-gts/lod1.glb',
  'falcon-wrc': '/assets/vehicles/falcon-wrc/lod1.glb',
  'vortex-s1': '/assets/vehicles/vortex-s1/lod1.glb',
  'falcon-gt': '/assets/vehicles/falcon-gt/lod1.glb',
  'striker-r': '/assets/vehicles/striker-r/lod1.glb',
  'phantom-rs': '/assets/vehicles/phantom-rs/lod1.glb',
  'cyclone-x': '/assets/vehicles/cyclone-x/lod1.glb',
  'venom-gt': '/assets/vehicles/venom-gt/lod1.glb',
  'inferno-v8': '/assets/vehicles/inferno-v8/lod1.glb',
  'tempest-r': '/assets/vehicles/tempest-r/lod1.glb',
  'spectre-xr': '/assets/vehicles/spectre-xr/lod1.glb',
  'titan-v12': '/assets/vehicles/titan-v12/lod1.glb',
  'eclipse-rs': '/assets/vehicles/eclipse-rs/lod1.glb',
  'thunderbolt-x': '/assets/vehicles/thunderbolt-x/lod1.glb',
  'apex-one': '/assets/vehicles/apex-one/lod1.glb',
  'nova-r': '/assets/vehicles/nova-r/lod1.glb',
};

export function hasRealGlbForVehicle(id: string): boolean {
  return id in GLB_REGISTRY;
}

export function getVehicleAssetMeta(id: string): VehicleAssetMeta {
  if (id in GLB_REGISTRY) {
    return { id, glbUrl: GLB_REGISTRY[id], source: 'glb', lodCount: id in LOD1_REGISTRY ? 2 : 1 };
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
  options?: { enableFlakeNoise?: boolean; enableSubsurface?: boolean; useLod1?: boolean },
): Promise<VehicleRig | null> {
  const url = (options?.useLod1 && LOD1_REGISTRY[spec.id]) ? LOD1_REGISTRY[spec.id] : (GLB_REGISTRY[spec.id] ?? GLB_REGISTRY['velocity-hyperx']);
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

    const rawSpanX = Math.max(0.01, max.x - min.x);
    const rawSpanZ = Math.max(0.01, max.z - min.z);
    if (rawSpanX > rawSpanZ * 1.15) {
      modelWrap.rotation.set(0, Math.PI * 0.5, 0);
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
      if (n.includes('paint 1') || n.includes('meshesbody151')) {
        paintMats.push(rawMat);
        rawMat.clearCoat.isEnabled = true;
        rawMat.clearCoat.intensity = customization.clearcoat;
        rawMat.clearCoat.roughness = 0.08;
        rawMat.environmentIntensity = 1.65;
      } else if (n.includes('paint 2')) {
        accentMats.push(rawMat);
      } else if (n.includes('rim') || n.includes('m8rim')) {
        rimMats.push(rawMat);
      } else if ((n.includes('brake') && !n.includes('light')) || n.includes('caliper')) {
        caliperMats.push(rawMat);
      } else if (n.includes('brakelight') || n.includes('redlight') || n.includes('meshestail')) {
        brakeLightMats.push(rawMat);
      } else if (n.includes('headlight') || n.includes('meshesled11')) {
        headLightMats.push(rawMat);
      } else if (n.includes('glass') || n.includes('mesheswindows')) {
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
        tuneAutomotivePaint(m, c.paintColor, c.finish ?? (isMatte ? 'matte' : 'metallic'), c.metallic, c.clearcoat, m.name.toLowerCase().includes('meshesbody151') ? null : flakeTex);
      }
      for (const m of accentMats) m.albedoColor = aCol;
      for (const m of caliperMats) m.albedoColor = calCol;
      for (const m of rimMats) {
        if (!m.name.toLowerCase().includes('m8rim')) {
          m.albedoColor = rCol;
          m.metallic = 0.95;
          m.roughness = 0.18;
        }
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
    (scene as any).__vxVehicleAsset = (window as any).__vxVehicleAsset = {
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
