import React, { useEffect, useRef, useState } from 'react';
import type { HUDTelemetrySnapshot } from '../types/game';
import { useGameStore } from '../gameplay/useGameStore';
import { getTrackById } from '../tracks/trackCatalog';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import { RaceController } from '../engine/raceController';
import { RaceHUD } from '../components/RaceHUD';
import { TouchControls } from '../components/TouchControls';
import type { TrackSpline } from '../tracks/spline';

interface RaceViewProps {
  isReplay?: boolean;
}

export const RaceView: React.FC<RaceViewProps> = ({ isReplay = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<RaceController | null>(null);
  const { save, raceSetup, lastReplayResult, setScreen, recordRaceResult } = useGameStore();

  const [loadingPct, setLoadingPct] = useState(5);
  const [loadingLabel, setLoadingLabel] = useState('INITIALIZING ENGINE');
  const [loaded, setLoaded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<HUDTelemetrySnapshot | null>(null);
  const [spline, setSpline] = useState<TrackSpline | null>(null);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const [photoMode, setPhotoMode] = useState(false);
  const [photoAngle, setPhotoAngle] = useState(0.55);
  const [photoFov, setPhotoFov] = useState(0.9);
  const [hideHud, setHideHud] = useState(false);

  const track = getTrackById(isReplay && lastReplayResult ? lastReplayResult.trackId : raceSetup.trackId);
  const vehicle = getVehicleById(isReplay && lastReplayResult ? lastReplayResult.vehicleId : raceSetup.vehicleId);
  const owned = save.vehicles[vehicle.id];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = new RaceController();
    ctrlRef.current = ctrl;

    ctrl
      .init(
        canvas,
        {
          mode: raceSetup.mode,
          track,
          vehicle,
          customization: owned.customization,
          upgrades: owned.upgrades,
          settings: save.settings,
          adaptiveOffset: save.aiSkill.adaptiveDifficultyOffset,
          ghostRecording: save.ghosts[track.id] ?? null,
          careerEventId: raceSetup.careerEventId,
          lapsOverride: raceSetup.lapsOverride,
          replayMode:
            isReplay && lastReplayResult
              ? { samples: lastReplayResult.replaySamples }
              : undefined,
        },
        {
          onHudUpdate: (snap) => setHud(snap),
          onRaceFinish: (result) => {
            recordRaceResult(result);
          },
          onPauseToggle: (p) => setPaused(p),
          onProgress: (pct, label) => {
            setLoadingPct(pct);
            setLoadingLabel(label);
            if (pct >= 100) {
              setSpline(ctrl.getSpline());
              setLoaded(true);
            }
          },
        },
      )
      .catch((err) => {
        console.error('VelocityX init error:', err);
        setLoadingLabel('RENDERER INIT FAILED — CHECK WEBGL2 SUPPORT');
      });

    return () => {
      ctrl.dispose();
      ctrlRef.current = null;
    };
  }, []);

  const handleRestart = () => {
    setPaused(false);
    setScreen('menu');
    setTimeout(() => setScreen('racing'), 20);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#050810', overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />

      {/* Loading overlay */}
      {!loaded && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 40,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'radial-gradient(circle at center, #111a30 0%, #060912 100%)',
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 42,
              fontWeight: 900,
              fontStyle: 'italic',
              letterSpacing: '0.08em',
            }}
          >
            VELOCITY<span style={{ color: '#ff1744' }}>X</span>
          </div>
          <div style={{ marginTop: 10, color: '#00e5ff', letterSpacing: '0.2em', fontSize: 13 }}>
            {track.name.toUpperCase()} · {vehicle.name.toUpperCase()}
          </div>
          <div
            style={{
              width: 'min(420px, 80vw)',
              height: 10,
              background: 'rgba(255,255,255,0.1)',
              marginTop: 26,
              overflow: 'hidden',
              transform: 'skewX(-12deg)',
              border: '1px solid rgba(0, 229, 255, 0.5)',
            }}
          >
            <div
              style={{
                width: `${loadingPct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #00e5ff, #ff2e93)',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
          <div style={{ marginTop: 10, fontSize: 12, color: '#94a3b8', letterSpacing: '0.16em' }}>
            {loadingLabel} ({loadingPct}%)
          </div>
        </div>
      )}

      {/* Screenshot-faithful Race HUD */}
      {loaded && hud && !hideHud && !photoMode && (
        <RaceHUD
          hud={hud}
          spline={spline}
          mode={isReplay ? 'quick' : raceSetup.mode}
          textScale={save.settings.graphics.textScale}
          hudTheme={save.settings.graphics.hudTheme ?? 'sport'}
          onPause={() => ctrlRef.current?.togglePause()}
          onToggleTouchDrive={() => ctrlRef.current?.setTouchDrive(!hud.touchDrive)}
          onCycleCamera={() => ctrlRef.current?.cycleCamera()}
        />
      )}

      {/* Mobile multitouch controls */}
      {loaded && !isReplay && !paused && (
        <TouchControls
          settings={save.settings.controls}
          onChange={(patch) => ctrlRef.current?.getInputManager()?.setTouchState(patch)}
          onCamera={() => ctrlRef.current?.cycleCamera()}
        />
      )}

      {/* Replay playback controls */}
      {loaded && isReplay && (
        <div
          className="vx-panel"
          style={{
            position: 'fixed',
            bottom: 58,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 32,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 18px',
          }}
        >
          <span style={{ fontSize: 12, letterSpacing: '0.15em', color: '#00e5ff', fontWeight: 700 }}>
            REPLAY
          </span>
          {[0.5, 1, 2].map((sp) => (
            <button
              key={sp}
              className={`vx-btn ${replaySpeed === sp ? 'vx-btn-primary' : ''}`}
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={() => {
                setReplaySpeed(sp);
                ctrlRef.current?.setReplaySpeed(sp);
              }}
            >
              <span>{sp}x</span>
            </button>
          ))}
          <button
            className="vx-btn"
            style={{ padding: '4px 12px', fontSize: 12 }}
            onClick={() => ctrlRef.current?.cycleCamera()}
          >
            <span>CAM</span>
          </button>
          <button
            className="vx-btn vx-btn-danger"
            style={{ padding: '4px 12px', fontSize: 12 }}
            onClick={() => setScreen('results')}
          >
            <span>EXIT</span>
          </button>
        </div>
      )}

      {/* Photo Mode Overlay */}
      {photoMode && (
        <div className="vx-panel" style={{ position: 'fixed', bottom: 18, left: '50%', transform: 'translateX(-50%)', zIndex: 48, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 18px' }}>
          <span style={{ fontSize: 12, color: '#00e5ff', fontWeight: 700, letterSpacing: '0.14em' }}>PHOTO MODE</span>
          <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6 }}>Orbit <input type="range" min={-3.14} max={3.14} step={0.05} value={photoAngle} onChange={(e) => { const v = Number(e.target.value); setPhotoAngle(v); ctrlRef.current?.setPhotoMode(true, v, photoFov); }} /></label>
          <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6 }}>FOV <input type="range" min={0.45} max={1.35} step={0.02} value={photoFov} onChange={(e) => { const v = Number(e.target.value); setPhotoFov(v); ctrlRef.current?.setPhotoMode(true, photoAngle, v); }} /></label>
          <button className="vx-btn vx-btn-primary" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => { const c = canvasRef.current; if (!c) return; const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'velocityx-photo.png'; a.click(); }}><span>Save PNG</span></button>
          <button className="vx-btn" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => { setPhotoMode(false); setHideHud(false); ctrlRef.current?.setPhotoMode(false); setPaused(true); }}><span>Close</span></button>
        </div>
      )}

      {/* Pause Modal */}
      {paused && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            background: 'rgba(4, 7, 15, 0.72)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div className="vx-panel" style={{ padding: 32, width: 'min(380px, 90vw)', textAlign: 'center', borderTop: '3px solid #00e5ff' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 800, letterSpacing: '0.1em' }}>
              PAUSED
            </div>
            <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
              {track.name} · {vehicle.name}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 22 }}>
              <button
                className="vx-btn vx-btn-primary"
                onClick={() => {
                  ctrlRef.current?.setPaused(false);
                  setPaused(false);
                }}
              >
                <span>Resume Race</span>
              </button>
              <button className="vx-btn" onClick={handleRestart}>
                <span>Restart Race</span>
              </button>
              <button className="vx-btn" onClick={() => ctrlRef.current?.cycleCamera()}><span>Switch Camera</span></button>
              <button className="vx-btn" onClick={() => { setPhotoMode(true); setPaused(false); ctrlRef.current?.setPaused(true); ctrlRef.current?.setPhotoMode(true, photoAngle, photoFov); }}><span>Photo Mode</span></button>
              <button
                className="vx-btn vx-btn-danger"
                onClick={() => setScreen('menu')}
              >
                <span>Exit to Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
