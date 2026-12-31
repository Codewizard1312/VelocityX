import type { AudioSettings, NitroMode, WeatherType } from '../types/game';

/**
 * Hybrid Recorded + Procedural Web Audio Engine.
 * Decodes real CC-BY 3.0 / Public Domain recordings from /assets/audio/ when
 * supported by the browser (rain_loop.ogg, rain_thunder.ogg, sport_exhaust.opus,
 * roadster_exhaust.opus) and blends seamlessly with clearly labelled synth
 * fallbacks for missing clips or tire screech/wet spray/shift/horn/UI layers.
 */

export interface AudioDiagnostics {
  recordedLoaded: number;
  recordedFailed: number;
  clips: Record<string, 'loaded' | 'failed' | 'pending'>;
  engineSource: 'recorded' | 'synth';
  rainSource: 'recorded' | 'synth';
}

const RECORDED_CLIPS: Record<string, string> = {
  rainLoop: '/assets/audio/weather/rain_loop.ogg',
  rainThunder: '/assets/audio/weather/rain_thunder.ogg',
  engineSport: '/assets/audio/engines/sport_exhaust.opus',
  engineRoadster: '/assets/audio/engines/roadster_exhaust.opus',
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private tunnelFilter: BiquadFilterNode | null = null;

  // Engine synth fallback + recorded layer
  private engineGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private recordedEngineSrc: AudioBufferSourceNode | null = null;
  private recordedEngineGain: GainNode | null = null;

  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private wetSprayGain: GainNode | null = null;
  private wetSprayFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;

  private rainGain: GainNode | null = null;
  private recordedRainSrc: AudioBufferSourceNode | null = null;
  private recordedRainGain: GainNode | null = null;

  private buffers = new Map<string, AudioBuffer>();
  private clipStatus: Record<string, 'loaded' | 'failed' | 'pending'> = {
    rainLoop: 'pending',
    rainThunder: 'pending',
    engineSport: 'pending',
    engineRoadster: 'pending',
  };

  private initialized = false;
  private settings: AudioSettings;
  private lastNitroMode: NitroMode = 'none';
  private paused = false;

  constructor(settings: AudioSettings) {
    this.settings = settings;
  }

  getDiagnostics(): AudioDiagnostics {
    const loaded = Object.values(this.clipStatus).filter((v) => v === 'loaded').length;
    const failed = Object.values(this.clipStatus).filter((v) => v === 'failed').length;
    return {
      recordedLoaded: loaded,
      recordedFailed: failed,
      clips: { ...this.clipStatus },
      engineSource: this.recordedEngineSrc ? 'recorded' : 'synth',
      rainSource: this.recordedRainSrc ? 'recorded' : 'synth',
    };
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
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private async loadRecordedClips(ctx: AudioContext) {
    for (const [key, url] of Object.entries(RECORDED_CLIPS)) {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.arrayBuffer();
        const buf = await ctx.decodeAudioData(raw);
        this.buffers.set(key, buf);
        this.clipStatus[key] = 'loaded';
      } catch {
        this.clipStatus[key] = 'failed';
      }
    }
    this.attachRecordedLoops();
  }

  private attachRecordedLoops() {
    if (!this.ctx || !this.tunnelFilter) return;
    // Recorded rain loop (Public Domain Wikimedia Rain.ogg)
    const rainBuf = this.buffers.get('rainLoop');
    if (rainBuf && !this.recordedRainSrc) {
      const src = this.ctx.createBufferSource();
      src.buffer = rainBuf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      src.connect(g);
      g.connect(this.tunnelFilter);
      src.start();
      this.recordedRainSrc = src;
      this.recordedRainGain = g;
    }
    // Recorded sports exhaust loop (CC BY 3.0 Wikimedia)
    const engBuf = this.buffers.get('engineSport') ?? this.buffers.get('engineRoadster');
    if (engBuf && !this.recordedEngineSrc) {
      const src = this.ctx.createBufferSource();
      src.buffer = engBuf;
      src.loop = true;
      src.playbackRate.value = 0.72;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      src.connect(lp);
      lp.connect(g);
      g.connect(this.tunnelFilter);
      src.start();
      this.recordedEngineSrc = src;
      this.recordedEngineGain = g;
    }
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended' && !this.paused) {
        this.ctx.resume().catch(() => undefined);
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.settings.muted ? 0 : this.settings.masterVolume;
      master.connect(ctx.destination);
      this.masterGain = master;

      const tunnelFilter = ctx.createBiquadFilter();
      tunnelFilter.type = 'lowpass';
      tunnelFilter.frequency.value = 18000;
      tunnelFilter.Q.value = 0.8;
      tunnelFilter.connect(master);
      this.tunnelFilter = tunnelFilter;

      // Engine harmonic synth layer (always ready as fallback & harmonic reinforcement)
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
      engGain.connect(tunnelFilter);
      osc1.start();
      osc2.start();
      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineFilter = engFilter;
      this.engineGain = engGain;

      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 900;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain);
      turboGain.connect(tunnelFilter);
      turboOsc.start();
      this.turboOsc = turboOsc;
      this.turboGain = turboGain;

      const noiseBuf = this.createNoiseBuffer(ctx);

      const mkNoise = (type: BiquadFilterType, freq: number, q: number) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = type;
        flt.frequency.value = freq;
        flt.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(flt);
        flt.connect(g);
        g.connect(tunnelFilter);
        src.start();
        return { flt, g };
      };

      const sc = mkNoise('bandpass', 1850, 8);
      this.screechFilter = sc.flt;
      this.screechGain = sc.g;

      const ws = mkNoise('bandpass', 1200, 1.4);
      this.wetSprayFilter = ws.flt;
      this.wetSprayGain = ws.g;

      const wd = mkNoise('bandpass', 380, 0.8);
      this.windFilter = wd.flt;
      this.windGain = wd.g;

      const nt = mkNoise('bandpass', 520, 1.4);
      this.nitroFilter = nt.flt;
      this.nitroGain = nt.g;

      const rn = mkNoise('highpass', 1600, 0.7);
      this.rainGain = rn.g;

      this.initialized = true;
      void this.loadRecordedClips(ctx);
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
    wetness?: number;
    inTunnel?: boolean;
  }) {
    if (!this.initialized || !this.ctx) return;
    this.paused = !params.active;
    const t = this.ctx.currentTime;
    const activeScale = params.active ? 1 : 0;
    const rpmNorm = Math.max(0.1, Math.min(1.12, params.rpm / Math.max(1000, params.maxRpm)));
    const wet = Math.max(0, Math.min(1, params.wetness ?? 0));
    const inTunnel = Boolean(params.inTunnel);

    // Tunnel acoustic warm resonance
    this.tunnelFilter?.frequency.setTargetAtTime(inTunnel ? 4200 : 18000, t, 0.14);

    // Recorded engine buffer blended smoothly with harmonic synth
    if (this.recordedEngineSrc && this.recordedEngineGain) {
      this.recordedEngineSrc.playbackRate.setTargetAtTime(0.65 + rpmNorm * 1.15, t, 0.06);
      this.recordedEngineGain.gain.setTargetAtTime(
        activeScale * this.settings.engineVolume * (0.14 + rpmNorm * 0.22),
        t,
        0.06,
      );
      this.engineGain?.gain.setTargetAtTime(
        activeScale * this.settings.engineVolume * (0.04 + rpmNorm * 0.06),
        t,
        0.06,
      );
    } else {
      this.engineGain?.gain.setTargetAtTime(
        activeScale * this.settings.engineVolume * (0.08 + rpmNorm * 0.14),
        t,
        0.06,
      );
    }

    const baseFreq = 46 + rpmNorm * 155;
    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, t, 0.04);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 1.5, t, 0.04);
    this.engineFilter?.frequency.setTargetAtTime(280 + rpmNorm * 1400, t, 0.05);

    const turboVol = activeScale * this.settings.engineVolume * Math.max(0, (rpmNorm - 0.55) * 0.07);
    this.turboOsc?.frequency.setTargetAtTime(720 + rpmNorm * 2200, t, 0.06);
    this.turboGain?.gain.setTargetAtTime(turboVol, t, 0.06);

    // Dry tire squeal crossfades to wet hiss/spray with road wetness!
    const drySqueal = params.active && params.isDrifting ? this.settings.sfxVolume * 0.095 * (1 - wet * 0.65) : 0;
    this.screechFilter?.frequency.setTargetAtTime(1600 + params.speedKmh * 2.2, t, 0.05);
    this.screechGain?.gain.setTargetAtTime(drySqueal, t, 0.05);

    const sprayVol =
      params.active && wet > 0.12 && params.speedKmh > 25
        ? this.settings.sfxVolume * wet * Math.min(0.11, params.speedKmh / 2200) * (params.isDrifting ? 1.45 : 1.0)
        : 0;
    this.wetSprayFilter?.frequency.setTargetAtTime(900 + params.speedKmh * 5.2, t, 0.08);
    this.wetSprayGain?.gain.setTargetAtTime(sprayVol, t, 0.08);

    const windVol = activeScale * this.settings.ambientVolume * Math.min(0.11, params.speedKmh / 3500);
    this.windFilter?.frequency.setTargetAtTime(260 + params.speedKmh * 2.5, t, 0.08);
    this.windGain?.gain.setTargetAtTime(windVol, t, 0.08);

    const nitroOn = params.nitroMode !== 'none';
    if (nitroOn && this.lastNitroMode === 'none') this.playNitroBurst(params.nitroMode);
    this.lastNitroMode = params.nitroMode;
    const nitroVol =
      params.active && nitroOn ? this.settings.sfxVolume * (params.nitroMode === 'shockwave' ? 0.22 : 0.13) : 0;
    this.nitroFilter?.frequency.setTargetAtTime(params.nitroMode === 'shockwave' ? 880 : 540, t, 0.05);
    this.nitroGain?.gain.setTargetAtTime(nitroVol, t, 0.05);

    // Real recorded rain loop reduced dramatically under tunnel cover!
    const rainy = params.weather === 'rain' || params.weather === 'thunderstorm';
    const cover = inTunnel ? 0.2 : 1.0;
    if (this.recordedRainGain) {
      this.recordedRainGain.gain.setTargetAtTime(
        activeScale && rainy ? this.settings.ambientVolume * 0.24 * cover : 0,
        t,
        0.2,
      );
      this.rainGain?.gain.setTargetAtTime(0, t, 0.1);
    } else {
      this.rainGain?.gain.setTargetAtTime(
        activeScale && rainy ? this.settings.ambientVolume * 0.075 * cover : 0,
        t,
        0.2,
      );
    }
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
    this.paused = true;
    const t = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0, t, 0.05);
    this.recordedEngineGain?.gain.setTargetAtTime(0, t, 0.05);
    this.turboGain?.gain.setTargetAtTime(0, t, 0.05);
    this.screechGain?.gain.setTargetAtTime(0, t, 0.05);
    this.wetSprayGain?.gain.setTargetAtTime(0, t, 0.05);
    this.windGain?.gain.setTargetAtTime(0, t, 0.05);
    this.nitroGain?.gain.setTargetAtTime(0, t, 0.05);
    this.rainGain?.gain.setTargetAtTime(0, t, 0.05);
    this.recordedRainGain?.gain.setTargetAtTime(0, t, 0.05);
  }

  dispose() {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.recordedEngineSrc = null;
    this.recordedRainSrc = null;
    this.ctx = null;
    this.initialized = false;
  }
}
