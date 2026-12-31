import type {
  NitroMode,
  SurfaceType,
  VehicleStats,
  WeatherType,
} from '../types/game';
import {
  findClosestSample,
  getSampleHeight,
  type TrackSpline,
} from '../tracks/spline';

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1 (left negative, right positive)
  drift: boolean;
  nitroPressed: boolean; // held
  nitroJustPressed: boolean; // rising edge
  upshiftJustPressed?: boolean;
  downshiftJustPressed?: boolean;
  resetJustPressed?: boolean;
  touchDrive?: boolean;
  assistedSteering?: boolean;
  manualTransmission?: boolean;
}

export interface VehiclePhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number; // radians, 0 = +Z
  pitch: number;
  roll: number;
  angularVelY: number;
  speedMs: number;
  speedKmh: number;
  gear: number; // -1 = R, 0 = N, 1..N
  rpm: number;
  maxRpm: number;
  wheelAngle: number; // steering wheel visual
  wheelSpin: number; // rolling angle
  suspensionBounce: number;
  airborne: boolean;
  nitro: number; // 0..100
  nitroMode: NitroMode;
  nitroCooldown: number;
  perfectZoneStart: number;
  perfectZoneEnd: number;
  nitroUsedTimeSec: number;
  lastNitroTapTime: number;
  simTimeSec: number;
  isDrifting: boolean;
  driftAngleDeg: number;
  driftMetersCurrent: number;
  totalDriftMeters: number;
  driftScore: number;
  driftCombo: number;
  driftTimer: number;
  driftGraceTimer: number;
  surface: SurfaceType;
  closestIndex: number;
  lateralOffset: number;
  progress: number; // 0..1
  wrongWay: boolean;
  collisionCount: number;
  collisionFlash: number;
  brakingEvents: number;
  wasBraking: boolean;
  damageLevel: number; // 0..1
  shiftCooldown: number;
  lastBoostPadIdx: number;
  targetLaneOffset: number;
}

export const SURFACE_GRIP: Record<SurfaceType, number> = {
  asphalt: 1.0,
  curb: 0.92,
  wet: 0.82,
  sand: 0.68,
  snow: 0.64,
  grass: 0.58,
};

export const WEATHER_GRIP: Record<WeatherType, number> = {
  clear: 1.0,
  cloudy: 0.97,
  fog: 0.94,
  dust: 0.9,
  rain: 0.84,
  snow: 0.78,
  thunderstorm: 0.79,
};

export function createVehicleState(
  x: number,
  y: number,
  z: number,
  yaw: number,
  surface: SurfaceType,
  closestIndex = 0,
): VehiclePhysicsState {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    pitch: 0,
    roll: 0,
    angularVelY: 0,
    speedMs: 0,
    speedKmh: 0,
    gear: 1,
    rpm: 1100,
    maxRpm: 8800,
    wheelAngle: 0,
    wheelSpin: 0,
    suspensionBounce: 0,
    airborne: false,
    nitro: 65,
    nitroMode: 'none',
    nitroCooldown: 0,
    perfectZoneStart: 38,
    perfectZoneEnd: 68,
    nitroUsedTimeSec: 0,
    lastNitroTapTime: -10,
    simTimeSec: 0,
    isDrifting: false,
    driftAngleDeg: 0,
    driftMetersCurrent: 0,
    totalDriftMeters: 0,
    driftScore: 0,
    driftCombo: 1,
    driftTimer: 0,
    driftGraceTimer: 0,
    surface,
    closestIndex,
    lateralOffset: 0,
    progress: 0,
    wrongWay: false,
    collisionCount: 0,
    collisionFlash: 0,
    brakingEvents: 0,
    wasBraking: false,
    damageLevel: 0,
    shiftCooldown: 0,
    lastBoostPadIdx: -1,
    targetLaneOffset: 0,
  };
}

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  input: VehicleInput,
  stats: VehicleStats,
  spline: TrackSpline,
  trackSurface: SurfaceType,
  weather: WeatherType,
  dt: number,
  options?: { unlimitedNitro?: boolean; isAI?: boolean; preset?: 'arcade' | 'sport' | 'simulation'; slipstream?: boolean; tractionControl?: boolean; stabilityControl?: boolean },
): { hitWall: boolean; hitBoostPad: boolean; landedHard: boolean; gearShifted: boolean } {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  state.simTimeSec += clampedDt;
  state.collisionFlash = Math.max(0, state.collisionFlash - clampedDt * 3.5);
  state.shiftCooldown = Math.max(0, state.shiftCooldown - clampedDt);
  state.nitroCooldown = Math.max(0, state.nitroCooldown - clampedDt);

  let hitWall = false;
  let hitBoostPad = false;
  let landedHard = false;
  let gearShifted = false;

  // Closest spline lookup
  const closest = findClosestSample(spline, state.x, state.z, state.closestIndex);
  const sample = closest.sample;
  state.closestIndex = closest.index;
  state.lateralOffset = closest.lateralOffset;
  state.progress = closest.progress;

  // Handle manual reset onto spline
  if (input.resetJustPressed) {
    state.x = sample.x;
    state.y = sample.y + 0.5;
    state.z = sample.z;
    state.vx = sample.tx * 8;
    state.vy = 0;
    state.vz = sample.tz * 8;
    state.yaw = Math.atan2(sample.tx, sample.tz);
    state.angularVelY = 0;
    state.pitch = 0;
    state.roll = 0;
    state.airborne = false;
    state.wrongWay = false;
    return { hitWall, hitBoostPad, landedHard, gearShifted };
  }

  // Wrong-way detection
  const fwdX = Math.sin(state.yaw);
  const fwdZ = Math.cos(state.yaw);
  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);
  const dotForward = fwdX * sample.tx + fwdZ * sample.tz;
  state.wrongWay = state.speedMs > 4 && dotForward < -0.35;

  // Surface detection
  const halfWidth = sample.width * 0.5;
  const absLat = Math.abs(state.lateralOffset);
  if (absLat < halfWidth - 1.1) {
    state.surface = weather === 'rain' || weather === 'thunderstorm' ? 'wet' : trackSurface;
  } else if (absLat < halfWidth + 0.3) {
    state.surface = 'curb';
  } else {
    state.surface = weather === 'snow' ? 'snow' : trackSurface === 'sand' ? 'sand' : 'grass';
  }

  // Compute local velocity components
  let localForward = state.vx * fwdX + state.vz * fwdZ;
  let localRight = state.vx * rightX + state.vz * rightZ;

  // Nitro activation & 4-stage mode logic
  if (input.nitroJustPressed) {
    const dtTap = state.simTimeSec - state.lastNitroTapTime;
    const isDoubleTap = dtTap < 0.36;
    state.lastNitroTapTime = state.simTimeSec;

    if (state.nitroMode === 'none' && state.nitro >= 10) {
      if (isDoubleTap && state.nitro >= 92) {
        state.nitroMode = 'shockwave';
      } else if (isDoubleTap && state.nitro >= 30) {
        state.nitroMode = 'maximum';
      } else {
        state.nitroMode = 'standard';
      }
    } else if (state.nitroMode === 'standard') {
      // Pressing again in the yellow sweet spot activates Perfect Nitro!
      if (state.nitro >= state.perfectZoneStart && state.nitro <= state.perfectZoneEnd) {
        state.nitroMode = 'perfect';
      } else if (isDoubleTap && state.nitro >= 25) {
        state.nitroMode = 'maximum';
      } else if (dtTap > 0.45) {
        state.nitroMode = 'none';
      }
    } else if (state.nitroMode === 'perfect' && isDoubleTap) {
      state.nitroMode = 'shockwave';
    } else {
      state.nitroMode = 'none';
    }
  } else if (input.nitroPressed && state.nitroMode === 'none' && state.nitro >= 14 && state.nitroCooldown <= 0) {
    state.nitroMode = 'standard';
  }

  // Drain nitro or recharge passively
  const capFactor = 100 / Math.max(60, stats.nitroCapacity);
  if (state.nitroMode !== 'none') {
    let drainRate = 18 * capFactor;
    if (state.nitroMode === 'perfect') drainRate = 13 * capFactor;
    else if (state.nitroMode === 'maximum') drainRate = 28 * capFactor;
    else if (state.nitroMode === 'shockwave') drainRate = 34 * capFactor;

    if (options?.unlimitedNitro) drainRate *= 0.2;
    state.nitro = Math.max(0, state.nitro - drainRate * clampedDt);
    state.nitroUsedTimeSec += clampedDt;
    if (state.nitro <= 0.1) {
      state.nitroMode = 'none';
      state.nitroCooldown = 0.6;
    }
  } else {
    // Passive trickle + clean speed bonus
    const speedBonus = state.speedKmh > 180 ? 2.2 : 0.8;
    state.nitro = Math.min(100, state.nitro + (options?.unlimitedNitro ? 16 : speedBonus) * clampedDt);
  }

  // Nitro multipliers
  let nitroAccelMult = 1.0;
  let nitroTopSpeedMult = 1.0;
  if (state.nitroMode === 'standard') {
    nitroAccelMult = 1.48;
    nitroTopSpeedMult = 1.12;
  } else if (state.nitroMode === 'perfect') {
    nitroAccelMult = 1.62;
    nitroTopSpeedMult = 1.18;
  } else if (state.nitroMode === 'maximum') {
    nitroAccelMult = 1.88;
    nitroTopSpeedMult = 1.24;
  } else if (state.nitroMode === 'shockwave') {
    nitroAccelMult = 2.38;
    nitroTopSpeedMult = 1.32;
  }

  // Steering input (TouchDrive or assisted steering)
  let steerInput = input.steer;
  if (input.touchDrive) {
    // Player nudges desired lane left/right, AI smoothly hugs spline at that lane
    state.targetLaneOffset = Math.max(
      -halfWidth * 0.68,
      Math.min(halfWidth * 0.68, state.targetLaneOffset + input.steer * clampedDt * 18),
    );
    if (Math.abs(input.steer) < 0.05) {
      state.targetLaneOffset *= Math.max(0, 1 - clampedDt * 1.5);
    }
    const lookIdx = (closest.index + 12) % spline.samples.length;
    const target = spline.samples[lookIdx];
    const tx = target.x + target.rx * state.targetLaneOffset;
    const tz = target.z + target.rz * state.targetLaneOffset;
    const desiredYaw = Math.atan2(tx - state.x, tz - state.z);
    const err = normalizeAngle(desiredYaw - state.yaw);
    steerInput = Math.max(-1, Math.min(1, err * 2.8));
  } else if (input.assistedSteering && !options?.isAI && Math.abs(state.lateralOffset) > halfWidth * 0.6) {
    // Gentle guardrail assist when far off-center
    const lookIdx = (closest.index + 8) % spline.samples.length;
    const target = spline.samples[lookIdx];
    const desiredYaw = Math.atan2(target.x - state.x, target.z - state.z);
    const err = normalizeAngle(desiredYaw - state.yaw);
    steerInput = Math.max(-1, Math.min(1, steerInput + err * 0.25));
  }

  // Surface + weather grip
  const gripMult =
    (0.75 + stats.grip / 220) *
    SURFACE_GRIP[state.surface] *
    WEATHER_GRIP[weather];

  // Top speed and acceleration curves (arcade-tuned for exhilarating Asphalt-like pace)
  const baseTopSpeedMs = (stats.topSpeedKmh / 3.6) * nitroTopSpeedMult;
  const surfaceSpeedPenalty =
    state.surface === 'grass' || state.surface === 'sand'
      ? 0.72
      : state.surface === 'snow'
        ? 0.78
        : 1.0;
  const effectiveTopSpeedMs = baseTopSpeedMs * surfaceSpeedPenalty;

  const presetAccel = options?.preset === 'arcade' ? 1.1 : options?.preset === 'simulation' ? 0.94 : 1.0;
  const slipMult = options?.slipstream ? 1.14 : 1.0;
  const baseAccel = (11.5 + stats.acceleration * 0.165) * nitroAccelMult * presetAccel * slipMult;
  const speedRatio = Math.max(0, Math.abs(localForward) / Math.max(1, effectiveTopSpeedMs));
  // Torque falloff near redline, stronger mid-range punch
  const torqueFactor = Math.max(0.18, 1.15 - speedRatio * 0.92);

  // Braking event tracking
  const brakingNow = input.brake > 0.35 && localForward > 5;
  if (brakingNow && !state.wasBraking) {
    state.brakingEvents++;
  }
  state.wasBraking = brakingNow;

  // Longitudinal forces
  const effectiveThrottle = input.touchDrive ? Math.max(0.92, input.throttle) : input.throttle;
  if (!state.airborne) {
    if (effectiveThrottle > 0.01 && localForward >= -1) {
      localForward += baseAccel * effectiveThrottle * torqueFactor * clampedDt;
    } else if (state.nitroMode !== 'none' && localForward >= -1) {
      localForward += baseAccel * 0.85 * torqueFactor * clampedDt;
    }

    if (input.brake > 0.01) {
      if (localForward > 1.2) {
        const brakeDecel = 20 + stats.braking * 0.24;
        localForward = Math.max(0, localForward - brakeDecel * input.brake * clampedDt);
      } else {
        localForward = Math.max(-18, localForward - 14 * input.brake * clampedDt);
      }
    }

    // Engine braking + aerodynamic drag
    const drag = stats.dragCoeff * 0.0085 * localForward * Math.abs(localForward);
    localForward -= drag * clampedDt;
    if (effectiveThrottle < 0.02 && input.brake < 0.02 && state.nitroMode === 'none') {
      localForward *= Math.max(0, 1 - clampedDt * 0.42);
    }

    // Cap to top speed smoothly
    if (localForward > effectiveTopSpeedMs * 1.04) {
      localForward += (effectiveTopSpeedMs - localForward) * Math.min(1, clampedDt * 3.5);
    }
  } else {
    // Minor air drag
    localForward *= Math.max(0, 1 - clampedDt * 0.08);
  }

  // Drift initiation & lateral friction
  const driftRequested =
    !state.airborne &&
    localForward > 13 &&
    (input.drift || (input.brake > 0.5 && Math.abs(steerInput) > 0.45 && localForward > 22));

  if (driftRequested) {
    state.driftGraceTimer = 0.22;
  } else {
    state.driftGraceTimer = Math.max(0, state.driftGraceTimer - clampedDt);
  }

  const wantsSlide =
    !state.airborne &&
    localForward > 12 &&
    (driftRequested || (state.driftGraceTimer > 0 && Math.abs(localRight) > 3.2));

  // Steering angular rate (speed-sensitive!)
  const handlingFactor = 0.8 + stats.handling / 145;
  const speedSteerScale = Math.min(1.0, Math.abs(localForward) / 9) * (1 / (1 + Math.abs(localForward) * 0.0115));
  const dirSign = localForward >= -0.5 ? 1 : -1;
  const driftSteerBoost = wantsSlide ? 1.52 : 1.0;

  const targetAngVel = steerInput * dirSign * 2.55 * handlingFactor * (0.45 + speedSteerScale) * driftSteerBoost;
  state.angularVelY += (targetAngVel - state.angularVelY) * Math.min(1, clampedDt * (wantsSlide ? 7.5 : 10.5));
  if (!state.airborne) {
    state.yaw = normalizeAngle(state.yaw + state.angularVelY * clampedDt);
  }

  // Lateral grip vs sliding
  if (!state.airborne) {
    const stabBoost = options?.stabilityControl === false ? 0.8 : options?.preset === 'arcade' ? 1.2 : 1.0;
    const lateralKill = wantsSlide ? (options?.preset === 'arcade' ? 2.1 : options?.preset === 'simulation' ? 1.28 : 1.65) : 9.8 * gripMult * stabBoost;
    localRight *= Math.max(0, 1 - lateralKill * clampedDt);

    if (wantsSlide) {
      // Preserve thrilling drift speed while kicking tail outward
      const kick = steerInput * Math.min(20, localForward * 0.34);
      localRight += (kick * 0.65 - localRight * 0.2) * clampedDt * 3.0;
      localForward *= Math.max(0, 1 - clampedDt * 0.085); // minimal slowdown so drifting feels awesome!
    }
  }

  // Compute slip angle and drift tracking
  const totalHorizSpeed = Math.hypot(localForward, localRight);
  const slipRad = totalHorizSpeed > 5 ? Math.atan2(localRight, Math.max(1, Math.abs(localForward))) : 0;
  state.driftAngleDeg = (slipRad * 180) / Math.PI;

  const actuallyDrifting =
    !state.airborne && localForward > 12 && (wantsSlide || Math.abs(state.driftAngleDeg) > 10.5);

  if (actuallyDrifting) {
    if (!state.isDrifting) {
      state.driftCombo = Math.min(5, state.driftCombo + 0.5);
    }
    state.isDrifting = true;
    const distStep = totalHorizSpeed * clampedDt;
    state.driftMetersCurrent += distStep;
    state.totalDriftMeters += distStep;
    state.driftScore += distStep * (12 + Math.abs(state.driftAngleDeg) * 0.55) * Math.floor(state.driftCombo);
    state.driftTimer += clampedDt;
    // Reward drift with juicy nitro recharge!
    state.nitro = Math.min(100, state.nitro + (11 + Math.min(14, Math.abs(state.driftAngleDeg) * 0.45)) * clampedDt);
  } else {
    if (state.isDrifting && state.driftGraceTimer <= 0) {
      state.isDrifting = false;
      state.driftTimer = 0;
    }
    // Fade current drift banner distance gradually after slide finishes
    if (!state.isDrifting && state.driftGraceTimer <= 0) {
      state.driftMetersCurrent = Math.max(0, state.driftMetersCurrent - clampedDt * 180);
      if (state.driftMetersCurrent < 1) {
        state.driftMetersCurrent = 0;
        state.driftCombo = 1;
      }
    }
  }

  // Reconstruct world velocity
  const newFwdX = Math.sin(state.yaw);
  const newFwdZ = Math.cos(state.yaw);
  const newRightX = Math.cos(state.yaw);
  const newRightZ = -Math.sin(state.yaw);

  state.vx = newFwdX * localForward + newRightX * localRight;
  state.vz = newFwdZ * localForward + newRightZ * localRight;

  // Integrate XZ position
  state.x += state.vx * clampedDt;
  state.z += state.vz * clampedDt;

  // Track boundary barrier collision (forgiving bounce along tangent!)
  const newClosest = findClosestSample(spline, state.x, state.z, closest.index);
  const s = newClosest.sample;
  const maxLat = s.width * 0.5 + 0.25;
  if (Math.abs(newClosest.lateralOffset) > maxLat) {
    const sign = Math.sign(newClosest.lateralOffset);
    const excess = Math.abs(newClosest.lateralOffset) - maxLat;
    state.x -= s.rx * sign * excess;
    state.z -= s.rz * sign * excess;

    // Project velocity back inside along road tangent
    const vn = state.vx * s.rx + state.vz * s.rz;
    if (vn * sign > 0) {
      state.vx -= s.rx * vn * 1.32;
      state.vz -= s.rz * vn * 1.32;
      state.vx *= 0.84;
      state.vz *= 0.84;
      if (Math.abs(vn) > 3.5) {
        hitWall = true;
        state.collisionCount++;
        state.collisionFlash = 1.0;
        state.damageLevel = Math.min(1, state.damageLevel + Math.min(0.18, Math.abs(vn) * 0.012));
      }
    }
    // Gently realign yaw if wedged nose-first
    const roadYaw = Math.atan2(s.tx, s.tz);
    const yawDiff = normalizeAngle(roadYaw - state.yaw);
    if (Math.abs(yawDiff) > 0.45) {
      state.yaw = normalizeAngle(state.yaw + yawDiff * 0.22);
    }
  }

  // Boost pad detection
  if (s.boostPad && newClosest.index !== state.lastBoostPadIdx && Math.abs(newClosest.lateralOffset) < 6.5) {
    state.lastBoostPadIdx = newClosest.index;
    state.nitro = Math.min(100, state.nitro + 24);
    const boostImpulse = 16;
    state.vx += s.tx * boostImpulse;
    state.vz += s.tz * boostImpulse;
    hitBoostPad = true;
  }

  // Elevation, ramps, gravity, airborne physics
  const rampLift = s.ramp && Math.abs(newClosest.lateralOffset) < 6.5 ? 1.85 : 0;
  const roadHeight = getSampleHeight(s, newClosest.lateralOffset) + rampLift;

  if (state.y > roadHeight + 0.35 || state.vy > 1.5) {
    state.airborne = true;
    state.vy -= 23 * clampedDt; // punchy arcade gravity
    state.y += state.vy * clampedDt;
    if (state.y <= roadHeight) {
      if (state.vy < -6) {
        landedHard = true;
        state.suspensionBounce = -Math.min(0.28, Math.abs(state.vy) * 0.02);
        // Clean landing nitro reward!
        state.nitro = Math.min(100, state.nitro + 12);
      }
      state.y = roadHeight;
      state.vy = 0;
      state.airborne = false;
    }
  } else {
    // Trigger launch off ramp crest
    if (s.ramp && !state.airborne && localForward > 28 && Math.abs(newClosest.lateralOffset) < 6.2) {
      state.vy = Math.min(15, 7.5 + localForward * 0.14);
      state.airborne = true;
    } else {
      state.y = roadHeight;
      state.vy = s.ty * localForward;
      state.airborne = false;
    }
  }

  // Update visual kinematics (pitch, roll, wheel angle/spin, suspension)
  state.speedMs = Math.hypot(state.vx, state.vz);
  state.speedKmh = state.speedMs * 3.6;

  const slopePitch = -Math.asin(Math.max(-0.5, Math.min(0.5, s.ty)));
  const accelPitch = (input.throttle * 0.032 - input.brake * 0.045) + (state.nitroMode !== 'none' ? 0.024 : 0);
  const targetPitch = state.airborne ? Math.max(-0.28, Math.min(0.28, -state.vy * 0.022)) : slopePitch - accelPitch;
  state.pitch += (targetPitch - state.pitch) * Math.min(1, clampedDt * 8);

  const bankRoll = Math.atan2(s.ry, s.ny);
  const targetRoll = bankRoll - steerInput * Math.min(0.11, state.speedMs * 0.0018) * (wantsSlide ? 1.4 : 1);
  state.roll += (targetRoll - state.roll) * Math.min(1, clampedDt * 9);

  state.wheelAngle += (steerInput * 0.45 - state.wheelAngle) * Math.min(1, clampedDt * 12);
  state.wheelSpin += (localForward / 0.38) * clampedDt;
  state.suspensionBounce *= Math.max(0, 1 - clampedDt * 10);

  // Transmission & RPM simulation
  const gears = stats.gearRatios;
  const maxGear = gears.length;
  if (localForward < -1.2) {
    state.gear = -1;
    state.rpm = Math.min(state.maxRpm, 1400 + Math.abs(localForward) * 280);
  } else if (input.manualTransmission && !options?.isAI) {
    if (input.upshiftJustPressed && state.gear < maxGear && state.shiftCooldown <= 0) {
      state.gear = Math.min(maxGear, state.gear + 1);
      state.shiftCooldown = 0.25;
      gearShifted = true;
    } else if (input.downshiftJustPressed && state.gear > 1 && state.shiftCooldown <= 0) {
      state.gear = Math.max(1, state.gear - 1);
      state.shiftCooldown = 0.25;
      gearShifted = true;
    }
    const gRatio = gears[Math.max(0, state.gear - 1)] ?? 1;
    const speedFactor = (Math.max(0, localForward) / Math.max(1, effectiveTopSpeedMs)) * maxGear;
    state.rpm = Math.max(1150, Math.min(state.maxRpm, 1200 + (speedFactor * gRatio * 2400)));
  } else {
    // Automatic racing transmission
    const prevGear = state.gear;
    const norm = Math.max(0, Math.min(1, Math.abs(localForward) / Math.max(1, baseTopSpeedMs)));
    const nextGear = Math.max(1, Math.min(maxGear, Math.floor(norm * maxGear * 0.999) + 1));
    if (nextGear !== prevGear && state.shiftCooldown <= 0 && localForward > 4) {
      state.gear = nextGear;
      state.shiftCooldown = 0.22;
      gearShifted = true;
    }
    const band = 1 / maxGear;
    const inBand = (norm - (state.gear - 1) * band) / band;
    state.rpm = Math.max(1150, Math.min(state.maxRpm, 3400 + inBand * 5200 + (state.nitroMode !== 'none' ? 350 : 0)));
  }

  return { hitWall, hitBoostPad, landedHard, gearShifted };
}

export function resolveCarCollision(
  a: VehiclePhysicsState,
  b: VehiclePhysicsState,
  minDistance = 2.65,
): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dy = Math.abs(b.y - a.y);
  if (dy > 2.2) return false;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDistance * minDistance || distSq < 0.0001) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = minDistance - dist;

  a.x -= nx * overlap * 0.5;
  a.z -= nz * overlap * 0.5;
  b.x += nx * overlap * 0.5;
  b.z += nz * overlap * 0.5;

  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const vn = rvx * nx + rvz * nz;
  if (vn < 0) {
    const impulse = -0.78 * vn;
    a.vx -= nx * impulse;
    a.vz -= nz * impulse;
    b.vx += nx * impulse;
    b.vz += nz * impulse;
    if (Math.abs(vn) > 2.8) {
      a.collisionCount++;
      a.collisionFlash = 0.85;
      b.collisionCount++;
      return true;
    }
  }
  return false;
}
