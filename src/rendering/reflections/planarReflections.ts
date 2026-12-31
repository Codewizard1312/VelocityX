import {
  AbstractMesh,
  MirrorTexture,
  Plane,
  Scene,
} from '@babylonjs/core';
import type { QualityTier } from '../../types/game';

/**
 * Shared reduced-resolution planar reflection manager using Babylon MirrorTexture.
 * Prevents assigning separate full-res reflection render targets to every puddle.
 */
export class PlanarReflectionSystem {
  public mirror: MirrorTexture | null = null;
  private levelBase = 0.34;

  constructor(
    scene: Scene,
    name: string,
    plane: Plane,
    quality: QualityTier,
    baseLevel = 0.34,
    blurKernel = 18,
  ) {
    if (quality === 'off' || quality === 'low') return;
    const size = quality === 'ultra' ? 768 : quality === 'high' ? 512 : 256;
    const mirror = new MirrorTexture(name, size, scene, true);
    mirror.mirrorPlane = plane;
    mirror.adaptiveBlurKernel = blurKernel;
    mirror.level = baseLevel;
    this.levelBase = baseLevel;
    this.mirror = mirror;
  }

  setRenderList(meshes: AbstractMesh[]) {
    if (!this.mirror) return;
    this.mirror.renderList = meshes;
  }

  setIntensity(multiplier: number) {
    if (!this.mirror) return;
    this.mirror.level = Math.max(0, Math.min(0.85, this.levelBase * multiplier));
  }

  dispose() {
    this.mirror?.dispose();
    this.mirror = null;
  }
}
