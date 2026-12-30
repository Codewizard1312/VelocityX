import React from 'react';
import { Award, Play, RotateCcw, Trophy } from 'lucide-react';
import { useGameStore } from '../gameplay/useGameStore';
import { formatCredits, formatShortGap, formatTimeMs } from '../utils/format';

export const ResultsScreen: React.FC = () => {
  const {
    lastResult,
    raceSetup,
    save,
    setScreen,
    startQuickRace,
    advanceChampionship,
    openReplayFromLastResult,
  } = useGameStore();

  if (!lastResult) {
    return (
      <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <button className="vx-btn vx-btn-primary" onClick={() => setScreen('menu')}>
          <span>Return to Menu</span>
        </button>
      </div>
    );
  }

  const { telemetry } = lastResult;
  const chartW = 460;
  const chartH = 120;
  const maxSpd = Math.max(260, ...telemetry.samples.map((s) => s.speedKmh));
  const spdPoints = telemetry.samples
    .map((s, i) => {
      const x = (i / Math.max(1, telemetry.samples.length - 1)) * chartW;
      const y = chartH - (s.speedKmh / maxSpd) * (chartH - 12) - 4;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const accPoints = telemetry.samples
    .map((s, i) => {
      const x = (i / Math.max(1, telemetry.samples.length - 1)) * chartW;
      const norm = Math.max(-1, Math.min(1, s.accelMs2 / 18));
      const y = chartH * 0.5 - norm * (chartH * 0.42);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const hasNextChamp =
    Boolean(raceSetup.championship) &&
    (raceSetup.championship?.currentIndex ?? 0) < (raceSetup.championship?.tracks.length ?? 0) - 1;

  return (
    <div
      className="vx-scroll"
      style={{
        width: '100%',
        height: '100%',
        background: 'radial-gradient(circle at top left, #17233f 0%, #070a12 65%)',
        padding: '22px 30px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: 12, letterSpacing: '0.24em', color: lastResult.won ? '#ffd740' : '#00e5ff' }}>
            {lastResult.trackName.toUpperCase()} · {lastResult.mode.toUpperCase()}
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(30px, 4vw, 48px)', fontWeight: 900, fontStyle: 'italic' }}>
            {lastResult.won ? 'VICTORY!' : `FINISHED P${lastResult.position}`}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <div className="vx-panel" style={{ padding: '10px 18px', borderLeft: '3px solid #ffd740' }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>REWARD</div>
            <div style={{ fontFamily: 'var(--font-hud)', fontSize: 20, fontWeight: 800, color: '#ffe082' }}>
              +{formatCredits(lastResult.creditsEarned)} CR
            </div>
          </div>
          <div className="vx-panel" style={{ padding: '10px 18px', borderLeft: '3px solid #00e5ff' }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>XP GAINED</div>
            <div style={{ fontFamily: 'var(--font-hud)', fontSize: 20, fontWeight: 800, color: '#00e5ff' }}>
              +{lastResult.xpEarned} XP
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 18, marginTop: 18 }}>
        <div className="vx-panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ffd740', fontFamily: 'var(--font-hud)', fontSize: 13, letterSpacing: '0.16em', marginBottom: 10 }}>
            <Trophy size={16} /> FINAL STANDINGS
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {lastResult.standings.map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '38px 1fr 110px 92px',
                  alignItems: 'center',
                  padding: '8px 10px',
                  background: r.isPlayer ? 'rgba(0, 229, 255, 0.16)' : 'rgba(255,255,255,0.03)',
                  borderLeft: r.isPlayer ? '3px solid #00e5ff' : '3px solid transparent',
                  fontSize: 13,
                }}
              >
                <span style={{ fontWeight: 800, color: r.position === 1 ? '#ffd740' : '#fff' }}>
                  P{r.position}
                </span>
                <div>
                  <div style={{ fontWeight: 700 }}>{r.name}</div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>{r.vehicleName}</div>
                </div>
                <span style={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>
                  {formatTimeMs(r.finishTimeMs)}
                </span>
                <span style={{ fontSize: 11, color: '#94a3b8', textAlign: 'right' }}>
                  {formatShortGap(r.gapMs)}
                </span>
              </div>
            ))}
          </div>

          {(lastResult.newLevel || lastResult.newAchievements.length > 0) && (
            <div style={{ marginTop: 14, padding: 10, background: 'rgba(255, 215, 64, 0.12)', border: '1px solid rgba(255, 215, 64, 0.35)' }}>
              {lastResult.newLevel && (
                <div style={{ fontSize: 13, fontWeight: 700, color: '#ffd740' }}>
                  LEVEL UP! Now Driver Level {lastResult.newLevel}
                </div>
              )}
              {lastResult.newAchievements.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, marginTop: 4 }}>
                  <Award size={14} color="#00e5ff" />
                  Unlocked {lastResult.newAchievements.length} new achievement(s)!
                </div>
              )}
            </div>
          )}
        </div>

        <div className="vx-panel" style={{ padding: 16 }}>
          <div style={{ fontFamily: 'var(--font-hud)', fontSize: 13, letterSpacing: '0.16em', color: '#00e5ff', marginBottom: 10 }}>
            RACE TELEMETRY & ADAPTIVE AI ANALYSIS
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 14 }}>
            {[
              { label: 'AVG SPEED', val: `${telemetry.avgSpeedKmh} KM/H` },
              { label: 'TOP SPEED', val: `${telemetry.maxSpeedKmh} KM/H` },
              { label: 'DRIFT DIST', val: `${telemetry.driftDistanceMeters} m` },
              { label: 'NITRO USE', val: `${telemetry.nitroUsagePct}%` },
              { label: 'CONSISTENCY', val: `${telemetry.consistencyScore}/100` },
              { label: 'COLLISIONS', val: String(telemetry.collisionCount) },
              { label: 'BRAKE EVTS', val: String(telemetry.brakingEvents) },
              { label: 'LINE DEV', val: `${telemetry.avgLineDeviationMeters} m` },
            ].map((k) => (
              <div key={k.label} style={{ background: 'rgba(255,255,255,0.04)', padding: '7px 9px' }}>
                <div style={{ fontSize: 9, color: '#94a3b8' }}>{k.label}</div>
                <div style={{ fontFamily: 'var(--font-hud)', fontWeight: 700, fontSize: 14, color: '#fff' }}>
                  {k.val}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ background: 'rgba(0,0,0,0.32)', padding: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontSize: 10, color: '#00e5ff', marginBottom: 4 }}>SPEED PROFILE (KM/H)</div>
              <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{ width: '100%', height: 90 }}>
                <polyline fill="none" stroke="#00e5ff" strokeWidth="2.5" points={spdPoints} />
              </svg>
            </div>
            <div style={{ background: 'rgba(0,0,0,0.32)', padding: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontSize: 10, color: '#ff2e93', marginBottom: 4 }}>LONGITUDINAL ACCEL (m/s²)</div>
              <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{ width: '100%', height: 90 }}>
                <line x1="0" y1={chartH * 0.5} x2={chartW} y2={chartH * 0.5} stroke="rgba(255,255,255,0.18)" strokeDasharray="4 4" />
                <polyline fill="none" stroke="#ff2e93" strokeWidth="2.2" points={accPoints} />
              </svg>
            </div>
          </div>

          <div style={{ marginTop: 12, fontSize: 12, color: '#cbd5e1' }}>
            Detected Style: <strong style={{ color: '#00e5ff' }}>{telemetry.drivingStyle}</strong> ·
            AI Skill Index: <strong style={{ color: '#ffd740' }}>{save.aiSkill.skillIndex}/100</strong> ·
            Predicted Next Lap: <strong>{formatTimeMs(telemetry.predictedNextLapMs)}</strong>
          </div>

          <ul style={{ marginTop: 8, paddingLeft: 18, fontSize: 12, color: '#94a3b8', display: 'flex', flexDirection: 'column', gap: 3 }}>
            {telemetry.recommendations.map((rec, i) => (
              <li key={i}>{rec}</li>
            ))}
          </ul>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
        {hasNextChamp ? (
          <button className="vx-btn vx-btn-primary" onClick={() => advanceChampionship()}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Play size={16} /> Next Championship Race
            </span>
          </button>
        ) : (
          <button
            className="vx-btn vx-btn-primary"
            onClick={() => startQuickRace({ mode: lastResult.mode, trackId: lastResult.trackId, vehicleId: lastResult.vehicleId })}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <RotateCcw size={16} /> Race Again
            </span>
          </button>
        )}
        <button className="vx-btn" onClick={openReplayFromLastResult}>
          <span>Watch Replay</span>
        </button>
        <button className="vx-btn" onClick={() => setScreen('garage')}>
          <span>Garage & Upgrades</span>
        </button>
        <button className="vx-btn" onClick={() => setScreen('menu')}>
          <span>Main Menu</span>
        </button>
      </div>
    </div>
  );
};
