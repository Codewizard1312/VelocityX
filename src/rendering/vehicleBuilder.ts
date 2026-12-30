import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  StandardMaterial,
  TransformNode,
} from '@babylonjs/core';
import type {
  NitroMode,
  VehicleCustomization,
  VehicleSpec,
} from '../types/game';
import type { TextureBundle } from './textures';
import { createContactShadowTexture } from './environmentIBL';

export interface VehicleRig {
  root: TransformNode;
  bodyTilt: TransformNode;
  paintMat: PBRMaterial;
  accentMat: PBRMaterial;
  caliperMat: PBRMaterial;
  tailMat: StandardMaterial;
  headMat: StandardMaterial;
  flameMat: StandardMaterial;
  shockwaveMat: StandardMaterial;
  wheelPivotsFront: TransformNode[];
  wheelsSpin: TransformNode[];
  flames: Mesh[];
  shockwaveRing: Mesh;
  headlightBeams: Mesh[];
  policeLightRed?: StandardMaterial;
  policeLightBlue?: StandardMaterial;
  dispose: () => void;
}

export function buildVehicleRig(
  scene: Scene,
  spec: VehicleSpec,
  customization: VehicleCustomization,
  textures: TextureBundle,
  namePrefix = 'car',
  isGhost = false,
): VehicleRig {
  const root = new TransformNode(`${namePrefix}-root`, scene);
  const bodyTilt = new TransformNode(`${namePrefix}-tilt`, scene);
  bodyTilt.parent = root;

  const { body } = spec;
  const W = body.width;
  const L = body.length;
  const H = body.height;
  const halfW = W * 0.5;
  const halfL = L * 0.5;
  const wheelY = body.wheelRadius;
  const groundClear = 0.22;

  const paintMat = new PBRMaterial(`${namePrefix}-paint`, scene);
  paintMat.albedoColor = Color3.FromHexString(customization.paintColor);
  paintMat.metallic = customization.metallic;
  paintMat.roughness = isGhost ? 0.25 : 0.16;
  paintMat.clearCoat.isEnabled = true;
  paintMat.clearCoat.intensity = customization.clearcoat;
  paintMat.clearCoat.roughness = 0.06;
  if (isGhost) {
    paintMat.alpha = 0.36;
    paintMat.emissiveColor = Color3.FromHexString('#00e5ff').scale(0.6);
  }

  const accentMat = new PBRMaterial(`${namePrefix}-accent`, scene);
  accentMat.albedoColor = Color3.FromHexString(customization.accentColor);
  accentMat.metallic = 0.72;
  accentMat.roughness = 0.22;
  accentMat.emissiveColor = Color3.FromHexString(customization.accentColor).scale(0.18);
  if (isGhost) accentMat.alpha = 0.38;

  const carbonMat = new PBRMaterial(`${namePrefix}-carbon`, scene);
  carbonMat.albedoTexture = textures.carbon;
  carbonMat.metallic = 0.35;
  carbonMat.roughness = 0.3;
  carbonMat.clearCoat.isEnabled = true;
  carbonMat.clearCoat.intensity = 0.75;
  if (isGhost) carbonMat.alpha = 0.32;

  const glassMat = new PBRMaterial(`${namePrefix}-glass`, scene);
  glassMat.albedoColor = new Color3(0.05, 0.08, 0.14);
  glassMat.metallic = 0.92;
  glassMat.roughness = 0.05;
  glassMat.alpha = isGhost ? 0.25 : 0.8;
  glassMat.clearCoat.isEnabled = true;

  const tireMat = new PBRMaterial(`${namePrefix}-tire`, scene);
  tireMat.albedoColor = new Color3(0.07, 0.07, 0.08);
  tireMat.roughness = 0.88;
  tireMat.metallic = 0.05;
  if (isGhost) tireMat.alpha = 0.28;

  const rimMat = new PBRMaterial(`${namePrefix}-rim`, scene);
  rimMat.albedoColor = Color3.FromHexString(customization.wheelColor || '#263042');
  rimMat.metallic = 0.92;
  rimMat.roughness = 0.22;
  if (isGhost) rimMat.alpha = 0.34;

  const discMat = new PBRMaterial(`${namePrefix}-disc`, scene);
  discMat.albedoColor = new Color3(0.58, 0.61, 0.66);
  discMat.metallic = 0.95;
  discMat.roughness = 0.28;

  const caliperMat = new PBRMaterial(`${namePrefix}-caliper`, scene);
  caliperMat.albedoColor = Color3.FromHexString(customization.caliperColor || customization.accentColor);
  caliperMat.metallic = 0.6;
  caliperMat.roughness = 0.25;

  const tailMat = new StandardMaterial(`${namePrefix}-tail`, scene);
  tailMat.diffuseColor = new Color3(1, 0.06, 0.14);
  tailMat.emissiveColor = new Color3(1.15, 0.08, 0.18);
  tailMat.disableLighting = true;

  const headMat = new StandardMaterial(`${namePrefix}-head`, scene);
  headMat.diffuseColor = new Color3(0.95, 0.98, 1);
  headMat.emissiveColor = new Color3(0.92, 0.97, 1);
  headMat.disableLighting = true;

  const flameMat = new StandardMaterial(`${namePrefix}-flame`, scene);
  flameMat.diffuseColor = new Color3(1, 0.58, 0.16);
  flameMat.emissiveColor = new Color3(1, 0.72, 0.22);
  flameMat.disableLighting = true;
  flameMat.alpha = 0;

  const shockwaveMat = new StandardMaterial(`${namePrefix}-shock`, scene);
  shockwaveMat.diffuseColor = new Color3(0.92, 0.1, 1);
  shockwaveMat.emissiveColor = new Color3(0.96, 0.2, 1);
  shockwaveMat.disableLighting = true;
  shockwaveMat.alpha = 0;
  shockwaveMat.backFaceCulling = false;

  const plateMat = new StandardMaterial(`${namePrefix}-plate`, scene);
  plateMat.emissiveTexture = textures.plate;
  plateMat.diffuseTexture = textures.plate;
  plateMat.disableLighting = true;

  const exhaustMetalMat = new PBRMaterial(`${namePrefix}-exh`, scene);
  exhaustMetalMat.albedoColor = new Color3(0.22, 0.24, 0.3);
  exhaustMetalMat.metallic = 0.95;
  exhaustMetalMat.roughness = 0.24;

  // V2.0: Under-car soft contact shadow (grounds the hypercar realistically)
  if (!isGhost) {
    const csTex = (scene as any).__vxContactShadow ?? ((scene as any).__vxContactShadow = createContactShadowTexture(scene));
    const csMat = new StandardMaterial(`${namePrefix}-cs-mat`, scene);
    csMat.diffuseTexture = csTex;
    csMat.opacityTexture = csTex;
    csMat.emissiveColor = Color3.Black();
    csMat.disableLighting = true;
    const csPlane = MeshBuilder.CreatePlane(`${namePrefix}-cshadow`, { width: W * 1.18, height: L * 1.15 }, scene);
    csPlane.rotation.x = Math.PI * 0.5;
    csPlane.position.set(0, 0.04, 0);
    csPlane.material = csMat;
    csPlane.parent = root;
  }

  // V2.0: Aerodynamic side mirrors & side intake ducts
  for (const side of [-1, 1]) {
    const stalk = MeshBuilder.CreateBox(`${namePrefix}-mstalk-${side}`, { width: 0.24, height: 0.04, depth: 0.07 }, scene);
    stalk.position.set(side * (halfW * 0.72), groundClear + H * 0.62, body.cabinOffsetZ + 0.48);
    stalk.material = carbonMat;
    stalk.parent = bodyTilt;

    const mirror = MeshBuilder.CreateBox(`${namePrefix}-mirror-${side}`, { width: 0.18, height: 0.1, depth: 0.2 }, scene);
    mirror.position.set(side * (halfW * 0.84), groundClear + H * 0.65, body.cabinOffsetZ + 0.48);
    mirror.material = paintMat;
    mirror.parent = bodyTilt;

    const intake = MeshBuilder.CreateBox(`${namePrefix}-intake-${side}`, { width: 0.12, height: H * 0.26, depth: L * 0.22 }, scene);
    intake.position.set(side * (halfW - 0.14), groundClear + H * 0.34, -0.35);
    intake.material = carbonMat;
    intake.parent = bodyTilt;

    // Front splitter aero canards
    const canard = MeshBuilder.CreateBox(`${namePrefix}-canard-${side}`, { width: 0.04, height: 0.16, depth: 0.36 }, scene);
    canard.position.set(side * (halfW * 0.96), groundClear + 0.09, halfL * 0.86);
    canard.rotation.z = side * -0.15;
    canard.material = accentMat;
    canard.parent = bodyTilt;
  }

  // V2.0: Clear-coat Fresnel rim boost for richer metallic car paint reflections
  paintMat.clearCoat.indexOfRefraction = 1.65;
  paintMat.environmentIntensity = isGhost ? 0.5 : 1.45;
  glassMat.environmentIntensity = 1.6;

  // Low carbon monocoque floor tub
  const floorTub = MeshBuilder.CreateBox(
    `${namePrefix}-tub`,
    { width: W * 0.92, height: 0.26, depth: L * 0.94 },
    scene,
  );
  floorTub.position.set(0, groundClear + 0.12, 0);
  floorTub.material = carbonMat;
  floorTub.parent = bodyTilt;

  // Sculpted main body hull
  const mainBody = MeshBuilder.CreateBox(
    `${namePrefix}-body`,
    { width: W * 0.88, height: H * 0.48, depth: L * 0.88 },
    scene,
  );
  mainBody.position.set(0, groundClear + H * 0.34, -0.05);
  mainBody.material = paintMat;
  mainBody.parent = bodyTilt;

  // Flared fenders & carbon aero skirts
  for (const side of [-1, 1]) {
    const fFender = MeshBuilder.CreateBox(
      `${namePrefix}-ff-${side}`,
      { width: 0.46, height: H * 0.42, depth: L * 0.36 },
      scene,
    );
    fFender.position.set(side * (halfW - 0.22), groundClear + H * 0.31, halfL * 0.56);
    fFender.rotation.x = 0.08;
    fFender.material = paintMat;
    fFender.parent = bodyTilt;

    const rFender = MeshBuilder.CreateBox(
      `${namePrefix}-rf-${side}`,
      { width: 0.54, height: H * 0.54, depth: L * 0.46 },
      scene,
    );
    rFender.position.set(side * (halfW - 0.25), groundClear + H * 0.39, -halfL * 0.46);
    rFender.rotation.z = side * -0.09;
    rFender.material = paintMat;
    rFender.parent = bodyTilt;

    const skirt = MeshBuilder.CreateBox(
      `${namePrefix}-sk-${side}`,
      { width: 0.22, height: 0.14, depth: L * 0.5 },
      scene,
    );
    skirt.position.set(side * (halfW - 0.08), groundClear + 0.08, 0);
    skirt.material = carbonMat;
    skirt.parent = bodyTilt;

    const sideBlade = MeshBuilder.CreateBox(
      `${namePrefix}-blade-${side}`,
      { width: 0.06, height: 0.08, depth: L * 0.46 },
      scene,
    );
    sideBlade.position.set(side * (halfW + 0.01), groundClear + 0.12, 0.04);
    sideBlade.material = accentMat;
    sideBlade.parent = bodyTilt;
  }

  // Aggressive nose cone + carbon splitter
  const nose = MeshBuilder.CreateBox(
    `${namePrefix}-nose`,
    { width: W * 0.72, height: H * 0.28, depth: L * 0.28 },
    scene,
  );
  nose.position.set(0, groundClear + H * 0.2, halfL * 0.78);
  nose.rotation.x = 0.22;
  nose.material = paintMat;
  nose.parent = bodyTilt;

  const splitter = MeshBuilder.CreateBox(
    `${namePrefix}-splitter`,
    { width: W * 0.96, height: 0.06, depth: body.splitterSize + 0.28 },
    scene,
  );
  splitter.position.set(0, groundClear + 0.03, halfL * 0.88);
  splitter.material = carbonMat;
  splitter.parent = bodyTilt;

  // Canopy / tinted cockpit
  const canopy = MeshBuilder.CreateBox(
    `${namePrefix}-canopy`,
    { width: W * 0.62, height: body.cabinHeight, depth: body.cabinLength },
    scene,
  );
  canopy.position.set(0, groundClear + H * 0.68, body.cabinOffsetZ);
  canopy.rotation.x = 0.05;
  canopy.material = glassMat;
  canopy.parent = bodyTilt;

  const roof = MeshBuilder.CreateBox(
    `${namePrefix}-roof`,
    { width: W * 0.56, height: 0.09, depth: body.cabinLength * 0.62 },
    scene,
  );
  roof.position.set(0, groundClear + H * 0.88, body.cabinOffsetZ - 0.12);
  roof.material = carbonMat;
  roof.parent = bodyTilt;

  const engineDeck = MeshBuilder.CreateBox(
    `${namePrefix}-deck`,
    { width: W * 0.54, height: 0.2, depth: L * 0.36 },
    scene,
  );
  engineDeck.position.set(0, groundClear + H * 0.58, -halfL * 0.44);
  engineDeck.rotation.x = -0.18;
  engineDeck.material = carbonMat;
  engineDeck.parent = bodyTilt;

  if (body.finSpine) {
    const fin = MeshBuilder.CreateBox(
      `${namePrefix}-fin`,
      { width: 0.06, height: 0.36, depth: L * 0.38 },
      scene,
    );
    fin.position.set(0, groundClear + H * 0.78, -halfL * 0.46);
    fin.rotation.x = -0.12;
    fin.material = carbonMat;
    fin.parent = bodyTilt;
  }

  // Optional decal stripes
  if (customization.decalStyle === 'racing-stripe' || customization.decalStyle === 'velocity-pro') {
    for (const dx of customization.decalStyle === 'racing-stripe' ? [-0.14, 0.14] : [0]) {
      const stripe = MeshBuilder.CreateBox(
        `${namePrefix}-decal-${dx}`,
        { width: customization.decalStyle === 'racing-stripe' ? 0.12 : 0.18, height: 0.02, depth: L * 0.58 },
        scene,
      );
      stripe.position.set(dx, groundClear + H * 0.42, halfL * 0.38);
      stripe.rotation.x = 0.14;
      stripe.material = accentMat;
      stripe.parent = bodyTilt;
    }
  }

  // Rear diffuser + fins + VELOCITY X plate
  const diffuser = MeshBuilder.CreateBox(
    `${namePrefix}-diff`,
    { width: W * 0.86, height: 0.26, depth: 0.44 },
    scene,
  );
  diffuser.position.set(0, groundClear + 0.14, -halfL + 0.18);
  diffuser.material = carbonMat;
  diffuser.parent = bodyTilt;

  for (let i = 0; i < body.diffuserFins; i++) {
    const u = body.diffuserFins === 1 ? 0 : (i / (body.diffuserFins - 1)) * 2 - 1;
    const f = MeshBuilder.CreateBox(
      `${namePrefix}-dfin-${i}`,
      { width: 0.04, height: 0.28, depth: 0.34 },
      scene,
    );
    f.position.set(u * W * 0.36, groundClear + 0.12, -halfL + 0.14);
    f.material = i % 2 === 0 ? accentMat : carbonMat;
    f.parent = bodyTilt;
  }

  const plate = MeshBuilder.CreatePlane(
    `${namePrefix}-plate`,
    { width: 0.64, height: 0.16 },
    scene,
  );
  plate.position.set(0, groundClear + 0.16, -halfL - 0.15);
  plate.rotation.y = Math.PI;
  plate.material = plateMat;
  plate.parent = bodyTilt;

  // Signature Rear Wing
  const wingY = groundClear + H * 0.86;
  const wingZ = -halfL + 0.16;
  if (body.wingStyle !== 'none') {
    const wingW = body.wingStyle === 'hyper-x' ? W * 1.08 : body.wingStyle === 'lip' ? W * 0.82 : W * 0.96;
    const wingH = body.wingStyle === 'lip' ? groundClear + H * 0.58 : wingY;
    const blade = MeshBuilder.CreateBox(
      `${namePrefix}-wing`,
      { width: wingW, height: 0.055, depth: body.wingStyle === 'lip' ? 0.16 : 0.36 },
      scene,
    );
    blade.position.set(0, wingH, wingZ);
    blade.rotation.x = -0.14;
    blade.material = carbonMat;
    blade.parent = bodyTilt;

    if (body.wingStyle !== 'lip') {
      for (const side of [-1, 1]) {
        const pylon = MeshBuilder.CreateBox(
          `${namePrefix}-pylon-${side}`,
          { width: 0.05, height: 0.42, depth: 0.24 },
          scene,
        );
        pylon.position.set(side * (wingW * 0.24), wingH - 0.2, wingZ + 0.08);
        pylon.material = carbonMat;
        pylon.parent = bodyTilt;

        const endplate = MeshBuilder.CreateBox(
          `${namePrefix}-ep-${side}`,
          { width: 0.045, height: body.wingStyle === 'hyper-x' ? 0.6 : 0.36, depth: 0.52 },
          scene,
        );
        endplate.position.set(side * (wingW * 0.5), wingH - 0.08, wingZ - 0.02);
        endplate.rotation.z = side * (body.wingStyle === 'hyper-x' ? -0.36 : -0.12);
        endplate.material = paintMat;
        endplate.parent = bodyTilt;
      }
    }
  }

  // Iconic LED Taillights (X-Blade signature!)
  const rearZ = -halfL + 0.02;
  if (body.tailStyle === 'x-blade') {
    for (const side of [-1, 1]) {
      const upper = MeshBuilder.CreateBox(
        `${namePrefix}-tl-u-${side}`,
        { width: W * 0.38, height: 0.06, depth: 0.06 },
        scene,
      );
      upper.position.set(side * W * 0.27, groundClear + H * 0.46, rearZ);
      upper.rotation.z = side * 0.4;
      upper.material = tailMat;
      upper.parent = bodyTilt;

      const lower = MeshBuilder.CreateBox(
        `${namePrefix}-tl-l-${side}`,
        { width: W * 0.36, height: 0.055, depth: 0.06 },
        scene,
      );
      lower.position.set(side * W * 0.26, groundClear + H * 0.28, rearZ);
      lower.rotation.z = side * -0.28;
      lower.material = tailMat;
      lower.parent = bodyTilt;
    }
    const lowBar = MeshBuilder.CreateBox(
      `${namePrefix}-tl-low`,
      { width: W * 0.64, height: 0.04, depth: 0.05 },
      scene,
    );
    lowBar.position.set(0, groundClear + 0.29, rearZ);
    lowBar.material = tailMat;
    lowBar.parent = bodyTilt;
  } else {
    const bar = MeshBuilder.CreateBox(
      `${namePrefix}-tl-bar`,
      { width: W * 0.78, height: 0.075, depth: 0.06 },
      scene,
    );
    bar.position.set(0, groundClear + H * 0.42, rearZ);
    bar.material = tailMat;
    bar.parent = bodyTilt;
  }

  // Headlights & volumetric beams
  const headlightBeams: Mesh[] = [];
  for (const side of [-1, 1]) {
    const hl = MeshBuilder.CreateBox(
      `${namePrefix}-hl-${side}`,
      { width: 0.38, height: 0.07, depth: 0.08 },
      scene,
    );
    hl.position.set(side * (halfW * 0.64), groundClear + H * 0.28, halfL * 0.88);
    hl.rotation.z = side * -0.18;
    hl.material = headMat;
    hl.parent = bodyTilt;

    if (!isGhost) {
      const beam = MeshBuilder.CreateCylinder(
        `${namePrefix}-beam-${side}`,
        { height: 14, diameterTop: 4.2, diameterBottom: 0.35, tessellation: 10 },
        scene,
      );
      beam.rotation.x = Math.PI * 0.5 + 0.06;
      beam.position.set(side * (halfW * 0.64), groundClear + 0.32, halfL + 7.1);
      const bMat = new StandardMaterial(`${namePrefix}-beam-mat-${side}`, scene);
      bMat.emissiveColor = new Color3(0.85, 0.94, 1);
      bMat.diffuseColor = new Color3(0.85, 0.94, 1);
      bMat.alpha = 0;
      bMat.disableLighting = true;
      bMat.backFaceCulling = false;
      beam.material = bMat;
      beam.isVisible = false;
      beam.parent = bodyTilt;
      headlightBeams.push(beam);
    }
  }

  // Exhausts & Nitro Flames
  const exhaustCoords: [number, number][] =
    body.exhaustLayout === 'dual-high'
      ? [
          [-0.18, groundClear + H * 0.42],
          [0.18, groundClear + H * 0.42],
          [-0.18, groundClear + H * 0.26],
          [0.18, groundClear + H * 0.26],
        ]
      : body.exhaustLayout === 'center-tri'
        ? [
            [-0.16, groundClear + 0.28],
            [0, groundClear + 0.3],
            [0.16, groundClear + 0.28],
          ]
        : [
            [-0.36, groundClear + 0.24],
            [0.36, groundClear + 0.24],
          ];

  const flames: Mesh[] = [];
  exhaustCoords.forEach(([ex, ey], idx) => {
    const pipe = MeshBuilder.CreateCylinder(
      `${namePrefix}-pipe-${idx}`,
      { height: 0.24, diameter: 0.14, tessellation: 12 },
      scene,
    );
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(ex, ey, -halfL + 0.05);
    pipe.material = exhaustMetalMat;
    pipe.parent = bodyTilt;

    const flame = MeshBuilder.CreateCylinder(
      `${namePrefix}-flame-${idx}`,
      { height: 1.5, diameterTop: 0.03, diameterBottom: 0.24, tessellation: 10 },
      scene,
    );
    flame.rotation.x = -Math.PI * 0.5;
    flame.position.set(ex, ey, -halfL - 0.72);
    flame.material = flameMat;
    flame.parent = bodyTilt;
    flame.isVisible = false;
    flames.push(flame);
  });

  const shockwaveRing = MeshBuilder.CreateTorus(
    `${namePrefix}-shockring`,
    { diameter: W * 1.18, thickness: 0.14, tessellation: 28 },
    scene,
  );
  shockwaveRing.position.set(0, groundClear + H * 0.45, -halfL - 0.1);
  shockwaveRing.material = shockwaveMat;
  shockwaveRing.parent = bodyTilt;
  shockwaveRing.isVisible = false;

  // Wheels, brake discs, calipers & spokes
  const wheelPivotsFront: TransformNode[] = [];
  const wheelsSpin: TransformNode[] = [];
  const wheelZFront = halfL * 0.62;
  const wheelZRear = -halfL * 0.62;
  const wheelX = halfW - body.wheelWidth * 0.35;

  const wheelDefs = [
    { x: -wheelX, z: wheelZFront, front: true },
    { x: wheelX, z: wheelZFront, front: true },
    { x: -wheelX, z: wheelZRear, front: false },
    { x: wheelX, z: wheelZRear, front: false },
  ];

  wheelDefs.forEach((wd, idx) => {
    const pivot = new TransformNode(`${namePrefix}-wpivot-${idx}`, scene);
    pivot.position.set(wd.x, wheelY, wd.z);
    pivot.parent = root;
    if (wd.front) wheelPivotsFront.push(pivot);

    const caliper = MeshBuilder.CreateBox(
      `${namePrefix}-cal-${idx}`,
      { width: 0.11, height: 0.18, depth: 0.14 },
      scene,
    );
    caliper.position.set(wd.x > 0 ? -0.02 : 0.02, 0.06, -body.wheelRadius * 0.45);
    caliper.material = caliperMat;
    caliper.parent = pivot;

    const spinNode = new TransformNode(`${namePrefix}-spin-${idx}`, scene);
    spinNode.parent = pivot;
    wheelsSpin.push(spinNode);

    const tire = MeshBuilder.CreateCylinder(
      `${namePrefix}-tire-${idx}`,
      { height: body.wheelWidth, diameter: body.wheelRadius * 2, tessellation: 20 },
      scene,
    );
    tire.rotation.z = Math.PI * 0.5;
    tire.material = tireMat;
    tire.parent = spinNode;

    const rim = MeshBuilder.CreateCylinder(
      `${namePrefix}-rim-${idx}`,
      { height: body.wheelWidth + 0.015, diameter: body.wheelRadius * 1.38, tessellation: 16 },
      scene,
    );
    rim.rotation.z = Math.PI * 0.5;
    rim.material = rimMat;
    rim.parent = spinNode;

    const disc = MeshBuilder.CreateCylinder(
      `${namePrefix}-disc-${idx}`,
      { height: body.wheelWidth * 0.55, diameter: body.wheelRadius * 1.05, tessellation: 14 },
      scene,
    );
    disc.rotation.z = Math.PI * 0.5;
    disc.material = discMat;
    disc.parent = spinNode;

    const spokeCount = customization.wheelStyle === 'multi-spoke' ? 5 : 4;
    for (let s = 0; s < spokeCount; s++) {
      const spoke = MeshBuilder.CreateBox(
        `${namePrefix}-sp-${idx}-${s}`,
        { width: body.wheelWidth + 0.028, height: body.wheelRadius * 1.32, depth: 0.045 },
        scene,
      );
      spoke.rotation.x = (s / spokeCount) * Math.PI;
      spoke.material = customization.wheelStyle === 'gold-mesh' ? caliperMat : rimMat;
      spoke.parent = spinNode;
    }
  });

  return {
    root,
    bodyTilt,
    paintMat,
    accentMat,
    caliperMat,
    tailMat,
    headMat,
    flameMat,
    shockwaveMat,
    wheelPivotsFront,
    wheelsSpin,
    flames,
    shockwaveRing,
    headlightBeams,
    dispose: () => {
      root.dispose(false, true);
    },
  };
}

export function buildPoliceCruiser(
  scene: Scene,
  textures: TextureBundle,
  namePrefix = 'police',
): VehicleRig {
  const dummySpec: VehicleSpec = {
    id: 'police-unit',
    name: 'Interceptor',
    brand: 'Security',
    vehicleClass: 'B',
    drivetrain: 'AWD',
    price: 0,
    unlockLevel: 1,
    defaultColor: '#12151c',
    accentColor: '#f5f7fa',
    interiorColor: '#111111',
    tagline: '',
    stats: {
      topSpeedKmh: 280,
      acceleration: 75,
      handling: 75,
      braking: 75,
      grip: 78,
      nitroCapacity: 50,
      massKg: 1700,
      maxTorqueNm: 550,
      gearRatios: [3.2, 2.1, 1.5, 1.15, 0.9, 0.72],
      finalDrive: 3.6,
      downforce: 0.5,
      dragCoeff: 0.34,
    },
    body: {
      length: 4.75,
      width: 1.98,
      height: 1.38,
      wheelRadius: 0.36,
      wheelWidth: 0.28,
      cabinOffsetZ: -0.05,
      cabinLength: 2.15,
      cabinHeight: 0.52,
      wingStyle: 'lip',
      tailStyle: 'bar',
      exhaustLayout: 'dual-low',
      finSpine: false,
      splitterSize: 0.12,
      diffuserFins: 2,
    },
  };

  const rig = buildVehicleRig(
    scene,
    dummySpec,
    {
      paintColor: '#11141c',
      accentColor: '#f8fafc',
      wheelStyle: 'multi-spoke',
      wheelColor: '#1c2029',
      decalStyle: 'none',
      caliperColor: '#ff1744',
      metallic: 0.75,
      clearcoat: 0.9,
    },
    textures,
    namePrefix,
    false,
  );

  const decalMat = new StandardMaterial(`${namePrefix}-sec-mat`, scene);
  decalMat.diffuseTexture = textures.policeDecal;
  decalMat.emissiveTexture = textures.policeDecal;
  decalMat.emissiveColor = new Color3(0.25, 0.25, 0.25);

  for (const side of [-1, 1]) {
    const panel = MeshBuilder.CreatePlane(
      `${namePrefix}-door-${side}`,
      { width: 2.2, height: 0.62 },
      scene,
    );
    panel.position.set(side * 0.92, 0.64, 0);
    panel.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    panel.material = decalMat;
    panel.parent = rig.bodyTilt;
  }

  const bar = MeshBuilder.CreateBox(`${namePrefix}-lb`, { width: 1.26, height: 0.1, depth: 0.24 }, scene);
  bar.position.set(0, 1.62, 0.05);
  bar.parent = rig.bodyTilt;

  const redMat = new StandardMaterial(`${namePrefix}-lb-r`, scene);
  redMat.emissiveColor = new Color3(1, 0.05, 0.12);
  redMat.disableLighting = true;
  const blueMat = new StandardMaterial(`${namePrefix}-lb-b`, scene);
  blueMat.emissiveColor = new Color3(0.1, 0.5, 1);
  blueMat.disableLighting = true;

  const redPod = MeshBuilder.CreateBox(`${namePrefix}-pod-r`, { width: 0.55, height: 0.12, depth: 0.26 }, scene);
  redPod.position.set(-0.34, 1.63, 0.05);
  redPod.material = redMat;
  redPod.parent = rig.bodyTilt;

  const bluePod = MeshBuilder.CreateBox(`${namePrefix}-pod-b`, { width: 0.55, height: 0.12, depth: 0.26 }, scene);
  bluePod.position.set(0.34, 1.63, 0.05);
  bluePod.material = blueMat;
  bluePod.parent = rig.bodyTilt;

  rig.policeLightRed = redMat;
  rig.policeLightBlue = blueMat;
  return rig;
}

export function updateVehicleRigVisuals(
  rig: VehicleRig,
  params: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    roll: number;
    wheelAngle: number;
    wheelSpin: number;
    suspensionBounce: number;
    braking: boolean;
    headlightsOn: boolean;
    nitroMode: NitroMode;
    timeSec: number;
  },
) {
  rig.root.position.set(params.x, params.y, params.z);
  rig.root.rotation.set(0, params.yaw, 0);
  rig.bodyTilt.rotation.set(params.pitch, 0, params.roll);
  rig.bodyTilt.position.y = params.suspensionBounce;

  for (const p of rig.wheelPivotsFront) {
    p.rotation.y = params.wheelAngle;
  }
  for (const w of rig.wheelsSpin) {
    w.rotation.x = params.wheelSpin;
  }

  rig.tailMat.emissiveColor = params.braking
    ? new Color3(2.4, 0.1, 0.18)
    : new Color3(1.05, 0.06, 0.16);

  for (const beam of rig.headlightBeams) {
    const bm = beam.material as StandardMaterial | null;
    beam.isVisible = false; if (bm) bm.alpha = 0;
  }

  const nitroOn = params.nitroMode !== 'none';
  let flameColor = new Color3(1, 0.65, 0.15);
  let flameScale = 1.0;
  if (params.nitroMode === 'perfect') {
    flameColor = new Color3(0.1, 0.88, 1);
    flameScale = 1.25;
  } else if (params.nitroMode === 'maximum') {
    flameColor = new Color3(1, 0.25, 0.55);
    flameScale = 1.5;
  } else if (params.nitroMode === 'shockwave') {
    flameColor = new Color3(0.92, 0.12, 1);
    flameScale = 2.05;
  }

  rig.flameMat.emissiveColor = flameColor;
  rig.flameMat.diffuseColor = flameColor;
  rig.flameMat.alpha = nitroOn ? 0.86 : 0;

  const flicker = 0.85 + Math.sin(params.timeSec * 52) * 0.22;
  for (const f of rig.flames) {
    f.isVisible = nitroOn;
    if (nitroOn) f.scaling.set(1, flameScale * flicker, 1);
  }

  const isShock = params.nitroMode === 'shockwave';
  rig.shockwaveRing.isVisible = isShock;
  if (isShock) {
    const pulse = 1 + ((params.timeSec * 6) % 1) * 0.72;
    rig.shockwaveRing.scaling.set(pulse, pulse, 1);
    rig.shockwaveMat.alpha = 0.55 * (1 - ((params.timeSec * 6) % 1));
  } else {
    rig.shockwaveMat.alpha = 0;
  }

  if (rig.policeLightRed && rig.policeLightBlue) {
    const flash = Math.sin(params.timeSec * 14) > 0;
    rig.policeLightRed.emissiveColor = flash
      ? new Color3(2.8, 0.08, 0.12)
      : new Color3(0.25, 0.02, 0.02);
    rig.policeLightBlue.emissiveColor = !flash
      ? new Color3(0.1, 0.9, 3.0)
      : new Color3(0.02, 0.08, 0.25);
  }
}

export function applyCustomizationToRig(rig: VehicleRig, c: VehicleCustomization) {
  rig.paintMat.albedoColor = Color3.FromHexString(c.paintColor);
  rig.paintMat.metallic = c.metallic;
  rig.paintMat.clearCoat.intensity = c.clearcoat;
  rig.accentMat.albedoColor = Color3.FromHexString(c.accentColor);
  rig.accentMat.emissiveColor = Color3.FromHexString(c.accentColor).scale(0.18);
  rig.caliperMat.albedoColor = Color3.FromHexString(c.caliperColor);
}
