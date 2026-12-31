import React, { useEffect, useRef } from 'react';
import { ChevronRight, Coins, Play } from 'lucide-react';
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
    wheelColor: '#cfd6e0',
    decalStyle: 'velocity-pro' as const,
    caliperColor: '#ff1744',
    metallic: 0.92,
    clearcoat: 1.0,
  };

  const initRef = useRef({ vehicle, customization, graphics: save.settings.graphics });
  initRef.current = { vehicle, customization, graphics: save.settings.graphics };
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = new ShowroomController();
    const { vehicle: v, customization: c, graphics: g } = initRef.current;
    ctrl.init(canvas, v, c, g, false);
    return () => ctrl.dispose();
  }, [vehicle.id]);

  const navLinks = [
    { id: 'race-setup' as const, label: 'PLAY' },
    { id: 'career' as const, label: 'CAREER' },
    { id: 'garage' as const, label: 'GARAGE' },
    { id: 'events' as const, label: 'CHALLENGES' },
    { id: 'leaderboards' as const, label: 'LEADERBOARDS' },
    { id: 'achievements' as const, label: 'TROPHIES' },
    { id: 'settings' as const, label: 'SETTINGS' },
    { id: 'credits' as const, label: 'DEVELOPER' },
  ];

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#0e1118' }}>
      {/* FULL-SCREEN REAL-TIME 3D STUDIO SHOWROOM */}
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />

      {/* Ultra-light edge vignette only — keeps ~75% of the car completely unobstructed! */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(90deg, rgba(6,8,14,0.68) 0%, rgba(6,8,14,0) 32%, rgba(6,8,14,0) 80%, rgba(6,8,14,0.35) 100%), linear-gradient(180deg, rgba(6,8,14,0.58) 0%, rgba(6,8,14,0) 20%, rgba(6,8,14,0) 76%, rgba(6,8,14,0.78) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Minimal Top Bar */}
      <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 34px' }}>
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(26px, 3vw, 38px)', fontWeight: 900, fontStyle: 'italic', letterSpacing: '0.07em', color: '#f5f7fa' }}>
            VELOCITY<span style={{ color: '#00d9ff' }}>X</span>
          </div>
          <div style={{ fontSize: 10, letterSpacing: '0.32em', color: '#94a3b8' }}>ULTIMATE STREET RACING</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontFamily: 'var(--font-hud)' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.16em' }}>LV.{save.profile.level} · {save.achievements.length}/9 TROPHIES</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#f5f7fa' }}>{save.profile.driverName}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderBottom: '2px solid #ffe34d', background: 'rgba(10,14,22,0.55)', fontWeight: 700, fontSize: 15, color: '#ffe34d' }}>
            <Coins size={15} /> {formatCredits(save.profile.credits)} CR
          </div>
        </div>
      </div>

      {/* Sleek Compact Left Edge Text Navigation */}
      <nav style={{ position: 'absolute', top: '50%', left: 34, transform: 'translateY(-50%)', zIndex: 2, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {navLinks.map((item) => (
          <button
            key={item.id}
            onClick={() => setScreen(item.id)}
            style={{
              textAlign: 'left',
              padding: '6px 14px 6px 12px',
              borderLeft: item.id === 'race-setup' ? '3px solid #00d9ff' : '2px solid transparent',
              fontFamily: 'var(--font-hud)',
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: '0.16em',
              color: item.id === 'race-setup' ? '#ffffff' : 'rgba(226,232,240,0.82)',
              textShadow: '0 2px 10px rgba(0,0,0,0.85)',
              transition: 'color 0.15s, border-color 0.15s, transform 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#00d9ff';
              e.currentTarget.style.borderLeftColor = '#00d9ff';
              e.currentTarget.style.transform = 'translateX(5px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = item.id === 'race-setup' ? '#ffffff' : 'rgba(226,232,240,0.82)';
              e.currentTarget.style.borderLeftColor = item.id === 'race-setup' ? '#00d9ff' : 'transparent';
              e.currentTarget.style.transform = 'translateX(0)';
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Clean Bottom Strip: Car Info + Prominent START RACE CTA + Ayush Bhushan Credit */}
      <div style={{ position: 'absolute', bottom: 20, left: 34, right: 34, zIndex: 2, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ padding: '2px 8px', background: CLASS_COLORS[vehicle.vehicleClass], color: '#080b12', fontWeight: 800, fontSize: 11, letterSpacing: '0.08em' }}>
              CLASS {vehicle.vehicleClass}
            </span>
            <span style={{ fontSize: 12, color: '#cbd5e1', letterSpacing: '0.1em' }}>
              {vehicle.stats.topSpeedKmh} KM/H · {track.name.toUpperCase()}
            </span>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(22px, 2.8vw, 34px)', fontWeight: 900, letterSpacing: '0.04em', textShadow: '0 4px 18px rgba(0,0,0,0.85)' }}>
            {vehicle.name}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>
            Developed by <strong style={{ color: '#00d9ff' }}>Ayush Bhushan</strong> · Khronos CarConcept GLB &amp; Poly Haven CC0 HDRI
          </div>
        </div>

        <button
          className="vx-btn vx-btn-primary"
          style={{ padding: '14px 34px', fontSize: 17 }}
          onClick={() => startQuickRace({ mode: 'quick', trackId: track.id, vehicleId: vehicle.id })}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <Play size={18} fill="currentColor" /> START RACE <ChevronRight size={18} />
          </span>
        </button>
      </div>
    </div>
  );
};
