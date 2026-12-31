import React, { useMemo } from 'react';
import type { GameMode, HUDTelemetrySnapshot, HudTheme } from '../types/game';
import type { TrackSpline } from '../tracks/spline';
import { formatTimeMs } from '../utils/format';

interface RaceHUDProps {
  hud: HUDTelemetrySnapshot;
  spline: TrackSpline | null;
  mode: GameMode;
  textScale: number;
  hudTheme?: HudTheme;
  onPause: () => void;
  onToggleTouchDrive: () => void;
  onCycleCamera: () => void;
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  hud,
  spline,
  mode,
  textScale,
  hudTheme = 'sport',
  onPause,
  onToggleTouchDrive,
  onCycleCamera,
}) => {
  // Build SVG minimap path from actual spline geometry
  const minimap = useMemo(() => {
    if (!spline) return null;
    const { minX, maxX, minZ, maxZ } = spline.bounds;
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxZ - minZ);
    const pad = 16;
    const size = 148;
    const scale = (size - pad * 2) / Math.max(w, h);
    const ox = (size - w * scale) * 0.5;
    const oy = (size - h * scale) * 0.5;
    const project = (x: number, z: number) => ({
      px: ox + (x - minX) * scale,
      py: size - (oy + (z - minZ) * scale),
    });

    const pts = spline.samples
      .filter((_, i) => i % 3 === 0)
      .map((s) => {
        const { px, py } = project(s.x, s.z);
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');

    const start = project(spline.samples[0].x, spline.samples[0].z);
    return { size, pts, start, project };
  }, [spline]);

  const nitroStateClass =
    hud.nitroMode === 'shockwave'
      ? 'shockwave'
      : hud.nitroMode === 'perfect'
        ? 'perfect'
        : hud.nitroMode === 'maximum'
          ? 'maximum'
          : '';

  const showDriftBanner = hud.driftMeters >= 2 || hud.isDrifting;

  
  // === VELOCITYX STREET (NFS Heat-inspired circular radar minimap + circular neon tach/speedo) ===
  if (hudTheme === 'street') {
    const rpmFrac = Math.min(1, hud.rpm / Math.max(1, hud.maxRpm));
    const dashLen = 220;
    const strokeOff = dashLen * (1 - rpmFrac);
    return (
      <div className="hud-layer no-select" style={{ fontSize: `${textScale * 100}%` }}>
        {hud.shockwaveActive && <div className="shockwave-edge" />}
        <div style={{ position: 'absolute', top: 18, left: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="hud-pause-btn" onClick={onPause} aria-label="Pause Race">
            <svg width="20" height="22" viewBox="0 0 20 22" fill="currentColor"><rect x="2" y="1" width="6" height="20" rx="1" /><rect x="12" y="1" width="6" height="20" rx="1" /></svg>
          </button>
          <div style={{ padding: '6px 14px', background: 'rgba(8,12,22,0.78)', borderLeft: '3px solid #00e5ff', fontWeight: 700, fontSize: 15 }}>
            POS <span style={{ color: '#ffd740', fontSize: 20 }}>{hud.position}</span>/{hud.totalRacers} · LAP {hud.lap}/{hud.totalLaps}
          </div>
        </div>
        <div style={{ position: 'absolute', top: 18, right: 22, padding: '6px 16px', background: 'rgba(8,12,22,0.78)', borderBottom: '3px solid #ff2e93', fontWeight: 700, fontSize: 20, fontVariantNumeric: 'tabular-nums' }}>
          {formatTimeMs(hud.raceTimeMs)}
        </div>
        {minimap && (
          <div style={{ position: 'absolute', bottom: 20, left: 22, width: 152, height: 152, borderRadius: '50%', overflow: 'hidden', background: 'rgba(8,14,28,0.74)', border: '2.5px solid #00e5ff', boxShadow: '0 0 24px rgba(0,229,255,0.38)' }}>
            <svg width="152" height="152" viewBox={`0 0 ${minimap.size} ${minimap.size}`}>
              <polygon points={minimap.pts} fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="6" strokeLinejoin="round" />
              {hud.minimapMarkers.map((m) => {
                const { px, py } = minimap.project(m.x, m.z);
                return m.kind === 'player'
                  ? <circle key={m.id} cx={px} cy={py} r="6.5" fill="#00e5ff" stroke="#fff" strokeWidth="2" />
                  : <circle key={m.id} cx={px} cy={py} r="5" fill={m.kind === 'police' ? '#3b82f6' : '#ff2e93'} stroke="#fff" strokeWidth="1.2" />;
              })}
            </svg>
          </div>
        )}
        <div style={{ position: 'absolute', bottom: 18, right: 22, width: 174, height: 174, borderRadius: '50%', background: 'radial-gradient(circle, rgba(10,16,30,0.88) 58%, rgba(0,229,255,0.18) 100%)', border: '2px solid rgba(255,255,255,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 28px rgba(0,229,255,0.3)' }}>
          <svg viewBox="0 0 120 120" style={{ position: 'absolute', inset: 0, transform: 'rotate(135deg)' }}>
            <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="9" strokeDasharray="220 320" />
            <circle cx="60" cy="60" r="50" fill="none" stroke={rpmFrac > 0.85 ? '#ff1744' : '#00e5ff'} strokeWidth="9" strokeLinecap="round" strokeDasharray="220 320" strokeDashoffset={strokeOff} />
          </svg>
          <div style={{ fontSize: 11, color: '#9ee8ff', fontWeight: 700, letterSpacing: '0.14em' }}>G{hud.gear < 0 ? 'R' : hud.gear}</div>
          <div style={{ fontSize: 44, fontWeight: 800, fontStyle: 'italic', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{hud.speedKmh}</div>
          <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.18em' }}>KM/H</div>
          <div style={{ width: 78, height: 5, background: 'rgba(255,255,255,0.15)', marginTop: 8, overflow: 'hidden' }}>
            <div style={{ width: `${Math.max(0, Math.min(100, hud.nitro))}%`, height: '100%', background: 'linear-gradient(90deg, #00e5ff, #ff2e93)' }} />
          </div>
        </div>
        {hud.countdownLabel && <div style={{ position: 'absolute', top: '34%', left: '50%', transform: 'translate(-50%,-50%)', fontFamily: 'var(--font-display)', fontSize: 108, fontWeight: 900 }}>{hud.countdownLabel}</div>}
        {showDriftBanner && <div className="hud-drift-pill" style={{ position: 'absolute', top: '42%', right: 22 }}>DRIFT {hud.driftMeters} m</div>}
      </div>
    );
  }

  // === VELOCITYX MINIMAL (Forza Horizon-inspired clean transparent HUD) ===
  if (hudTheme === 'minimal') {
    return (
      <div className="hud-layer no-select" style={{ fontSize: `${textScale * 100}%` }}>
        <div style={{ position: 'absolute', top: 18, left: 22, display: 'flex', alignItems: 'center', gap: 14, textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}>
          <button className="hud-pause-btn" style={{ width: 40, height: 40 }} onClick={onPause} aria-label="Pause Race">||</button>
          <div><div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1 }}>{hud.position}<span style={{ fontSize: 15, opacity: 0.7 }}>/{hud.totalRacers}</span></div><div style={{ fontSize: 11, opacity: 0.85 }}>LAP {hud.lap}/{hud.totalLaps} · {hud.distancePercent}%</div></div>
        </div>
        <div style={{ position: 'absolute', top: 18, right: 22, textAlign: 'right', textShadow: '0 2px 12px rgba(0,0,0,0.85)' }}>
          <div style={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatTimeMs(hud.raceTimeMs)}</div>
        </div>
        <div style={{ position: 'absolute', bottom: 20, right: 24, display: 'flex', alignItems: 'baseline', gap: 10, textShadow: '0 3px 16px rgba(0,0,0,0.9)' }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: '#00e5ff' }}>G{hud.gear < 0 ? 'R' : hud.gear}</span>
          <span style={{ fontSize: 56, fontWeight: 800, fontStyle: 'italic', lineHeight: 0.9, fontVariantNumeric: 'tabular-nums' }}>{hud.speedKmh}</span>
          <span style={{ fontSize: 12, opacity: 0.8 }}>KM/H</span>
        </div>
        <div style={{ position: 'absolute', bottom: 16, left: 22, width: 160, height: 5, background: 'rgba(255,255,255,0.22)' }}>
          <div style={{ width: `${Math.max(0, Math.min(100, hud.nitro))}%`, height: '100%', background: '#ffe34d' }} />
        </div>
        {hud.countdownLabel && <div style={{ position: 'absolute', top: '34%', left: '50%', transform: 'translate(-50%,-50%)', fontFamily: 'var(--font-display)', fontSize: 108, fontWeight: 900 }}>{hud.countdownLabel}</div>}
      </div>
    );
  }

  return (
    <div className="hud-layer no-select" style={{ fontSize: `${textScale * 100}%` }}>
      {/* Speed lines & shockwave edge effects */}
      {hud.speedLinesIntensity > 0.05 && (
        <div
          className="speed-lines-overlay"
          style={{ opacity: Math.min(0.85, hud.speedLinesIntensity * 0.7) }}
        />
      )}
      {hud.shockwaveActive && <div className="shockwave-edge" />}
      {hud.collisionFlash > 0.05 && (
        <div className="collision-edge" style={{ opacity: hud.collisionFlash }} />
      )}

      {/* ==================== TOP-LEFT CLUSTER ==================== */}
      <div style={{ position: 'absolute', top: 18, left: 20, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            className="hud-pause-btn"
            onClick={onPause}
            aria-label="Pause Race"
            title="Pause (P / Esc)"
          >
            <svg width="20" height="22" viewBox="0 0 20 22" fill="currentColor">
              <rect x="2" y="1" width="6" height="20" rx="1" />
              <rect x="12" y="1" width="6" height="20" rx="1" />
            </svg>
          </button>

          <div className="hud-dist-box">
            <span className="hud-dist-label">DIST.</span>
            <span className="hud-dist-value">{hud.distancePercent}%</span>
          </div>
        </div>

        {/* TOUCHDRIVE Badge (exact screenshot vibe — clickable + T hotkey) */}
        <button
          className="hud-touchdrive-badge"
          onClick={onToggleTouchDrive}
          title="Toggle TouchDrive Assist (T)"
        >
          <span style={{ color: '#6ae0ff', fontStyle: 'italic' }}>TOUCHDRIVE</span>
          <span
            style={{
              color: hud.touchDrive ? '#00e676' : '#ff3d3d',
              fontStyle: 'italic',
              fontWeight: 800,
            }}
          >
            {hud.touchDrive ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Slanted Real-Time 3D-Perspective Track Minimap */}
        {minimap && (
          <div
            style={{
              marginTop: 10,
              marginLeft: -4,
              width: minimap.size,
              height: minimap.size,
              transform: 'perspective(380px) rotateX(24deg) rotateZ(-8deg)',
              filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.65))',
            }}
          >
            <svg width={minimap.size} height={minimap.size} viewBox={`0 0 ${minimap.size} ${minimap.size}`}>
              <polygon
                points={minimap.pts}
                fill="none"
                stroke="rgba(18, 24, 38, 0.72)"
                strokeWidth="12"
                strokeLinejoin="round"
              />
              <polygon
                points={minimap.pts}
                fill="none"
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth="6.5"
                strokeLinejoin="round"
              />
              {/* Start/Finish marker */}
              <circle
                cx={minimap.start.px}
                cy={minimap.start.py}
                r="4"
                fill="#00e5ff"
                stroke="#0a0e16"
                strokeWidth="1.5"
              />
              {/* Opponent / Security markers */}
              {hud.minimapMarkers.map((m) => {
                const { px, py } = minimap.project(m.x, m.z);
                if (m.kind === 'player') {
                  const deg = (-m.yaw * 180) / Math.PI;
                  return (
                    <g key={m.id} transform={`translate(${px},${py}) rotate(${deg})`}>
                      <polygon
                        points="0,-9 7,7 0,3.5 -7,7"
                        fill="#ffffff"
                        stroke="#ff1744"
                        strokeWidth="2.5"
                      />
                    </g>
                  );
                }
                return (
                  <g key={m.id} transform={`translate(${px},${py})`}>
                    <circle
                      r={m.kind === 'police' ? 7 : 6}
                      fill={m.kind === 'police' ? '#2563eb' : '#7c3aed'}
                      stroke="#ffffff"
                      strokeWidth="1.8"
                    />
                    <circle r="2.2" fill="#fff" />
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* ==================== TOP-CENTER NITRO BAR ==================== */}
      <div className="hud-nitro-wrap">
        <div className={`hud-nitro-frame ${nitroStateClass}`}>
          <div
            className="hud-nitro-zone"
            style={{ left: `${hud.perfectZoneStart}%`, width: `${hud.perfectZoneEnd - hud.perfectZoneStart}%` }}
          />
          <div
            className={`hud-nitro-fill ${nitroStateClass}`}
            style={{ width: `${Math.max(0, Math.min(100, hud.nitro))}%` }}
          />
        </div>
        {hud.nitroMode !== 'none' && (
          <div
            style={{
              marginTop: 5,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.18em',
              color:
                hud.nitroMode === 'shockwave'
                  ? '#f0abfc'
                  : hud.nitroMode === 'perfect'
                    ? '#67e8f9'
                    : '#fde047',
              textShadow: '0 0 12px currentColor',
            }}
          >
            {hud.nitroMode === 'shockwave'
              ? 'HYPER SHOCKWAVE'
              : hud.nitroMode === 'maximum'
                ? 'MAX BOOST'
                : hud.nitroMode === 'perfect'
                  ? 'PERFECT NITRO'
                  : 'NITRO'}
          </div>
        )}
      </div>

      {/* ==================== TOP-RIGHT CLUSTER ==================== */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          right: 22,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
        }}
      >
        {/* Giant Speedometer */}
        <div className="hud-speed-block">
          <span className="hud-speed-unit">KM/H</span>
          <span className="hud-speed-num">{hud.speedKmh}</span>
        </div>

        {/* Sleek Timer Box with Red/Cyan Top Accent & Stopwatch Icon */}
        <div className="hud-timer-box">
          <svg width="26" height="28" viewBox="0 0 26 28" fill="none" stroke="white" strokeWidth="2.4">
            <rect x="10" y="1" width="6" height="2.6" rx="1" fill="white" stroke="none" />
            <line x1="13" y1="3.6" x2="13" y2="6.2" />
            <circle cx="13" cy="16" r="10" />
            <line x1="13" y1="16" x2="13" y2="10" />
            <line x1="13" y1="16" x2="17.5" y2="16" />
          </svg>
          <span className="hud-timer-val">{formatTimeMs(hud.raceTimeMs)}</span>
        </div>

        {/* Floating Cyan Triple-Chevron Turn Indicator */}
        {(hud.turnSignal !== 0 || hud.speedKmh > 250) && (
          <div
            className="hud-chevron"
            style={{
              marginTop: 22,
              marginRight: 6,
              transform: hud.turnSignal < 0 ? 'scaleX(-1)' : 'none',
            }}
          >
            <svg width="78" height="44" viewBox="0 0 78 44" fill="none">
              <path
                d="M10 6 L28 22 L10 38"
                stroke="#00f0ff"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.45"
              />
              <path
                d="M30 6 L48 22 L30 38"
                stroke="#00f0ff"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.75"
              />
              <path
                d="M50 6 L68 22 L50 38"
                stroke="#67f8ff"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        )}

        {/* Drift Counter Pill (matches screenshot!) */}
        {showDriftBanner && (
          <div className="hud-drift-pill" style={{ marginTop: 18 }}>
            <span style={{ opacity: 0.92, fontWeight: 600 }}>DRIFT</span>
            <span style={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {hud.driftMeters} meters
            </span>
            {hud.driftCombo > 1 && (
              <span style={{ color: '#ffd740', fontSize: 15, fontWeight: 800 }}>
                x{hud.driftCombo}
              </span>
            )}
          </div>
        )}
      </div>

      {/* ==================== CENTER NOTIFICATIONS ==================== */}
      {hud.countdownLabel && (
        <div
          style={{
            position: 'absolute',
            top: '34%',
            left: '50%',
            transform: 'translate(-50%, -50%) skewX(-10deg)',
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(72px, 12vw, 136px)',
            fontWeight: 900,
            color: hud.countdownLabel === 'GO!' ? '#00e5ff' : '#fff',
            textShadow:
              hud.countdownLabel === 'GO!'
                ? '0 0 42px rgba(0,229,255,0.95)'
                : '0 8px 34px rgba(0,0,0,0.75)',
          }}
        >
          {hud.countdownLabel}
        </div>
      )}

      {hud.wrongWay && (
        <div
          style={{
            position: 'absolute',
            top: '22%',
            left: '50%',
            transform: 'translateX(-50%) skewX(-10deg)',
            background: 'rgba(220, 20, 60, 0.88)',
            padding: '10px 28px',
            border: '2px solid #fff',
            fontFamily: 'var(--font-display)',
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: '0.12em',
          }}
        >
          WRONG WAY
        </div>
      )}

      {hud.statusBanner && !hud.countdownLabel && (
        <div
          style={{
            position: 'absolute',
            top: '16%',
            left: '50%',
            transform: 'translateX(-50%) skewX(-10deg)',
            background: 'rgba(10, 16, 28, 0.78)',
            borderLeft: '4px solid #00e5ff',
            borderRight: '4px solid #ff2e93',
            padding: '6px 24px',
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: '0.12em',
          }}
        >
          {hud.statusBanner}
        </div>
      )}

      {hud.slipstreaming && (<div style={{ position: 'absolute', top: 76, left: '50%', transform: 'translateX(-50%)', color: '#00f0ff', fontSize: 12, fontWeight: 800, letterSpacing: '0.2em' }}>SLIPSTREAM BOOST</div>)}
      {hud.checkpointFlash > 0.1 && (
        <div
          style={{
            position: 'absolute',
            top: 52,
            left: '50%',
            transform: 'translateX(-50%)',
            color: '#00f0ff',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.2em',
            opacity: hud.checkpointFlash,
          }}
        >
          CHECKPOINT
        </div>
      )}

      {/* ==================== BOTTOM COMPACT INFO STRIP ==================== */}
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          left: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div
          style={{
            background: 'rgba(10, 14, 24, 0.72)',
            borderLeft: '3px solid #00e5ff',
            padding: '5px 14px',
            transform: 'skewX(-10deg)',
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          <span style={{ display: 'inline-block', transform: 'skewX(10deg)' }}>
            POS <span style={{ color: '#ffd740', fontSize: 18 }}>{hud.position}</span>/{hud.totalRacers}
          </span>
        </div>

        <div
          style={{
            background: 'rgba(10, 14, 24, 0.72)',
            borderLeft: '3px solid #ff2e93',
            padding: '5px 14px',
            transform: 'skewX(-10deg)',
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          <span style={{ display: 'inline-block', transform: 'skewX(10deg)' }}>
            LAP {hud.lap}/{hud.totalLaps}
          </span>
        </div>

        {mode === 'elimination' && (
          <div
            style={{
              background: 'rgba(255, 23, 68, 0.78)',
              padding: '5px 12px',
              transform: 'skewX(-10deg)',
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            <span style={{ display: 'inline-block', transform: 'skewX(10deg)' }}>
              KO {hud.eliminationTimerSec}s
            </span>
          </div>
        )}

        {mode === 'checkpoint' && (
          <div
            style={{
              background: 'rgba(0, 200, 120, 0.8)',
              color: '#071018',
              padding: '5px 12px',
              transform: 'skewX(-10deg)',
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            <span style={{ display: 'inline-block', transform: 'skewX(10deg)' }}>
              TIME {hud.checkpointTimerSec}s
            </span>
          </div>
        )}
      </div>

      {/* Bottom-right compact Gear / RPM / Backend badge */}
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          right: 22,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 10,
        }}
      >
        <button
          onClick={onCycleCamera}
          style={{
            pointerEvents: 'auto',
            background: 'rgba(10, 14, 24, 0.65)',
            border: '1px solid rgba(255,255,255,0.22)',
            padding: '4px 10px',
            fontSize: 11,
            letterSpacing: '0.1em',
            color: '#9ee8ff',
          }}
          title="Switch Camera (C)"
        >
          CAM: {hud.cameraMode.toUpperCase()}
        </button>

        <div
          style={{
            background: 'rgba(10, 14, 24, 0.74)',
            borderRight: '3px solid #00e5ff',
            padding: '4px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>
              {hud.renderBackend} · {hud.fps} FPS · {hud.activeMeshes}M/{Math.round(hud.activeTriangles / 1000)}kT
            </div>
            <div style={{ width: 74, height: 5, background: 'rgba(255,255,255,0.16)', marginTop: 2 }}>
              <div
                style={{
                  width: `${Math.min(100, (hud.rpm / hud.maxRpm) * 100)}%`,
                  height: '100%',
                  background: hud.rpm > hud.maxRpm * 0.85 ? '#ff1744' : '#00e5ff',
                }}
              />
            </div>
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#fff', minWidth: 20, textAlign: 'center' }}>
            {hud.gear < 0 ? 'R' : hud.gear}
          </div>
        </div>
      </div>
    </div>
  );
};
