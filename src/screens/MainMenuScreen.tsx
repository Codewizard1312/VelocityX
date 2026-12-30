import React, { useEffect, useRef } from 'react';
import {
  Award,
  Car,
  ChevronRight,
  Code2,
  Coins,
  Flag,
  Play,
  Settings,
  Trophy,
  Zap,
} from 'lucide-react';
import { useGameStore } from '../gameplay/useGameStore';
import { getVehicleById, CLASS_COLORS } from '../vehicles/vehicleCatalog';
import { getTrackById } from '../tracks/trackCatalog';
import { ShowroomController } from '../engine/showroomController';
import { formatCredits } from '../utils/format';

export const MainMenuScreen: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { save, setScreen, startQuickRace } = useGameStore();
  const vehicle = getVehicleById(save.selectedVehicleId);
  const track = getTrackById(save.selectedTrackId);
  const customization = save.vehicles[vehicle.id]?.customization ?? {
    paintColor: vehicle.defaultColor,
    accentColor: vehicle.accentColor,
    wheelStyle: 'carbon-blade' as const,
    wheelColor: '#1c2438',
    decalStyle: 'velocity-pro' as const,
    caliperColor: vehicle.accentColor,
    metallic: 0.88,
    clearcoat: 1.0,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = new ShowroomController();
    ctrl.init(canvas, vehicle, customization, save.settings.graphics, false);
    return () => ctrl.dispose();
  }, [vehicle.id]);

  const navItems = [
    { id: 'race-setup' as const, label: 'Play', icon: Flag, desc: 'Modes & Tracks' },
    { id: 'career' as const, label: 'Career', icon: Trophy, desc: '9 Events' },
    { id: 'garage' as const, label: 'Garage', icon: Car, desc: '15 Cars' },
    { id: 'events' as const, label: 'Events', icon: Zap, desc: 'Live Series' },
    { id: 'leaderboards' as const, label: 'Rankings', icon: Award, desc: 'Local Times' },
    { id: 'achievements' as const, label: 'Trophies', icon: Award, desc: `${save.achievements.length}/9` },
    { id: 'settings' as const, label: 'Settings', icon: Settings, desc: save.settings.graphics.preset },
    { id: 'credits' as const, label: 'Developer', icon: Code2, desc: 'Ayush Bhushan' },
  ];

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#070a12' }}>
      {/* Live 3D Showroom Background */}
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
      />

      {/* Cinematic Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(90deg, rgba(6,9,18,0.88) 0%, rgba(6,9,18,0.34) 48%, rgba(6,9,18,0.68) 100%), linear-gradient(180deg, rgba(6,9,18,0.72) 0%, transparent 25%, rgba(6,9,18,0.86) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Header */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 32px',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(28px, 3.8vw, 44px)',
              fontWeight: 900,
              fontStyle: 'italic',
              letterSpacing: '0.06em',
              background: 'linear-gradient(90deg, #ffffff 30%, #00e5ff 70%, #ff2e93 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            VELOCITY<span style={{ WebkitTextFillColor: '#ff1744' }}>X</span>
          </div>
          <div style={{ fontSize: 12, letterSpacing: '0.28em', color: '#94a3b8', marginTop: -2 }}>
            ULTIMATE STREET RACING
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            className="vx-panel"
            style={{
              padding: '8px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              transform: 'skewX(-10deg)',
              borderLeft: '3px solid #00e5ff',
            }}
          >
            <div style={{ transform: 'skewX(10deg)' }}>
              <div style={{ fontSize: 11, color: '#94a3b8', letterSpacing: '0.1em' }}>
                DRIVER · LV.{save.profile.level}
              </div>
              <div style={{ fontFamily: 'var(--font-hud)', fontWeight: 700, fontSize: 15 }}>
                {save.profile.driverName}
              </div>
            </div>
          </div>

          <div
            className="vx-panel"
            style={{
              padding: '8px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transform: 'skewX(-10deg)',
              borderLeft: '3px solid #ffd740',
            }}
          >
            <Coins size={18} color="#ffd740" style={{ transform: 'skewX(10deg)' }} />
            <span
              style={{
                transform: 'skewX(10deg)',
                fontFamily: 'var(--font-hud)',
                fontWeight: 700,
                fontSize: 16,
                color: '#ffe082',
              }}
            >
              {formatCredits(save.profile.credits)} CR
            </span>
          </div>
        </div>
      </div>

      {/* Center Content */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: 'calc(100% - 140px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 32px',
          gap: 24,
        }}
      >
        {/* Left Navigation Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 'min(340px, 46vw)' }}>
          <button
            className="vx-btn vx-btn-primary"
            style={{ padding: '16px 26px', fontSize: 19, justifyContent: 'space-between' }}
            onClick={() => startQuickRace({ mode: 'quick', trackId: track.id, vehicleId: vehicle.id })}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <Play size={22} fill="currentColor" /> RACE NOW
            </span>
            <ChevronRight size={22} />
          </button>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              marginTop: 6,
            }}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setScreen(item.id)}
                  className="vx-panel"
                  style={{
                    padding: '11px 14px',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                    borderLeft: '3px solid rgba(0, 229, 255, 0.55)',
                    transition: 'background 0.14s ease, border-color 0.14s ease, transform 0.14s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderLeftColor = '#ff2e93';
                    e.currentTarget.style.background = 'rgba(24, 34, 58, 0.92)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderLeftColor = 'rgba(0, 229, 255, 0.55)';
                    e.currentTarget.style.background = 'rgba(11, 16, 28, 0.86)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontFamily: 'var(--font-hud)', fontWeight: 700, fontSize: 14 }}>
                    <Icon size={15} color="#00e5ff" />
                    {item.label}
                  </div>
                  <div style={{ fontSize: 11, color: '#8fa0bb' }}>{item.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Selected Vehicle Card */}
        <div
          className="vx-panel"
          style={{
            width: 'min(300px, 38vw)',
            padding: 18,
            borderTop: `3px solid ${CLASS_COLORS[vehicle.vehicleClass]}`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, letterSpacing: '0.18em', color: '#94a3b8' }}>
              ACTIVE MACHINE
            </span>
            <span
              style={{
                padding: '2px 8px',
                background: CLASS_COLORS[vehicle.vehicleClass],
                color: '#070a12',
                fontWeight: 800,
                fontSize: 11,
              }}
            >
              CLASS {vehicle.vehicleClass}
            </span>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, marginTop: 4 }}>
            {vehicle.name}
          </div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
            Circuit: <strong style={{ color: '#e2e8f0' }}>{track.name}</strong>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 12 }}>
            {[
              { label: 'TOP SPEED', val: `${vehicle.stats.topSpeedKmh} KM/H`, pct: (vehicle.stats.topSpeedKmh / 480) * 100 },
              { label: 'ACCEL', val: String(vehicle.stats.acceleration), pct: vehicle.stats.acceleration },
              { label: 'HANDLING', val: String(vehicle.stats.handling), pct: vehicle.stats.handling },
              { label: 'NITRO', val: String(vehicle.stats.nitroCapacity), pct: vehicle.stats.nitroCapacity },
            ].map((s) => (
              <div key={s.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#cbd5e1' }}>
                  <span>{s.label}</span>
                  <span>{s.val}</span>
                </div>
                <div style={{ height: 4, background: 'rgba(255,255,255,0.12)', marginTop: 2 }}>
                  <div
                    style={{
                      width: `${Math.min(100, s.pct)}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #00e5ff, #ff2e93)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button
              className="vx-btn"
              style={{ flex: 1, padding: '8px 12px', fontSize: 12 }}
              onClick={() => setScreen('garage')}
            >
              <span>Customize</span>
            </button>
            <button
              className="vx-btn"
              style={{ flex: 1, padding: '8px 12px', fontSize: 12 }}
              onClick={() => setScreen('race-setup')}
            >
              <span>Change Track</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Footer with Developer Credit */}
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          left: 32,
          right: 32,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 12,
          color: '#94a3b8',
        }}
      >
        <div>
          AI Skill Index:{' '}
          <strong style={{ color: '#00e5ff' }}>{save.aiSkill.skillIndex}/100</strong> · Style:{' '}
          <strong style={{ color: '#f8fafc' }}>{save.aiSkill.drivingStyle}</strong>
        </div>
        <button
          onClick={() => setScreen('credits')}
          style={{ color: '#cbd5e1', letterSpacing: '0.06em', fontSize: 12 }}
        >
          Developed by <strong style={{ color: '#00e5ff' }}>Ayush Bhushan</strong> · Open Source MIT
        </button>
      </div>
    </div>
  );
};
