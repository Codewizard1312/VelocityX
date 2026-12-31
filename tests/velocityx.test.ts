import { describe, expect, it } from 'vitest';
import { TRACK_CATALOG, getTrackById } from '../src/tracks/trackCatalog';
import { buildTrackSpline, findClosestSample, getUpcomingTurn } from '../src/tracks/spline';
import { VEHICLE_CATALOG, getUpgradedStats, getVehicleById } from '../src/vehicles/vehicleCatalog';
import {
  createVehicleState,
  resolveCarCollision,
  stepVehiclePhysics,
} from '../src/physics/vehiclePhysics';
import { computeOpponentInput, createOpponentMeta } from '../src/opponents/opponentAI';
import { buildRaceTelemetrySummary, classifyDrivingStyle, updateAISkillProfile } from '../src/machine-learning/aiEngine';
import { createDefaultSave, exportSaveJson, importSaveJson, sanitizeDriverName } from '../src/storage/saveManager';
import { GRAPHICS_PRESETS, detectHardwareProfile } from '../src/utils/hardwareOptimizer';

describe('VelocityX Vehicle Collection', () => {
  it('contains exactly 15 fictional vehicles across classes D/C/B/A/S', () => {
    expect(VEHICLE_CATALOG.length).toBe(15);
    const classes = ['D', 'C', 'B', 'A', 'S'];
    for (const c of classes) {
      expect(VEHICLE_CATALOG.filter((v) => v.vehicleClass === c).length).toBe(3);
    }
  });

  it('upgrades improve vehicle stats properly', () => {
    const car = getVehicleById('velocity-hyperx');
    const base = getUpgradedStats(car, { topSpeed: 0, acceleration: 0, handling: 0, nitro: 0, brakes: 0 });
    const tuned = getUpgradedStats(car, { topSpeed: 5, acceleration: 5, handling: 5, nitro: 5, brakes: 5 });
    expect(tuned.topSpeedKmh).toBeGreaterThan(base.topSpeedKmh);
    expect(tuned.maxTorqueNm).toBeGreaterThan(base.maxTorqueNm);
  });
});

describe('VelocityX Tracks & Spline Engine', () => {
  it('builds valid closed splines for all 6 tracks', () => {
    expect(TRACK_CATALOG.length).toBe(6);
    for (const track of TRACK_CATALOG) {
      const spline = buildTrackSpline(track, 16);
      expect(spline.samples.length).toBe(track.controlPoints.length * 16);
      expect(spline.totalLength).toBeGreaterThan(800);
      expect(spline.checkpointIndices.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('finds closest spline sample accurately', () => {
    const track = getTrackById('himalayan-drift');
    const spline = buildTrackSpline(track, 20);
    const target = spline.samples[40];
    const hit = findClosestSample(spline, target.x + target.rx * 2, target.z + target.rz * 2);
    expect(Math.abs(hit.index - 40)).toBeLessThanOrEqual(1);
    expect(hit.lateralOffset).toBeCloseTo(2, 0);
  });

  it('detects upcoming turns', () => {
    const spline = buildTrackSpline(getTrackById('monaco-coast'), 20);
    const turn = getUpcomingTurn(spline, 0, 60);
    expect([-1, 0, 1]).toContain(turn.dir);
  });
});

describe('VelocityX Physics Simulation', () => {
  const track = getTrackById('grand-prix-arena');
  const spline = buildTrackSpline(track, 20);
  const car = getVehicleById('velocity-hyperx');

  it('accelerates forward smoothly and upshifts gear', () => {
    const st = createVehicleState(spline.samples[0].x, spline.samples[0].y, spline.samples[0].z, Math.atan2(spline.samples[0].tx, spline.samples[0].tz), 'asphalt', 0);
    for (let i = 0; i < 180; i++) {
      stepVehiclePhysics(st, { throttle: 1, brake: 0, steer: 0, drift: false, nitroPressed: false, nitroJustPressed: false }, car.stats, spline, 'asphalt', 'clear', 1 / 60);
    }
    expect(st.speedKmh).toBeGreaterThan(150);
    expect(st.gear).toBeGreaterThan(1);
  });

  it('brakes down effectively', () => {
    const st = createVehicleState(spline.samples[0].x, spline.samples[0].y, spline.samples[0].z, Math.atan2(spline.samples[0].tx, spline.samples[0].tz), 'asphalt', 0);
    st.vx = spline.samples[0].tx * 45;
    st.vz = spline.samples[0].tz * 45;
    const before = Math.hypot(st.vx, st.vz);
    for (let i = 0; i < 45; i++) {
      stepVehiclePhysics(st, { throttle: 0, brake: 1, steer: 0, drift: false, nitroPressed: false, nitroJustPressed: false }, car.stats, spline, 'asphalt', 'clear', 1 / 60);
    }
    expect(st.speedMs).toBeLessThan(before * 0.6);
  });

  it('activates nitro, boosts acceleration, and drains charge', () => {
    const st = createVehicleState(spline.samples[0].x, spline.samples[0].y, spline.samples[0].z, Math.atan2(spline.samples[0].tx, spline.samples[0].tz), 'asphalt', 0);
    st.nitro = 100;
    const startNitro = st.nitro;
    stepVehiclePhysics(st, { throttle: 1, brake: 0, steer: 0, drift: false, nitroPressed: true, nitroJustPressed: true }, car.stats, spline, 'asphalt', 'clear', 1 / 60);
    expect(st.nitroMode).not.toBe('none');
    for (let i = 0; i < 60; i++) {
      stepVehiclePhysics(st, { throttle: 1, brake: 0, steer: 0, drift: false, nitroPressed: true, nitroJustPressed: false }, car.stats, spline, 'asphalt', 'clear', 1 / 60);
    }
    expect(st.nitro).toBeLessThan(startNitro);
    expect(st.speedKmh).toBeGreaterThan(80);
  });

  it('drifting accumulates drift meters, score, and recharges nitro', () => {
    const st = createVehicleState(spline.samples[0].x, spline.samples[0].y, spline.samples[0].z, Math.atan2(spline.samples[0].tx, spline.samples[0].tz), 'asphalt', 0);
    st.nitro = 20;
    st.vx = spline.samples[0].tx * 42;
    st.vz = spline.samples[0].tz * 42;
    for (let i = 0; i < 60; i++) {
      stepVehiclePhysics(st, { throttle: 1, brake: 0, steer: 0.9, drift: true, nitroPressed: false, nitroJustPressed: false }, car.stats, spline, 'asphalt', 'clear', 1 / 60);
    }
    expect(st.totalDriftMeters).toBeGreaterThan(12);
    expect(st.driftScore).toBeGreaterThan(100);
    expect(st.nitro).toBeGreaterThan(20);
  });

  it('resolves car-to-car collision without NaN values', () => {
    const a = createVehicleState(0, 0, 0, 0, 'asphalt', 0);
    const b = createVehicleState(1.2, 0, 0, 0, 'asphalt', 0);
    a.vx = 12;
    b.vx = -6;
    const hit = resolveCarCollision(a, b);
    expect(hit).toBe(true);
    expect(Number.isFinite(a.x)).toBe(true);
    expect(Number.isFinite(b.x)).toBe(true);
  });

  it('supports TouchDrive auto-guidance and AI steering', () => {
    const s = spline.samples[5];
    const st = createVehicleState(s.x, s.y, s.z, Math.atan2(s.tx, s.tz), 'asphalt', 5);
    const meta = createOpponentMeta(0, 'normal', 0);
    const input = computeOpponentInput(
      {
        id: 'ai-0', name: meta.name, vehicle: car, personality: meta.personality, color: '#fff', accentColor: '#00e5ff',
        state: st, lap: 1, maxProgressReached: 0, totalProgress: 0, finished: false, eliminated: false,
        finishTimeMs: 0, bestLapMs: 0, currentLapStartMs: 0, skillFactor: meta.skillFactor, lanePreference: 0, laneTimer: 1,
      },
      spline, st, [st], 1 / 60,
    );
    expect(input.throttle).toBeGreaterThan(0);
    expect(Math.abs(input.steer)).toBeLessThanOrEqual(1);
  });
});

describe('VelocityX Telemetry, AI/ML & Storage', () => {
  it('classifies driving style and updates skill index', () => {
    const style = classifyDrivingStyle({
      driftDistanceMeters: 820, nitroUsagePct: 40, collisionCount: 1, consistencyScore: 84, avgLineDeviationMeters: 2.1,
    });
    expect(style).toBe('Drift Specialist');

    const summary = buildRaceTelemetrySummary({
      samples: [{ timeMs: 1000, speedKmh: 280, accelMs2: 5.2, brake: 0, throttle: 1, nitroMode: 'standard', driftAngleDeg: 14, lateralOffset: 1.4, lap: 1 }],
      lapTimesMs: [38000, 37200], sectorTimesMs: [9000, 19000, 29000],
      driftDistanceMeters: 620, driftScore: 9500, collisionCount: 1, brakingEvents: 6, nitroUsagePct: 58, topSpeedReferenceKmh: 452,
    });
    const nextAi = updateAISkillProfile(createDefaultSave().aiSkill, summary, true, 1, 6);
    expect(nextAi.racesAnalyzed).toBe(1);
    expect(nextAi.skillIndex).toBeGreaterThan(50);
  });

  it('sanitizes driver names and round-trips save JSON', () => {
    expect(sanitizeDriverName('<script>Ayush</script>')).toBe('scriptAyush/script');
    const save = createDefaultSave();
    save.profile.credits = 99999;
    const json = exportSaveJson(save);
    const loaded = importSaveJson(json);
    expect(loaded.profile.credits).toBe(99999);
    expect(loaded.vehicles['velocity-hyperx'].unlocked).toBe(true);
  });
});


describe('VelocityX 3.0 Presets & Save Migration', () => {
  it('provides all 5 functional graphics presets including POTATO', () => {
    for (const p of ['POTATO', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as const) {
      expect(GRAPHICS_PRESETS[p]).toBeDefined();
      expect(GRAPHICS_PRESETS[p].resolutionScale).toBeGreaterThan(0.4);
    }
    expect(GRAPHICS_PRESETS.POTATO.resolutionScale!).toBeLessThan(GRAPHICS_PRESETS.ULTRA.resolutionScale!);
  });

  it('driving presets (arcade/sport/simulation) produce distinct physics feel', () => {
    const track = getTrackById('grand-prix-arena');
    const spline = buildTrackSpline(track, 20);
    const car = getVehicleById('velocity-hyperx');
    const a = createVehicleState(spline.samples[0].x, spline.samples[0].y, spline.samples[0].z, Math.atan2(spline.samples[0].tx, spline.samples[0].tz), 'asphalt', 0);
    const s = createVehicleState(spline.samples[0].x, spline.samples[0].y, spline.samples[0].z, Math.atan2(spline.samples[0].tx, spline.samples[0].tz), 'asphalt', 0);
    for (let i = 0; i < 60; i++) {
      stepVehiclePhysics(a, { throttle: 1, brake: 0, steer: 0, drift: false, nitroPressed: false, nitroJustPressed: false }, car.stats, spline, 'asphalt', 'clear', 1 / 60, { preset: 'arcade' });
      stepVehiclePhysics(s, { throttle: 1, brake: 0, steer: 0, drift: false, nitroPressed: false, nitroJustPressed: false }, car.stats, spline, 'asphalt', 'clear', 1 / 60, { preset: 'simulation' });
    }
    expect(a.speedKmh).toBeGreaterThan(s.speedKmh);
  });

  it('detects hardware profile cleanly', () => {
    const hw = detectHardwareProfile();
    expect(['POTATO', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA']).toContain(hw.recommendedPreset);
  });
});
