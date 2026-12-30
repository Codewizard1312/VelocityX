import type {
  AISkillProfile,
  DrivingStyle,
  RaceTelemetrySummary,
  TelemetrySample,
} from '../types/game';

/**
 * VelocityX Adaptive AI / Statistical Telemetry Estimator
 *
 * Clearly distinguishes between:
 *  1. Rule-based spline racing AI (look-ahead curvature, braking, overtaking, nitro logic)
 *  2. Online statistical ML skill estimator & driving-style classifier updated after each race
 *
 * Note: This module does NOT claim offline deep reinforcement learning. It runs real,
 * deterministic, measurable feature extraction and exponential moving-average estimation
 * directly in the browser with zero external APIs.
 */

export function classifyDrivingStyle(metrics: {
  driftDistanceMeters: number;
  nitroUsagePct: number;
  collisionCount: number;
  consistencyScore: number;
  avgLineDeviationMeters: number;
}): DrivingStyle {
  if (metrics.driftDistanceMeters >= 450 && metrics.driftDistanceMeters >= metrics.nitroUsagePct * 6) {
    return 'Drift Specialist';
  }
  if (metrics.avgLineDeviationMeters < 2.6 && metrics.collisionCount <= 2 && metrics.consistencyScore >= 76) {
    return 'Apex Precision';
  }
  if (metrics.nitroUsagePct >= 52 && metrics.collisionCount <= 6) {
    return 'Nitro Aggressor';
  }
  if (metrics.consistencyScore < 55 || metrics.collisionCount >= 9) {
    return 'Rookie Explorer';
  }
  return 'Balanced Racer';
}

export function buildRaceTelemetrySummary(input: {
  samples: TelemetrySample[];
  lapTimesMs: number[];
  sectorTimesMs: number[];
  driftDistanceMeters: number;
  driftScore: number;
  collisionCount: number;
  brakingEvents: number;
  nitroUsagePct: number;
  topSpeedReferenceKmh: number;
}): RaceTelemetrySummary {
  const s = input.samples;
  const avgSpeedKmh =
    s.length > 0 ? Math.round(s.reduce((acc, p) => acc + p.speedKmh, 0) / s.length) : 0;
  const maxSpeedKmh = s.length > 0 ? Math.round(Math.max(...s.map((p) => p.speedKmh))) : 0;
  const avgLineDeviationMeters =
    s.length > 0
      ? Number((s.reduce((acc, p) => acc + Math.abs(p.lateralOffset), 0) / s.length).toFixed(2))
      : 0;

  // Consistency: combine lap variance + speed stability + clean racing
  let lapVarPenalty = 0;
  if (input.lapTimesMs.length >= 2) {
    const mean = input.lapTimesMs.reduce((a, b) => a + b, 0) / input.lapTimesMs.length;
    const variance =
      input.lapTimesMs.reduce((a, b) => a + (b - mean) ** 2, 0) / input.lapTimesMs.length;
    const cv = Math.sqrt(variance) / Math.max(1, mean);
    lapVarPenalty = Math.min(35, cv * 260);
  }
  const collisionPenalty = Math.min(35, input.collisionCount * 4.5);
  const linePenalty = Math.min(20, Math.max(0, avgLineDeviationMeters - 1.5) * 3.5);
  const consistencyScore = Math.max(
    18,
    Math.min(100, Math.round(100 - lapVarPenalty - collisionPenalty - linePenalty)),
  );

  const drivingStyle = classifyDrivingStyle({
    driftDistanceMeters: input.driftDistanceMeters,
    nitroUsagePct: input.nitroUsagePct,
    collisionCount: input.collisionCount,
    consistencyScore,
    avgLineDeviationMeters,
  });

  // Simple linear trend prediction for next lap
  const bestLap =
    input.lapTimesMs.length > 0 ? Math.min(...input.lapTimesMs) : 42000;
  const improvementFactor =
    consistencyScore >= 80 ? 0.965 : consistencyScore >= 60 ? 0.98 : 0.99;
  const predictedNextLapMs = Math.round(bestLap * improvementFactor);

  // Actionable recommendations generated from real measured telemetry
  const recommendations: string[] = [];
  if (input.collisionCount >= 4) {
    recommendations.push(
      `Trim wall contacts (${input.collisionCount} logged) by braking earlier into high-curvature apexes.`,
    );
  }
  if (input.driftDistanceMeters < 180) {
    recommendations.push(
      'Chain handbrake drifts (Space) through wide corners to build Nitro faster and hold corner exit speed.',
    );
  }
  if (input.nitroUsagePct < 35) {
    recommendations.push(
      'Your Nitro uptime was low — trigger Perfect Nitro in the yellow zone or double-tap Shift at 100% for Shockwave.',
    );
  }
  if (avgLineDeviationMeters > 4.2) {
    recommendations.push(
      `Average line deviation was ${avgLineDeviationMeters.toFixed(1)} m — hug the painted inner curbs to shave lap time.`,
    );
  }
  if (maxSpeedKmh < input.topSpeedReferenceKmh * 0.85) {
    recommendations.push(
      'Save Hyper Shockwave for main straights to unlock your car’s peak velocity window.',
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Clinical run! Try Hard or Adaptive difficulty and race your saved Ghost to push closer to the physics limit.',
    );
  }

  // Downsample chart series to <= 120 points for fast crisp UI rendering
  const stride = Math.max(1, Math.ceil(s.length / 120));
  const chartSamples = s.filter((_, i) => i % stride === 0);

  return {
    avgSpeedKmh,
    maxSpeedKmh,
    lapTimesMs: input.lapTimesMs,
    sectorTimesMs: input.sectorTimesMs,
    brakingEvents: input.brakingEvents,
    driftDistanceMeters: Math.round(input.driftDistanceMeters),
    driftScore: Math.round(input.driftScore),
    nitroUsagePct: Math.round(input.nitroUsagePct),
    collisionCount: input.collisionCount,
    consistencyScore,
    avgLineDeviationMeters,
    drivingStyle,
    predictedNextLapMs,
    recommendations: recommendations.slice(0, 4),
    samples: chartSamples,
  };
}

export function updateAISkillProfile(
  prev: AISkillProfile,
  summary: RaceTelemetrySummary,
  won: boolean,
  position: number,
  totalRacers: number,
): AISkillProfile {
  const alpha = prev.racesAnalyzed === 0 ? 0.65 : 0.28;
  const finishScore =
    totalRacers > 1 ? 100 * (1 - (position - 1) / (totalRacers - 1)) : 60;
  const driftScoreNorm = Math.min(100, (summary.driftDistanceMeters / 700) * 100);
  const collisionSafety = Math.max(0, 100 - summary.collisionCount * 10);

  const raceSkill =
    0.4 * finishScore +
    0.25 * summary.consistencyScore +
    0.2 * collisionSafety +
    0.15 * driftScoreNorm;

  const skillIndex = Math.round(prev.skillIndex * (1 - alpha) + raceSkill * alpha);
  const avgCornerSpeedRatio = Number(
    Math.min(1.05, Math.max(0.5, prev.avgCornerSpeedRatio * (1 - alpha) + (summary.avgSpeedKmh / Math.max(180, summary.maxSpeedKmh)) * alpha)).toFixed(3),
  );
  const avgCollisionRate = Number(
    (prev.avgCollisionRate * (1 - alpha) + summary.collisionCount * alpha).toFixed(2),
  );
  const avgDriftEfficiency = Number(
    Math.min(1, prev.avgDriftEfficiency * (1 - alpha) + Math.min(1, summary.driftDistanceMeters / 900) * alpha).toFixed(3),
  );
  const avgConsistency = Math.round(
    prev.avgConsistency * (1 - alpha) + summary.consistencyScore * alpha,
  );

  // Adaptive difficulty offset in [-0.18, +0.22]
  let offset = (skillIndex - 52) / 220;
  if (won) offset += 0.03;
  offset = Number(Math.max(-0.18, Math.min(0.22, offset)).toFixed(3));

  return {
    skillIndex: Math.max(10, Math.min(99, skillIndex)),
    racesAnalyzed: prev.racesAnalyzed + 1,
    avgCornerSpeedRatio,
    avgCollisionRate,
    avgDriftEfficiency,
    avgConsistency,
    drivingStyle: summary.drivingStyle,
    adaptiveDifficultyOffset: offset,
  };
}
