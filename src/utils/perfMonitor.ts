export interface PerfSnapshot {
  warmingUp: boolean;
  avgFps: number;
  medianFps: number;
  low1Fps: number;
  frameTimeMs: number;
  p95FrameTimeMs: number;
  p99FrameTimeMs: number;
  slowFrames: number;
  physicsTimeMs: number;
  drawCalls: number;
  activeMeshes: number;
  activeTriangles: number;
  memoryMb: number | null;
  assetLoadMs: number;
  sampleCount: number;
}

export interface BenchmarkExport {
  schemaVersion: 1;
  capturedAt: string;
  userAgent: string;
  platform: string;
  cpuCores: number;
  gpuRenderer: string;
  trackId: string;
  vehicleId: string;
  preset: string;
  backend: string;
  internalResolution: string;
  opponentCount: number;
  summary: PerfSnapshot;
  rawFrameTimesMs: number[];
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
  private maxSamples = 3600; // supports 60s+ @ 60fps benchmarks
  private slowFrames = 0;

  setAssetLoadMs(ms: number) {
    this.assetLoadMs = Math.round(ms);
  }

  reset() {
    this.frameTimesMs = [];
    this.physicsTimesMs = [];
    this.slowFrames = 0;
  }

  /** Record presentation frame interval independently of fixed 60 Hz physics step */
  recordFrame(frameDtMs: number, physicsMs: number) {
    if (!Number.isFinite(frameDtMs) || frameDtMs <= 0.5 || frameDtMs > 2000) return;
    this.frameTimesMs.push(frameDtMs);
    this.physicsTimesMs.push(physicsMs);
    if (frameDtMs > 50) this.slowFrames++;
    if (this.frameTimesMs.length > this.maxSamples) {
      this.frameTimesMs.shift();
      this.physicsTimesMs.shift();
    }
  }

  snapshot(stats?: { drawCalls: number; activeMeshes: number; activeTriangles: number }): PerfSnapshot {
    const n = this.frameTimesMs.length;
    if (n < 8) {
      return {
        warmingUp: true,
        avgFps: 0,
        medianFps: 0,
        low1Fps: 0,
        frameTimeMs: 0,
        p95FrameTimeMs: 0,
        p99FrameTimeMs: 0,
        slowFrames: this.slowFrames,
        physicsTimeMs: 0,
        drawCalls: stats?.drawCalls ?? 0,
        activeMeshes: stats?.activeMeshes ?? 0,
        activeTriangles: stats?.activeTriangles ?? 0,
        memoryMb: this.readMemoryMb(),
        assetLoadMs: this.assetLoadMs,
        sampleCount: n,
      };
    }

    const sortedMs = [...this.frameTimesMs].sort((a, b) => a - b);
    const sortedFps = sortedMs.map((ms) => 1000 / Math.max(0.5, ms)).sort((a, b) => a - b);
    const avgFrameMs = this.frameTimesMs.reduce((a, b) => a + b, 0) / n;
    const avgPhysMs = this.physicsTimesMs.reduce((a, b) => a + b, 0) / n;
    const pct = (arr: number[], p: number) => arr[Math.min(arr.length - 1, Math.floor(arr.length * p))];

    const snap: PerfSnapshot = {
      warmingUp: false,
      avgFps: Math.round(1000 / Math.max(0.5, avgFrameMs)),
      medianFps: Math.round(pct(sortedFps, 0.5)),
      low1Fps: Math.round(pct(sortedFps, 0.01)),
      frameTimeMs: Number(avgFrameMs.toFixed(2)),
      p95FrameTimeMs: Number(pct(sortedMs, 0.95).toFixed(2)),
      p99FrameTimeMs: Number(pct(sortedMs, 0.99).toFixed(2)),
      slowFrames: this.slowFrames,
      physicsTimeMs: Number(avgPhysMs.toFixed(3)),
      drawCalls: stats?.drawCalls ?? 0,
      activeMeshes: stats?.activeMeshes ?? 0,
      activeTriangles: stats?.activeTriangles ?? 0,
      memoryMb: this.readMemoryMb(),
      assetLoadMs: this.assetLoadMs,
      sampleCount: n,
    };
    if (typeof window !== 'undefined') window.__VELOCITYX_METRICS__ = snap;
    return snap;
  }

  buildExport(meta: {
    trackId: string;
    vehicleId: string;
    preset: string;
    backend: string;
    internalResolution: string;
    opponentCount: number;
    gpuRenderer?: string;
    stats?: { drawCalls: number; activeMeshes: number; activeTriangles: number };
  }): BenchmarkExport {
    return {
      schemaVersion: 1,
      capturedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'node',
      platform: typeof navigator !== 'undefined' ? navigator.platform : 'unknown',
      cpuCores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 0 : 0,
      gpuRenderer: meta.gpuRenderer ?? 'unknown',
      trackId: meta.trackId,
      vehicleId: meta.vehicleId,
      preset: meta.preset,
      backend: meta.backend,
      internalResolution: meta.internalResolution,
      opponentCount: meta.opponentCount,
      summary: this.snapshot(meta.stats),
      rawFrameTimesMs: this.frameTimesMs.map((v) => Number(v.toFixed(2))),
    };
  }

  private readMemoryMb(): number | null {
    const perf = performance as Performance & { memory?: { usedJSHeapSize: number } };
    if (perf?.memory?.usedJSHeapSize) {
      return Number((perf.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1));
    }
    return null;
  }
}
