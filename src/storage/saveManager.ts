import { openDB, type IDBPDatabase } from 'idb';
import type {
  GhostRecording,
  OwnedVehicleState,
  SaveData,
} from '../types/game';
import { DEFAULT_SETTINGS, levelFromXp } from '../progression/catalog';
import { TRACK_CATALOG } from '../tracks/trackCatalog';
import { ALL_VEHICLES, FEATURED_VEHICLES } from '../vehicles/vehicleCatalog';

const DB_NAME = 'velocityx-db';
const DB_VERSION = 1;
const STORE_NAME = 'save';
const SAVE_KEY = 'player-save';
const FALLBACK_STORAGE_KEY = 'velocityx_save_v1';

export function sanitizeDriverName(name: string): string {
  const cleaned = name.replace(/[<>'"&\\]/g, '').trim();
  return cleaned.slice(0, 24) || 'Ayush';
}

export function createDefaultSave(): SaveData {
  const vehicles: Record<string, OwnedVehicleState> = {};
  const featuredSet = new Set(FEATURED_VEHICLES.map((fv) => fv.id));
  for (const v of ALL_VEHICLES) {
    const isStarter = v.id === 'velocity-hyperx' || v.id === 'vortex-s1' || featuredSet.has(v.id);
    vehicles[v.id] = {
      unlocked: isStarter,
      upgrades: { topSpeed: 0, acceleration: 0, handling: 0, nitro: 0, brakes: 0 },
      customization: {
        paintColor: v.defaultColor,
        accentColor: v.accentColor,
        wheelStyle: v.vehicleClass === 'S' ? 'carbon-blade' : 'multi-spoke',
        wheelColor: v.vehicleClass === 'S' ? '#cfd8e3' : '#aeb9c7',
        decalStyle: v.id === 'velocity-hyperx' ? 'velocity-pro' : 'none',
        caliperColor: v.accentColor,
        metallic: 0.88,
        clearcoat: 1.0,
      },
    };
  }

  return {
    version: 1,
    profile: {
      driverName: 'Ayush',
      xp: 0,
      level: 1,
      credits: 25000,
      totalRaces: 0,
      totalWins: 0,
      totalDistanceKm: 0,
      totalDriftMeters: 0,
      bestSpeedKmh: 0,
      careerStars: {},
    },
    vehicles,
    selectedVehicleId: 'velocity-hyperx',
    selectedTrackId: 'himalayan-drift',
    unlockedTracks: TRACK_CATALOG.map((t) => t.id),
    achievements: [],
    personalRecords: {},
    leaderboards: [],
    ghosts: {},
    aiSkill: {
      skillIndex: 52,
      racesAnalyzed: 0,
      avgCornerSpeedRatio: 0.72,
      avgCollisionRate: 3,
      avgDriftEfficiency: 0.45,
      avgConsistency: 70,
      drivingStyle: 'Balanced Racer',
      adaptiveDifficultyOffset: 0,
    },
    settings: structuredClone(DEFAULT_SETTINGS),
  };
}

function mergeSaveWithDefaults(raw: Partial<SaveData>): SaveData {
  const def = createDefaultSave();
  const mergedVehicles: Record<string, OwnedVehicleState> = { ...def.vehicles };
  if (raw.vehicles && typeof raw.vehicles === 'object') {
    for (const [id, st] of Object.entries(raw.vehicles)) {
      if (mergedVehicles[id] && st && typeof st === 'object') {
        mergedVehicles[id] = {
          unlocked: Boolean(st.unlocked) || id === 'velocity-hyperx' || id === 'vortex-s1' || mergedVehicles[id].unlocked,
          upgrades: {
            ...mergedVehicles[id].upgrades,
            ...(st.upgrades ?? {}),
          },
          customization: {
            ...mergedVehicles[id].customization,
            ...(st.customization ?? {}),
          },
        };
      }
    }
  }

  const profile = {
    ...def.profile,
    ...(raw.profile ?? {}),
    driverName: sanitizeDriverName(raw.profile?.driverName ?? def.profile.driverName),
  };
  profile.level = levelFromXp(Math.max(0, profile.xp));

  return {
    version: 1,
    profile,
    vehicles: mergedVehicles,
    selectedVehicleId: mergedVehicles[raw.selectedVehicleId ?? '']?.unlocked
      ? (raw.selectedVehicleId as string)
      : def.selectedVehicleId,
    selectedTrackId: TRACK_CATALOG.some((t) => t.id === raw.selectedTrackId)
      ? (raw.selectedTrackId as string)
      : def.selectedTrackId,
    unlockedTracks:
      Array.isArray(raw.unlockedTracks) && raw.unlockedTracks.length > 0
        ? Array.from(new Set([...raw.unlockedTracks, ...def.unlockedTracks]))
        : def.unlockedTracks,
    achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
    personalRecords:
      raw.personalRecords && typeof raw.personalRecords === 'object' ? raw.personalRecords : {},
    leaderboards: Array.isArray(raw.leaderboards) ? raw.leaderboards.slice(0, 100) : [],
    ghosts: raw.ghosts && typeof raw.ghosts === 'object' ? raw.ghosts : {},
    aiSkill: { ...def.aiSkill, ...(raw.aiSkill ?? {}) },
    settings: {
      ...def.settings,
      ...(raw.settings ?? {}),
      driverName: sanitizeDriverName(raw.settings?.driverName ?? profile.driverName),
      controls: {
        ...def.settings.controls,
        ...(raw.settings?.controls ?? {}),
        keyBindings: {
          ...def.settings.controls.keyBindings,
          ...(raw.settings?.controls?.keyBindings ?? {}),
        },
        drivingAssists: {
          ...def.settings.controls.drivingAssists,
          ...(raw.settings?.controls?.drivingAssists ?? {}),
        },
      },
      audio: { ...def.settings.audio, ...(raw.settings?.audio ?? {}) },
      graphics: { ...def.settings.graphics, ...(raw.settings?.graphics ?? {}) },
    },
  };
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }
  return dbPromise;
}

export async function loadSaveData(): Promise<SaveData> {
  try {
    const db = await getDb();
    const record = await db.get(STORE_NAME, SAVE_KEY);
    if (record && typeof record === 'object') {
      return mergeSaveWithDefaults(record as Partial<SaveData>);
    }
  } catch {
    // Fallback to localStorage
  }
  try {
    const str = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (str) {
      return mergeSaveWithDefaults(JSON.parse(str) as Partial<SaveData>);
    }
  } catch {
    // Ignore storage parse failure
  }
  return createDefaultSave();
}

export async function persistSaveData(save: SaveData): Promise<void> {
  const safe = {
    ...save,
    leaderboards: save.leaderboards.slice(0, 100),
  };
  try {
    const db = await getDb();
    await db.put(STORE_NAME, safe, SAVE_KEY);
  } catch {
    // fallback below
  }
  try {
    // Store lightweight copy in localStorage without large ghost arrays
    const lite: SaveData = {
      ...safe,
      ghosts: Object.fromEntries(
        Object.entries(safe.ghosts).map(([k, g]) => [k, { ...g, samples: g.samples.slice(0, 1200) }]),
      ),
    };
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(lite));
  } catch {
    // Quota exceeded safely ignored
  }
}

export function exportSaveJson(save: SaveData): string {
  return JSON.stringify(save, null, 2);
}

export function importSaveJson(jsonText: string): SaveData {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
    throw new Error('Invalid VelocityX save file format.');
  }
  return mergeSaveWithDefaults(parsed as Partial<SaveData>);
}

export function saveGhostCompact(
  existing: Record<string, GhostRecording>,
  ghost: GhostRecording,
): Record<string, GhostRecording> {
  const prev = existing[ghost.trackId];
  if (prev && prev.lapTimeMs <= ghost.lapTimeMs) return existing;
  // Cap ghost to ~1500 samples max
  const step = Math.max(1, Math.ceil(ghost.samples.length / 1500));
  const compacted = ghost.samples.filter((_, idx) => idx % step === 0);
  return {
    ...existing,
    [ghost.trackId]: { ...ghost, samples: compacted },
  };
}
