import type { AIPersonality, VehicleSpec } from '../types/game';
import type { TrackSpline } from '../tracks/spline';
import type { VehicleInput, VehiclePhysicsState } from '../physics/vehiclePhysics';

export interface OpponentRacer {
  id: string;
  name: string;
  vehicle: VehicleSpec;
  personality: AIPersonality;
  color: string;
  accentColor: string;
  state: VehiclePhysicsState;
  lap: number;
  maxProgressReached: number;
  totalProgress: number;
  finished: boolean;
  eliminated: boolean;
  finishTimeMs: number;
  bestLapMs: number;
  currentLapStartMs: number;
  skillFactor: number;
  lanePreference: number;
  laneTimer: number;
  isPolice?: boolean;
}

const AI_NAMES = [
  'KAIRO',
  'VEXA',
  'RIVEN',
  'SORA',
  'DRAKE',
  'NYX',
  'ZANE',
  'MIRA',
  'ORION',
  'LYRA',
];

const PERSONALITIES: AIPersonality[] = [
  'aggressive',
  'technical',
  'balanced',
  'risk-taking',
  'defensive',
];

export function createOpponentMeta(index: number, difficulty: 'easy' | 'normal' | 'hard' | 'adaptive', adaptiveOffset: number) {
  const baseSkill =
    difficulty === 'easy'
      ? 0.78
      : difficulty === 'normal'
        ? 0.89
        : difficulty === 'hard'
          ? 0.99
          : Math.max(0.75, Math.min(1.06, 0.9 + adaptiveOffset));

  const personality = PERSONALITIES[index % PERSONALITIES.length];
  const variance = (index - 2) * 0.025;
  return {
    name: AI_NAMES[index % AI_NAMES.length],
    personality,
    skillFactor: Math.max(0.72, Math.min(1.08, baseSkill + variance)),
  };
}

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function computeOpponentInput(
  opp: OpponentRacer,
  spline: TrackSpline,
  playerState: VehiclePhysicsState,
  allStates: VehiclePhysicsState[],
  dt: number,
  options?: { enableRubberBand?: boolean },
): VehicleInput {
  const n = spline.samples.length;
  const st = opp.state;
  const curIdx = st.closestIndex;

  // Periodic lane switching / overtaking logic
  opp.laneTimer -= dt;
  const curSample = spline.samples[curIdx];
  const halfW = curSample.width * 0.5;
  if (opp.laneTimer <= 0) {
    opp.laneTimer = 1.8 + Math.random() * 2.8;
    if (opp.personality === 'technical') {
      // Aim toward apex of upcoming curve
      const ahead = spline.samples[(curIdx + 12) % n];
      opp.lanePreference = Math.max(-halfW * 0.55, Math.min(halfW * 0.55, -ahead.curvature * 10));
    } else if (opp.personality === 'aggressive') {
      opp.lanePreference = (Math.random() - 0.5) * halfW * 0.7;
    } else {
      opp.lanePreference = (Math.random() - 0.5) * halfW * 0.55;
    }
  }

  // Collision avoidance & overtaking offset
  let avoidOffset = 0;
  for (const other of allStates) {
    if (other === st) continue;
    const dx = other.x - st.x;
    const dz = other.z - st.z;
    const fwdDist = dx * curSample.tx + dz * curSample.tz;
    const latDist = dx * curSample.rx + dz * curSample.rz;
    if (fwdDist > 0 && fwdDist < 18 && Math.abs(latDist) < 3.4) {
      avoidOffset = latDist >= 0 ? -4.5 : 4.5;
      break;
    }
  }

  // Police security cruiser hugs left side near player for cinematic pursuit vibe!
  if (opp.isPolice) {
    opp.lanePreference = -halfW * 0.42;
  }

  const targetLat = Math.max(
    -halfW * 0.68,
    Math.min(halfW * 0.68, opp.lanePreference + avoidOffset),
  );

  // Look-ahead point scales with speed
  const lookAheadSteps = Math.max(8, Math.min(20, Math.round(7 + st.speedMs * 0.16)));
  const targetSample = spline.samples[(curIdx + lookAheadSteps) % n];
  const tx = targetSample.x + targetSample.rx * targetLat;
  const tz = targetSample.z + targetSample.rz * targetLat;
  const desiredYaw = Math.atan2(tx - st.x, tz - st.z);
  const yawErr = normalizeAngle(desiredYaw - st.yaw);
  const steer = Math.max(-1, Math.min(1, yawErr * 2.75));

  // Corner curvature speed prediction
  let maxCurv = 0;
  for (let i = 4; i <= 18; i += 2) {
    maxCurv = Math.max(maxCurv, Math.abs(spline.samples[(curIdx + i) % n].curvature));
  }

  const targetCornerRatio =
    opp.personality === 'risk-taking'
      ? 0.96
      : opp.personality === 'aggressive'
        ? 0.92
        : opp.personality === 'technical'
          ? 0.88
          : 0.85;

  // Mild fair rubber-banding so packs stay exciting without teleporting
  let rubberBand = 1.0;
  if (options?.enableRubberBand && !opp.isPolice) {
    const gap = playerState.progress - st.progress;
    const wrappedGap = gap > 0.5 ? gap - 1 : gap < -0.5 ? gap + 1 : gap;
    rubberBand = Math.max(0.88, Math.min(1.12, 1 + wrappedGap * 0.9));
  }

  const speedCapFactor = opp.skillFactor * rubberBand;
  const desiredSpeedKmh =
    (opp.vehicle.stats.topSpeedKmh * speedCapFactor) *
    (maxCurv > 0.48 ? 0.58 * targetCornerRatio : maxCurv > 0.28 ? 0.78 * targetCornerRatio : 1.02);

  const throttle = st.speedKmh < desiredSpeedKmh ? 1 : 0.35;
  const brake = st.speedKmh > desiredSpeedKmh + 32 ? 0.55 : 0;
  const drift = maxCurv > 0.4 && Math.abs(yawErr) > 0.28 && st.speedKmh > 120;

  // Smart nitro use on straights
  const isStraight = maxCurv < 0.2;
  const behindPlayer = playerState.progress > st.progress;
  const wantNitro =
    !opp.isPolice &&
    isStraight &&
    st.speedKmh > 110 &&
    ((opp.personality === 'aggressive' && st.nitro > 45) ||
      (behindPlayer && st.nitro > 60) ||
      st.nitro > 88);

  return {
    throttle,
    brake,
    steer,
    drift,
    nitroPressed: wantNitro,
    nitroJustPressed: wantNitro && st.nitroMode === 'none' && st.nitro > 72,
  };
}
