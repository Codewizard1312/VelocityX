import type { ControlSettings } from '../types/game';
import type { VehicleInput } from '../physics/vehiclePhysics';

export interface TouchInputState {
  left: boolean;
  right: boolean;
  wheelAxis: number; // -1..1 for virtual wheel
  accelerate: boolean;
  brake: boolean;
  drift: boolean;
  nitro: boolean;
}

export interface ActionCallbacks {
  onCamera?: () => void;
  onPause?: () => void;
  onHeadlights?: () => void;
  onHorn?: () => void;
  onTouchDrive?: () => void;
}

export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private touch: TouchInputState = {
    left: false,
    right: false,
    wheelAxis: 0,
    accelerate: false,
    brake: false,
    drift: false,
    nitro: false,
  };
  private touchNitroJust = false;
  private tiltSteer = 0;
  private steerSmooth = 0;
  private settings: ControlSettings;
  private callbacks: ActionCallbacks = {};
  private gamepadWasNitro = false;
  private gamepadWasCam = false;
  private gamepadWasPause = false;
  private active = false;

  constructor(settings: ControlSettings) {
    this.settings = settings;
  }

  setSettings(settings: ControlSettings) {
    this.settings = settings;
  }

  setCallbacks(callbacks: ActionCallbacks) {
    this.callbacks = callbacks;
  }

  setTouchState(patch: Partial<TouchInputState>) {
    if (patch.nitro && !this.touch.nitro) {
      this.touchNitroJust = true;
    }
    this.touch = { ...this.touch, ...patch };
  }

  resetAll() {
    this.keys.clear();
    this.justPressed.clear();
    this.touch = {
      left: false,
      right: false,
      wheelAxis: 0,
      accelerate: false,
      brake: false,
      drift: false,
      nitro: false,
    };
    this.steerSmooth = 0;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    // Allow typing in inputs
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
      ].includes(code)
    ) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      this.justPressed.add(code);
      const kb = this.settings.keyBindings;
      if (code === kb.camera) this.callbacks.onCamera?.();
      if (code === kb.pause || code === 'Escape') this.callbacks.onPause?.();
      if (code === kb.headlights) this.callbacks.onHeadlights?.();
      if (code === kb.horn) this.callbacks.onHorn?.();
      if (code === kb.touchdrive) this.callbacks.onTouchDrive?.();
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.resetAll();
  };

  private onOrientation = (e: DeviceOrientationEvent) => {
    if (e.gamma !== null) {
      // Landscape tilt steering
      const norm = Math.max(-1, Math.min(1, e.gamma / 28));
      this.tiltSteer = Math.abs(norm) < this.settings.deadzone ? 0 : norm;
    }
  };

  attach() {
    if (this.active) return;
    this.active = true;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    if (typeof window.DeviceOrientationEvent !== 'undefined') {
      window.addEventListener('deviceorientation', this.onOrientation);
    }
  }

  detach() {
    if (!this.active) return;
    this.active = false;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    window.removeEventListener('deviceorientation', this.onOrientation);
    this.resetAll();
  }

  triggerHaptic(ms = 35) {
    if (this.settings.vibration && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(ms);
      } catch {
        // unsupported
      }
    }
  }

  poll(dt: number, touchDrive: boolean): VehicleInput {
    const kb = this.settings.keyBindings;
    const isDown = (code: string) => this.keys.has(code);
    const wasJust = (code: string) => this.justPressed.has(code);

    let throttle =
      isDown(kb.accelerate) || isDown('ArrowUp') || this.touch.accelerate || this.settings.autoAccelerate
        ? 1
        : 0;
    let brake = isDown(kb.brake) || isDown('ArrowDown') || this.touch.brake ? 1 : 0;

    let rawSteer = 0;
    if (isDown(kb.left) || isDown('ArrowLeft') || this.touch.left) rawSteer -= 1;
    if (isDown(kb.right) || isDown('ArrowRight') || this.touch.right) rawSteer += 1;

    if (this.settings.touchMode === 'wheel' && Math.abs(this.touch.wheelAxis) > 0.02) {
      rawSteer = this.touch.wheelAxis;
    } else if (this.settings.touchMode === 'tilt' && Math.abs(this.tiltSteer) > 0.02 && rawSteer === 0) {
      rawSteer = this.tiltSteer;
    }

    let drift = isDown(kb.drift) || this.touch.drift;
    let nitroPressed = isDown(kb.nitro) || isDown('ShiftRight') || this.touch.nitro;
    let nitroJustPressed =
      wasJust(kb.nitro) || wasJust('ShiftRight') || this.touchNitroJust;
    const upshiftJustPressed = wasJust(kb.upshift);
    const downshiftJustPressed = wasJust(kb.downshift);
    const resetJustPressed = wasJust(kb.reset);

    // Gamepad API integration (Xbox & PlayStation compatible standard mapping)
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      const gp = pads.find((p) => p && p.connected);
      if (gp) {
        const dz = this.settings.deadzone;
        const axisX = gp.axes[0] ?? 0;
        if (Math.abs(axisX) > dz) {
          const scaled = (Math.abs(axisX) - dz) / (1 - dz);
          rawSteer = Math.sign(axisX) * scaled;
        }
        const rt = gp.buttons[7]?.value ?? 0;
        const lt = gp.buttons[6]?.value ?? 0;
        if (rt > 0.05) throttle = Math.max(throttle, rt);
        if (lt > 0.05) brake = Math.max(brake, lt);
        if (gp.buttons[0]?.pressed || gp.buttons[2]?.pressed) drift = true;
        const gpNitro = Boolean(gp.buttons[1]?.pressed || gp.buttons[5]?.pressed || gp.buttons[3]?.pressed);
        if (gpNitro) nitroPressed = true;
        if (gpNitro && !this.gamepadWasNitro) nitroJustPressed = true;
        this.gamepadWasNitro = gpNitro;

        const gpCam = Boolean(gp.buttons[3]?.pressed && gp.buttons[4]?.pressed);
        if (gpCam && !this.gamepadWasCam) this.callbacks.onCamera?.();
        this.gamepadWasCam = gpCam;

        const gpPause = Boolean(gp.buttons[9]?.pressed);
        if (gpPause && !this.gamepadWasPause) this.callbacks.onPause?.();
        this.gamepadWasPause = gpPause;
      }
    }

    // Input smoothing + sensitivity
    const targetSteer = Math.max(-1, Math.min(1, rawSteer * this.settings.steeringSensitivity));
    const smoothRate = Math.abs(targetSteer) > Math.abs(this.steerSmooth) ? 14 : 18;
    this.steerSmooth += (targetSteer - this.steerSmooth) * Math.min(1, dt * smoothRate);

    this.justPressed.clear();
    this.touchNitroJust = false;

    return {
      throttle,
      brake,
      steer: this.steerSmooth,
      drift,
      nitroPressed,
      nitroJustPressed,
      upshiftJustPressed,
      downshiftJustPressed,
      resetJustPressed,
      touchDrive,
      assistedSteering: this.settings.assistedSteering,
      manualTransmission: this.settings.manualTransmission,
    } as VehicleInput;
  }

  isLookBack(): boolean {
    return this.keys.has(this.settings.keyBindings.lookBack);
  }
}

