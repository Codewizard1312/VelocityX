import { Mesh, Scene, StandardMaterial, TransformNode, VertexData } from '@babylonjs/core';
import type { TrackSpline } from '../tracks/spline';

/**
 * Builds a real-time 3D navigation racing line projected along the track spline.
 * Colors are computed directly from upcoming curvature (acceleration vs braking zone):
 *   - Cyan:   full throttle straight / gentle curve
 *   - Yellow: approaching corner (lift / trail brake)
 *   - Red:    heavy braking zone
 */
export function buildNavigationRacingLine(
  scene: Scene,
  spline: TrackSpline,
  parent: TransformNode,
): Mesh {
  const samples = spline.samples;
  const n = samples.length;
  const halfW = 0.42;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const idx = i % n;
    const s = samples[idx];
    // Look slightly ahead for braking recommendation
    let aheadMax = 0;
    for (let k = 1; k <= 10; k++) {
      aheadMax = Math.max(aheadMax, Math.abs(samples[(idx + k) % n].curvature));
    }

    // Shift racing line slightly toward the inside apex of corners
    const apexShift = Math.max(-s.width * 0.28, Math.min(s.width * 0.28, -s.curvature * 14));
    const cx = s.x + s.rx * apexShift;
    const cy = s.y + s.ry * apexShift + 0.085;
    const cz = s.z + s.rz * apexShift;

    positions.push(
      cx - s.rx * halfW, cy, cz - s.rz * halfW,
      cx + s.rx * halfW, cy, cz + s.rz * halfW,
    );

    // Subtle chevron pulse using sine wave along spline index
    const pulse = i % 3 === 0 ? 1.0 : 0.62;
    let r = 0.0, g = 0.88, b = 1.0; // cyan accelerate
    if (aheadMax > 0.36) {
      r = 1.0; g = 0.18; b = 0.24; // red brake
    } else if (aheadMax > 0.21) {
      r = 1.0; g = 0.84; b = 0.12; // yellow caution
    }
    colors.push(r, g, b, 0.72 * pulse, r, g, b, 0.72 * pulse);

    if (i < n) {
      const bi = i * 2;
      indices.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
    }
  }

  const mesh = new Mesh('vx-racing-line', scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.colors = colors;
  vd.applyToMesh(mesh);

  const mat = new StandardMaterial('vx-rline-mat', scene);
  mat.disableLighting = true;
  mat.emissiveColor.set(1, 1, 1);
  mat.alpha = 0.62;
  mat.backFaceCulling = false;
  mesh.material = mat;
  mesh.isPickable = false;
  mesh.parent = parent;
  mesh.freezeWorldMatrix();
  return mesh;
}
