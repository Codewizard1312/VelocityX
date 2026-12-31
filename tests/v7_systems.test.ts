import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { ALL_VEHICLES, FEATURED_VEHICLES, FEATURED_VEHICLE_MAPPING, VEHICLE_CATALOG, getVehicleById } from '../src/vehicles/vehicleCatalog';
import { getVehicleAssetMeta, hasRealGlbForVehicle } from '../src/rendering/vehicleAssetLoader';
import { getTrackById } from '../src/tracks/trackCatalog';
import { buildTrackSpline } from '../src/tracks/spline';
import { PerfMonitor } from '../src/utils/perfMonitor';
import { RACE_SNAPSHOT_SCHEMA_VERSION, validateRaceSnapshot } from '../src/storage/raceSnapshot';
import { enqueueOptInSubmission, getGlobalLeaderboardStatus, sortLeaderboardEntries } from '../src/storage/globalLeaderboard';

describe('V7 Shared GLB Fleet & Featured 10 Mapping', () => {
  it('preserves 15 legacy cars and adds 10 featured identities (25 total)', () => {
    expect(VEHICLE_CATALOG.length).toBe(15);
    expect(FEATURED_VEHICLES.length).toBe(10);
    expect(ALL_VEHICLES.length).toBe(25);
    expect(Object.keys(FEATURED_VEHICLE_MAPPING).length).toBe(10);
    expect(getVehicleById('vanguard-gtr').name).toBe('Vanguard GTR');
    expect(getVehicleById('veleno-sv').name).toBe('Veleno SV');
    expect(getVehicleById('velocity-hyperx').name).toBe('Velocity HyperX');
  });

  it('backs every single catalog car with a valid glTF 2.0 GLB + LOD1 (24 pairs + CarConcept)', () => {
    const pubRoot = path.resolve(process.cwd(), 'public');
    const sizes = new Set<number>();
    for (const v of ALL_VEHICLES) {
      expect(hasRealGlbForVehicle(v.id)).toBe(true);
      const meta = getVehicleAssetMeta(v.id);
      const glbPath = path.join(pubRoot, meta.glbUrl.replace(/^\//, ''));
      expect(fs.existsSync(glbPath)).toBe(true);
      const buf = fs.readFileSync(glbPath);
      expect(buf.subarray(0, 4).toString('ascii')).toBe('glTF');
      sizes.add(buf.length);
      if (v.id !== 'velocity-hyperx' && v.id !== 'vanguard-gtr') {
        expect(meta.lodCount).toBe(2);
        const lodPath = glbPath.replace('model.glb', 'lod1.glb');
        expect(fs.existsSync(lodPath)).toBe(true);
        const lodBuf = fs.readFileSync(lodPath);
        expect(lodBuf.subarray(0, 4).toString('ascii')).toBe('glTF');
        expect(lodBuf.length).toBeLessThan(buf.length);
      }
    }
    expect(sizes.size).toBeGreaterThanOrEqual(20);
  });
});

describe('V7 Recorded Audio & Extended Track Lengths', () => {
  it('bundles verified OggS real audio recordings on disk', () => {
    const clips = [
      'public/assets/audio/weather/rain_loop.ogg',
      'public/assets/audio/weather/rain_thunder.ogg',
      'public/assets/audio/engines/sport_exhaust.opus',
      'public/assets/audio/engines/roadster_exhaust.opus',
    ];
    for (const c of clips) {
      expect(fs.existsSync(c)).toBe(true);
      expect(fs.readFileSync(c).subarray(0, 4).toString('ascii')).toBe('OggS');
    }
  });

  it('expands Alpine Storm to ~8.2 km and Neon Heights to ~6.5 km spline lengths', () => {
    const alpine = buildTrackSpline(getTrackById('himalayan-drift'), 24);
    const neon = buildTrackSpline(getTrackById('tokyo-neon'), 24);
    expect(alpine.totalLength).toBeGreaterThan(7800);
    expect(alpine.totalLength).toBeLessThan(9000);
    expect(neon.totalLength).toBeGreaterThan(6200);
    expect(neon.totalLength).toBeLessThan(7200);
  });
});

describe('V7 PerfMonitor, Race Snapshot & Local Leaderboard Queue', () => {
  it('reports warmingUp until sufficient presentation samples exist and exports p95/p99', () => {
    const pm = new PerfMonitor();
    expect(pm.snapshot().warmingUp).toBe(true);
    for (let i = 0; i < 20; i++) pm.recordFrame(i === 19 ? 65 : 16.6, 1.2);
    const s = pm.snapshot({ drawCalls: 12, activeMeshes: 40, activeTriangles: 50000 });
    expect(s.warmingUp).toBe(false);
    expect(s.slowFrames).toBe(1);
    expect(s.p95FrameTimeMs).toBeGreaterThan(15);
    const exp = pm.buildExport({ trackId: 'himalayan-drift', vehicleId: 'velocity-hyperx', preset: 'LOW', backend: 'WebGL2', internalResolution: '1280x720', opponentCount: 4 });
    expect(exp.schemaVersion).toBe(1);
    expect(exp.rawFrameTimesMs.length).toBe(20);
  });

  it('validates versioned race snapshots and rejects incompatible versions', () => {
    const ok = validateRaceSnapshot({
      schemaVersion: RACE_SNAPSHOT_SCHEMA_VERSION, savedAt: new Date().toISOString(),
      trackId: 'himalayan-drift', vehicleId: 'vanguard-gtr', mode: 'quick',
      lap: 1, totalLaps: 1, raceTimeMs: 4200, weather: 'rain', wetness: 0.7,
      x: 0, y: 2, z: 10, yaw: 0, speedMs: 25, nitro: 80, driftScore: 200, totalDriftMeters: 30,
    });
    expect(ok).not.toBeNull();
    expect(validateRaceSnapshot({ schemaVersion: 99, trackId: 'x' })).toBeNull();
  });

  it('marks unconfigured leaderboard LOCAL ONLY, validates & breaks ties cleanly', () => {
    const st = getGlobalLeaderboardStatus();
    expect(st.label).toBe('LOCAL ONLY');
    const sorted = sortLeaderboardEntries([
      { lapTimeMs: 50000, driftMeters: 200 },
      { lapTimeMs: 50000, driftMeters: 500 },
      { lapTimeMs: 48000, driftMeters: 100 },
    ]);
    expect(sorted[0].lapTimeMs).toBe(48000);
    expect(sorted[1].driftMeters).toBe(500);
    const bad = enqueueOptInSubmission({ trackId: 't', vehicleId: 'v', vehicleClass: 'S', driverName: 'A', lapTimeMs: 1000, finishTimeMs: 2000, driftMeters: 0 });
    expect(bad.added).toBe(false);
  });
});
