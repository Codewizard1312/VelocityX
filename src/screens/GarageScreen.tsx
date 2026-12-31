import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Coins, Lock, Palette, Wrench } from 'lucide-react';
import { useGameStore } from '../gameplay/useGameStore';
import {
  CLASS_COLORS,
  getUpgradedStats,
  getVehicleById,
  ALL_VEHICLES, FEATURED_VEHICLES,
  VEHICLE_CLASSES,
} from '../vehicles/vehicleCatalog';
import { ShowroomController, type ShowroomCameraPreset } from '../engine/showroomController';
import type { DecalStyle, PaintFinish, VehicleClass, VehicleUpgradeLevels, WheelStyle } from '../types/game';
import { formatCredits, upgradeCost } from '../utils/format';

const PAINT_SWATCHES = [
  '#1458e6', '#00b8d4', '#e53935', '#ff6d00', '#ffd600',
  '#00e676', '#6200ea', '#ec407a', '#f5f5f5', '#212630',
];
const WHEEL_STYLES: WheelStyle[] = ['aero', 'multi-spoke', 'turbine', 'carbon-blade', 'gold-mesh'];
const DECALS: DecalStyle[] = ['none', 'racing-stripe', 'cyber-lines', 'apex-chevron', 'velocity-pro'];

export const GarageScreen: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<ShowroomController | null>(null);
  const {
    save,
    setScreen,
    selectVehicle,
    buyVehicle,
    upgradeVehicle,
    customizeVehicle,
  } = useGameStore();

  const [classFilter, setClassFilter] = useState<'FEATURED' | 'ALL' | VehicleClass>('FEATURED');
  const [inspectId, setInspectId] = useState(save.selectedVehicleId);
  const [tab, setTab] = useState<'stats' | 'paint' | 'upgrade'>('stats');

  const spec = getVehicleById(inspectId);
  const owned = save.vehicles[spec.id];
  const stats = getUpgradedStats(spec, owned.upgrades);

  const initRef = useRef({ spec, custom: owned.customization, graphics: save.settings.graphics });
  initRef.current = { spec, custom: owned.customization, graphics: save.settings.graphics };
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = new ShowroomController();
    ctrlRef.current = ctrl;
    ctrl.init(canvas, initRef.current.spec, initRef.current.custom, initRef.current.graphics, true);
    return () => {
      ctrl.dispose();
      ctrlRef.current = null;
    };
  }, []);

  useEffect(() => {
    ctrlRef.current?.setVehicle(initRef.current.spec, initRef.current.custom);
  }, [spec.id, owned.customization.wheelStyle, owned.customization.decalStyle]);

  useEffect(() => {
    ctrlRef.current?.updateCustomization(owned.customization);
  }, [owned.customization]);

  const filtered =
    classFilter === 'FEATURED'
      ? FEATURED_VEHICLES
      : classFilter === 'ALL'
        ? ALL_VEHICLES
        : ALL_VEHICLES.filter((v) => v.vehicleClass === classFilter);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#070a12', overflow: 'hidden' }}>
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

      {/* Top Bar */}
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 24px',
          background: 'linear-gradient(180deg, rgba(6,9,18,0.88), transparent)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button className="vx-btn" style={{ padding: '8px 14px' }} onClick={() => setScreen('menu')}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ArrowLeft size={16} /> Back
            </span>
          </button>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800 }}>
              SHOWROOM GARAGE
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              {([['front34','3/4 Front'],['rear34','Rear'],['side','Side'],['wheel','Wheel & Brake']] as [ShowroomCameraPreset,string][]).map(([k,lbl]) => (
                <button key={k} className="vx-btn" style={{ padding: '2px 8px', fontSize: 10 }} onClick={() => ctrlRef.current?.setCameraPreset(k)}><span>{lbl}</span></button>
              ))}
            </div>
          </div>
        </div>

        <div
          className="vx-panel"
          style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 8, borderLeft: '3px solid #ffd740' }}
        >
          <Coins size={16} color="#ffd740" />
          <span style={{ fontFamily: 'var(--font-hud)', fontWeight: 700, color: '#ffe082' }}>
            {formatCredits(save.profile.credits)} CR
          </span>
        </div>
      </div>

      {/* Right Panel: Vehicle Stats / Paint / Upgrades */}
      <div
        className="vx-panel vx-scroll"
        style={{
          position: 'absolute',
          top: 78,
          right: 22,
          bottom: 116,
          width: 'min(340px, 42vw)',
          zIndex: 5,
          padding: 18,
          borderTop: `3px solid ${CLASS_COLORS[spec.vehicleClass]}`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              padding: '2px 8px',
              background: CLASS_COLORS[spec.vehicleClass],
              color: '#070a12',
              fontSize: 11,
              fontWeight: 800,
            }}
          >
            CLASS {spec.vehicleClass} · {spec.drivetrain}
          </span>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>{spec.brand}</span>
        </div>

        <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800, marginTop: 6 }}>
          {spec.name}
        </div>
        <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{spec.tagline}</p>

        {/* Sub-tabs */}
        <div style={{ display: 'flex', gap: 6, marginTop: 14 }}>
          {[
            { id: 'stats' as const, label: 'Specs', icon: Coins },
            { id: 'paint' as const, label: 'Visual', icon: Palette },
            { id: 'upgrade' as const, label: 'Tune', icon: Wrench },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`vx-btn ${tab === t.id ? 'vx-btn-primary' : ''}`}
              style={{ flex: 1, padding: '6px 8px', fontSize: 11 }}
            >
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {tab === 'stats' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
            {[
              { label: 'Top Speed', val: `${stats.topSpeedKmh} KM/H`, pct: (stats.topSpeedKmh / 480) * 100 },
              { label: 'Acceleration', val: String(stats.acceleration), pct: stats.acceleration },
              { label: 'Handling', val: String(stats.handling), pct: stats.handling },
              { label: 'Braking', val: String(stats.braking), pct: stats.braking },
              { label: 'Grip', val: String(stats.grip), pct: stats.grip },
              { label: 'Nitro Capacity', val: String(stats.nitroCapacity), pct: stats.nitroCapacity },
            ].map((row) => (
              <div key={row.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: '#cbd5e1' }}>{row.label}</span>
                  <span style={{ fontWeight: 700, color: '#00e5ff' }}>{row.val}</span>
                </div>
                <div style={{ height: 5, background: 'rgba(255,255,255,0.1)', marginTop: 3 }}>
                  <div
                    style={{
                      width: `${Math.min(100, row.pct)}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #00e5ff, #ff2e93)',
                    }}
                  />
                </div>
              </div>
            ))}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8, fontSize: 12, color: '#94a3b8' }}>
              <div>Mass: <strong style={{ color: '#fff' }}>{stats.massKg} kg</strong></div>
              <div>Torque: <strong style={{ color: '#fff' }}>{stats.maxTorqueNm} Nm</strong></div>
              <div>Gears: <strong style={{ color: '#fff' }}>{stats.gearRatios.length}-spd</strong></div>
              <div>Downforce: <strong style={{ color: '#fff' }}>{stats.downforce.toFixed(2)}</strong></div>
            </div>
          </div>
        )}

        {tab === 'paint' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>BODY PAINT</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {PAINT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => customizeVehicle(spec.id, { paintColor: hex })}
                    style={{
                      width: 28,
                      height: 28,
                      background: hex,
                      border:
                        owned.customization.paintColor === hex
                          ? '2px solid #fff'
                          : '1px solid rgba(255,255,255,0.2)',
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>PAINT FINISH</div>
              <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                {(['metallic', 'matte', 'pearlescent'] as PaintFinish[]).map((fin) => (
                  <button key={fin} className={`vx-btn ${(owned.customization.finish ?? 'metallic') === fin ? 'vx-btn-primary' : ''}`} style={{ flex: 1, padding: '4px 6px', fontSize: 10 }} onClick={() => customizeVehicle(spec.id, { finish: fin, metallic: fin === 'matte' ? 0.15 : fin === 'pearlescent' ? 0.96 : 0.88, clearcoat: fin === 'matte' ? 0.08 : 1.0 })}><span>{fin}</span></button>
                ))}
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>ACCENT & CALIPERS</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {PAINT_SWATCHES.slice(0, 8).map((hex) => (
                  <button
                    key={hex}
                    onClick={() => customizeVehicle(spec.id, { accentColor: hex, caliperColor: hex })}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: hex,
                      border:
                        owned.customization.accentColor === hex
                          ? '2px solid #fff'
                          : '1px solid rgba(255,255,255,0.2)',
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>WHEELS</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {WHEEL_STYLES.map((ws) => (
                  <button
                    key={ws}
                    className={`vx-btn ${owned.customization.wheelStyle === ws ? 'vx-btn-primary' : ''}`}
                    style={{ padding: '4px 9px', fontSize: 10 }}
                    onClick={() => customizeVehicle(spec.id, { wheelStyle: ws })}
                  >
                    <span>{ws}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>DECALS</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {DECALS.map((d) => (
                  <button
                    key={d}
                    className={`vx-btn ${owned.customization.decalStyle === d ? 'vx-btn-primary' : ''}`}
                    style={{ padding: '4px 9px', fontSize: 10 }}
                    onClick={() => customizeVehicle(spec.id, { decalStyle: d })}
                  >
                    <span>{d}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'upgrade' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
            {(
              [
                ['topSpeed', 'Top Speed'],
                ['acceleration', 'Acceleration'],
                ['handling', 'Handling'],
                ['nitro', 'Nitro'],
                ['brakes', 'Brakes'],
              ] as [keyof VehicleUpgradeLevels, string][]
            ).map(([key, label]) => {
              const lv = owned.upgrades[key];
              const cost = upgradeCost(lv);
              return (
                <div
                  key={key}
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    padding: '8px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{label}</div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                      {[0, 1, 2, 3, 4].map((idx) => (
                        <div
                          key={idx}
                          style={{
                            width: 16,
                            height: 5,
                            background: idx < lv ? '#00e5ff' : 'rgba(255,255,255,0.14)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    className="vx-btn vx-btn-gold"
                    disabled={!owned.unlocked || lv >= 5}
                    style={{ padding: '5px 10px', fontSize: 11 }}
                    onClick={() => upgradeVehicle(spec.id, key)}
                  >
                    <span>{lv >= 5 ? 'MAX' : `${formatCredits(cost)}`}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Action Button */}
        <div style={{ marginTop: 18 }}>
          {owned.unlocked ? (
            <button
              className="vx-btn vx-btn-primary"
              style={{ width: '100%' }}
              onClick={() => {
                selectVehicle(spec.id);
                setScreen('race-setup');
              }}
            >
              <span>{save.selectedVehicleId === spec.id ? 'Selected · Race' : 'Select Vehicle'}</span>
            </button>
          ) : (
            <button
              className="vx-btn vx-btn-gold"
              style={{ width: '100%' }}
              onClick={() => buyVehicle(spec.id)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Lock size={14} /> Unlock · {formatCredits(spec.price)} CR
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Horizontal Car Selector */}
      <div
        className="vx-panel"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 5,
          padding: '10px 22px',
        }}
      >
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          {(['FEATURED', 'ALL', ...VEHICLE_CLASSES] as const).map((c) => (
            <button
              key={c}
              className={`vx-btn ${classFilter === c ? 'vx-btn-primary' : ''}`}
              style={{ padding: '4px 12px', fontSize: 11 }}
              onClick={() => setClassFilter(c)}
            >
              <span>{c === 'FEATURED' ? 'FEATURED (10)' : c === 'ALL' ? `ALL (${ALL_VEHICLES.length})` : `CLASS ${c}`}</span>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
          {filtered.map((v) => {
            const isOwned = save.vehicles[v.id]?.unlocked;
            const active = v.id === inspectId;
            return (
              <button
                key={v.id}
                onClick={() => setInspectId(v.id)}
                style={{
                  minWidth: 148,
                  padding: '8px 12px',
                  textAlign: 'left',
                  background: active ? 'rgba(0, 229, 255, 0.2)' : 'rgba(255,255,255,0.05)',
                  border: active ? '1px solid #00e5ff' : '1px solid rgba(255,255,255,0.12)',
                  borderTop: `3px solid ${CLASS_COLORS[v.vehicleClass]}`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8' }}>
                  <span>CLASS {v.vehicleClass}</span>
                  {!isOwned && <Lock size={11} color="#ffd740" />}
                </div>
                <div style={{ fontFamily: 'var(--font-hud)', fontWeight: 700, fontSize: 13 }}>
                  {v.name}
                </div>
                <div style={{ fontSize: 11, color: '#00e5ff' }}>
                  {v.stats.topSpeedKmh} KM/H
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
