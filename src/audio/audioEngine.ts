import type { AudioSettings, NitroMode, WeatherType } from '../types/game';

/**
 * Procedural Web Audio API racing sound synthesizer.
 * Zero copyrighted audio files — works offline immediately in any modern browser.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private initialized = false;
  private settings: AudioSettings;
  private lastNitroMode: NitroMode = 'none';

  constructor(settings: AudioSettings) {
    this.settings = settings;
  }

  setSettings(settings: AudioSettings) {
    this.settings = settings;
    if (this.masterGain && this.ctx) {
      const target = settings.muted ? 0 : settings.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => undefined);
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.settings.muted ? 0 : this.settings.masterVolume;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Engine harmonic synth
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 600;
      engFilter.Q.value = 2.5;

      const engGain = ctx.createGain();
      engGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 62;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 124;

      osc1.connect(engFilter);
      osc2.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);
      osc1.start();
      osc2.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineFilter = engFilter;
      this.engineGain = engGain;

      // Turbo whine
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 900;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain);
      turboGain.connect(master);
      turboOsc.start();
      this.turboOsc = turboOsc;
      this.turboGain = turboGain;

      // Shared white noise buffer for screech, wind, nitro, rain
      const noiseBuf = this.createNoiseBuffer(ctx);

      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1850;
      screechFilter.Q.value = 8;
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(master);
      screechSrc.start();
      this.screechFilter = screechFilter;
      this.screechGain = screechGain;

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 380;
      windFilter.Q.value = 0.8;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = noiseBuf;
      nitroSrc.loop = true;
      const nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 520;
      nitroFilter.Q.value = 1.4;
      const nitroGain = ctx.createGain();
      nitroGain.gain.value = 0;
      nitroSrc.connect(nitroFilter);
      nitroFilter.connect(nitroGain);
      nitroGain.connect(master);
      nitroSrc.start();
      this.nitroFilter = nitroFilter;
      this.nitroGain = nitroGain;

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1600;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();
      this.rainGain = rainGain;

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  updateRaceTelemetry(params: {
    rpm: number;
    maxRpm: number;
    speedKmh: number;
    isDrifting: boolean;
    nitroMode: NitroMode;
    weather: WeatherType;
    active: boolean;
  }) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const activeScale = params.active ? 1 : 0;
    const rpmNorm = Math.max(0.1, Math.min(1.1, params.rpm / Math.max(1000, params.maxRpm)));

    const baseFreq = 48 + rpmNorm * 145;
    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, t, 0.04);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 1.99, t, 0.04);
    this.engineFilter?.frequency.setTargetAtTime(280 + rpmNorm * 1400, t, 0.05);
    this.engineGain?.gain.setTargetAtTime(
      activeScale * this.settings.engineVolume * (0.08 + rpmNorm * 0.14),
      t,
      0.06,
    );

    const turboVol =
      activeScale * this.settings.engineVolume * Math.max(0, (rpmNorm - 0.55) * 0.07);
    this.turboOsc?.frequency.setTargetAtTime(720 + rpmNorm * 2200, t, 0.06);
    this.turboGain?.gain.setTargetAtTime(turboVol, t, 0.06);

    const screechVol =
      params.active && params.isDrifting ? this.settings.sfxVolume * 0.095 : 0;
    this.screechFilter?.frequency.setTargetAtTime(1600 + params.speedKmh * 2.2, t, 0.05);
    this.screechGain?.gain.setTargetAtTime(screechVol, t, 0.05);

    const windVol =
      activeScale * this.settings.ambientVolume * Math.min(0.11, params.speedKmh / 3500);
    this.windFilter?.frequency.setTargetAtTime(260 + params.speedKmh * 2.5, t, 0.08);
    this.windGain?.gain.setTargetAtTime(windVol, t, 0.08);

    const nitroOn = params.nitroMode !== 'none';
    if (nitroOn && this.lastNitroMode === 'none') {
      this.playNitroBurst(params.nitroMode);
    }
    this.lastNitroMode = params.nitroMode;
    const nitroVol =
      params.active && nitroOn
        ? this.settings.sfxVolume * (params.nitroMode === 'shockwave' ? 0.22 : 0.13)
        : 0;
    this.nitroFilter?.frequency.setTargetAtTime(
      params.nitroMode === 'shockwave' ? 880 : 540,
      t,
      0.05,
    );
    this.nitroGain?.gain.setTargetAtTime(nitroVol, t, 0.05);

    const rainy = params.weather === 'rain' || params.weather === 'thunderstorm';
    this.rainGain?.gain.setTargetAtTime(
      activeScale && rainy ? this.settings.ambientVolume * 0.075 : 0,
      t,
      0.2,
    );
  }

  playNitroBurst(mode: NitroMode) {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = mode === 'shockwave' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(mode === 'shockwave' ? 140 : 180, t);
    osc.frequency.exponentialRampToValueAtTime(mode === 'shockwave' ? 680 : 420, t + 0.28);
    g.gain.setValueAtTime(this.settings.sfxVolume * 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.44);
  }

  playCollision(strength = 0.7) {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.18);
    g.gain.setValueAtTime(this.settings.sfxVolume * Math.min(0.28, strength * 0.25), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playCountdown(isGo: boolean) {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, t);
    if (isGo) osc.frequency.exponentialRampToValueAtTime(1320, t + 0.18);
    g.gain.setValueAtTime(this.settings.uiVolume * 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (isGo ? 0.38 : 0.16));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + (isGo ? 0.4 : 0.18));
  }

  playHorn() {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    for (const freq of [392, 493.88]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      g.gain.setValueAtTime(this.settings.sfxVolume * 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.37);
    }
  }

  playUiClick() {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.055);
    g.gain.setValueAtTime(this.settings.uiVolume * 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  playFinish(won: boolean) {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 311.13];
    const start = this.ctx.currentTime;
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = start + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(this.settings.uiVolume * 0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  stopRaceLoops() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0, t, 0.05);
    this.turboGain?.gain.setTargetAtTime(0, t, 0.05);
    this.screechGain?.gain.setTargetAtTime(0, t, 0.05);
    this.windGain?.gain.setTargetAtTime(0, t, 0.05);
    this.nitroGain?.gain.setTargetAtTime(0, t, 0.05);
    this.rainGain?.gain.setTargetAtTime(0, t, 0.05);
  }

  dispose() {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}
