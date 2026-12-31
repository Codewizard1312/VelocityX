import React, { useRef, useState } from 'react';
import { ArrowLeft, Code2, Download, Github, Shield, Star, Trophy, Upload } from 'lucide-react';
import { useGameStore } from '../gameplay/useGameStore';
import { ACHIEVEMENTS, CAREER_EVENTS } from '../progression/catalog';
import { TRACK_CATALOG } from '../tracks/trackCatalog';
import { exportSaveJson } from '../storage/saveManager';
import { formatCredits, formatTimeMs } from '../utils/format';
import type { DrivingPreset, GraphicsPreset, ColorGradingProfile, DevDebugView, HudTheme, KeyBindings, MotionBlurQuality, QualityTier } from '../types/game';
import { detectHardwareProfile } from '../utils/hardwareOptimizer';

const ScreenShell: React.FC<{ title: string; subtitle: string; onBack: () => void; children: React.ReactNode }> = ({
  title,
  subtitle,
  onBack,
  children,
}) => (
  <div
    style={{
      width: '100%',
      height: '100%',
      background: 'radial-gradient(circle at top right, #12203b 0%, #070a12 68%)',
      display: 'flex',
      flexDirection: 'column',
      padding: '20px 28px',
      overflow: 'hidden',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
      <button className="vx-btn" style={{ padding: '8px 14px' }} onClick={onBack}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ArrowLeft size={16} /> Back
        </span>
      </button>
      <div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800 }}>{title}</div>
        <div style={{ fontSize: 12, color: '#94a3b8' }}>{subtitle}</div>
      </div>
    </div>
    <div className="vx-scroll" style={{ flex: 1, paddingBottom: 24 }}>{children}</div>
  </div>
);

export const CareerScreen: React.FC = () => {
  const { save, setScreen, startQuickRace } = useGameStore();
  return (
    <ScreenShell title="CAREER MODE" subtitle="3 Chapters · 9 Events · Earn Credits, XP & Stars" onBack={() => setScreen('menu')}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
        {CAREER_EVENTS.map((ev) => {
          const stars = save.profile.careerStars[ev.id] ?? 0;
          const track = TRACK_CATALOG.find((t) => t.id === ev.trackId) ?? TRACK_CATALOG[0];
          return (
            <div key={ev.id} className="vx-panel" style={{ padding: 16, borderTop: `3px solid ${track.palette.accentColor}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8' }}>
                <span>CHAPTER {ev.chapter} · {ev.mode.toUpperCase()}</span>
                <span style={{ color: '#ffd740' }}>CLASS {ev.vehicleClass}</span>
              </div>
              <div style={{ fontFamily: 'var(--font-hud)', fontSize: 18, fontWeight: 700, marginTop: 4 }}>{ev.title}</div>
              <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>{track.name} · {ev.targetText}</div>
              <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                {[0, 1, 2].map((i) => (
                  <Star key={i} size={16} color={i < stars ? '#ffd740' : '#475569'} fill={i < stars ? '#ffd740' : 'none'} />
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                <span style={{ fontSize: 12, color: '#ffe082' }}>
                  +{formatCredits(ev.rewardCredits)} CR · {ev.rewardXp} XP
                </span>
                <button
                  className="vx-btn vx-btn-primary"
                  style={{ padding: '6px 14px', fontSize: 12 }}
                  onClick={() => startQuickRace({ mode: ev.mode, trackId: ev.trackId, lapsOverride: ev.laps, careerEventId: ev.id })}
                >
                  <span>Race</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ScreenShell>
  );
};

export const EventsScreen: React.FC = () => {
  const { setScreen, startQuickRace } = useGameStore();
  const featured = [
    { title: 'Midnight Shockwave Cup', desc: 'Hypercar sprint through wet Tokyo neon expressways.', mode: 'quick' as const, trackId: 'tokyo-neon', reward: '18,000 CR' },
    { title: 'Alpine Drift Masters', desc: 'Beat 700m drift target across misty mountain switchbacks.', mode: 'drift' as const, trackId: 'himalayan-drift', reward: '15,000 CR' },
    { title: 'World Series Championship', desc: '3-race points series across Himalaya, Tokyo & GP Arena.', mode: 'championship' as const, trackId: 'himalayan-drift', reward: '45,000 CR' },
    { title: 'Marina Checkpoint Blitz', desc: 'Outrun the thunderstorm clock in Singapore Midnight.', mode: 'checkpoint' as const, trackId: 'singapore-midnight', reward: '14,000 CR' },
  ];
  return (
    <ScreenShell title="LIVE EVENTS" subtitle="Featured single-player challenges & championship cups" onBack={() => setScreen('menu')}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
        {featured.map((e) => (
          <div key={e.title} className="vx-panel" style={{ padding: 20, borderLeft: '4px solid #ff2e93' }}>
            <div style={{ fontSize: 11, color: '#ff2e93', fontWeight: 700 }}>{e.mode.toUpperCase()}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800, marginTop: 4 }}>{e.title}</div>
            <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 6 }}>{e.desc}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
              <span style={{ color: '#ffd740', fontSize: 13, fontWeight: 700 }}>Pool: {e.reward}</span>
              <button
                className="vx-btn vx-btn-primary"
                style={{ padding: '8px 18px', fontSize: 12 }}
                onClick={() =>
                  startQuickRace({
                    mode: e.mode, trackId: e.trackId,
                    championship: e.mode === 'championship' ? { tracks: ['himalayan-drift', 'tokyo-neon', 'grand-prix-arena'], currentIndex: 0, points: {} } : undefined,
                  })
                }
              >
                <span>Enter Event</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </ScreenShell>
  );
};

export const LeaderboardsScreen: React.FC = () => {
  const { save, setScreen } = useGameStore();
  return (
    <ScreenShell title="LOCAL LEADERBOARDS" subtitle="Verified IndexedDB records (no paid global backend required)" onBack={() => setScreen('menu')}>
      <div className="vx-panel" style={{ padding: 16 }}>
        {save.leaderboards.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: '#94a3b8' }}>Finish a race to record your first verified lap time!</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#00e5ff', borderBottom: '1px solid rgba(255,255,255,0.14)' }}>
                <th style={{ padding: 8 }}>#</th><th>Driver</th><th>Track</th><th>Vehicle</th><th>Best Lap</th><th>Drift</th><th>Scope</th>
              </tr>
            </thead>
            <tbody>
              {save.leaderboards.map((row, idx) => (
                <tr key={row.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <td style={{ padding: 8, color: idx === 0 ? '#ffd740' : '#fff', fontWeight: 700 }}>{idx + 1}</td>
                  <td>{row.driverName}</td><td>{row.trackName}</td><td>{row.vehicleName}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTimeMs(row.lapTimeMs)}</td>
                  <td>{row.driftMeters} m</td><td><span style={{ fontSize: 10, color: '#94a3b8' }}>LOCAL</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </ScreenShell>
  );
};

export const AchievementsScreen: React.FC = () => {
  const { save, setScreen } = useGameStore();
  return (
    <ScreenShell title="ACHIEVEMENTS" subtitle={`${save.achievements.length} of ${ACHIEVEMENTS.length} Unlocked`} onBack={() => setScreen('menu')}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
        {ACHIEVEMENTS.map((a) => {
          const done = save.achievements.includes(a.id);
          return (
            <div key={a.id} className="vx-panel" style={{ padding: 16, opacity: done ? 1 : 0.62, borderLeft: `4px solid ${done ? '#00e676' : '#475569'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Trophy size={18} color={done ? '#ffd740' : '#64748b'} />
                <span style={{ fontSize: 11, color: done ? '#00e676' : '#94a3b8' }}>{done ? 'UNLOCKED' : 'LOCKED'}</span>
              </div>
              <div style={{ fontFamily: 'var(--font-hud)', fontSize: 17, fontWeight: 700, marginTop: 6 }}>{a.title}</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{a.description}</div>
              <div style={{ fontSize: 11, color: '#ffe082', marginTop: 8 }}>Reward: {formatCredits(a.rewardCredits)} CR</div>
            </div>
          );
        })}
      </div>
    </ScreenShell>
  );
};

export const SettingsScreen: React.FC = () => {
  const { save, setScreen, updateSettings, applyGraphicsPreset, importSave, resetSave } = useGameStore();
  const [rebinding, setRebinding] = useState<keyof KeyBindings | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { graphics, controls, audio } = save.settings;

  const handleKeyCapture = (key: keyof KeyBindings) => {
    setRebinding(key);
    const listener = (e: KeyboardEvent) => {
      e.preventDefault();
      updateSettings({ controls: { ...controls, keyBindings: { ...controls.keyBindings, [key]: e.code } } });
      setRebinding(null);
      window.removeEventListener('keydown', listener);
    };
    window.addEventListener('keydown', listener);
  };

  const handleExport = () => {
    const blob = new Blob([exportSaveJson(save)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'velocityx-save.json'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ScreenShell title="SETTINGS & ACCESSIBILITY" subtitle="Graphics presets, controls, audio, accessibility & save backup" onBack={() => setScreen('menu')}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="vx-panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ color: '#00e5ff', fontFamily: 'var(--font-hud)', fontSize: 13 }}>GRAPHICS PRESET</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['POTATO', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as GraphicsPreset[]).map((p) => (
              <button key={p} className={`vx-btn ${graphics.preset === p ? 'vx-btn-primary' : ''}`} style={{ flex: 1, padding: '8px 6px', fontSize: 12 }} onClick={() => applyGraphicsPreset(p)}>
                <span>{p}</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><span style={{ fontSize: 11, color: '#94a3b8' }}>POTATO/LOW target Intel i5 11th gen / integrated graphics / 8 GB RAM. ULTRA attempts WebGPU.</span><button className='vx-btn' style={{ padding: '4px 10px', fontSize: 10, whiteSpace: 'nowrap' }} onClick={() => { const hw = detectHardwareProfile(); applyGraphicsPreset(hw.recommendedPreset); }}><span>Auto Detect</span></button></div>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Resolution Scale ({Math.round(graphics.resolutionScale * 100)}%)</span>
            <input type="range" min={0.5} max={1.25} step={0.05} value={graphics.resolutionScale} onChange={(e) => updateSettings({ graphics: { ...graphics, resolutionScale: Number(e.target.value) } })} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Opponents ({graphics.opponentCount})</span>
            <input type="range" min={3} max={7} step={1} value={graphics.opponentCount} onChange={(e) => updateSettings({ graphics: { ...graphics, opponentCount: Number(e.target.value) } })} />
          </label>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
            <span>HUD Theme</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['sport', 'street', 'minimal'] as HudTheme[]).map((ht) => (
                <button key={ht} className={`vx-btn ${(graphics.hudTheme ?? 'sport') === ht ? 'vx-btn-primary' : ''}`} style={{ padding: '3px 9px', fontSize: 10 }} onClick={() => updateSettings({ graphics: { ...graphics, hudTheme: ht } })}><span>{ht}</span></button>
              ))}
            </div>
          </div>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>3D Racing Line</span>
            <input type="checkbox" checked={graphics.showRacingLine !== false} onChange={(e) => updateSettings({ graphics: { ...graphics, showRacingLine: e.target.checked } })} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Camera Shake</span>
            <input type="checkbox" checked={graphics.cameraShake} onChange={(e) => updateSettings({ graphics: { ...graphics, cameraShake: e.target.checked } })} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Reduced Motion</span>
            <input type="checkbox" checked={graphics.reducedMotion} onChange={(e) => updateSettings({ graphics: { ...graphics, reducedMotion: e.target.checked } })} />
          </label>
          <div style={{ color: '#00e5ff', fontFamily: 'var(--font-hud)', fontSize: 12, marginTop: 4 }}>PHOTOREALISTIC ENGINE (V6)</div>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span>Colour Grading</span>
            <select value={graphics.colorGradingProfile ?? 'auto'} onChange={(e) => updateSettings({ graphics: { ...graphics, colorGradingProfile: e.target.value as ColorGradingProfile } })} style={{ background: '#0c1220', border: '1px solid #334155', padding: '3px 6px', fontSize: 11 }}>
              <option value="auto">Auto</option><option value="studio">Studio</option><option value="neon">Neon Heights</option><option value="alpine">Alpine Storm</option><option value="sunset">Sunset</option>
            </select>
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span>Motion Blur</span>
            <select value={graphics.motionBlurQuality ?? 'medium'} onChange={(e) => updateSettings({ graphics: { ...graphics, motionBlurQuality: e.target.value as MotionBlurQuality } })} style={{ background: '#0c1220', border: '1px solid #334155', padding: '3px 6px', fontSize: 11 }}>
              <option value="off">Off</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
            </select>
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span>Ambient Occlusion</span>
            <select value={graphics.ambientOcclusion ?? 'medium'} onChange={(e) => updateSettings({ graphics: { ...graphics, ambientOcclusion: e.target.value as QualityTier } })} style={{ background: '#0c1220', border: '1px solid #334155', padding: '3px 6px', fontSize: 11 }}>
              <option value="off">Off</option><option value="low">Baked</option><option value="medium">Contact</option><option value="high">SSAO2 High</option><option value="ultra">SSAO2 Ultra</option>
            </select>
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span>Volumetric Light</span>
            <select value={graphics.volumetricLighting ?? 'medium'} onChange={(e) => updateSettings({ graphics: { ...graphics, volumetricLighting: e.target.value as QualityTier } })} style={{ background: '#0c1220', border: '1px solid #334155', padding: '3px 6px', fontSize: 11 }}>
              <option value="off">Off</option><option value="low">Fog Only</option><option value="medium">Cones</option><option value="high">High</option><option value="ultra">Ultra</option>
            </select>
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span>Debug View (F3)</span>
            <select value={graphics.devDebugView ?? 'final'} onChange={(e) => updateSettings({ graphics: { ...graphics, devDebugView: e.target.value as DevDebugView } })} style={{ background: '#0c1220', border: '1px solid #334155', padding: '3px 6px', fontSize: 11 }}>
              <option value="final">Final</option><option value="albedo">Albedo</option><option value="normal">Normal</option><option value="roughness">Roughness</option><option value="metallic">Metallic</option><option value="ao">AO</option><option value="wetness">Wetness</option><option value="depth">Depth</option>
            </select>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 11 }}>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={graphics.proceduralNoise !== false} onChange={(e) => updateSettings({ graphics: { ...graphics, proceduralNoise: e.target.checked } })} /><span>Proc. Noise</span></label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={graphics.subsurfaceScattering !== false} onChange={(e) => updateSettings({ graphics: { ...graphics, subsurfaceScattering: e.target.checked } })} /><span>Subsurface</span></label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={graphics.adaptiveResolution} onChange={(e) => updateSettings({ graphics: { ...graphics, adaptiveResolution: e.target.checked } })} /><span>Adaptive Res</span></label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={Boolean(graphics.showDevDiagnostics)} onChange={(e) => updateSettings({ graphics: { ...graphics, showDevDiagnostics: e.target.checked } })} /><span>Dev HUD</span></label>
          </div>
          <div style={{ color: '#00e5ff', fontFamily: 'var(--font-hud)', fontSize: 13, marginTop: 6 }}>AUDIO</div>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Master Volume ({Math.round(audio.masterVolume * 100)}%)</span>
            <input type="range" min={0} max={1} step={0.05} value={audio.masterVolume} onChange={(e) => updateSettings({ audio: { ...audio, masterVolume: Number(e.target.value) } })} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Mute All</span>
            <input type="checkbox" checked={audio.muted} onChange={(e) => updateSettings({ audio: { ...audio, muted: e.target.checked } })} />
          </label>
        </div>

        <div className="vx-panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ color: '#ff2e93', fontFamily: 'var(--font-hud)', fontSize: 13 }}>DRIVER & CONTROLS</div>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
            <span>Driver Name</span>
            <input value={save.settings.driverName} maxLength={24} onChange={(e) => updateSettings({ driverName: e.target.value })} style={{ background: '#0c1220', border: '1px solid #334155', padding: '4px 8px', width: 150 }} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ fontSize: 12 }}>Preset</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['arcade', 'sport', 'simulation'] as DrivingPreset[]).map((dp) => (
                <button key={dp} className={`vx-btn ${(controls.drivingAssists?.preset ?? 'sport') === dp ? 'vx-btn-primary' : ''}`} style={{ padding: '3px 8px', fontSize: 10 }} onClick={() => updateSettings({ controls: { ...controls, drivingAssists: { ...controls.drivingAssists, preset: dp, abs: dp !== 'simulation', tractionControl: dp !== 'simulation', stabilityControl: dp === 'arcade' } } })}><span>{dp}</span></button>
              ))}
            </div>
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Manual Transmission (E / F)</span>
            <input type="checkbox" checked={controls.manualTransmission} onChange={(e) => updateSettings({ controls: { ...controls, manualTransmission: e.target.checked } })} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Auto Accelerate (Mobile)</span>
            <input type="checkbox" checked={controls.autoAccelerate} onChange={(e) => updateSettings({ controls: { ...controls, autoAccelerate: e.target.checked } })} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>Touch Controls</span>
            <select value={controls.showTouchControls} onChange={(e) => updateSettings({ controls: { ...controls, showTouchControls: e.target.value as any } })} style={{ background: '#0c1220', border: '1px solid #334155', padding: '4px 8px' }}>
              <option value="auto">Auto</option><option value="always">Always Show</option><option value="never">Hidden</option>
            </select>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 4 }}>
            {(['accelerate', 'brake', 'left', 'right', 'drift', 'nitro', 'camera', 'touchdrive'] as (keyof KeyBindings)[]).map((k) => (
              <button key={k} onClick={() => handleKeyCapture(k)} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', background: rebinding === k ? 'rgba(0,229,255,0.28)' : 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', fontSize: 11 }}>
                <span style={{ textTransform: 'uppercase', color: '#94a3b8' }}>{k}</span>
                <strong>{rebinding === k ? 'KEY...' : controls.keyBindings[k]}</strong>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button className="vx-btn" style={{ flex: 1, fontSize: 11 }} onClick={handleExport}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Download size={14} /> Export</span></button>
            <button className="vx-btn" style={{ flex: 1, fontSize: 11 }} onClick={() => fileRef.current?.click()}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Upload size={14} /> Import</span></button>
            <input ref={fileRef} type="file" accept=".json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) importSave(await f.text()); }} />
            <button className="vx-btn vx-btn-danger" style={{ fontSize: 11 }} onClick={() => resetSave()}><span>Reset</span></button>
          </div>
        </div>
      </div>
    </ScreenShell>
  );
};

export const CreditsScreen: React.FC = () => {
  const { setScreen } = useGameStore();
  return (
    <ScreenShell title="DEVELOPER & CREDITS" subtitle="VelocityX — Open-Source Street Racing Project" onBack={() => setScreen('menu')}>
      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 18 }}>
        <div className="vx-panel" style={{ padding: 24, borderTop: '4px solid #00e5ff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 62, height: 62, borderRadius: '50%', background: 'linear-gradient(135deg, #00e5ff, #ff2e93)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 900, color: '#070a12' }}>AB</div>
            <div>
              <div style={{ fontSize: 11, color: '#00e5ff', letterSpacing: '0.2em', fontWeight: 700 }}>LEAD DEVELOPER & CREATOR</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 900 }}>Ayush Bhushan</div>
              <div style={{ fontSize: 13, color: '#94a3b8' }}>B.Tech CSE (AI & ML) · GitHub: <strong style={{ color: '#fff' }}>Codewizard1312</strong></div>
            </div>
          </div>
          <p style={{ marginTop: 16, fontSize: 14, lineHeight: 1.6, color: '#cbd5e1' }}>
            VelocityX is an original, open-source 3D browser street racing game engineered from scratch
            with Babylon.js (WebGPU with WebGL 2 fallback), React, TypeScript, Vite, Zustand, IndexedDB,
            and procedural Web Audio synthesis. Zero paid APIs, zero ripped assets, zero hidden tracking.
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            <a href="https://github.com/Codewizard1312/VelocityX" target="_blank" rel="noreferrer" className="vx-btn vx-btn-primary" style={{ textDecoration: 'none' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Github size={16} /> GitHub Repository</span>
            </a>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="vx-panel" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ffd740', fontFamily: 'var(--font-hud)', fontSize: 13 }}><Code2 size={16} /> TECHNOLOGY STACK</div>
            <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 8, lineHeight: 1.7 }}>
              Babylon.js 7 (WebGPU / WebGL2) · React 19 · TypeScript · Vite 6 · Zustand · IndexedDB (idb) · Web Audio API · Vitest · ESLint · Prettier · Vercel Free Tier
            </div>
          </div>
          <div className="vx-panel" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#00e676', fontFamily: 'var(--font-hud)', fontSize: 13 }}><Shield size={16} /> AI / ML & ASSET TRANSPARENCY</div>
            <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 6, lineHeight: 1.55 }}>
              Opponents use rule-based spline look-ahead, corner curvature braking, overtaking, and nitro logic, alongside an optional offline-trained OpenAI-ES neural policy (ml/train_policy.py).
              Player skill estimation and driving-style classification run via deterministic statistical telemetry
              analysis in the browser. All 3D vehicles, environments, textures, and audio are procedurally
              generated original works under the MIT license.
            </p>
          </div>
        </div>
      </div>
    </ScreenShell>
  );
};
