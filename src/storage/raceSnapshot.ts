import type { WeatherType } from '../types/game';

export const RACE_SNAPSHOT_SCHEMA_VERSION = 1;
const SNAPSHOT_KEY = 'velocityx_race_snapshot_v1';

export interface SavedRaceSnapshot {
  schemaVersion: 1;
  savedAt: string;
  trackId: string;
  vehicleId: string;
  mode: string;
  lap: number;
  totalLaps: number;
  raceTimeMs: number;
  weather: WeatherType;
  wetness: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedMs: number;
  nitro: number;
  driftScore: number;
  totalDriftMeters: number;
}

export function validateRaceSnapshot(raw: unknown): SavedRaceSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (s.schemaVersion !== RACE_SNAPSHOT_SCHEMA_VERSION) return null;
  if (typeof s.trackId !== 'string' || typeof s.vehicleId !== 'string') return null;
  for (const numKey of ['x', 'y', 'z', 'yaw', 'raceTimeMs', 'lap', 'totalLaps', 'nitro']) {
    if (typeof s[numKey] !== 'number' || !Number.isFinite(s[numKey] as number)) return null;
  }
  return s as unknown as SavedRaceSnapshot;
}

export function saveRaceSnapshot(snap: SavedRaceSnapshot): boolean {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snap));
    return true;
  } catch {
    return false;
  }
}

export function loadRaceSnapshot(): { snapshot: SavedRaceSnapshot | null; recovered: boolean } {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return { snapshot: null, recovered: false };
    const parsed = JSON.parse(raw);
    const valid = validateRaceSnapshot(parsed);
    if (!valid) {
      // Recover gracefully by clearing corrupt/incompatible snapshot without touching profile saves!
      localStorage.removeItem(SNAPSHOT_KEY);
      return { snapshot: null, recovered: true };
    }
    return { snapshot: valid, recovered: false };
  } catch {
    try { localStorage.removeItem(SNAPSHOT_KEY); } catch { /* ignore */ }
    return { snapshot: null, recovered: true };
  }
}

export function clearRaceSnapshot() {
  try { localStorage.removeItem(SNAPSHOT_KEY); } catch { /* ignore */ }
}
