import React from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { useGameStore } from '../gameplay/useGameStore';
import { GAME_MODES } from '../progression/catalog';
import { TRACK_CATALOG } from '../tracks/trackCatalog';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import type { TimeOfDay, WeatherType } from '../types/game';

const WEATHERS: (WeatherType | 'track')[] = ['track', 'clear', 'cloudy', 'rain', 'fog', 'snow', 'dust', 'thunderstorm'];
const TIMES: (TimeOfDay | 'track')[] = ['track', 'sunrise', 'day', 'sunset', 'night'];

export const RaceSetupScreen: React.FC = () => {
  const {
    save,
    raceSetup,
    setScreen,
    setRaceSetup,
    selectTrack,
    updateSettings,
    startQuickRace,
  } = useGameStore();

  const vehicle = getVehicleById(save.selectedVehicleId);
  const selectedTrack = TRACK_CATALOG.find((t) => t.id === raceSetup.trackId) ?? TRACK_CATALOG[0];

  const handleLaunch = () => {
    if (raceSetup.mode === 'championship') {
      startQuickRace({
        mode: 'championship',
        trackId: TRACK_CATALOG[0].id,
        vehicleId: vehicle.id,
        championship: {
          tracks: [TRACK_CATALOG[0].id, TRACK_CATALOG[1].id, TRACK_CATALOG[5].id],
          currentIndex: 0,
          points: {},
        },
      });
    } else {
      startQuickRace({
        mode: raceSetup.mode,
        trackId: selectedTrack.id,
        vehicleId: vehicle.id,
      });
    }
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'radial-gradient(circle at top right, #112240 0%, #070a12 65%)',
        display: 'flex',
        flexDirection: 'column',
        padding: '20px 28px',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button className="vx-btn" style={{ padding: '8px 14px' }} onClick={() => setScreen('menu')}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ArrowLeft size={16} /> Back
            </span>
          </button>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800 }}>
              RACE CONFIGURATION
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Vehicle: <strong style={{ color: '#00e5ff' }}>{vehicle.name}</strong>
            </div>
          </div>
        </div>
        <button className="vx-btn vx-btn-primary" style={{ padding: '14px 32px', fontSize: 16 }} onClick={handleLaunch}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Play size={18} fill="currentColor" /> START RACE
          </span>
        </button>
      </div>

      {/* Main Scroll Grid */}
      <div className="vx-scroll" style={{ flex: 1, display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 18, paddingBottom: 20 }}>
        {/* Tracks */}
        <div className="vx-panel" style={{ padding: 16 }}>
          <div style={{ fontFamily: 'var(--font-hud)', fontSize: 13, letterSpacing: '0.16em', color: '#00e5ff', marginBottom: 10 }}>
            SELECT CIRCUIT (6)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {TRACK_CATALOG.map((t) => {
              const active = t.id === selectedTrack.id;
              return (
                <button
                  key={t.id}
                  onClick={() => selectTrack(t.id)}
                  style={{
                    padding: 12,
                    textAlign: 'left',
                    background: active
                      ? 'linear-gradient(135deg, rgba(0,229,255,0.22), rgba(15,24,42,0.9))'
                      : 'rgba(255,255,255,0.04)',
                    border: active ? '1px solid #00e5ff' : '1px solid rgba(255,255,255,0.1)',
                    borderTop: `3px solid ${t.palette.accentColor}`,
                  }}
                >
                  <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.1em' }}>
                    {t.location.toUpperCase()}
                  </div>
                  <div style={{ fontFamily: 'var(--font-hud)', fontWeight: 700, fontSize: 15, marginTop: 2 }}>
                    {t.name}
                  </div>
                  <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 4 }}>{t.description}</div>
                  <div style={{ fontSize: 10, color: '#ffd740', marginTop: 6 }}>
                    {t.laps} Laps · {t.defaultWeather} · {t.defaultTimeOfDay}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Modes + Conditions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="vx-panel" style={{ padding: 16 }}>
            <div style={{ fontFamily: 'var(--font-hud)', fontSize: 13, letterSpacing: '0.16em', color: '#ff2e93', marginBottom: 10 }}>
              GAME MODE (9)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {GAME_MODES.map((m) => {
                const active = raceSetup.mode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => setRaceSetup({ mode: m.id })}
                    style={{
                      padding: 10,
                      textAlign: 'left',
                      background: active ? 'rgba(255, 46, 147, 0.22)' : 'rgba(255,255,255,0.04)',
                      border: active ? `1px solid ${m.accent}` : '1px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    <div style={{ fontSize: 9, color: m.accent, fontWeight: 800 }}>{m.badge}</div>
                    <div style={{ fontFamily: 'var(--font-hud)', fontWeight: 700, fontSize: 12, marginTop: 2 }}>
                      {m.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="vx-panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>DIFFICULTY</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(['easy', 'normal', 'hard', 'adaptive'] as const).map((d) => (
                  <button
                    key={d}
                    className={`vx-btn ${save.settings.difficulty === d ? 'vx-btn-primary' : ''}`}
                    style={{ flex: 1, padding: '6px 8px', fontSize: 11 }}
                    onClick={() => updateSettings({ difficulty: d })}
                  >
                    <span>{d}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>WEATHER</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {WEATHERS.map((w) => (
                  <button
                    key={w}
                    className={`vx-btn ${save.settings.preferredWeather === w ? 'vx-btn-primary' : ''}`}
                    style={{ padding: '4px 9px', fontSize: 10 }}
                    onClick={() => updateSettings({ preferredWeather: w })}
                  >
                    <span>{w}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>TIME OF DAY</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {TIMES.map((tod) => (
                  <button
                    key={tod}
                    className={`vx-btn ${save.settings.preferredTimeOfDay === tod ? 'vx-btn-primary' : ''}`}
                    style={{ padding: '4px 10px', fontSize: 10 }}
                    onClick={() => updateSettings({ preferredTimeOfDay: tod })}
                  >
                    <span>{tod}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
