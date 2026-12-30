export interface PerfSnapshot {
  avgFps: number;
  medianFps: number;
  low1Fps: number;
  frameTimeMs: number;
  physicsTimeMs: number;
  drawCalls: number;
  activeMeshes: number;
  activeTriangles: number;
  memoryMb: number | null;
  assetLoadMs: number;
  sampleCount: number;
}

declare global {
  interface Window {
    __VELOCITYX_METRICS__?: PerfSnapshot;
  }
}

export class PerfMonitor {
  private frameTimesMs: number[] = [];
  private physicsTimesMs: number[] = [];
  private assetLoadMs = 0;
  private maxSamples = 240;

  setAssetLoadMs(ms: number) {
    this.assetLoadMs = Math.round(ms);
  }

  recordFrame(frameDtMs: number, physicsMs: number) {
    if (frameDtMs <= 0 || frameDtMs > 2000) return;
    this.frameTimesMs.push(frameDtMs);
    this.physicsTimesMs.push(physicsMs);
    if (this.frameTimesMs.length > this.maxSamples) {
      this.frameTimesMs.shift();
      this.physicsTimesMs.shift();
    }
  }

  snapshot(stats?: { drawCalls: number; activeMeshes: number; activeTriangles: number }): PerfSnapshot {
    const n = this.frameTimesMs.length;
    if (n === 0) {
      return {
        avgFps: 0,
        medianFps: 0,
        low1Fps: 0,
        frameTimeMs: 0,
        physicsTimeMs: 0,
        drawCalls: stats?.drawCalls ?? 0,
        activeMeshes: stats?.activeMeshes ?? 0,
        activeTriangles: stats?.activeTriangles ?? 0,
        memoryMb: this.readMemoryMb(),
        assetLoadMs: this.assetLoadMs,
        sampleCount: 0,
      };
    }

    const sortedFps = this.frameTimesMs.map((ms) => 1000 / Math.max(0.5, ms)).sort((a, b) => a - b);
    const avgFrameMs = this.frameTimesMs.reduce((a, b) => a + b, 0) / n;
    const avgPhysMs = this.physicsTimesMs.reduce((a, b) => a + b, 0) / n;
    const avgFps = 1000 / Math.max(0.5, avgFrameMs);
    const medianFps = sortedFps[Math.floor(n * 0.5)];
    const low1Idx = Math.max(0, Math.floor(n * 0.01));
    const low1Fps = sortedFps[low1Idx];

    const snap: PerfSnapshot = {
      avgFps: Math.round(avgFps),
      medianFps: Math.round(medianFps),
      low1Fps: Math.round(low1Fps),
      frameTimeMs: Number(avgFrameMs.toFixed(2)),
      physicsTimeMs: Number(avgPhysMs.toFixed(3)),
      drawCalls: stats?.drawCalls ?? 0,
      activeMeshes: stats?.activeMeshes ?? 0,
      activeTriangles: stats?.activeTriangles ?? 0,
      memoryMb: this.readMemoryMb(),
      assetLoadMs: this.assetLoadMs,
      sampleCount: n,
    };
    if (typeof window !== 'undefined') {
      window.__VELOCITYX_METRICS__ = snap;
    }
    return snap;
  }

  private readMemoryMb(): number | null {
    const perf = performance as Performance & { memory?: { usedJSHeapSize: number } };
    if (perf?.memory?.usedJSHeapSize) {
      return Number((perf.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1));
    }
    return null;
  }
}
