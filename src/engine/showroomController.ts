import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import type { GraphicsSettings, VehicleCustomization, VehicleSpec } from '../types/game';
import { createGraphicsEngine, type EngineInstance } from './engineFactory';
import { createCarbonTextures, createPlateTexture, type TextureBundle } from '../rendering/textures';
import { applyProceduralIBL } from '../rendering/environmentIBL';
import {
  applyCustomizationToRig,
  buildVehicleRig,
  updateVehicleRigVisuals,
  type VehicleRig,
} from '../rendering/vehicleBuilder';

export class ShowroomController {
  private instance: EngineInstance | null = null;
  private scene: Scene | null = null;
  private camera: ArcRotateCamera | null = null;
  private rig: VehicleRig | null = null;
  private textures: Partial<TextureBundle> = {};
  private disposed = false;
  private spinAngle = 0;

  async init(
    canvas: HTMLCanvasElement,
    spec: VehicleSpec,
    customization: VehicleCustomization,
    graphics: GraphicsSettings,
    interactive = true,
  ) {
    this.instance = await createGraphicsEngine(canvas, { ...graphics, preset: 'MEDIUM' });
    if (this.disposed) {
      this.instance.dispose();
      return;
    }

    const scene = new Scene(this.instance.engine);
    scene.clearColor = new Color4(0.035, 0.045, 0.075, 1);
    applyProceduralIBL(scene, '#162848', '#0e1628', '#06080f', '#00d8ff', 1.35);
    this.scene = scene;

    const cam = new ArcRotateCamera(
      'showroom-cam',
      Math.PI * 0.24,
      Math.PI * 0.39,
      interactive ? 7.1 : 6.7,
      new Vector3(0.45, 0.72, 0),
      scene,
    );
    cam.lowerRadiusLimit = 4.2;
    cam.upperRadiusLimit = 11.5;
    cam.lowerBetaLimit = 0.25;
    cam.upperBetaLimit = Math.PI * 0.48;
    if (interactive) {
      cam.attachControl(canvas, true);
    }
    this.camera = cam;

    // Cinematic dark motorsport studio lighting
    const hemi = new HemisphericLight('sh-hemi', new Vector3(0, 1, 0), scene);
    hemi.intensity = 1.35;
    hemi.diffuse = Color3.FromHexString('#94b8e8');
    hemi.groundColor = Color3.FromHexString('#111622');

    const key = new DirectionalLight('sh-key', new Vector3(-0.5, -0.8, 0.6), scene);
    key.intensity = 3.2;
    key.diffuse = Color3.FromHexString('#ffffff');

    const rimBlue = new PointLight('sh-rim-b', new Vector3(-5, 3, -5), scene);
    rimBlue.diffuse = Color3.FromHexString('#00c8ff');
    rimBlue.intensity = 28;

    const rimRed = new PointLight('sh-rim-r', new Vector3(5, 2.2, -4), scene);
    rimRed.diffuse = Color3.FromHexString('#ff1e56');
    rimRed.intensity = 20;

    // Rotating dark metallic turntable platform
    const floor = MeshBuilder.CreateCylinder('sh-floor', { height: 0.2, diameter: 24, tessellation: 48 }, scene);
    floor.position.y = -0.14;
    const fMat = new PBRMaterial('sh-fmat', scene);
    fMat.albedoColor = Color3.FromHexString('#0c1018');
    fMat.metallic = 0.72;
    fMat.roughness = 0.24;
    floor.material = fMat;

    const ring = MeshBuilder.CreateTorus('sh-ring', { diameter: 6.2, thickness: 0.08, tessellation: 64 }, scene);
    ring.position.y = 0.01;
    const rMat = new StandardMaterial('sh-rmat', scene);
    rMat.emissiveColor = Color3.FromHexString('#00d8ff');
    rMat.disableLighting = true;
    ring.material = rMat;

    const outerRing = MeshBuilder.CreateTorus('sh-ring2', { diameter: 9.2, thickness: 0.04, tessellation: 64 }, scene);
    outerRing.position.y = 0.01;
    const rMat2 = new StandardMaterial('sh-rmat2', scene);
    rMat2.emissiveColor = Color3.FromHexString('#ff2e93').scale(0.65);
    rMat2.disableLighting = true;
    outerRing.material = rMat2;

    // Minimal texture bundle
    const { carbon } = createCarbonTextures(scene);
    const plate = createPlateTexture(scene);
    this.textures = { carbon, plate } as Partial<TextureBundle>;

    this.setVehicle(spec, customization);

    const engine = this.instance.engine;
    let time = 0;
    engine.runRenderLoop(() => {
      if (this.disposed || !this.scene) return;
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
      time += dt;
      if (this.rig) {
        this.spinAngle += dt * (interactive ? 0.24 : 0.34);
        updateVehicleRigVisuals(this.rig, {
          x: 0,
          y: 0.02,
          z: 0,
          yaw: this.spinAngle,
          pitch: 0,
          roll: 0,
          wheelAngle: Math.sin(time * 0.6) * 0.14,
          wheelSpin: 0,
          suspensionBounce: 0,
          braking: false,
          headlightsOn: false,
          nitroMode: 'none',
          timeSec: time,
        });
      }
      this.scene.render();
    });

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);
    (this as any)._onResize = onResize;
  }

  setVehicle(spec: VehicleSpec, customization: VehicleCustomization) {
    if (!this.scene || !this.textures.carbon || !this.textures.plate) return;
    if (this.rig) {
      this.rig.dispose();
      this.rig = null;
    }
    this.rig = buildVehicleRig(
      this.scene,
      spec,
      customization,
      this.textures as TextureBundle,
      'showroom-car',
      false,
    );
  }

  updateCustomization(c: VehicleCustomization) {
    if (this.rig) {
      applyCustomizationToRig(this.rig, c);
    }
  }

  dispose() {
    this.disposed = true;
    const onResize = (this as any)._onResize;
    if (onResize) window.removeEventListener('resize', onResize);
    this.rig?.dispose();
    this.scene?.dispose();
    this.instance?.dispose();
    this.rig = null;
    this.scene = null;
    this.instance = null;
  }
}

