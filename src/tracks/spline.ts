import type { SplineSample, TrackControlPoint, TrackSpec } from '../types/game';

export interface TrackSpline {
  samples: SplineSample[];
  totalLength: number;
  checkpointIndices: number[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function buildTrackSpline(track: TrackSpec, subdivisionsPerSegment = 24): TrackSpline {
  const pts: TrackControlPoint[] = track.controlPoints;
  const n = pts.length;
  const raw: SplineSample[] = [];
  const checkpointIndices: number[] = [];

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    if (p1.checkpoint) {
      checkpointIndices.push(i * subdivisionsPerSegment);
    }

    for (let s = 0; s < subdivisionsPerSegment; s++) {
      const lt = s / subdivisionsPerSegment;
      const x = catmullRom(p0.x, p1.x, p2.x, p3.x, lt);
      const y = catmullRom(p0.y, p1.y, p2.y, p3.y, lt);
      const z = catmullRom(p0.z, p1.z, p2.z, p3.z, lt);
      const w0 = p1.width ?? 20;
      const w1 = p2.width ?? 20;
      const width = w0 + (w1 - w0) * lt;
      const b0 = p1.bank ?? 0;
      const b1 = p2.bank ?? 0;
      const bank = b0 + (b1 - b0) * lt;

      raw.push({
        x,
        y,
        z,
        tx: 0,
        ty: 0,
        tz: 1,
        rx: 1,
        ry: 0,
        rz: 0,
        nx: 0,
        ny: 1,
        nz: 0,
        width,
        bank,
        dist: 0,
        t: 0,
        curvature: 0,
        tunnel: Boolean(p1.tunnel),
        bridge: Boolean(p1.bridge),
        ramp: Boolean(p1.ramp) && lt > 0.25 && lt < 0.72,
        boostPad: Boolean(p1.boostPad) && lt > 0.35 && lt < 0.65,
        neonZone: Boolean(p1.neonZone),
      });
    }
  }

  const totalSamples = raw.length;
  let totalLength = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < totalSamples; i++) {
    const cur = raw[i];
    const prev = raw[(i - 1 + totalSamples) % totalSamples];
    const next = raw[(i + 1) % totalSamples];

    if (i > 0) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dz = cur.z - prev.z;
      totalLength += Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
    cur.dist = totalLength;

    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    let tz = next.z - prev.z;
    const tlen = Math.hypot(tx, ty, tz) || 1;
    tx /= tlen;
    ty /= tlen;
    tz /= tlen;
    cur.tx = tx;
    cur.ty = ty;
    cur.tz = tz;

    // Right vector in XZ plane: cross(up, forward) = (tz, 0, -tx)
    let rx = tz;
    let ry = 0;
    let rz = -tx;
    const rlen = Math.hypot(rx, ry, rz) || 1;
    rx /= rlen;
    ry /= rlen;
    rz /= rlen;

    // Apply banking roll around forward axis
    if (Math.abs(cur.bank) > 0.0001) {
      const cb = Math.cos(cur.bank);
      const sb = Math.sin(cur.bank);
      ry = sb;
      rx *= cb;
      rz *= cb;
    }
    cur.rx = rx;
    cur.ry = ry;
    cur.rz = rz;

    // Normal = cross(forward, right)
    let nx = ty * rz - tz * ry;
    let ny = tz * rx - tx * rz;
    let nz = tx * ry - ty * rx;
    const nlen = Math.hypot(nx, ny, nz) || 1;
    nx /= nlen;
    ny /= nlen;
    nz /= nlen;
    // ensure pointing upward
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    cur.nx = nx;
    cur.ny = ny;
    cur.nz = nz;

    if (cur.x < minX) minX = cur.x;
    if (cur.x > maxX) maxX = cur.x;
    if (cur.z < minZ) minZ = cur.z;
    if (cur.z > maxZ) maxZ = cur.z;
  }

  // Close length
  const first = raw[0];
  const last = raw[totalSamples - 1];
  totalLength += Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z);

  for (let i = 0; i < totalSamples; i++) {
    raw[i].t = raw[i].dist / totalLength;
    const prev = raw[(i - 4 + totalSamples) % totalSamples];
    const next = raw[(i + 4) % totalSamples];
    const a1 = Math.atan2(prev.tx, prev.tz);
    const a2 = Math.atan2(next.tx, next.tz);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    raw[i].curvature = diff; // signed radians across 8 samples
  }

  return {
    samples: raw,
    totalLength,
    checkpointIndices,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

export interface ClosestPointResult {
  index: number;
  sample: SplineSample;
  lateralOffset: number; // positive = right side of road
  distSq: number;
  progress: number; // 0..1
}

export function findClosestSample(
  spline: TrackSpline,
  x: number,
  z: number,
  hintIndex?: number,
): ClosestPointResult {
  const samples = spline.samples;
  const n = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < n) {
    const window = 32;
    for (let k = -window; k <= window; k++) {
      const idx = (hintIndex + k + n) % n;
      const s = samples[idx];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    // Fallback full scan if far away
    if (bestDistSq > 1600) {
      for (let i = 0; i < n; i++) {
        const s = samples[i];
        const dx = x - s.x;
        const dz = z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const s = samples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const s = samples[bestIdx];
  const lateralOffset = (x - s.x) * s.rx + (z - s.z) * s.rz;

  return {
    index: bestIdx,
    sample: s,
    lateralOffset,
    distSq: bestDistSq,
    progress: s.t,
  };
}

export function getSampleAtDistance(spline: TrackSpline, dist: number): SplineSample {
  const n = spline.samples.length;
  let d = dist % spline.totalLength;
  if (d < 0) d += spline.totalLength;
  const approx = Math.floor((d / spline.totalLength) * n) % n;
  return spline.samples[approx];
}

export function getSampleHeight(sample: SplineSample, lateralOffset: number): number {
  return sample.y + lateralOffset * sample.ry;
}

export function getUpcomingTurn(
  spline: TrackSpline,
  currentIndex: number,
  lookAheadSteps = 18,
): { dir: -1 | 0 | 1; intensity: number } {
  const n = spline.samples.length;
  let maxAbs = 0;
  let signedMax = 0;
  for (let i = 4; i <= lookAheadSteps; i += 2) {
    const c = spline.samples[(currentIndex + i) % n].curvature;
    if (Math.abs(c) > maxAbs) {
      maxAbs = Math.abs(c);
      signedMax = c;
    }
  }
  if (maxAbs < 0.14) return { dir: 0, intensity: 0 };
  const intensity = Math.min(1, (maxAbs - 0.14) / 0.55);
  return { dir: signedMax > 0 ? 1 : -1, intensity };
}
