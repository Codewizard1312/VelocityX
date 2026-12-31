import { create } from 'zustand';
import type {
  GameMode,
  GameSettings,
  GraphicsPreset,
  RaceResult,
  SaveData,
  ScreenId,
  VehicleCustomization,
  VehicleUpgradeLevels,
} from '../types/game';
import {
  createDefaultSave,
  importSaveJson,
  loadSaveData,
  persistSaveData,
  sanitizeDriverName,
  saveGhostCompact,
} from '../storage/saveManager';
import { ACHIEVEMENTS, levelFromXp } from '../progression/catalog';
import { updateAISkillProfile } from '../machine-learning/aiEngine';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import { upgradeCost } from '../utils/format';
import { GRAPHICS_PRESETS } from '../utils/hardwareOptimizer';

export interface ActiveRaceSetup {
  mode: GameMode;
  trackId: string;
  vehicleId: string;
  lapsOverride?: number;
  careerEventId?: string;
  championship?: {
    tracks: string[];
    currentIndex: number;
    points: Record<string, number>;
  };
}

interface GameStoreState {
  ready: boolean;
  screen: ScreenId;
  save: SaveData;
  raceSetup: ActiveRaceSetup;
  lastResult: RaceResult | null;
  lastReplayResult: RaceResult | null;
  toast: string | null;

  bootstrap: () => Promise<void>;
  setScreen: (screen: ScreenId) => void;
  showToast: (msg: string) => void;
  setRaceSetup: (patch: Partial<ActiveRaceSetup>) => void;
  startQuickRace: (opts?: Partial<ActiveRaceSetup>) => void;
  selectVehicle: (id: string) => void;
  selectTrack: (id: string) => void;
  buyVehicle: (id: string) => boolean;
  upgradeVehicle: (id: string, stat: keyof VehicleUpgradeLevels) => boolean;
  customizeVehicle: (id: string, patch: Partial<VehicleCustomization>) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  applyGraphicsPreset: (preset: GraphicsPreset) => void;
  recordRaceResult: (result: RaceResult) => RaceResult;
  advanceChampionship: () => boolean;
  openReplayFromLastResult: () => void;
  importSave: (json: string) => boolean;
  resetSave: () => Promise<void>;
}

const PRESET_CONFIGS: Partial<Record<GraphicsPreset, Partial<GameSettings['graphics']>>> = {
  LOW: {
    preset: 'LOW',
    resolutionScale: 0.72,
    shadows: false,
    bloom: false,
    motionBlur: false,
    particles: false,
    reflections: false,
    weatherIntensity: 0.35,
    opponentCount: 3,
  },
  MEDIUM: {
    preset: 'MEDIUM',
    resolutionScale: 0.9,
    shadows: true,
    bloom: true,
    motionBlur: false,
    particles: true,
    reflections: false,
    weatherIntensity: 0.65,
    opponentCount: 4,
  },
  HIGH: {
    preset: 'HIGH',
    resolutionScale: 1.0,
    shadows: true,
    bloom: true,
    motionBlur: true,
    particles: true,
    reflections: true,
    weatherIntensity: 0.85,
    opponentCount: 5,
  },
  ULTRA: {
    preset: 'ULTRA',
    resolutionScale: 1.15,
    shadows: true,
    bloom: true,
    motionBlur: true,
    particles: true,
    reflections: true,
    weatherIntensity: 1.0,
    opponentCount: 7,
  },
};

export const useGameStore = create<GameStoreState>((set, get) => ({
  ready: false,
  screen: 'menu',
  save: createDefaultSave(),
  raceSetup: {
    mode: 'quick',
    trackId: 'himalayan-drift',
    vehicleId: 'velocity-hyperx',
  },
  lastResult: null,
  lastReplayResult: null,
  toast: null,

  bootstrap: async () => {
    const save = await loadSaveData();
    set({
      ready: true,
      save,
      raceSetup: {
        mode: 'quick',
        trackId: save.selectedTrackId,
        vehicleId: save.selectedVehicleId,
      },
    });
  },

  setScreen: (screen) => set({ screen }),

  showToast: (msg) => {
    set({ toast: msg });
    window.setTimeout(() => {
      if (get().toast === msg) set({ toast: null });
    }, 2800);
  },

  setRaceSetup: (patch) =>
    set((s) => ({ raceSetup: { ...s.raceSetup, ...patch } })),

  startQuickRace: (opts) => {
    const s = get();
    set({
      raceSetup: {
        mode: opts?.mode ?? s.raceSetup.mode,
        trackId: opts?.trackId ?? s.save.selectedTrackId,
        vehicleId: opts?.vehicleId ?? s.save.selectedVehicleId,
        lapsOverride: opts?.lapsOverride,
        careerEventId: opts?.careerEventId,
        championship: opts?.championship,
      },
      screen: 'racing',
    });
  },

  selectVehicle: (id) => {
    const s = get();
    if (!s.save.vehicles[id]?.unlocked) return;
    const next = { ...s.save, selectedVehicleId: id };
    set({ save: next, raceSetup: { ...s.raceSetup, vehicleId: id } });
    persistSaveData(next);
  },

  selectTrack: (id) => {
    const s = get();
    const next = { ...s.save, selectedTrackId: id };
    set({ save: next, raceSetup: { ...s.raceSetup, trackId: id } });
    persistSaveData(next);
  },

  buyVehicle: (id) => {
    const s = get();
    const spec = getVehicleById(id);
    if (s.save.vehicles[id]?.unlocked) return true;
    if (s.save.profile.credits < spec.price) {
      s.showToast(`Need ${spec.price.toLocaleString()} CR to unlock ${spec.name}`);
      return false;
    }
    const next: SaveData = {
      ...s.save,
      profile: { ...s.save.profile, credits: s.save.profile.credits - spec.price },
      vehicles: {
        ...s.save.vehicles,
        [id]: { ...s.save.vehicles[id], unlocked: true },
      },
      selectedVehicleId: id,
    };
    set({ save: next, raceSetup: { ...s.raceSetup, vehicleId: id } });
    persistSaveData(next);
    s.showToast(`Unlocked ${spec.name}!`);
    return true;
  },

  upgradeVehicle: (id, stat) => {
    const s = get();
    const owned = s.save.vehicles[id];
    if (!owned || !owned.unlocked) return false;
    const curLvl = owned.upgrades[stat];
    if (curLvl >= 5) return false;
    const cost = upgradeCost(curLvl);
    if (s.save.profile.credits < cost) {
      s.showToast(`Need ${cost.toLocaleString()} CR for upgrade`);
      return false;
    }
    const next: SaveData = {
      ...s.save,
      profile: { ...s.save.profile, credits: s.save.profile.credits - cost },
      vehicles: {
        ...s.save.vehicles,
        [id]: {
          ...owned,
          upgrades: { ...owned.upgrades, [stat]: curLvl + 1 },
        },
      },
    };
    set({ save: next });
    persistSaveData(next);
    s.showToast(`${stat.toUpperCase()} upgraded to LV.${curLvl + 1}`);
    return true;
  },

  customizeVehicle: (id, patch) => {
    const s = get();
    const owned = s.save.vehicles[id];
    if (!owned) return;
    const next: SaveData = {
      ...s.save,
      vehicles: {
        ...s.save.vehicles,
        [id]: {
          ...owned,
          customization: { ...owned.customization, ...patch },
        },
      },
    };
    set({ save: next });
    persistSaveData(next);
  },

  updateSettings: (patch) => {
    const s = get();
    const driverName = patch.driverName
      ? sanitizeDriverName(patch.driverName)
      : s.save.settings.driverName;
    const next: SaveData = {
      ...s.save,
      profile: { ...s.save.profile, driverName },
      settings: {
        ...s.save.settings,
        ...patch,
        driverName,
        controls: { ...s.save.settings.controls, ...(patch.controls ?? {}) },
        audio: { ...s.save.settings.audio, ...(patch.audio ?? {}) },
        graphics: { ...s.save.settings.graphics, ...(patch.graphics ?? {}) },
      },
    };
    set({ save: next });
    persistSaveData(next);
  },

  applyGraphicsPreset: (preset) => {
    const s = get();
    s.updateSettings({
      graphics: { ...s.save.settings.graphics, ...GRAPHICS_PRESETS[preset] },
    });
    s.showToast(`Graphics preset set to ${preset}`);
  },

  recordRaceResult: (result) => {
    const s = get();
    const prev = s.save;
    const newXp = prev.profile.xp + result.xpEarned;
    const newLevelVal = levelFromXp(newXp);
    const leveledUp = newLevelVal > prev.profile.level ? newLevelVal : null;

    // Achievement evaluation
    const unlockedAch = new Set(prev.achievements);
    const newAchievements: string[] = [];
    const award = (id: string) => {
      if (!unlockedAch.has(id)) {
        unlockedAch.add(id);
        newAchievements.push(id);
      }
    };

    award('first-race');
    if (result.won) award('first-win');
    if (result.telemetry.maxSpeedKmh >= 350) award('speed-demon');
    if (result.telemetry.maxSpeedKmh >= 420) award('hyper-speed');
    if (result.telemetry.driftDistanceMeters >= 500) award('drift-king');
    if (result.telemetry.collisionCount <= 2) award('clean-racer');
    if (result.telemetry.samples.some((x) => x.nitroMode === 'shockwave')) award('shockwave-user');
    if (Object.values(prev.vehicles).filter((v) => v.unlocked).length >= 4) award('collector');
    const uniqueTracks = new Set([...Object.keys(prev.personalRecords), result.trackId]);
    if (uniqueTracks.size >= 2) award('globetrotter');

    const achBonus = newAchievements.reduce(
      (sum, id) => sum + (ACHIEVEMENTS.find((a) => a.id === id)?.rewardCredits ?? 0),
      0,
    );

    const prevRec = prev.personalRecords[result.trackId];
    const nextRec = {
      bestLapMs: prevRec ? Math.min(prevRec.bestLapMs, result.bestLapMs) : result.bestLapMs,
      bestFinishMs: prevRec ? Math.min(prevRec.bestFinishMs, result.finishTimeMs) : result.finishTimeMs,
      bestDriftMeters: prevRec
        ? Math.max(prevRec.bestDriftMeters, result.telemetry.driftDistanceMeters)
        : result.telemetry.driftDistanceMeters,
    };

    const nextLeaderboard = [
      {
        id: `${Date.now()}`,
        driverName: prev.profile.driverName,
        trackId: result.trackId,
        trackName: result.trackName,
        vehicleId: result.vehicleId,
        vehicleName: result.vehicleName,
        mode: result.mode,
        lapTimeMs: result.bestLapMs,
        finishTimeMs: result.finishTimeMs,
        driftMeters: result.telemetry.driftDistanceMeters,
        date: result.recordedAt,
        scope: 'local' as const,
      },
      ...prev.leaderboards,
    ]
      .sort((a, b) => a.lapTimeMs - b.lapTimeMs)
      .slice(0, 80);

    const careerStars = { ...prev.profile.careerStars };
    if (result.careerEventId) {
      careerStars[result.careerEventId] = Math.max(
        careerStars[result.careerEventId] ?? 0,
        result.starsEarned,
      );
    }

    const nextGhosts =
      result.replaySamples.length > 20
        ? saveGhostCompact(prev.ghosts, {
            trackId: result.trackId,
            vehicleId: result.vehicleId,
            lapTimeMs: result.bestLapMs,
            driverName: prev.profile.driverName,
            recordedAt: result.recordedAt,
            samples: result.replaySamples,
          })
        : prev.ghosts;

    const nextAi = updateAISkillProfile(
      prev.aiSkill,
      result.telemetry,
      result.won,
      result.position,
      result.totalRacers,
    );

    // Update championship points if active
    let nextSetup = s.raceSetup;
    if (s.raceSetup.championship) {
      const pts = { ...s.raceSetup.championship.points };
      for (const row of result.standings) {
        const key = row.isPlayer ? 'PLAYER' : row.name;
        pts[key] = (pts[key] ?? 0) + row.points;
      }
      nextSetup = {
        ...s.raceSetup,
        championship: { ...s.raceSetup.championship, points: pts },
      };
    }

    const enrichedResult: RaceResult = {
      ...result,
      newLevel: leveledUp,
      newAchievements,
      creditsEarned: result.creditsEarned + achBonus,
    };

    const nextSave: SaveData = {
      ...prev,
      profile: {
        ...prev.profile,
        xp: newXp,
        level: newLevelVal,
        credits: prev.profile.credits + enrichedResult.creditsEarned,
        totalRaces: prev.profile.totalRaces + 1,
        totalWins: prev.profile.totalWins + (result.won ? 1 : 0),
        totalDistanceKm: Number((prev.profile.totalDistanceKm + 3.2).toFixed(1)),
        totalDriftMeters: prev.profile.totalDriftMeters + result.telemetry.driftDistanceMeters,
        bestSpeedKmh: Math.max(prev.profile.bestSpeedKmh, result.telemetry.maxSpeedKmh),
        careerStars,
      },
      achievements: Array.from(unlockedAch),
      personalRecords: { ...prev.personalRecords, [result.trackId]: nextRec },
      leaderboards: nextLeaderboard,
      ghosts: nextGhosts,
      aiSkill: nextAi,
    };

    set({
      save: nextSave,
      raceSetup: nextSetup,
      lastResult: enrichedResult,
      lastReplayResult: enrichedResult,
      screen: 'results',
    });
    persistSaveData(nextSave);
    return enrichedResult;
  },

  advanceChampionship: () => {
    const ch = get().raceSetup.championship;
    if (!ch || ch.currentIndex >= ch.tracks.length - 1) return false;
    const nextIdx = ch.currentIndex + 1;
    set({
      raceSetup: {
        ...get().raceSetup,
        trackId: ch.tracks[nextIdx],
        championship: { ...ch, currentIndex: nextIdx },
      },
      screen: 'racing',
    });
    return true;
  },

  openReplayFromLastResult: () => {
    const lr = get().lastReplayResult ?? get().lastResult;
    if (!lr || lr.replaySamples.length < 2) {
      get().showToast('No replay samples recorded for this run.');
      return;
    }
    set({ screen: 'replay' });
  },

  importSave: (json) => {
    try {
      const imported = importSaveJson(json);
      set({ save: imported });
      persistSaveData(imported);
      get().showToast('Save file imported successfully!');
      return true;
    } catch {
      get().showToast('Invalid save JSON file.');
      return false;
    }
  },

  resetSave: async () => {
    const fresh = createDefaultSave();
    set({ save: fresh, lastResult: null });
    await persistSaveData(fresh);
    get().showToast('Progress reset to defaults.');
  },
}));
