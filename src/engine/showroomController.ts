import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  Plane,
  PointLight,
  Scene,
  StandardMaterial,
  Texture,
  Vector3,
} from '@babylonjs/core';
import type { GraphicsSettings, VehicleCustomization, VehicleSpec } from '../types/game';
import { createGraphicsEngine, type EngineInstance } from './engineFactory';
import { createCarbonTextures, createPlateTexture, type TextureBundle } from '../rendering/textures';
import { applyRealHDRI } from '../rendering/environmentIBL';
import { PlanarReflectionSystem } from '../rendering/reflections/planarReflections';
import { buildShowroomVolumetricShafts } from '../rendering/lighting/volumetricLighting';
import { RenderPipeline } from '../rendering/postprocessing/renderPipeline';
import { loadRealGlbVehicleRig, hasRealGlbForVehicle } from '../rendering/vehicleAssetLoader';
import {
  applyCustomizationToRig,
  buildVehicleRig,
  updateVehicleRigVisuals,
  type VehicleRig,
} from '../rendering/vehicleBuilder';

export type ShowroomCameraPreset = 'front34' | 'rear34' | 'side' | 'wheel';

export class ShowroomController {
  private instance: EngineInstance | null = null;
  private scene: Scene | null = null;
  private camera: ArcRotateCamera | null = null;
  private rig: VehicleRig | null = null;
  private planar: PlanarReflectionSystem | null = null;
  private pipeline: RenderPipeline | null = null;
  private textures: Partial<TextureBundle> = {};
  private disposed = false;
  private loadToken = 0;
  private autoSpin = true;
  private spinAngle = 0;
  private onResize?: () => void;

  async init(
    canvas: HTMLCanvasElement,
    spec: VehicleSpec,
    customization: VehicleCustomization,
    graphics: GraphicsSettings,
    interactive = true,
  ) {
    this.instance = await createGraphicsEngine(canvas, { ...graphics, preset: 'HIGH' });
    if (this.disposed) {
      this.instance.dispose();
      return;
    }

    const scene = new Scene(this.instance.engine);
    scene.clearColor = new Color4(0.055, 0.062, 0.078, 1);
    this.scene = scene;

    // REAL Poly Haven CC0 studio HDRI (studio_small_09_1k.hdr) for authentic softbox car reflections!
    applyRealHDRI(scene, 'studio', 1.35, 0.4);

    // Unified RenderPipeline (ACES filmic + Automotive Studio colour grading profile)

    const cam = new ArcRotateCamera(
      'showroom-cam',
      Math.PI * 0.26,
      Math.PI * 0.42,
      interactive ? 6.1 : 5.9,
      new Vector3(0, 0.65, 0),
      scene,
    );
    cam.fov = 0.68; // ~39° cinematic automotive lens (no fisheye distortion!)
    cam.lowerRadiusLimit = 2.6;
    cam.upperRadiusLimit = 10.5;
    cam.lowerBetaLimit = 0.22;
    cam.upperBetaLimit = Math.PI * 0.49;
    cam.wheelDeltaPercentage = 0.025;
    if (interactive) {
      cam.attachControl(canvas, true);
      this.autoSpin = false;
    }
    this.camera = cam;
    scene.activeCamera = cam;
    this.pipeline = new RenderPipeline(scene, cam, { ...graphics, preset: 'HIGH' }, 'studio', false);
    if (graphics.volumetricLighting !== 'off') {
      buildShowroomVolumetricShafts(scene);
    }

    // === AUTOMOTIVE STUDIO LIGHTING ===
    const hemi = new HemisphericLight('sh-hemi', new Vector3(0, 1, 0), scene);
    hemi.intensity = 0.72;
    hemi.diffuse = Color3.FromHexString('#dce6f5');
    hemi.groundColor = Color3.FromHexString('#1e222b');

    const key = new DirectionalLight('sh-key', new Vector3(-0.35, -0.85, 0.45), scene);
    key.intensity = 1.75;
    key.diffuse = Color3.FromHexString('#ffffff');

    const fill = new PointLight('sh-fill', new Vector3(5.5, 2.4, 4.5), scene);
    fill.diffuse = Color3.FromHexString('#c8d8f0');
    fill.intensity = 16;

    const rim = new PointLight('sh-rim', new Vector3(-5.2, 2.8, -5.0), scene);
    rim.diffuse = Color3.FromHexString('#00d4ff');
    rim.intensity = 14;

    // === CURVED DARK CHARCOAL STUDIO CYCLORAMA ROOM (no empty black void!) ===
    const wall = MeshBuilder.CreateCylinder(
      'sh-cyclorama',
      { height: 14, diameter: 30, tessellation: 48, sideOrientation: 1 },
      scene,
    );
    wall.position.y = 6.8;
    const wMat = new PBRMaterial('sh-wmat', scene);
    wMat.albedoColor = Color3.FromHexString('#161922');
    wMat.roughness = 0.78;
    wMat.metallic = 0.15;
    wMat.backFaceCulling = false;
    wall.material = wMat;

    // Overhead glowing rectangular studio softbox panels (reflected cleanly on the car body!)
    const softboxMat = new StandardMaterial('sh-softbox', scene);
    softboxMat.emissiveColor = new Color3(1.15, 1.2, 1.28);
    softboxMat.disableLighting = true;
    const softboxMeshes = [];
    for (const sx of [-2.8, 0, 2.8]) {
      const box = MeshBuilder.CreatePlane(`sh-sb-${sx}`, { width: 1.1, height: 8.2 }, scene);
      box.rotation.x = Math.PI * 0.5;
      box.position.set(sx, 5.4, 0);
      box.material = softboxMat;
      softboxMeshes.push(box);
    }

    // Vertical architectural cyan & warm-white accent strips along rear studio wall
    const stripMat = new StandardMaterial('sh-strip', scene);
    stripMat.emissiveColor = Color3.FromHexString('#00d9ff');
    stripMat.disableLighting = true;
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const st = MeshBuilder.CreateBox(`sh-st-${i}`, { width: 0.08, height: 6.2, depth: 0.08 }, scene);
      const ang = Math.PI * 0.5 + i * 0.24;
      st.position.set(Math.cos(ang) * 14.5, 3.1, Math.sin(ang) * 14.5);
      st.material = stripMat;
    }

    // Subtle circular platform ring
    const ring = MeshBuilder.CreateTorus('sh-ring', { diameter: 6.4, thickness: 0.055, tessellation: 64 }, scene);
    ring.position.y = 0.015;
    const rMat = new StandardMaterial('sh-rmat', scene);
    rMat.emissiveColor = Color3.FromHexString('#00d9ff');
    rMat.disableLighting = true;
    ring.material = rMat;

    // === REAL REFLECTIVE POLISHED CONCRETE SHOWROOM FLOOR (MirrorTexture + Poly Haven PBR!) ===
    const floor = MeshBuilder.CreateDisc('sh-floor', { radius: 15.2, tessellation: 48 }, scene);
    floor.rotation.x = Math.PI * 0.5;
    floor.position.y = 0;

    const fMat = new PBRMaterial('sh-fmat', scene);
    const diffTex = new Texture('/assets/textures/concrete/showroom/diffuse.jpg', scene);
    diffTex.uScale = 5; diffTex.vScale = 5;
    const normTex = new Texture('/assets/textures/concrete/showroom/normal.jpg', scene);
    normTex.uScale = 5; normTex.vScale = 5; normTex.level = 0.35;
    const roughTex = new Texture('/assets/textures/concrete/showroom/roughness.jpg', scene);
    roughTex.uScale = 5; roughTex.vScale = 5;
    fMat.albedoTexture = diffTex;
    fMat.albedoColor = Color3.FromHexString('#262b36');
    fMat.bumpTexture = normTex;
    fMat.metallicTexture = roughTex;
    fMat.useRoughnessFromMetallicTextureAlpha = false;
    fMat.useRoughnessFromMetallicTextureGreen = true;
    fMat.roughness = 0.28;
    fMat.metallic = 0.45;
    fMat.environmentIntensity = 1.1;

    // Shared reduced-resolution PlanarReflectionSystem reflecting actual car & overhead softboxes
    const planar = new PlanarReflectionSystem(scene, 'sh-mirror', new Plane(0, -1, 0, 0), graphics.reflectionQuality ?? 'high', 0.36, 18);
    if (planar.mirror) {
      planar.setRenderList([...softboxMeshes, ring]);
      fMat.reflectionTexture = planar.mirror;
    }
    floor.material = fMat;
    this.planar = planar;

    // Minimal procedural textures for fallback cars
    const { carbon } = createCarbonTextures(scene);
    const plate = createPlateTexture(scene);
    this.textures = { carbon, plate };

    await this.setVehicle(spec, customization);

    const engine = this.instance.engine;
    let time = 0;
    engine.runRenderLoop(() => {
      if (this.disposed || !this.scene) return;
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
      time += dt;
      if (this.rig) {
        if (this.autoSpin) this.spinAngle += dt * 0.2;
        updateVehicleRigVisuals(this.rig, {
          x: 0,
          y: 0,
          z: 0,
          yaw: this.spinAngle,
          pitch: 0,
          roll: 0,
          wheelAngle: Math.sin(time * 0.5) * 0.14,
          wheelSpin: 0,
          suspensionBounce: 0,
          braking: false,
          headlightsOn: true,
          nitroMode: 'none',
          timeSec: time,
        });
      }
      this.scene.render();
    });

    this.onResize = () => engine.resize();
    window.addEventListener('resize', this.onResize);
  }

  setCameraPreset(preset: ShowroomCameraPreset) {
    if (!this.camera) return;
    this.autoSpin = false;
    if (preset === 'front34') {
      this.camera.alpha = Math.PI * 0.26;
      this.camera.beta = Math.PI * 0.42;
      this.camera.radius = 6.0;
      this.camera.setTarget(new Vector3(0, 0.65, 0));
    } else if (preset === 'rear34') {
      this.camera.alpha = -Math.PI * 0.74;
      this.camera.beta = Math.PI * 0.41;
      this.camera.radius = 5.9;
      this.camera.setTarget(new Vector3(0, 0.68, 0));
    } else if (preset === 'side') {
      this.camera.alpha = 0;
      this.camera.beta = Math.PI * 0.45;
      this.camera.radius = 6.4;
      this.camera.setTarget(new Vector3(0, 0.62, 0));
    } else if (preset === 'wheel') {
      this.camera.alpha = Math.PI * 0.12;
      this.camera.beta = Math.PI * 0.46;
      this.camera.radius = 2.4;
      this.camera.setTarget(new Vector3(0.88, 0.35, 1.32));
    }
  }

  async setVehicle(spec: VehicleSpec, customization: VehicleCustomization) {
    if (!this.scene) return;
    const token = ++this.loadToken;
    // Load REAL GLB first, then swap cleanly when ready (no empty turntable flash!)
    // Load REAL Khronos CarConcept.glb for flagship Velocity HyperX (and fallback cleanly if missing)
    const glbRig = await loadRealGlbVehicleRig(this.scene, spec, customization, 'showroom-glb', false);
    if (token !== this.loadToken || this.disposed) {
      glbRig?.dispose();
      return;
    }
    if (this.rig) { this.rig.dispose(); this.rig = null; }
    if (glbRig) {
      this.rig = glbRig;
    } else if (this.textures.carbon && this.textures.plate) {
      this.rig = buildVehicleRig(
        this.scene,
        spec,
        customization,
        this.textures as TextureBundle,
        'showroom-fb',
        false,
      );
    }

    if (this.rig && this.planar?.mirror) {
      const carMeshes = this.rig.root.getChildMeshes(false);
      this.planar.setRenderList([
        ...(this.scene.meshes.filter((m) => m.name.startsWith('sh-sb-') || m.name === 'sh-ring')),
        ...carMeshes,
      ]);
    }
  }

  updateCustomization(c: VehicleCustomization) {
    if (!this.rig) return;
    if ((this.rig as any).__applyRealGlbPaint) {
      (this.rig as any).__applyRealGlbPaint(c);
    } else {
      applyCustomizationToRig(this.rig, c);
    }
  }

  dispose() {
    this.disposed = true;
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.rig?.dispose();
    this.pipeline?.dispose();
    this.planar?.dispose();
    this.scene?.dispose();
    this.instance?.dispose();
    this.rig = null;
    this.pipeline = null;
    this.planar = null;
    this.scene = null;
    this.instance = null;
  }
}
