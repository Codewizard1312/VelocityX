export type VehicleClass = 'D' | 'C' | 'B' | 'A' | 'S';
export type Drivetrain = 'RWD' | 'AWD' | 'FWD';
export type GraphicsPreset = 'POTATO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
export type DrivingPreset = 'arcade' | 'sport' | 'simulation';
export type HudTheme = 'sport' | 'street' | 'minimal';
export type PaintFinish = 'metallic' | 'matte' | 'pearlescent';
export type QualityTier = 'off' | 'low' | 'medium' | 'high' | 'ultra';
export type RenderBackend = 'WebGPU' | 'WebGL2';
export type ColorGradingProfile = 'auto' | 'studio' | 'neon' | 'alpine' | 'sunset';
export type MotionBlurQuality = 'off' | 'low' | 'medium' | 'high';
export type DevDebugView =
  | 'final'
  | 'albedo'
  | 'normal'
  | 'roughness'
  | 'metallic'
  | 'ao'
  | 'wetness'
  | 'depth';

export type WeatherType =
  | 'clear'
  | 'cloudy'
  | 'rain'
  | 'fog'
  | 'snow'
  | 'dust'
  | 'thunderstorm';

export type TimeOfDay = 'sunrise' | 'day' | 'sunset' | 'night';

export type GameMode =
  | 'quick'
  | 'career'
  | 'timetrial'
  | 'drift'
  | 'elimination'
  | 'checkpoint'
  | 'freedrive'
  | 'championship'
  | 'ghost';

export type CameraMode =
  | 'chase'
  | 'close'
  | 'far'
  | 'hood'
  | 'bumper'
  | 'cockpit'
  | 'cinematic'
  | 'replay';

export type NitroMode = 'none' | 'standard' | 'perfect' | 'maximum' | 'shockwave';

export type SurfaceType = 'asphalt' | 'wet' | 'sand' | 'snow' | 'grass' | 'curb';

export type AIPersonality =
  | 'aggressive'
  | 'defensive'
  | 'technical'
  | 'balanced'
  | 'risk-taking';

export type ScreenId =
  | 'menu'
  | 'race-setup'
  | 'career'
  | 'garage'
  | 'events'
  | 'leaderboards'
  | 'achievements'
  | 'settings'
  | 'credits'
  | 'loading'
  | 'racing'
  | 'results'
  | 'replay';

export type DrivingStyle =
  | 'Apex Precision'
  | 'Drift Specialist'
  | 'Nitro Aggressor'
  | 'Balanced Racer'
  | 'Rookie Explorer';

export type WheelStyle = 'aero' | 'multi-spoke' | 'turbine' | 'carbon-blade' | 'gold-mesh';
export type DecalStyle = 'none' | 'racing-stripe' | 'cyber-lines' | 'apex-chevron' | 'velocity-pro';

export interface VehicleStats {
  topSpeedKmh: number;
  acceleration: number; // 0-100 arcade index
  handling: number; // 0-100
  braking: number; // 0-100
  grip: number; // 0-100
  nitroCapacity: number; // 0-100
  massKg: number;
  maxTorqueNm: number;
  gearRatios: number[];
  finalDrive: number;
  downforce: number; // 0.3 - 1.4
  dragCoeff: number;
}

export interface VehicleBodySpec {
  length: number;
  width: number;
  height: number;
  wheelRadius: number;
  wheelWidth: number;
  cabinOffsetZ: number;
  cabinLength: number;
  cabinHeight: number;
  wingStyle: 'none' | 'lip' | 'gt' | 'swan' | 'hyper-x';
  tailStyle: 'bar' | 'dual' | 'x-blade' | 'cyber-v' | 'halo';
  exhaustLayout: 'dual-low' | 'quad-low' | 'dual-high' | 'center-tri';
  finSpine: boolean;
  splitterSize: number;
  diffuserFins: number;
}

export interface VehicleSpec {
  id: string;
  name: string;
  brand: string;
  vehicleClass: VehicleClass;
  drivetrain: Drivetrain;
  price: number;
  unlockLevel: number;
  defaultColor: string;
  accentColor: string;
  interiorColor: string;
  stats: VehicleStats;
  body: VehicleBodySpec;
  tagline: string;
}

export interface VehicleUpgradeLevels {
  topSpeed: number; // 0..5
  acceleration: number;
  handling: number;
  nitro: number;
  brakes: number;
}

export interface VehicleCustomization {
  paintColor: string;
  accentColor: string;
  wheelStyle: WheelStyle;
  wheelColor: string;
  decalStyle: DecalStyle;
  caliperColor: string;
  metallic: number; // 0..1
  clearcoat: number; // 0..1
  finish?: PaintFinish;
  windowTint?: number;
}

export interface OwnedVehicleState {
  unlocked: boolean;
  upgrades: VehicleUpgradeLevels;
  customization: VehicleCustomization;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TrackControlPoint {
  x: number;
  y: number;
  z: number;
  width?: number;
  bank?: number; // radians
  tunnel?: boolean;
  bridge?: boolean;
  ramp?: boolean;
  boostPad?: boolean;
  neonZone?: boolean;
  checkpoint?: boolean;
}

export interface TrackThemePalette {
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  groundColor: string;
  roadColor: string;
  lineColor: string;
  curbA: string;
  curbB: string;
  accentColor: string;
  ambientColor: string;
  sunColor: string;
  sunIntensity: number;
  buildingColors: string[];
}

export interface TrackSpec {
  id: string;
  name: string;
  location: string;
  description: string;
  laps: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  unlockLevel: number;
  defaultWeather: WeatherType;
  defaultTimeOfDay: TimeOfDay;
  surface: SurfaceType;
  environmentType: 'tokyo' | 'dubai' | 'himalaya' | 'monaco' | 'singapore' | 'gp';
  hasSecurityChase: boolean;
  hasOcean: boolean;
  hasMountains: boolean;
  hasForest: boolean;
  hasBuildings: boolean;
  hasGrandstands: boolean;
  palette: TrackThemePalette;
  goldTimeMs: number;
  silverTimeMs: number;
  bronzeTimeMs: number;
  driftTargetMeters: number;
  controlPoints: TrackControlPoint[];
}

export interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  ry: number;
  rz: number;
  nx: number;
  ny: number;
  nz: number;
  width: number;
  bank: number;
  dist: number; // cumulative meters
  t: number; // 0..1
  curvature: number; // signed horizontal curvature
  tunnel: boolean;
  bridge: boolean;
  ramp: boolean;
  boostPad: boolean;
  neonZone: boolean;
}

export interface KeyBindings {
  accelerate: string;
  brake: string;
  left: string;
  right: string;
  drift: string;
  nitro: string;
  camera: string;
  reset: string;
  lookBack: string;
  horn: string;
  headlights: string;
  pause: string;
  upshift: string;
  downshift: string;
  touchdrive: string;
}

export interface DrivingAssists {
  preset: DrivingPreset;
  abs: boolean;
  tractionControl: boolean;
  stabilityControl: boolean;
  brakeBias: number; // 0.5..0.75 front bias
}

export interface ControlSettings {
  keyBindings: KeyBindings;
  steeringSensitivity: number; // 0.5..2.0
  deadzone: number; // 0.02..0.3
  touchMode: 'buttons' | 'wheel' | 'tilt';
  autoAccelerate: boolean;
  assistedSteering: boolean;
  manualTransmission: boolean;
  vibration: boolean;
  showTouchControls: 'auto' | 'always' | 'never';
  touchOpacity: number;
  touchScale: number;
  drivingAssists: DrivingAssists;
}

export interface AudioSettings {
  masterVolume: number;
  engineVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  tyreVolume?: number;
  musicVolume: number;
  uiVolume: number;
  muted: boolean;
}

export interface GraphicsSettings {
  preset: GraphicsPreset;
  resolutionScale: number; // 0.5..1.25
  shadows: boolean;
  bloom: boolean;
  motionBlur: boolean;
  cameraShake: boolean;
  particles: boolean;
  reflections: boolean;
  weatherIntensity: number; // 0..1
  opponentCount: number; // 3..7
  reducedMotion: boolean;
  colorblindMode: boolean;
  textScale: number; // 0.9..1.25
  fpsLimit: number;
  adaptiveResolution: boolean;
  shadowQuality: QualityTier;
  reflectionQuality: QualityTier;
  particleQuality: QualityTier;
  antialiasing: boolean;
  depthOfField: boolean;
  hudTheme?: HudTheme;
  showRacingLine?: boolean;
  colorGradingProfile?: ColorGradingProfile;
  proceduralNoise?: boolean;
  normalMaps?: boolean;
  roughnessQuality?: QualityTier;
  ambientOcclusion?: QualityTier;
  hdriQuality?: QualityTier;
  subsurfaceScattering?: boolean;
  rainQuality?: QualityTier;
  waterSplashQuality?: QualityTier;
  volumetricLighting?: QualityTier;
  motionBlurQuality?: MotionBlurQuality;
  devDebugView?: DevDebugView;
  showDevDiagnostics?: boolean;
}

export interface GameSettings {
  controls: ControlSettings;
  audio: AudioSettings;
  graphics: GraphicsSettings;
  driverName: string;
  preferredTimeOfDay: TimeOfDay | 'track';
  preferredWeather: WeatherType | 'track';
  difficulty: 'easy' | 'normal' | 'hard' | 'adaptive';
}

export interface MinimapMarker {
  id: string;
  x: number;
  z: number;
  yaw: number;
  kind: 'player' | 'opponent' | 'police' | 'checkpoint' | 'ghost';
  color: string;
}

export interface HUDTelemetrySnapshot {
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: number; // 0 = N, -1 = R, 1..8
  nitro: number; // 0..100
  nitroMode: NitroMode;
  perfectZoneStart: number;
  perfectZoneEnd: number;
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  distancePercent: number;
  raceTimeMs: number;
  bestLapMs: number | null;
  currentLapMs: number;
  countdown: number; // 3,2,1,0 (0 = GO / hidden after)
  countdownLabel: string;
  driftMeters: number;
  totalDriftMeters: number;
  driftScore: number;
  driftCombo: number;
  isDrifting: boolean;
  wrongWay: boolean;
  finished: boolean;
  eliminated: boolean;
  eliminationTimerSec: number;
  checkpointTimerSec: number;
  checkpointFlash: number;
  turnSignal: -1 | 0 | 1; // -1 left, 0 straight, 1 right
  turnIntensity: number; // 0..1
  touchDrive: boolean;
  headlightsOn: boolean;
  airborne: boolean;
  collisionFlash: number;
  shockwaveActive: boolean;
  speedLinesIntensity: number;
  surface: SurfaceType;
  fps: number;
  renderBackend: RenderBackend;
  cameraMode: CameraMode;
  statusBanner: string;
  minimapMarkers: MinimapMarker[];
  playerProgress: number; // 0..1
  damageLevel: number; // 0..1
  ghostDeltaMs: number | null;
  slipstreaming: boolean;
  inTunnel: boolean;
  drivingPreset: DrivingPreset;
  drawCalls: number;
  activeMeshes: number;
  activeTriangles: number;
  wetness?: number;
  particleCount?: number;
  frameTimeMs?: number;
  debugView?: DevDebugView;
}

export interface TelemetrySample {
  timeMs: number;
  speedKmh: number;
  accelMs2: number;
  brake: number;
  throttle: number;
  nitroMode: NitroMode;
  driftAngleDeg: number;
  lateralOffset: number; // distance from racing line center
  lap: number;
}

export interface ReplaySample {
  t: number; // ms
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  steer: number;
  nitro: number; // 0..4
  braking: number; // 0..1
}

export interface GhostRecording {
  trackId: string;
  vehicleId: string;
  lapTimeMs: number;
  driverName: string;
  recordedAt: string;
  samples: ReplaySample[];
}

export interface RacerResultRow {
  id: string;
  name: string;
  vehicleName: string;
  isPlayer: boolean;
  position: number;
  finishTimeMs: number;
  bestLapMs: number;
  driftMeters: number;
  gapMs: number;
  points: number;
}

export interface RaceTelemetrySummary {
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  lapTimesMs: number[];
  sectorTimesMs: number[];
  brakingEvents: number;
  driftDistanceMeters: number;
  driftScore: number;
  nitroUsagePct: number;
  collisionCount: number;
  consistencyScore: number; // 0..100
  avgLineDeviationMeters: number;
  drivingStyle: DrivingStyle;
  predictedNextLapMs: number;
  recommendations: string[];
  samples: TelemetrySample[];
}

export interface RaceResult {
  mode: GameMode;
  trackId: string;
  trackName: string;
  vehicleId: string;
  vehicleName: string;
  position: number;
  totalRacers: number;
  finishTimeMs: number;
  bestLapMs: number;
  won: boolean;
  xpEarned: number;
  creditsEarned: number;
  starsEarned: number;
  newLevel: number | null;
  newAchievements: string[];
  standings: RacerResultRow[];
  telemetry: RaceTelemetrySummary;
  replaySamples: ReplaySample[];
  recordedAt: string;
  careerEventId?: string;
}

export interface CareerEvent {
  id: string;
  chapter: number;
  title: string;
  trackId: string;
  mode: GameMode;
  vehicleClass: VehicleClass;
  laps: number;
  difficulty: 'easy' | 'normal' | 'hard';
  rewardCredits: number;
  rewardXp: number;
  targetText: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  rewardCredits: number;
}

export interface LeaderboardEntry {
  id: string;
  driverName: string;
  trackId: string;
  trackName: string;
  vehicleId: string;
  vehicleName: string;
  mode: GameMode;
  lapTimeMs: number;
  finishTimeMs: number;
  driftMeters: number;
  date: string;
  scope: 'local';
}

export interface AISkillProfile {
  skillIndex: number; // 0..100
  racesAnalyzed: number;
  avgCornerSpeedRatio: number;
  avgCollisionRate: number;
  avgDriftEfficiency: number;
  avgConsistency: number;
  drivingStyle: DrivingStyle;
  adaptiveDifficultyOffset: number; // -0.18..+0.22
}

export interface SaveData {
  version: number;
  profile: {
    driverName: string;
    xp: number;
    level: number;
    credits: number;
    totalRaces: number;
    totalWins: number;
    totalDistanceKm: number;
    totalDriftMeters: number;
    bestSpeedKmh: number;
    careerStars: Record<string, number>;
  };
  vehicles: Record<string, OwnedVehicleState>;
  selectedVehicleId: string;
  selectedTrackId: string;
  unlockedTracks: string[];
  achievements: string[];
  personalRecords: Record<string, { bestLapMs: number; bestFinishMs: number; bestDriftMeters: number }>;
  leaderboards: LeaderboardEntry[];
  ghosts: Record<string, GhostRecording>;
  aiSkill: AISkillProfile;
  settings: GameSettings;
}
