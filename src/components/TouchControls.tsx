import React, { useState } from 'react';
import type { ControlSettings } from '../types/game';
import type { TouchInputState } from '../controls/inputManager';

interface TouchControlsProps {
  settings: ControlSettings;
  onChange: (patch: Partial<TouchInputState>) => void;
  onCamera: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  settings,
  onChange,
  onCamera,
}) => {
  const [wheelAngle, setWheelAngle] = useState(0);

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const visible =
    settings.showTouchControls === 'always' ||
    (settings.showTouchControls === 'auto' && isTouchDevice);

  if (!visible) return null;

  const btnStyle: React.CSSProperties = {
    pointerEvents: 'auto',
    background: 'rgba(12, 18, 30, 0.56)',
    border: '2px solid rgba(255,255,255,0.38)',
    borderRadius: 12,
    color: '#fff',
    fontFamily: 'var(--font-hud)',
    fontWeight: 700,
    fontSize: 15,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(6px)',
    userSelect: 'none',
    touchAction: 'none',
  };

  const handleWheelMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const axis = Math.max(-1, Math.min(1, dx / (rect.width * 0.45)));
    setWheelAngle(axis * 55);
    onChange({ wheelAxis: axis, left: false, right: false });
  };

  return (
    <div
      className="no-select"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 25,
      }}
    >
      {/* Left steering area */}
      <div
        style={{
          position: 'absolute',
          bottom: 58,
          left: 18,
          display: 'flex',
          gap: 12,
          alignItems: 'center',
        }}
      >
        {settings.touchMode === 'wheel' ? (
          <div
            onPointerDown={handleWheelMove}
            onPointerMove={(e) => {
              if (e.buttons > 0) handleWheelMove(e);
            }}
            onPointerUp={() => {
              setWheelAngle(0);
              onChange({ wheelAxis: 0 });
            }}
            onPointerCancel={() => {
              setWheelAngle(0);
              onChange({ wheelAxis: 0 });
            }}
            style={{
              pointerEvents: 'auto',
              width: 112,
              height: 112,
              borderRadius: '50%',
              border: '6px solid rgba(0, 229, 255, 0.72)',
              background: 'rgba(10, 14, 24, 0.45)',
              transform: `rotate(${wheelAngle}deg)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#00e5ff',
              fontWeight: 800,
              fontSize: 11,
            }}
          >
            STEER
          </div>
        ) : (
          <>
            <button
              style={{ ...btnStyle, width: 68, height: 68 }}
              onPointerDown={() => onChange({ left: true })}
              onPointerUp={() => onChange({ left: false })}
              onPointerLeave={() => onChange({ left: false })}
              onPointerCancel={() => onChange({ left: false })}
            >
              ◀
            </button>
            <button
              style={{ ...btnStyle, width: 68, height: 68 }}
              onPointerDown={() => onChange({ right: true })}
              onPointerUp={() => onChange({ right: false })}
              onPointerLeave={() => onChange({ right: false })}
              onPointerCancel={() => onChange({ right: false })}
            >
              ▶
            </button>
          </>
        )}

        <button
          style={{ ...btnStyle, width: 64, height: 52, borderColor: '#ff1744', fontSize: 12 }}
          onPointerDown={() => onChange({ drift: true })}
          onPointerUp={() => onChange({ drift: false })}
          onPointerLeave={() => onChange({ drift: false })}
          onPointerCancel={() => onChange({ drift: false })}
        >
          DRIFT
        </button>
      </div>

      {/* Right pedals + Nitro */}
      <div
        style={{
          position: 'absolute',
          bottom: 58,
          right: 18,
          display: 'flex',
          gap: 10,
          alignItems: 'flex-end',
        }}
      >
        <button
          style={{ ...btnStyle, width: 52, height: 42, fontSize: 11 }}
          onPointerDown={onCamera}
        >
          CAM
        </button>
        <button
          style={{ ...btnStyle, width: 62, height: 62, borderColor: '#ff6d00', fontSize: 12 }}
          onPointerDown={() => onChange({ brake: true })}
          onPointerUp={() => onChange({ brake: false })}
          onPointerLeave={() => onChange({ brake: false })}
          onPointerCancel={() => onChange({ brake: false })}
        >
          BRAKE
        </button>
        <button
          style={{
            ...btnStyle,
            width: 72,
            height: 72,
            borderColor: '#ff62d8',
            background: 'rgba(180, 20, 140, 0.5)',
            fontSize: 12,
          }}
          onPointerDown={() => onChange({ nitro: true })}
          onPointerUp={() => onChange({ nitro: false })}
          onPointerLeave={() => onChange({ nitro: false })}
          onPointerCancel={() => onChange({ nitro: false })}
        >
          NITRO
        </button>
        {!settings.autoAccelerate && (
          <button
            style={{
              ...btnStyle,
              width: 72,
              height: 92,
              borderColor: '#00e676',
              background: 'rgba(0, 160, 80, 0.45)',
              fontSize: 13,
            }}
            onPointerDown={() => onChange({ accelerate: true })}
            onPointerUp={() => onChange({ accelerate: false })}
            onPointerLeave={() => onChange({ accelerate: false })}
            onPointerCancel={() => onChange({ accelerate: false })}
          >
            GAS
          </button>
        )}
      </div>
    </div>
  );
};
