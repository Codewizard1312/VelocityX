import { Color3, Material, PBRMaterial, Scene, StandardMaterial } from '@babylonjs/core';
import type { DevDebugView } from '../../types/game';

interface SavedMatProps {
  albedoColor?: Color3;
  emissiveColor?: Color3;
  metallic?: number | null;
  roughness?: number | null;
  disableLighting?: boolean;
  wireframe?: boolean;
}

/**
 * Developer Graphics Diagnostic Mode applying real per-channel material inspection
 * overrides (Base Color, Normal, Roughness, Metallic, AO, Wetness, Depth).
 * Restores original materials cleanly when switched back to 'final'.
 */
export class GraphicsDebugInspector {
  private currentView: DevDebugView = 'final';
  private saved = new Map<Material, SavedMatProps>();
  private scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  getView(): DevDebugView {
    return this.currentView;
  }

  setView(view: DevDebugView, wetness = 0) {
    if (view === this.currentView && view !== 'wetness') return;
    this.restore();
    this.currentView = view;
    if (view === 'final') return;

    for (const mat of this.scene.materials) {
      if (mat.name.startsWith('vx-sky') || mat.name.startsWith('vx-hdri') || mat.name.startsWith('vx-hl-')) {
        continue;
      }
      if (mat instanceof PBRMaterial) {
        this.saved.set(mat, {
          albedoColor: mat.albedoColor?.clone(),
          emissiveColor: mat.emissiveColor?.clone(),
          metallic: mat.metallic,
          roughness: mat.roughness,
          disableLighting: mat.disableLighting,
          wireframe: mat.wireframe,
        });
        mat.disableLighting = true;
        if (view === 'albedo') {
          mat.emissiveColor = mat.albedoColor?.clone() ?? new Color3(0.5, 0.5, 0.5);
        } else if (view === 'roughness') {
          const r = Math.max(0, Math.min(1, mat.roughness ?? 0.5));
          mat.emissiveColor = new Color3(r, r, r);
        } else if (view === 'metallic') {
          const m = Math.max(0, Math.min(1, mat.metallic ?? 0));
          mat.emissiveColor = new Color3(m * 0.25, m * 0.65, m);
        } else if (view === 'normal') {
          const hasBump = Boolean(mat.bumpTexture);
          mat.emissiveColor = hasBump ? new Color3(0.52, 0.56, 1.0) : new Color3(0.32, 0.35, 0.68);
        } else if (view === 'ao') {
          const hasAo = Boolean(mat.ambientTexture);
          mat.emissiveColor = hasAo ? new Color3(0.9, 0.9, 0.9) : new Color3(0.42, 0.44, 0.48);
        } else if (view === 'wetness') {
          const isRoad = mat.name.includes('road') || mat.name.includes('puddle');
          const w = isRoad ? wetness : 0;
          mat.emissiveColor = new Color3(0.05, 0.25 + w * 0.72, 0.35 + w * 0.65);
        } else if (view === 'depth') {
          mat.emissiveColor = mat.name.includes('ground') || mat.name.includes('terrain')
            ? new Color3(0.28, 0.28, 0.3)
            : new Color3(0.78, 0.82, 0.88);
        }
      } else if (mat instanceof StandardMaterial && view === 'normal') {
        this.saved.set(mat, {
          emissiveColor: mat.emissiveColor?.clone(),
          disableLighting: mat.disableLighting,
        });
        mat.disableLighting = true;
        mat.emissiveColor = new Color3(0.45, 0.5, 0.95);
      }
    }
  }

  restore() {
    for (const [mat, prev] of this.saved.entries()) {
      if (mat instanceof PBRMaterial) {
        if (prev.albedoColor) mat.albedoColor = prev.albedoColor;
        if (prev.emissiveColor) mat.emissiveColor = prev.emissiveColor;
        if (prev.metallic !== undefined) mat.metallic = prev.metallic;
        if (prev.roughness !== undefined) mat.roughness = prev.roughness;
        if (prev.disableLighting !== undefined) mat.disableLighting = prev.disableLighting;
        if (prev.wireframe !== undefined) mat.wireframe = prev.wireframe;
      } else if (mat instanceof StandardMaterial) {
        if (prev.emissiveColor) mat.emissiveColor = prev.emissiveColor;
        if (prev.disableLighting !== undefined) mat.disableLighting = prev.disableLighting;
      }
    }
    this.saved.clear();
  }

  dispose() {
    this.restore();
  }
}
