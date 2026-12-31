import {
  Color4,
  ParticleSystem,
  Scene,
  UniversalCamera,
  Vector3,
} from '@babylonjs/core';
import type {
  CameraMode,
  GameMode,
  GameSettings,
  GhostRecording,
  HUDTelemetrySnapshot,
  MinimapMarker,
  RaceResult,
  RacerResultRow,
  RenderBackend,
  ReplaySample,
  TelemetrySample,
  TimeOfDay,
  TrackSpec,
  VehicleCustomization,
  VehicleSpec,
  WeatherType,
} from '../types/game';
import { buildTrackSpline, getUpcomingTurn, type TrackSpline } from '../tracks/spline';
import { getUpgradedStats, VEHICLE_CATALOG } from '../vehicles/vehicleCatalog';
import {
  createVehicleState,
  resolveCarCollision,
  stepVehiclePhysics,
  type VehiclePhysicsState,
} from '../physics/vehiclePhysics';
import {
  computeOpponentInput,
  createOpponentMeta,
  type OpponentRacer,
} from '../opponents/opponentAI';
import { InputManager } from '../controls/inputManager';
import { AudioEngine } from '../audio/audioEngine';
import { buildRaceTelemetrySummary } from '../machine-learning/aiEngine';
import { applyEnvironmentLighting, createGraphicsEngine, type EngineInstance } from './engineFactory';
import { createTextureBundle, type TextureBundle } from '../rendering/textures';
import {
  buildPoliceCruiser,
  buildVehicleRig,
  updateVehicleRigVisuals,
  type VehicleRig,
} from '../rendering/vehicleBuilder';
import { buildTrackEnvironment, type BuiltTrack } from '../rendering/trackBuilder';
import { buildNavigationRacingLine } from '../rendering/racingLine';
import { loadRealGlbVehicleRig, hasRealGlbForVehicle } from '../rendering/vehicleAssetLoader';
import { Mesh, MeshBuilder, StandardMaterial } from '@babylonjs/core';
import { PerfMonitor } from '../utils/perfMonitor';
import { RapierPhysicsAdapter } from '../physics/rapierAdapter';
import { saveRaceSnapshot } from '../storage/raceSnapshot';
import type { DevDebugView } from '../types/game';
import type { ShadowGenerator } from '@babylonjs/core';
import { RenderPipeline } from '../rendering/postprocessing/renderPipeline';
import { WetnessController, WaterSplashSystem } from '../rendering/weather/wetnessAndPuddles';
import { attachVehicleHeadlightCones, applyFogController, type VolumetricSystem } from '../rendering/lighting/volumetricLighting';
import { buildWeatherParticleSystem, buildExhaustParticleSystem } from '../rendering/particles/raceParticles';
import { updateShadowWeatherResponse } from '../rendering/shadows/contactShadows';
import { GraphicsDebugInspector } from '../rendering/optimization/debugInspector';

export interface RaceLaunchConfig {
  mode: GameMode;
  track: TrackSpec;
  vehicle: VehicleSpec;
  customization: VehicleCustomization;
  upgrades: { topSpeed: number; acceleration: number; handling: number; nitro: number; brakes: number };
  settings: GameSettings;
  adaptiveOffset: number;
  ghostRecording?: GhostRecording | null;
  careerEventId?: string;
  lapsOverride?: number;
  replayMode?: { samples: ReplaySample[] };
}

export interface RaceControllerCallbacks {
  onHudUpdate: (snapshot: HUDTelemetrySnapshot) => void;
  onRaceFinish: (result: RaceResult) => void;
  onPauseToggle: (paused: boolean) => void;
  onProgress?: (pct: number, label: string) => void;
}

const CAMERA_MODES: CameraMode[] = ['chase', 'close', 'far', 'hood', 'bumper', 'cockpit', 'cinematic', 'replay'];

export class RaceController {
  private instance: EngineInstance | null = null;
  private scene: Scene | null = null;
  private camera: UniversalCamera | null = null;
  private backend: RenderBackend = 'WebGL2';
  private spline!: TrackSpline;
  private builtTrack: BuiltTrack | null = null;
  private textures: TextureBundle | null = null;
  private playerRig: VehicleRig | null = null;
  private ghostRig: VehicleRig | null = null;
  private opponents: { meta: OpponentRacer; rig: VehicleRig }[] = [];
  private smokeSystem: ParticleSystem | null = null;
  private weatherSystem: ParticleSystem | null = null;
  private config!: RaceLaunchConfig;
  private callbacks!: RaceControllerCallbacks;
  private input!: InputManager;
  private audio!: AudioEngine;
  private playerState!: VehiclePhysicsState;
  private totalLaps = 2;
  private playerLap = 1;
  private maxProgress = 0;
  private playerLapStartMs = 0;
  private lapTimesMs: number[] = [];
  private sectorTimesMs: number[] = [];
  private lastSectorIdx = 0;
  private bestLapMs: number | null = null;
  private paused = false;
  private finished = false;
  private eliminated = false;
  private disposed = false;
  private touchDrive = false;
  private headlightsOn = false;
  private cameraMode: CameraMode = 'chase';
  private activeWeather: WeatherType = 'clear';
  private activeTime: TimeOfDay = 'day';
  private raceTimeMs = 0;
  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private eliminationTimerSec = 24;
  private checkpointTimerSec = 18;
  private lastCheckpointPassed = 0;
  private checkpointFlash = 0;
  private statusBanner = '';
  private statusBannerTimer = 0;
  private accumulator = 0;
  private hudTimer = 0;
  private sampleTimer = 0;
  private replayTimer = 0;
  private telemetrySamples: TelemetrySample[] = [];
  private replaySamples: ReplaySample[] = [];
  private totalTimeSec = 0;
  private prevSpeedMs = 0;
  private camPos = new Vector3(0, 5, -12);
  private camTarget = new Vector3(0, 1, 0);
  private camShake = 0;
  private isReplay = false;
  private replayPlaybackMs = 0;
  private replaySpeed = 1;
  private perfMonitor = new PerfMonitor();
  private rapier = new RapierPhysicsAdapter();
  private sparkSystem: ParticleSystem | null = null;
  private loadStartMs = performance.now();
  private skidPool: Mesh[] = [];
  private skidCursor = 0;
  private skidTimer = 0;
  private slipstreaming = false;
  private adaptiveTimer = 0;
  private curScale = 1.0;
  private lastDrawCalls = 0;
  private racingLineMesh: Mesh | null = null;
  private photoMode = false;
  private photoAngle = 0.55;
  private photoFov = 0.9;
  private onResize?: () => void;
  private onVisChange?: () => void;
  private onKeyDebug?: (e: KeyboardEvent) => void;
  private pipeline: RenderPipeline | null = null;
  private shadows: ShadowGenerator | null = null;
  private wetnessCtrl: WetnessController | null = null;
  private splashSystem: WaterSplashSystem | null = null;
  private exhaustSystem: ParticleSystem | null = null;
  private headlightVol: VolumetricSystem | null = null;
  private debugInspector: GraphicsDebugInspector | null = null;
  private resumeCountdownTimer = 0;
  private lastFrameMs = 16.7;
  private glbLoadedCount = 0;
  private fallbackCount = 0;
  private isNightScene = false;

  getSpline(): TrackSpline { return this.spline; }
  getInputManager(): InputManager { return this.input; }
  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.audio?.stopRaceLoops();
      this.input?.resetAll();
      if (this.playerState && !this.isReplay && !this.finished) {
        saveRaceSnapshot({
          schemaVersion: 1, savedAt: new Date().toISOString(), trackId: this.config.track.id,
          vehicleId: this.config.vehicle.id, mode: this.config.mode, lap: this.playerLap, totalLaps: this.totalLaps,
          raceTimeMs: Math.round(this.raceTimeMs), weather: this.activeWeather, wetness: this.wetnessCtrl?.wetness ?? 0,
          x: this.playerState.x, y: this.playerState.y, z: this.playerState.z, yaw: this.playerState.yaw,
          speedMs: this.playerState.speedMs, nitro: this.playerState.nitro, driftScore: this.playerState.driftScore,
          totalDriftMeters: this.playerState.totalDriftMeters,
        });
      }
    }
  }
  togglePause() {
    if (this.finished && !this.isReplay) return;
    this.setPaused(!this.paused);
    this.callbacks.onPauseToggle(this.paused);
  }
  setTouchDrive(on: boolean) {
    this.touchDrive = on;
    this.showBanner(on ? 'TOUCHDRIVE ON' : 'TOUCHDRIVE OFF', 1.4);
  }
  cycleCamera() {
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.showBanner(`CAMERA: ${this.cameraMode.toUpperCase()}`, 1.2);
  }
  setCameraMode(mode: CameraMode) { this.cameraMode = mode; }
  setPhotoMode(on: boolean, angle?: number, fov?: number) { this.photoMode = on; if (angle !== undefined) this.photoAngle = angle; if (fov !== undefined) this.photoFov = fov; if (on && this.camera) { this.camera.fov = this.photoFov; const st = this.playerState; this.camera.position.set(st.x + Math.sin(st.yaw + this.photoAngle) * 7.2, st.y + 2.3, st.z + Math.cos(st.yaw + this.photoAngle) * 7.2); this.camera.setTarget(new Vector3(st.x, st.y + 0.95, st.z)); } }
  setRacingLineVisible(vis: boolean) { if (this.racingLineMesh) this.racingLineMesh.setEnabled(vis); }
  setReplaySpeed(speed: number) { this.replaySpeed = speed; }
  seekReplay(ratio: number) {
    if (!this.config.replayMode) return;
    const maxT = this.config.replayMode.samples[this.config.replayMode.samples.length - 1]?.t ?? 0;
    this.replayPlaybackMs = Math.max(0, Math.min(maxT, maxT * ratio));
  }
  toggleHeadlights() {
    this.headlightsOn = !this.headlightsOn;
    this.showBanner(this.headlightsOn ? 'HEADLIGHTS ON' : 'HEADLIGHTS OFF', 1.1);
  }
  setDebugView(view: DevDebugView) {
    this.debugInspector?.setView(view, this.wetnessCtrl?.wetness ?? 0);
  }
  getDebugView(): DevDebugView {
    return this.debugInspector?.getView() ?? 'final';
  }
  resumeWithCountdown() {
    this.paused = false;
    this.resumeCountdownTimer = 2.6;
    this.lastCountdownInt = 3;
    this.callbacks.onPauseToggle(false);
  }
  exportBenchmarkJson() {
    const eng = this.instance?.engine;
    const gl = eng && 'getRenderingCanvas' in eng ? (eng.getRenderingCanvas()?.getContext('webgl2') ?? null) : null;
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const gpuRenderer = dbg && gl ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    return this.perfMonitor.buildExport({
      trackId: this.config.track.id,
      vehicleId: this.config.vehicle.id,
      preset: this.config.settings.graphics.preset,
      backend: this.backend,
      internalResolution: `${Math.round((eng?.getRenderWidth() ?? 0))}x${Math.round((eng?.getRenderHeight() ?? 0))}`,
      opponentCount: this.opponents.length,
      gpuRenderer,
      stats: { drawCalls: this.lastDrawCalls, activeMeshes: this.scene?.getActiveMeshes().length ?? 0, activeTriangles: Math.round((this.scene?.getActiveIndices() ?? 0) / 3) },
    });
  }
  getAudioDiagnostics() { return this.audio?.getDiagnostics() ?? null; }
  getAssetDiagnostics() { return { glbLoadedCount: this.glbLoadedCount, fallbackCount: this.fallbackCount, trackLengthM: Math.round(this.spline?.totalLength ?? 0) }; }
  getLiveSnapshot() {
    return {
      speedKmh: Math.round(this.playerState?.speedKmh ?? 0),
      lap: this.playerLap,
      totalLaps: this.totalLaps,
      weather: this.activeWeather,
      raceTimeMs: Math.round(this.raceTimeMs),
      wetness: this.wetnessCtrl?.wetness ?? 0,
      debugView: this.getDebugView(),
    };
  }
  setWeather(weather: WeatherType) {
    this.activeWeather = weather;
    this.wetnessCtrl?.setWeather(weather, this.config.settings.graphics.weatherIntensity);
    this.rebuildWeatherParticles();
  }
  private showBanner(text: string, sec = 1.6) {
    this.statusBanner = text;
    this.statusBannerTimer = sec;
  }

  async init(canvas: HTMLCanvasElement, config: RaceLaunchConfig, callbacks: RaceControllerCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
    this.isReplay = Boolean(config.replayMode);
    this.totalLaps = config.lapsOverride ?? config.track.laps;
    this.activeWeather = config.settings.preferredWeather === 'track' ? config.track.defaultWeather : config.settings.preferredWeather;
    this.activeTime = config.settings.preferredTimeOfDay === 'track' ? config.track.defaultTimeOfDay : config.settings.preferredTimeOfDay;
    this.headlightsOn = this.activeTime === 'night' || this.activeWeather === 'fog';
    this.touchDrive = false;

    callbacks.onProgress?.(12, 'INITIALIZING GRAPHICS PIPELINE');
    this.instance = await createGraphicsEngine(canvas, config.settings.graphics);
    if (this.disposed) { this.instance.dispose(); return; }
    this.backend = this.instance.backend;

    const scene = new Scene(this.instance.engine);
    this.scene = scene;
    const camera = new UniversalCamera('race-cam', new Vector3(0, 4, -10), scene);
    camera.fov = 0.92;
    camera.minZ = 0.25;
    camera.maxZ = 7500;
    this.camera = camera;
    scene.activeCamera = camera;

    callbacks.onProgress?.(30, 'BUILDING TRACK SPLINE');
    this.spline = buildTrackSpline(config.track, 24);
    callbacks.onProgress?.(46, 'CONFIGURING LIGHTING & ATMOSPHERE');
    const envOut = applyEnvironmentLighting(scene, config.track, this.activeTime, this.activeWeather, config.settings.graphics);
    const isNight = envOut.isNight;
    this.isNightScene = isNight;
    this.shadows = envOut.shadows;
    this.pipeline = envOut.pipeline;
    this.debugInspector = new GraphicsDebugInspector(scene);
    callbacks.onProgress?.(60, 'SYNTHESIZING PBR TEXTURES');
    this.textures = createTextureBundle(scene, config.track, isNight);
    callbacks.onProgress?.(74, 'CONSTRUCTING 3D ENVIRONMENT');
    this.builtTrack = buildTrackEnvironment(scene, config.track, this.spline, this.textures, isNight, config.settings.graphics.preset === 'LOW' || config.settings.graphics.preset === 'POTATO');
    this.curScale = config.settings.graphics.resolutionScale;
    this.initSkidPool(scene);
    if (config.settings.graphics.showRacingLine !== false) { this.racingLineMesh = buildNavigationRacingLine(scene, this.spline, this.builtTrack.root); }

    callbacks.onProgress?.(88, 'PREPARING HYPERCARS & AI PACK');
    const s0 = this.spline.samples[0];
    const startYaw = Math.atan2(s0.tx, s0.tz);

    const realGlb = hasRealGlbForVehicle(config.vehicle.id)
      ? await loadRealGlbVehicleRig(scene, config.vehicle, config.customization, 'player-glb', false, { enableFlakeNoise: config.settings.graphics.proceduralNoise !== false, enableSubsurface: config.settings.graphics.subsurfaceScattering !== false })
      : null;
    this.playerRig = realGlb ?? buildVehicleRig(scene, config.vehicle, config.customization, this.textures, 'player', false);
    this.playerState = createVehicleState(s0.x + s0.rx * 2.8, s0.y + 0.05, s0.z + s0.rz * 2.8, startYaw, config.track.surface, 0);
    this.playerState.nitro = 84;

    if ((config.mode === 'ghost' || config.mode === 'timetrial') && config.ghostRecording && config.ghostRecording.samples.length > 4) {
      this.ghostRig = buildVehicleRig(scene, config.vehicle, { ...config.customization, paintColor: '#00e5ff', accentColor: '#ff2e93' }, this.textures, 'ghost', true);
    }

    const wantOpponents = config.mode === 'timetrial' || config.mode === 'freedrive' || config.mode === 'ghost' || this.isReplay
      ? 0 : Math.max(3, Math.min(7, config.settings.graphics.opponentCount));
    const oppPool = VEHICLE_CATALOG.filter((v) => v.vehicleClass === config.vehicle.vehicleClass || v.vehicleClass === 'A' || v.vehicleClass === 'S');
    const colors = ['#e53935', '#ff9800', '#00bfa5', '#8e24aa', '#f5f5f5', '#ffd600', '#ec407a'];

    for (let i = 0; i < wantOpponents; i++) {
      const meta = createOpponentMeta(i, config.settings.difficulty, config.adaptiveOffset);
      const vSpec = oppPool[i % oppPool.length];
      const isPolice = config.track.hasSecurityChase && i === 0;
      const col = isPolice ? '#11141c' : colors[i % colors.length];
      let rig: VehicleRig | null = null;
      if (!isPolice && hasRealGlbForVehicle(vSpec.id)) {
        rig = await loadRealGlbVehicleRig(scene, vSpec, {
          paintColor: col, accentColor: '#00e5ff', wheelStyle: 'multi-spoke', wheelColor: '#cfd8e3',
          decalStyle: 'racing-stripe', caliperColor: '#ff1744', metallic: 0.85, clearcoat: 0.95,
        }, `opp-glb-${i}`, false, { enableFlakeNoise: false, enableSubsurface: false, useLod1: true });
        if (rig) this.glbLoadedCount++; else this.fallbackCount++;
      }
      if (!rig) rig = isPolice
        ? buildPoliceCruiser(scene, this.textures, `police-${i}`)
        : buildVehicleRig(scene, vSpec, {
            paintColor: col, accentColor: '#00e5ff', wheelStyle: 'multi-spoke', wheelColor: '#1f2430',
            decalStyle: 'racing-stripe', caliperColor: '#ff1744', metallic: 0.85, clearcoat: 0.95,
          }, this.textures, `opp-${i}`, false);

      const gridRow = Math.floor(i / 2);
      const sampleIdx = (this.spline.samples.length + 1 + gridRow * 2) % this.spline.samples.length;
      const gs = this.spline.samples[sampleIdx];
      const lat = isPolice ? -3.4 : (i % 2 === 0 ? -1 : 1) * 3.8;
      const st = createVehicleState(gs.x + gs.rx * lat, gs.y + 0.05, gs.z + gs.rz * lat, Math.atan2(gs.tx, gs.tz), config.track.surface, sampleIdx);
      if (isPolice) {
        st.x = s0.x - s0.rx * 3.6 + s0.tx * 7.5;
        st.z = s0.z - s0.rz * 3.6 + s0.tz * 7.5;
      }
      this.opponents.push({
        meta: {
          id: `ai-${i}`, name: isPolice ? 'SECURITY' : meta.name, vehicle: vSpec, personality: meta.personality,
          color: col, accentColor: '#00e5ff', state: st, lap: 1, maxProgressReached: 0, totalProgress: 0,
          finished: false, eliminated: false, finishTimeMs: 0, bestLapMs: 0, currentLapStartMs: 0,
          skillFactor: meta.skillFactor, lanePreference: lat, laneTimer: 2 + i * 0.5, isPolice,
        },
        rig,
      });
    }

    const initWet = this.activeWeather === 'thunderstorm' ? 0.9 : this.activeWeather === 'rain' ? 0.72 : config.track.surface === 'wet' ? 0.65 : 0;
    this.wetnessCtrl = new WetnessController(initWet, this.builtTrack?.roadMat ?? null, this.builtTrack?.puddleMat ?? null);
    this.wetnessCtrl.setWeather(this.activeWeather, config.settings.graphics.weatherIntensity);
    if (this.playerRig) {
      this.headlightVol = attachVehicleHeadlightCones(scene, this.playerRig.root, config.settings.graphics.volumetricLighting ?? 'medium');
      if (this.shadows) {
        for (const m of this.playerRig.root.getChildMeshes(false)) {
          this.shadows.addShadowCaster(m);
        }
      }
    }
    if (config.settings.graphics.particles) {
      this.setupParticles();
      this.rebuildWeatherParticles();
    }

    this.camPos.set(this.playerState.x - Math.sin(startYaw) * 7.2, this.playerState.y + 2.75, this.playerState.z - Math.cos(startYaw) * 7.2);
    this.camTarget.set(this.playerState.x + Math.sin(startYaw) * 8, this.playerState.y + 1.0, this.playerState.z + Math.cos(startYaw) * 8);
    camera.position.copyFrom(this.camPos);
    camera.setTarget(this.camTarget);

    this.input = new InputManager(config.settings.controls);
    this.input.setCallbacks({
      onCamera: () => this.cycleCamera(),
      onPause: () => this.togglePause(),
      onHeadlights: () => this.toggleHeadlights(),
      onHorn: () => this.audio.playHorn(),
      onTouchDrive: () => this.setTouchDrive(!this.touchDrive),
    });
    this.input.attach();
    this.audio = new AudioEngine(config.settings.audio);
    this.audio.unlock();
    this.rapier.init(this.spline).then((st) => { if (st.active) { this.rapier.registerVehicle('player', this.playerState); this.opponents.forEach((o) => this.rapier.registerVehicle(o.meta.id, o.meta.state)); } }).catch(() => undefined);
    this.perfMonitor.setAssetLoadMs(performance.now() - this.loadStartMs);
    (window as any).__vxRaceCtrl = this;
    callbacks.onProgress?.(100, 'READY');

    const engine = this.instance.engine;
    engine.runRenderLoop(() => {
      if (this.disposed || !this.scene) return;
      const dt = Math.min(0.05, Math.max(0.001, engine.getDeltaTime() / 1000));
      this.tick(dt);
      this.scene.render();
    });
    if (config.settings.graphics.devDebugView && config.settings.graphics.devDebugView !== 'final') {
      this.debugInspector?.setView(config.settings.graphics.devDebugView, this.wetnessCtrl?.wetness ?? 0);
    }
    this.onKeyDebug = (e: KeyboardEvent) => {
      if (e.code === 'F3') {
        e.preventDefault();
        const order: DevDebugView[] = ['final', 'albedo', 'normal', 'roughness', 'metallic', 'ao', 'wetness', 'depth'];
        const cur = this.getDebugView();
        this.setDebugView(order[(order.indexOf(cur) + 1) % order.length]);
      }
    };
    window.addEventListener('keydown', this.onKeyDebug);
    this.onResize = () => engine.resize();
    window.addEventListener('resize', this.onResize);
  }
  private initSkidPool(scene: Scene) {
    if (!this.textures || this.config.settings.graphics.preset === 'POTATO') return;
    const mat = new StandardMaterial('skid-mat', scene);
    mat.diffuseTexture = this.textures.skidMark;
    mat.opacityTexture = this.textures.skidMark;
    mat.emissiveColor.set(0, 0, 0);
    mat.disableLighting = true;
    const count = this.config.settings.graphics.preset === 'LOW' ? 20 : 40;
    for (let i = 0; i < count; i++) {
      const q = MeshBuilder.CreatePlane('skid-' + i, { width: 0.34, height: 1.85 }, scene);
      q.rotation.x = Math.PI * 0.5;
      q.material = mat;
      q.isVisible = false;
      this.skidPool.push(q);
    }
  }

  private stampSkid(x: number, y: number, z: number, yaw: number) {
    if (this.skidPool.length === 0) return;
    const q = this.skidPool[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % this.skidPool.length;
    q.position.set(x, y + 0.045, z);
    q.rotation.set(Math.PI * 0.5, yaw, 0);
    q.isVisible = true;
  }

  private setupParticles() {
    if (!this.scene || !this.textures || !this.playerRig) return;
    const smoke = new ParticleSystem('tyre-smoke', 240, this.scene);
    smoke.particleTexture = this.textures.particleSoft;
    smoke.emitter = this.playerRig.root.position;
    smoke.minEmitBox = new Vector3(-0.9, 0.05, -2.0);
    smoke.maxEmitBox = new Vector3(0.9, 0.25, -1.6);
    smoke.color1 = new Color4(0.92, 0.94, 0.98, 0.48);
    smoke.color2 = new Color4(0.8, 0.85, 0.92, 0.24);
    smoke.colorDead = new Color4(0.6, 0.65, 0.72, 0);
    smoke.minSize = 0.55;
    smoke.maxSize = 1.65;
    smoke.minLifeTime = 0.35;
    smoke.maxLifeTime = 0.75;
    smoke.emitRate = 0;
    smoke.gravity = new Vector3(0, 1.8, 0);
    smoke.start();
    this.smokeSystem = smoke;
    const sparks = new ParticleSystem('collision-sparks', 120, this.scene);
    sparks.particleTexture = this.textures.particleSoft;
    sparks.emitter = this.playerRig.root.position;
    sparks.minEmitBox = new Vector3(-0.8, 0.2, -1.5); sparks.maxEmitBox = new Vector3(0.8, 0.5, 1.5);
    sparks.color1 = new Color4(1, 0.85, 0.25, 1); sparks.color2 = new Color4(1, 0.4, 0.05, 0.9);
    sparks.colorDead = new Color4(1, 0.1, 0, 0);
    sparks.minSize = 0.08; sparks.maxSize = 0.22; sparks.minLifeTime = 0.12; sparks.maxLifeTime = 0.28;
    sparks.emitRate = 0; sparks.gravity = new Vector3(0, -14, 0); sparks.start();
    this.sparkSystem = sparks;
    this.splashSystem = new WaterSplashSystem(this.scene, this.textures.particleSoft, this.config.settings.graphics.waterSplashQuality ?? 'high');
    this.exhaustSystem = buildExhaustParticleSystem(this.scene, this.textures.particleSoft, this.playerRig.root.position, this.config.settings.graphics.particleQuality);
  }

  private rebuildWeatherParticles() {
    this.weatherSystem?.dispose();
    this.weatherSystem = null;
    if (!this.scene || !this.textures || !this.config.settings.graphics.particles) return;
    this.weatherSystem = buildWeatherParticleSystem(
      this.scene,
      this.textures.particleSoft,
      this.activeWeather,
      this.config.settings.graphics.weatherIntensity,
      this.config.settings.graphics.rainQuality ?? this.config.settings.graphics.particleQuality,
      new Vector3(this.playerState.x, this.playerState.y + 18, this.playerState.z),
    );
  }

  private tick(dt: number) {
    this.totalTimeSec += dt;
    this.lastFrameMs = dt * 1000;
    if (this.builtTrack?.helicopter) {
      const h = this.builtTrack.helicopter;
      h.rotor.rotation.y += dt * 24;
      h.tailRotor.rotation.x += dt * 28;
      h.root.position.y = h.baseY + Math.sin(this.totalTimeSec * 1.4) * 1.2;
    }
    if (this.paused) { if (this.photoMode && this.camera) { const st = this.playerState; this.camera.fov = this.photoFov; this.camera.position.set(st.x + Math.sin(st.yaw + this.photoAngle) * 7.2, st.y + 2.3, st.z + Math.cos(st.yaw + this.photoAngle) * 7.2); this.camera.setTarget(new Vector3(st.x, st.y + 0.95, st.z)); } return; }
    if (this.isReplay && this.config.replayMode) { this.tickReplay(dt); return; }

    this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);
    this.checkpointFlash = Math.max(0, this.checkpointFlash - dt * 2.5);
    this.camShake = Math.max(0, this.camShake - dt * 2.8);

    if (this.resumeCountdownTimer > 0) {
      this.resumeCountdownTimer -= dt;
      const curInt = Math.ceil(this.resumeCountdownTimer);
      if (curInt < this.lastCountdownInt && curInt >= 0) {
        this.lastCountdownInt = curInt;
        this.audio.playCountdown(curInt === 0);
      }
      this.syncVisuals(false);
      this.updateCamera(dt, false);
      this.pushHud(dt);
      return;
    }
    if (this.countdownTimer > 0) {
      this.countdownTimer -= dt;
      const curInt = Math.ceil(this.countdownTimer);
      if (curInt < this.lastCountdownInt && curInt >= 0) {
        this.lastCountdownInt = curInt;
        this.audio.playCountdown(curInt === 0);
      }
      this.syncVisuals(false);
      this.updateCamera(dt, false);
      this.pushHud(dt);
      return;
    }

    if (!this.finished) this.raceTimeMs += dt * 1000;

    const physStart = performance.now();
    const FIXED = 1 / 60;
    this.accumulator = Math.min(0.1, this.accumulator + dt);
    const upgradedStats = getUpgradedStats(this.config.vehicle, this.config.upgrades);
    const pInput = this.input.poll(dt, this.touchDrive);

    while (this.accumulator >= FIXED) {
      this.accumulator -= FIXED;
      const ev = stepVehiclePhysics(
        this.playerState,
        this.finished ? { throttle: 0.2, brake: 0.4, steer: 0, drift: false, nitroPressed: false, nitroJustPressed: false } : pInput,
        upgradedStats, this.spline, this.config.track.surface, this.activeWeather, FIXED,
        { unlimitedNitro: this.config.mode === 'freedrive', preset: this.config.settings.controls.drivingAssists?.preset ?? 'sport', slipstream: this.slipstreaming, tractionControl: this.config.settings.controls.drivingAssists?.tractionControl ?? true, stabilityControl: this.config.settings.controls.drivingAssists?.stabilityControl ?? true },
      );
      if (ev.hitWall) {
        this.audio.playCollision(0.7); this.input.triggerHaptic(55);
        this.camShake = Math.min(1, this.camShake + 0.45);
        if (this.sparkSystem) this.sparkSystem.manualEmitCount = 26;
      }
      if (ev.hitBoostPad) { this.audio.playNitroBurst('perfect'); this.showBanner('BOOST PAD!', 0.85); }
      if (ev.landedHard) { this.camShake = Math.min(1, this.camShake + 0.25); this.input.triggerHaptic(30); }

      const allStates = [this.playerState, ...this.opponents.map((o) => o.meta.state)];
      for (const o of this.opponents) {
        if (o.meta.eliminated) continue;
        const aiIn = computeOpponentInput(o.meta, this.spline, this.playerState, allStates, FIXED, { enableRubberBand: true });
        stepVehiclePhysics(o.meta.state, aiIn, o.meta.vehicle.stats, this.spline, this.config.track.surface, this.activeWeather, FIXED, { isAI: true });
        this.trackOpponentProgress(o.meta);
      }
      for (const o of this.opponents) {
        if (!o.meta.eliminated && resolveCarCollision(this.playerState, o.meta.state)) {
          this.audio.playCollision(0.85); this.input.triggerHaptic(65);
          this.camShake = Math.min(1, this.camShake + 0.5);
        }
      }
      this.trackPlayerProgress();
      this.rapier.syncAndStep([{ id: 'player', state: this.playerState }, ...this.opponents.filter((o) => !o.meta.eliminated).map((o) => ({ id: o.meta.id, state: o.meta.state }))]);
      this.checkSpecialModes(FIXED);
    }

    if (!this.finished) {
      this.sampleTimer += dt;
      if (this.sampleTimer >= 0.25) {
        this.sampleTimer = 0;
        const accelMs2 = (this.playerState.speedMs - this.prevSpeedMs) / 0.25;
        this.prevSpeedMs = this.playerState.speedMs;
        this.telemetrySamples.push({
          timeMs: this.raceTimeMs, speedKmh: Math.round(this.playerState.speedKmh),
          accelMs2: Number(accelMs2.toFixed(2)), brake: pInput.brake, throttle: pInput.throttle,
          nitroMode: this.playerState.nitroMode, driftAngleDeg: Number(this.playerState.driftAngleDeg.toFixed(1)),
          lateralOffset: Number(this.playerState.lateralOffset.toFixed(2)), lap: this.playerLap,
        });
      }
      this.replayTimer += dt;
      if (this.replayTimer >= 0.08) {
        this.replayTimer = 0;
        this.replaySamples.push({
          t: Math.round(this.raceTimeMs),
          x: Number(this.playerState.x.toFixed(2)), y: Number(this.playerState.y.toFixed(2)), z: Number(this.playerState.z.toFixed(2)),
          yaw: Number(this.playerState.yaw.toFixed(3)), pitch: Number(this.playerState.pitch.toFixed(3)), roll: Number(this.playerState.roll.toFixed(3)),
          steer: Number(this.playerState.wheelAngle.toFixed(2)),
          nitro: this.playerState.nitroMode === 'shockwave' ? 4 : this.playerState.nitroMode === 'maximum' ? 3 : this.playerState.nitroMode === 'perfect' ? 2 : this.playerState.nitroMode === 'standard' ? 1 : 0,
          braking: pInput.brake,
        });
      }
    }

    this.audio.updateRaceTelemetry({
      rpm: this.playerState.rpm, maxRpm: this.playerState.maxRpm, speedKmh: this.playerState.speedKmh,
      isDrifting: this.playerState.isDrifting, nitroMode: this.playerState.nitroMode, weather: this.activeWeather,
      active: !this.paused && !this.finished, wetness: this.wetnessCtrl?.wetness ?? 0, inTunnel: Boolean(this.spline.samples[this.playerState.closestIndex]?.tunnel),
    });

    // Slipstream detection behind opponent within 18m ahead & 3.2m lateral
    this.slipstreaming = false;
    if (this.playerState.speedKmh > 140) {
      const fx = Math.sin(this.playerState.yaw); const fz = Math.cos(this.playerState.yaw);
      for (const o of this.opponents) {
        const dx = o.meta.state.x - this.playerState.x; const dz = o.meta.state.z - this.playerState.z;
        const fwd = dx * fx + dz * fz;
        const lat = Math.abs(-dx * fz + dz * fx);
        if (fwd > 4 && fwd < 22 && lat < 3.0) { this.slipstreaming = true; break; }
      }
    }
    // Persistent tyre skid marks when drifting
    if (this.playerState.isDrifting && !this.playerState.airborne) {
      this.skidTimer += dt;
      if (this.skidTimer >= 0.045) {
        this.skidTimer = 0;
        const rx = Math.cos(this.playerState.yaw) * 0.85; const rz = -Math.sin(this.playerState.yaw) * 0.85;
        const bx = -Math.sin(this.playerState.yaw) * 1.45; const bz = -Math.cos(this.playerState.yaw) * 1.45;
        this.stampSkid(this.playerState.x - rx + bx, this.playerState.y, this.playerState.z - rz + bz, this.playerState.yaw);
        this.stampSkid(this.playerState.x + rx + bx, this.playerState.y, this.playerState.z + rz + bz, this.playerState.yaw);
      }
    }
    // Adaptive resolution scaling when FPS drops
    if (this.config.settings.graphics.adaptiveResolution && this.instance) {
      this.adaptiveTimer += dt;
      if (this.adaptiveTimer >= 2.2) {
        this.adaptiveTimer = 0;
        const fps = this.instance.engine.getFps();
        if (fps < 26 && this.curScale > 0.55) {
          this.curScale = Math.max(0.55, this.curScale - 0.1);
          this.instance.engine.setHardwareScalingLevel(1 / this.curScale);
        } else if (fps > 52 && this.curScale < this.config.settings.graphics.resolutionScale) {
          this.curScale = Math.min(this.config.settings.graphics.resolutionScale, this.curScale + 0.05);
          this.instance.engine.setHardwareScalingLevel(1 / this.curScale);
        }
      }
    }
    const inTunnel = Boolean(this.spline.samples[this.playerState.closestIndex]?.tunnel);
    this.wetnessCtrl?.update(dt);
    const wetVal = this.wetnessCtrl?.wetness ?? 0;
    this.splashSystem?.update(
      this.playerState.x,
      this.playerState.y,
      this.playerState.z,
      this.playerState.yaw,
      this.playerState.speedKmh,
      wetVal,
      this.playerState.driftAngleDeg,
      this.playerState.wheelAngle,
      inTunnel,
    );
    this.headlightVol?.updateHeadlights(
      this.headlightsOn,
      wetVal,
      this.activeWeather === 'fog' ? 0.85 : this.activeWeather === 'rain' || this.activeWeather === 'thunderstorm' ? 0.55 : 0.08,
    );
    if (this.exhaustSystem) {
      this.exhaustSystem.emitRate = this.playerState.nitroMode === 'shockwave' ? 95 : this.playerState.nitroMode !== 'none' ? 52 : this.playerState.speedKmh > 190 ? 12 : 0;
    }
    if (this.scene) {
      applyFogController(this.scene, this.config.track, this.activeWeather, this.isNightScene, inTunnel, wetVal);
      updateShadowWeatherResponse(this.shadows, this.activeWeather, wetVal, this.scene);
    }
    this.pipeline?.updateSpeedBlur(
      this.playerState.speedKmh,
      this.playerState.nitroMode !== 'none',
      this.config.settings.graphics.motionBlurQuality ?? (this.config.settings.graphics.motionBlur ? 'medium' : 'off'),
      this.config.settings.graphics.reducedMotion,
    );
    if (this.smokeSystem) {
      this.smokeSystem.emitRate =
        this.playerState.isDrifting || (this.playerState.surface === 'sand' && this.playerState.speedKmh > 60)
          ? 120 : this.playerState.nitroMode !== 'none' ? 35 : 0;
    }
    if (this.weatherSystem) {
      const targetRain = inTunnel ? 0 : Math.round((this.activeWeather === 'thunderstorm' ? 460 : this.activeWeather === 'rain' ? 320 : this.activeWeather === 'snow' ? 190 : 120) * this.config.settings.graphics.weatherIntensity);
      this.weatherSystem.emitRate = targetRain;
      this.weatherSystem.emitter = new Vector3(
        this.playerState.x + Math.sin(this.playerState.yaw) * 16,
        this.playerState.y + 18,
        this.playerState.z + Math.cos(this.playerState.yaw) * 16,
      );
    }

    const physMs = performance.now() - physStart;
    this.perfMonitor.recordFrame(dt * 1000, physMs);
    if (this.scene && this.hudTimer === 0) { this.perfMonitor.snapshot({ drawCalls: 0, activeMeshes: this.scene.getActiveMeshes().length, activeTriangles: Math.round(this.scene.getActiveIndices() / 3) }); }
    this.syncVisuals(pInput.brake > 0.25);
    this.updateCamera(dt, this.input.isLookBack());
    this.pushHud(dt);
  }

  private tickReplay(dt: number) {
    const samples = this.config.replayMode?.samples ?? [];
    if (samples.length < 2) return;
    const maxT = samples[samples.length - 1].t;
    this.replayPlaybackMs = (this.replayPlaybackMs + dt * 1000 * this.replaySpeed) % Math.max(1, maxT);
    let idx = 0;
    while (idx < samples.length - 2 && samples[idx + 1].t < this.replayPlaybackMs) idx++;
    const a = samples[idx]; const b = samples[idx + 1];
    const span = Math.max(1, b.t - a.t);
    const f = Math.max(0, Math.min(1, (this.replayPlaybackMs - a.t) / span));
    this.playerState.x = a.x + (b.x - a.x) * f;
    this.playerState.y = a.y + (b.y - a.y) * f;
    this.playerState.z = a.z + (b.z - a.z) * f;
    this.playerState.yaw = a.yaw + (b.yaw - a.yaw) * f;
    this.playerState.pitch = a.pitch + (b.pitch - a.pitch) * f;
    this.playerState.roll = a.roll + (b.roll - a.roll) * f;
    this.playerState.wheelAngle = a.steer;
    this.playerState.nitroMode = a.nitro === 4 ? 'shockwave' : a.nitro === 3 ? 'maximum' : a.nitro === 2 ? 'perfect' : a.nitro === 1 ? 'standard' : 'none';
    this.playerState.speedKmh = (Math.hypot(b.x - a.x, b.z - a.z) / (span / 1000)) * 3.6;
    this.syncVisuals(a.braking > 0.25);
    this.updateCamera(dt, false);
    this.pushHud(dt);
  }

  private trackPlayerProgress() {
    if (this.finished) return;
    const p = this.playerState.progress;
    const secIdx = Math.floor(p * 4);
    if (secIdx > this.lastSectorIdx) {
      this.sectorTimesMs.push(Math.round(this.raceTimeMs - this.playerLapStartMs));
      this.lastSectorIdx = secIdx;
    }
    const curCp = Math.floor(p * this.spline.checkpointIndices.length);
    if (curCp > this.lastCheckpointPassed) {
      this.lastCheckpointPassed = curCp;
      this.checkpointFlash = 1.0;
      if (this.config.mode === 'checkpoint') {
        this.checkpointTimerSec = Math.min(35, this.checkpointTimerSec + 9.5);
        this.showBanner('CHECKPOINT +9.5s', 1.1);
      }
    }
    if (p > this.maxProgress && p - this.maxProgress < 0.25) this.maxProgress = p;
    if (this.maxProgress > 0.82 && p < 0.14) {
      const lapMs = Math.round(this.raceTimeMs - this.playerLapStartMs);
      this.lapTimesMs.push(lapMs);
      if (this.bestLapMs === null || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
      this.playerLapStartMs = this.raceTimeMs;
      this.maxProgress = p;
      this.lastSectorIdx = 0;
      this.lastCheckpointPassed = 0;
      if (this.config.mode !== 'freedrive') {
        if (this.playerLap >= this.totalLaps) this.finishRace(false);
        else { this.playerLap++; this.showBanner(`LAP ${this.playerLap}/${this.totalLaps}`, 1.8); this.audio.playCountdown(false); }
      }
    }
  }

  private trackOpponentProgress(o: OpponentRacer) {
    const p = o.state.progress;
    if (p > o.maxProgressReached && p - o.maxProgressReached < 0.25) o.maxProgressReached = p;
    if (o.maxProgressReached > 0.82 && p < 0.14) {
      const lapMs = Math.round(this.raceTimeMs - o.currentLapStartMs);
      if (o.bestLapMs === 0 || lapMs < o.bestLapMs) o.bestLapMs = lapMs;
      o.currentLapStartMs = this.raceTimeMs;
      o.maxProgressReached = p;
      if (!o.finished && o.lap >= this.totalLaps) { o.finished = true; o.finishTimeMs = Math.round(this.raceTimeMs); }
      else o.lap++;
    }
    o.totalProgress = (o.lap - 1) + p;
  }

  private checkSpecialModes(dt: number) {
    if (this.finished) return;
    if (this.config.mode === 'checkpoint') {
      this.checkpointTimerSec -= dt;
      if (this.checkpointTimerSec <= 0) { this.checkpointTimerSec = 0; this.finishRace(true); }
    } else if (this.config.mode === 'elimination') {
      this.eliminationTimerSec -= dt;
      if (this.eliminationTimerSec <= 0) {
        this.eliminationTimerSec = 20;
        const active = this.opponents.filter((o) => !o.meta.eliminated);
        if (active.length === 0) { this.finishRace(false); return; }
        const playerProg = (this.playerLap - 1) + this.playerState.progress;
        const worstOpp = active.sort((a, b) => a.meta.totalProgress - b.meta.totalProgress)[0];
        if (playerProg < worstOpp.meta.totalProgress) {
          this.eliminated = true; this.showBanner('ELIMINATED!', 2.2); this.finishRace(true);
        } else {
          worstOpp.meta.eliminated = true; worstOpp.rig.root.setEnabled(false);
          this.showBanner(`${worstOpp.meta.name} ELIMINATED`, 1.8);
        }
      }
    }
  }

  private getStandings(): RacerResultRow[] {
    const playerProg = (this.playerLap - 1) + this.playerState.progress;
    const rows = [
      {
        id: 'player', name: this.config.settings.driverName, vehicleName: this.config.vehicle.name,
        isPlayer: true, prog: playerProg, finished: this.finished, finishMs: Math.round(this.raceTimeMs),
        bestLapMs: this.bestLapMs ?? Math.round(this.raceTimeMs), driftMeters: Math.round(this.playerState.totalDriftMeters),
      },
      ...this.opponents.filter((o) => !o.meta.isPolice).map((o) => ({
        id: o.meta.id, name: o.meta.name, vehicleName: o.meta.vehicle.name,
        isPlayer: false, prog: o.meta.eliminated ? -1 : o.meta.totalProgress, finished: o.meta.finished,
        finishMs: o.meta.finished ? o.meta.finishTimeMs : Math.round(this.raceTimeMs + Math.max(150, (playerProg - o.meta.totalProgress) * 32000)),
        bestLapMs: o.meta.bestLapMs || Math.round(this.raceTimeMs / Math.max(1, this.playerLap)),
        driftMeters: Math.round(o.meta.state.totalDriftMeters),
      })),
    ];
    rows.sort((a, b) => (a.finished && b.finished ? a.finishMs - b.finishMs : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog));
    const leaderMs = rows[0]?.finishMs ?? 0;
    const pts = [25, 18, 15, 12, 10, 8, 6, 4];
    return rows.map((r, i) => ({
      id: r.id, name: r.name, vehicleName: r.vehicleName, isPlayer: r.isPlayer, position: i + 1,
      finishTimeMs: Math.max(leaderMs, r.finishMs), bestLapMs: r.bestLapMs, driftMeters: r.driftMeters,
      gapMs: i === 0 ? 0 : Math.max(0, r.finishMs - leaderMs), points: pts[i] ?? 2,
    }));
  }

  private finishRace(failedByTimer: boolean) {
    if (this.finished) return;
    this.finished = true;
    this.audio.stopRaceLoops();
    const standings = this.getStandings();
    const playerRow = standings.find((r) => r.isPlayer)!;
    const position = failedByTimer && this.eliminated ? standings.length : playerRow.position;
    const won = !failedByTimer && (
      this.config.mode === 'drift' ? this.playerState.totalDriftMeters >= this.config.track.driftTargetMeters
        : this.config.mode === 'timetrial' || this.config.mode === 'ghost' ? this.raceTimeMs <= this.config.track.bronzeTimeMs
        : position === 1
    );
    this.audio.playFinish(won || position <= 3);

    const telemetry = buildRaceTelemetrySummary({
      samples: this.telemetrySamples,
      lapTimesMs: this.lapTimesMs.length > 0 ? this.lapTimesMs : [Math.round(this.raceTimeMs)],
      sectorTimesMs: this.sectorTimesMs,
      driftDistanceMeters: this.playerState.totalDriftMeters,
      driftScore: this.playerState.driftScore,
      collisionCount: this.playerState.collisionCount,
      brakingEvents: this.playerState.brakingEvents,
      nitroUsagePct: Math.min(100, (this.playerState.nitroUsedTimeSec / Math.max(1, this.raceTimeMs / 1000)) * 100),
      topSpeedReferenceKmh: this.config.vehicle.stats.topSpeedKmh,
    });

    const baseCredits = Math.max(1800, 9500 - (position - 1) * 1400);
    const creditsEarned = failedByTimer ? Math.round(baseCredits * 0.4) : baseCredits + Math.round(this.playerState.totalDriftMeters * 2.2);
    const xpEarned = failedByTimer ? 160 : Math.max(220, 620 - (position - 1) * 75);
    const result: RaceResult = {
      mode: this.config.mode, trackId: this.config.track.id, trackName: this.config.track.name,
      vehicleId: this.config.vehicle.id, vehicleName: this.config.vehicle.name,
      position, totalRacers: standings.length, finishTimeMs: Math.round(this.raceTimeMs),
      bestLapMs: this.bestLapMs ?? Math.round(this.raceTimeMs), won, xpEarned, creditsEarned,
      starsEarned: won ? 3 : position === 2 ? 2 : position === 3 ? 1 : 0,
      newLevel: null, newAchievements: [], standings, telemetry, replaySamples: this.replaySamples,
      recordedAt: new Date().toISOString(), careerEventId: this.config.careerEventId,
    };
    setTimeout(() => { if (!this.disposed) this.callbacks.onRaceFinish(result); }, 950);
  }

  private syncVisuals(braking: boolean) {
    if (this.playerRig) {
      updateVehicleRigVisuals(this.playerRig, {
        x: this.playerState.x, y: this.playerState.y, z: this.playerState.z,
        yaw: this.playerState.yaw, pitch: this.playerState.pitch, roll: this.playerState.roll,
        wheelAngle: this.playerState.wheelAngle, wheelSpin: this.playerState.wheelSpin,
        suspensionBounce: this.playerState.suspensionBounce, braking, headlightsOn: this.headlightsOn,
        nitroMode: this.playerState.nitroMode, timeSec: this.totalTimeSec,
      });
    }
    for (const o of this.opponents) {
      if (o.meta.eliminated) continue;
      updateVehicleRigVisuals(o.rig, {
        x: o.meta.state.x, y: o.meta.state.y, z: o.meta.state.z,
        yaw: o.meta.state.yaw, pitch: o.meta.state.pitch, roll: o.meta.state.roll,
        wheelAngle: o.meta.state.wheelAngle, wheelSpin: o.meta.state.wheelSpin,
        suspensionBounce: o.meta.state.suspensionBounce,
        braking: o.meta.state.speedKmh > 120 && o.meta.state.nitroMode === 'none',
        headlightsOn: this.headlightsOn, nitroMode: o.meta.state.nitroMode, timeSec: this.totalTimeSec,
      });
    }
    if (this.ghostRig && this.config.ghostRecording) {
      const gs = this.config.ghostRecording.samples;
      let idx = 0;
      while (idx < gs.length - 2 && gs[idx + 1].t < this.raceTimeMs) idx++;
      const a = gs[idx]; const b = gs[idx + 1];
      if (a && b) {
        const f = Math.max(0, Math.min(1, (this.raceTimeMs - a.t) / Math.max(1, b.t - a.t)));
        updateVehicleRigVisuals(this.ghostRig, {
          x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f,
          yaw: a.yaw + (b.yaw - a.yaw) * f, pitch: a.pitch, roll: a.roll, wheelAngle: a.steer,
          wheelSpin: this.totalTimeSec * 25, suspensionBounce: 0, braking: false, headlightsOn: false,
          nitroMode: 'none', timeSec: this.totalTimeSec,
        });
      }
    }
  }

  private updateCamera(dt: number, lookBack: boolean) {
    if (!this.camera) return;
    const st = this.playerState;
    const yaw = lookBack ? st.yaw + Math.PI : st.yaw;
    const fwdX = Math.sin(yaw); const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw); const rightZ = -Math.sin(yaw);
    const desiredPos = new Vector3(); const desiredTarget = new Vector3();
    let targetFov = 0.92;
    const sr = Math.min(1, st.speedKmh / 420);

    if (this.cameraMode === 'chase' || lookBack) {
      const dist = 6.9 + (st.nitroMode !== 'none' ? 0.9 : 0);
      const driftShift = -st.driftAngleDeg * 0.025;
      desiredPos.set(st.x - fwdX * dist + rightX * driftShift, st.y + 2.45 + (st.airborne ? 0.5 : 0), st.z - fwdZ * dist + rightZ * driftShift);
      desiredTarget.set(st.x + fwdX * 11, st.y + 1.05, st.z + fwdZ * 11);
      targetFov = 0.9 + sr * 0.24 + (st.nitroMode === 'shockwave' ? 0.16 : st.nitroMode !== 'none' ? 0.09 : 0);
    } else if (this.cameraMode === 'far') {
      desiredPos.set(st.x - fwdX * 9.8, st.y + 3.4, st.z - fwdZ * 9.8);
      desiredTarget.set(st.x + fwdX * 14, st.y + 1.0, st.z + fwdZ * 14);
      targetFov = 0.9 + sr * 0.2;
    } else if (this.cameraMode === 'cinematic') {
      const ca = this.totalTimeSec * 0.32;
      desiredPos.set(st.x - fwdX * 8.2 + Math.sin(ca) * 5.2, st.y + 2.8 + Math.cos(ca * 0.7) * 0.8, st.z - fwdZ * 8.2 + Math.cos(ca) * 4.2);
      desiredTarget.set(st.x + fwdX * 4, st.y + 0.9, st.z + fwdZ * 4);
      targetFov = 0.84;
    } else if (this.cameraMode === 'close') {
      desiredPos.set(st.x - fwdX * 5.2, st.y + 1.9, st.z - fwdZ * 5.2);
      desiredTarget.set(st.x + fwdX * 12, st.y + 1.0, st.z + fwdZ * 12);
      targetFov = 0.96 + sr * 0.2;
    } else if (this.cameraMode === 'hood') {
      desiredPos.set(st.x + fwdX * 0.6, st.y + 1.18, st.z + fwdZ * 0.6);
      desiredTarget.set(st.x + fwdX * 22, st.y + 0.95, st.z + fwdZ * 22);
      targetFov = 0.98 + sr * 0.2;
    } else if (this.cameraMode === 'cockpit') {
      desiredPos.set(st.x - fwdX * 0.25, st.y + 1.12, st.z - fwdZ * 0.25);
      desiredTarget.set(st.x + fwdX * 20, st.y + 1.0, st.z + fwdZ * 20);
      targetFov = 1.02 + sr * 0.14;
    } else if (this.cameraMode === 'bumper') {
      desiredPos.set(st.x + fwdX * 2.1, st.y + 0.56, st.z + fwdZ * 2.1);
      desiredTarget.set(st.x + fwdX * 26, st.y + 0.58, st.z + fwdZ * 26);
      targetFov = 1.08 + sr * 0.22;
    } else {
      const ang = this.totalTimeSec * 0.55;
      desiredPos.set(st.x + Math.sin(ang) * 9.5, st.y + 3.8, st.z + Math.cos(ang) * 9.5);
      desiredTarget.set(st.x, st.y + 0.9, st.z);
      targetFov = 0.88;
    }

    const f = Math.min(1, dt * (this.cameraMode === 'chase' ? 8.5 : 24));
    this.camPos = Vector3.Lerp(this.camPos, desiredPos, f);
    this.camTarget = Vector3.Lerp(this.camTarget, desiredTarget, Math.min(1, dt * 14));
    let shakeX = 0; let shakeY = 0;
    if (this.config.settings.graphics.cameraShake && !this.config.settings.graphics.reducedMotion) {
      const amt = this.camShake * 0.35 + (st.nitroMode === 'shockwave' ? 0.16 : st.nitroMode !== 'none' ? 0.06 : 0);
      if (amt > 0.005) { shakeX = (Math.random() - 0.5) * amt; shakeY = (Math.random() - 0.5) * amt; }
    }
    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    this.camera.setTarget(this.camTarget);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 7);
  }

  private pushHud(dt: number) {
    this.hudTimer += dt;
    if (this.hudTimer < 0.05) return;
    this.hudTimer = 0;
    const standings = this.getStandings();
    const playerPos = standings.find((r) => r.isPlayer)?.position ?? 1;
    const totalProg = Math.min(1, Math.max(0, ((this.playerLap - 1) + this.playerState.progress) / Math.max(1, this.totalLaps)));
    const turn = getUpcomingTurn(this.spline, this.playerState.closestIndex, 18);
    const markers: MinimapMarker[] = [
      ...this.opponents.filter((o) => !o.meta.eliminated).map((o) => ({
        id: o.meta.id, x: o.meta.state.x, z: o.meta.state.z, yaw: o.meta.state.yaw,
        kind: (o.meta.isPolice ? 'police' : 'opponent') as MinimapMarker['kind'],
        color: o.meta.isPolice ? '#3b82f6' : '#f43f5e',
      })),
      { id: 'player', x: this.playerState.x, z: this.playerState.z, yaw: this.playerState.yaw, kind: 'player', color: '#ffffff' },
    ];
    const activeCd = Math.max(this.countdownTimer, this.resumeCountdownTimer);
    const cdInt = Math.ceil(activeCd);
    this.callbacks.onHudUpdate({
      speedKmh: Math.round(this.playerState.speedKmh), rpm: Math.round(this.playerState.rpm), maxRpm: this.playerState.maxRpm,
      gear: this.playerState.gear, nitro: this.playerState.nitro, nitroMode: this.playerState.nitroMode,
      perfectZoneStart: this.playerState.perfectZoneStart, perfectZoneEnd: this.playerState.perfectZoneEnd,
      position: playerPos, totalRacers: standings.length, lap: this.playerLap, totalLaps: this.totalLaps,
      distancePercent: Math.round(totalProg * 100), raceTimeMs: this.isReplay ? this.replayPlaybackMs : this.raceTimeMs,
      bestLapMs: this.bestLapMs, currentLapMs: this.raceTimeMs - this.playerLapStartMs,
      countdown: activeCd > 0 ? cdInt : 0, countdownLabel: activeCd > 0 ? (cdInt > 0 ? String(cdInt) : 'GO!') : '',
      driftMeters: Math.round(this.playerState.driftMetersCurrent), totalDriftMeters: Math.round(this.playerState.totalDriftMeters),
      driftScore: Math.round(this.playerState.driftScore), driftCombo: Math.floor(this.playerState.driftCombo),
      isDrifting: this.playerState.isDrifting, wrongWay: this.playerState.wrongWay, finished: this.finished,
      eliminated: this.eliminated, eliminationTimerSec: Math.ceil(this.eliminationTimerSec),
      checkpointTimerSec: Math.ceil(this.checkpointTimerSec), checkpointFlash: this.checkpointFlash,
      turnSignal: turn.dir, turnIntensity: turn.intensity, touchDrive: this.touchDrive, headlightsOn: this.headlightsOn,
      airborne: this.playerState.airborne, collisionFlash: this.playerState.collisionFlash,
      shockwaveActive: this.playerState.nitroMode === 'shockwave',
      speedLinesIntensity: this.config.settings.graphics.reducedMotion ? 0 : Math.max(0, (this.playerState.speedKmh - 230) / 210) + (this.playerState.nitroMode !== 'none' ? 0.35 : 0),
      surface: this.playerState.surface, fps: Math.round(this.instance?.engine.getFps() ?? 60),
      renderBackend: this.backend, cameraMode: this.cameraMode, statusBanner: this.statusBannerTimer > 0 ? this.statusBanner : '',
      minimapMarkers: markers, playerProgress: this.playerState.progress, damageLevel: this.playerState.damageLevel, ghostDeltaMs: null, slipstreaming: this.slipstreaming, inTunnel: Boolean(this.spline.samples[this.playerState.closestIndex]?.tunnel), drivingPreset: this.config.settings.controls.drivingAssists?.preset ?? 'sport', drawCalls: this.lastDrawCalls, activeMeshes: this.scene?.getActiveMeshes().length ?? 0, activeTriangles: Math.round((this.scene?.getActiveIndices() ?? 0) / 3), wetness: Number((this.wetnessCtrl?.wetness ?? 0).toFixed(2)), particleCount: Math.round((this.smokeSystem?.emitRate ?? 0) + (this.weatherSystem?.emitRate ?? 0) + (this.splashSystem?.activeCount ?? 0) + (this.exhaustSystem?.emitRate ?? 0)), frameTimeMs: Number(this.lastFrameMs.toFixed(1)), debugView: this.getDebugView(),
    });
  }

  dispose() {
    this.disposed = true;
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    if (this.onVisChange) document.removeEventListener('visibilitychange', this.onVisChange);
    if (this.onKeyDebug) window.removeEventListener('keydown', this.onKeyDebug);
    this.debugInspector?.dispose();
    this.pipeline?.dispose();
    this.splashSystem?.dispose();
    this.exhaustSystem?.dispose();
    this.headlightVol?.dispose();
    this.skidPool.forEach((m) => m.dispose()); this.skidPool = [];
    this.input?.detach(); this.audio?.dispose();
    this.smokeSystem?.dispose(); this.sparkSystem?.dispose(); this.rapier.dispose(); this.weatherSystem?.dispose();
    this.playerRig?.dispose(); this.ghostRig?.dispose();
    this.opponents.forEach((o) => o.rig.dispose());
    this.builtTrack?.dispose(); this.scene?.dispose(); this.instance?.dispose();
    this.scene = null; this.instance = null;
  }
}
