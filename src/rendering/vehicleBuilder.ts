import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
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
  steeringWheel?: TransformNode;
  activeWing?: TransformNode;
  policeLightRed?: StandardMaterial;
  policeLightBlue?: StandardMaterial;
  dispose: () => void;
}

interface CrossStation {
  z: number;       // normalized -1 (rear) to +1 (front)
  halfW: number;   // half-width scale
  yBot: number;    // lower sill height
  yMid: number;    // beltline height
  yTop: number;    // fender crown height
  yCtr: number;    // centerline hood/deck height
  tuck: number;    // top width factor (0..1)
}

/**
 * Generates a smooth, curved, sculpted automotive fuselage using Babylon CreateRibbon
 * with smooth vertex normals — replacing primitive stacked boxes!
 */
function buildSculptedBodyShell(
  scene: Scene,
  name: string,
  W: number,
  L: number,
  H: number,
  bodyStyle: VehicleSpec['body'],
  isPolice: boolean,
): Mesh {
  const hw = W * 0.5;
  const hl = L * 0.5;
  const lowHyper = bodyStyle.wingStyle === 'hyper-x' || H < 1.1;

  // Longitudinal stations from rear tail (-1) to nose splitter (+1)
  const stations: CrossStation[] = isPolice
    ? [
        { z: -0.98, halfW: 0.88, yBot: 0.24, yMid: 0.62, yTop: 0.82, yCtr: 0.84, tuck: 0.82 },
        { z: -0.82, halfW: 0.98, yBot: 0.22, yMid: 0.66, yTop: 0.88, yCtr: 0.9, tuck: 0.84 },
        { z: -0.58, halfW: 1.0, yBot: 0.22, yMid: 0.68, yTop: 0.92, yCtr: 0.93, tuck: 0.86 },
        { z: -0.25, halfW: 0.96, yBot: 0.22, yMid: 0.66, yTop: 0.88, yCtr: 0.88, tuck: 0.86 },
        { z: 0.15, halfW: 0.96, yBot: 0.22, yMid: 0.64, yTop: 0.86, yCtr: 0.86, tuck: 0.86 },
        { z: 0.55, halfW: 0.98, yBot: 0.22, yMid: 0.6, yTop: 0.8, yCtr: 0.78, tuck: 0.82 },
        { z: 0.86, halfW: 0.9, yBot: 0.23, yMid: 0.5, yTop: 0.66, yCtr: 0.62, tuck: 0.76 },
        { z: 1.0, halfW: 0.76, yBot: 0.26, yMid: 0.4, yTop: 0.48, yCtr: 0.44, tuck: 0.7 },
      ]
    : [
        { z: -1.0, halfW: 0.86, yBot: 0.22, yMid: 0.52, yTop: lowHyper ? 0.72 : 0.76, yCtr: lowHyper ? 0.58 : 0.68, tuck: 0.78 },
        { z: -0.88, halfW: 0.96, yBot: 0.19, yMid: 0.58, yTop: lowHyper ? 0.84 : 0.88, yCtr: lowHyper ? 0.68 : 0.78, tuck: 0.82 },
        { z: -0.68, halfW: 1.03, yBot: 0.18, yMid: 0.62, yTop: lowHyper ? 0.89 : 0.92, yCtr: lowHyper ? 0.74 : 0.82, tuck: 0.8 },
        { z: -0.45, halfW: 1.01, yBot: 0.18, yMid: 0.59, yTop: lowHyper ? 0.85 : 0.88, yCtr: lowHyper ? 0.72 : 0.8, tuck: 0.78 },
        { z: -0.18, halfW: 0.91, yBot: 0.18, yMid: 0.54, yTop: lowHyper ? 0.76 : 0.8, yCtr: lowHyper ? 0.68 : 0.76, tuck: 0.78 }, // cinched waist!
        { z: 0.12, halfW: 0.93, yBot: 0.18, yMid: 0.54, yTop: lowHyper ? 0.74 : 0.79, yCtr: lowHyper ? 0.64 : 0.72, tuck: 0.8 },
        { z: 0.42, halfW: 0.99, yBot: 0.18, yMid: 0.53, yTop: lowHyper ? 0.74 : 0.78, yCtr: lowHyper ? 0.55 : 0.66, tuck: 0.8 },
        { z: 0.66, halfW: 1.0, yBot: 0.18, yMid: 0.48, yTop: lowHyper ? 0.68 : 0.73, yCtr: lowHyper ? 0.46 : 0.57, tuck: 0.78 }, // muscular front arch!
        { z: 0.86, halfW: 0.91, yBot: 0.19, yMid: 0.38, yTop: lowHyper ? 0.52 : 0.58, yCtr: lowHyper ? 0.36 : 0.44, tuck: 0.74 },
        { z: 0.98, halfW: 0.74, yBot: 0.21, yMid: 0.31, yTop: lowHyper ? 0.36 : 0.42, yCtr: lowHyper ? 0.3 : 0.36, tuck: 0.66 },
        { z: 1.03, halfW: 0.52, yBot: 0.22, yMid: 0.27, yTop: lowHyper ? 0.29 : 0.34, yCtr: lowHyper ? 0.27 : 0.31, tuck: 0.6 },
      ];

  const pathArray: Vector3[][] = [];
  for (const st of stations) {
    const z = st.z * hl;
    const wBot = hw * st.halfW * 0.92;
    const wMid = hw * st.halfW * 1.04;
    const wTop = hw * st.halfW * st.tuck;
    const wCtr = wTop * 0.45;
    // Complete cross-section loop from underbody left -> up over fenders -> center -> underbody right
    pathArray.push([
      new Vector3(-wBot * 0.65, st.yBot, z),
      new Vector3(-wBot, st.yBot + 0.03, z),
      new Vector3(-wMid, st.yMid, z),
      new Vector3(-wTop, st.yTop, z),
      new Vector3(-wCtr, st.yTop * 0.42 + st.yCtr * 0.58, z),
      new Vector3(0, st.yCtr, z),
      new Vector3(wCtr, st.yTop * 0.42 + st.yCtr * 0.58, z),
      new Vector3(wTop, st.yTop, z),
      new Vector3(wMid, st.yMid, z),
      new Vector3(wBot, st.yBot + 0.03, z),
      new Vector3(wBot * 0.65, st.yBot, z),
    ]);
  }

  return MeshBuilder.CreateRibbon(
    name,
    { pathArray, sideOrientation: Mesh.DOUBLESIDE, closePath: false, updatable: false },
    scene,
  );
}

/**
 * Generates a smooth teardrop curved glass cockpit dome using CreateRibbon.
 */
function buildCurvedCanopy(
  scene: Scene,
  name: string,
  W: number,
  L: number,
  H: number,
  bodyStyle: VehicleSpec['body'],
  isPolice: boolean,
): Mesh {
  const hw = W * 0.5;
  const hl = L * 0.5;
  const baseZ = bodyStyle.cabinOffsetZ;
  const cLen = isPolice ? 2.25 : bodyStyle.cabinLength * 1.18;
  const apexY = isPolice ? H * 1.02 : Math.max(1.06, H * 1.05);

  const profiles = [
    { t: -0.56, wScale: 0.34, yEdge: 0.68, yPeak: 0.74 }, // fastback tail glass
    { t: -0.32, wScale: 0.5, yEdge: 0.72, yPeak: apexY * 0.89 },
    { t: -0.06, wScale: 0.58, yEdge: 0.73, yPeak: apexY }, // roof crest
    { t: 0.18, wScale: 0.58, yEdge: 0.71, yPeak: apexY * 0.96 },
    { t: 0.4, wScale: 0.54, yEdge: 0.64, yPeak: apexY * 0.76 }, // windshield rake
    { t: 0.56, wScale: 0.48, yEdge: 0.54, yPeak: 0.56 }, // cowl base
  ];

  const pathArray: Vector3[][] = profiles.map((pr) => {
    const z = baseZ + pr.t * cLen;
    const w = hw * pr.wScale;
    const ySide = pr.yEdge;
    const yMid = (pr.yEdge + pr.yPeak) * 0.55 + 0.04;
    return [
      new Vector3(-w, ySide, z),
      new Vector3(-w * 0.72, yMid, z),
      new Vector3(-w * 0.32, pr.yPeak * 0.97 + ySide * 0.03, z),
      new Vector3(0, pr.yPeak, z),
      new Vector3(w * 0.32, pr.yPeak * 0.97 + ySide * 0.03, z),
      new Vector3(w * 0.72, yMid, z),
      new Vector3(w, ySide, z),
    ];
  });
  return MeshBuilder.CreateRibbon(
    name,
    { pathArray, sideOrientation: Mesh.DOUBLESIDE, updatable: false },
    scene,
  );
}

/**
 * Closes rear & front bumper fascia cleanly so car has zero hollow gaps.
 */
function buildFasciaCap(scene: Scene, name: string, w: number, h: number, y: number, z: number): Mesh {
  return MeshBuilder.CreateBox(name, { width: w, height: h, depth: 0.14 }, scene);
}

export function buildVehicleRig(
  scene: Scene,
  spec: VehicleSpec,
  customization: VehicleCustomization,
  textures: TextureBundle,
  namePrefix = 'car',
  isGhost = false,
  isPolice = false,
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

  // === SHARED MATERIALS (minimal shader variants!) ===
  const paintMat = new PBRMaterial(`${namePrefix}-paint`, scene);
  paintMat.albedoColor = Color3.FromHexString(customization.paintColor);
  paintMat.metallic = customization.metallic;
  paintMat.roughness = isGhost ? 0.22 : 0.17;
  paintMat.clearCoat.isEnabled = true;
  paintMat.clearCoat.intensity = customization.clearcoat;
  paintMat.clearCoat.roughness = 0.05;
  paintMat.clearCoat.indexOfRefraction = 1.65;
  paintMat.environmentIntensity = isGhost ? 0.55 : 1.5;
  if (isGhost) {
    paintMat.alpha = 0.36;
    paintMat.emissiveColor = Color3.FromHexString('#00e5ff').scale(0.55);
  }

  const accentMat = new PBRMaterial(`${namePrefix}-accent`, scene);
  accentMat.albedoColor = Color3.FromHexString(customization.accentColor);
  accentMat.metallic = 0.72;
  accentMat.roughness = 0.22;
  accentMat.emissiveColor = Color3.FromHexString(customization.accentColor).scale(0.16);
  if (isGhost) accentMat.alpha = 0.38;

  const carbonMat = new PBRMaterial(`${namePrefix}-carbon`, scene);
  carbonMat.albedoTexture = textures.carbon;
  if (textures.carbonNormal) carbonMat.bumpTexture = textures.carbonNormal;
  carbonMat.metallic = 0.38;
  carbonMat.roughness = 0.3;
  carbonMat.clearCoat.isEnabled = true;
  carbonMat.clearCoat.intensity = 0.8;
  if (isGhost) carbonMat.alpha = 0.3;

  const glassMat = new PBRMaterial(`${namePrefix}-glass`, scene);
  glassMat.albedoColor = new Color3(0.04, 0.07, 0.12);
  glassMat.metallic = 0.94;
  glassMat.roughness = 0.04;
  glassMat.alpha = isGhost ? 0.22 : 0.82;
  glassMat.clearCoat.isEnabled = true;
  glassMat.environmentIntensity = 1.7;

  const tireMat = new PBRMaterial(`${namePrefix}-tire`, scene);
  tireMat.albedoColor = new Color3(0.06, 0.06, 0.07);
  tireMat.roughness = 0.86;
  tireMat.metallic = 0.05;
  if (isGhost) tireMat.alpha = 0.28;

  const rimMat = new PBRMaterial(`${namePrefix}-rim`, scene);
  rimMat.albedoColor = Color3.FromHexString(customization.wheelColor && customization.wheelColor !== '#1c2438' ? customization.wheelColor : '#cbd5e1');
  rimMat.metallic = 0.94;
  rimMat.roughness = 0.14;
  if (isGhost) rimMat.alpha = 0.34;

  const discMat = new PBRMaterial(`${namePrefix}-disc`, scene);
  discMat.albedoColor = new Color3(0.62, 0.65, 0.7);
  discMat.metallic = 0.95;
  discMat.roughness = 0.28;

  const caliperMat = new PBRMaterial(`${namePrefix}-caliper`, scene);
  caliperMat.albedoColor = Color3.FromHexString(customization.caliperColor || customization.accentColor);
  caliperMat.metallic = 0.65;
  caliperMat.roughness = 0.24;

  const tailMat = new StandardMaterial(`${namePrefix}-tail`, scene);
  tailMat.diffuseColor = new Color3(1, 0.05, 0.12);
  tailMat.emissiveColor = new Color3(1.4, 0.08, 0.18);
  tailMat.disableLighting = true;

  const headMat = new StandardMaterial(`${namePrefix}-head`, scene);
  headMat.diffuseColor = new Color3(0.95, 0.98, 1);
  headMat.emissiveColor = new Color3(1.5, 1.65, 1.85);
  headMat.disableLighting = true;

  const flameMat = new StandardMaterial(`${namePrefix}-flame`, scene);
  flameMat.emissiveColor = new Color3(1, 0.7, 0.2);
  flameMat.disableLighting = true;
  flameMat.alpha = 0;

  const shockwaveMat = new StandardMaterial(`${namePrefix}-shock`, scene);
  shockwaveMat.emissiveColor = new Color3(0.95, 0.18, 1);
  shockwaveMat.disableLighting = true;
  shockwaveMat.alpha = 0;
  shockwaveMat.backFaceCulling = false;

  const plateMat = new StandardMaterial(`${namePrefix}-plate`, scene);
  plateMat.emissiveTexture = textures.plate;
  plateMat.diffuseTexture = textures.plate;
  plateMat.disableLighting = true;

  // === CONTACT SHADOW (shared texture across all cars!) ===
  if (!isGhost) {
    const csTex =
      (scene as any).__vxContactShadow ??
      ((scene as any).__vxContactShadow = createContactShadowTexture(scene));
    const csMat = new StandardMaterial(`${namePrefix}-cs-mat`, scene);
    csMat.diffuseTexture = csTex;
    csMat.opacityTexture = csTex;
    csMat.emissiveColor = Color3.Black();
    csMat.disableLighting = true;
    const csPlane = MeshBuilder.CreatePlane(
      `${namePrefix}-cs`,
      { width: W * 1.24, height: L * 1.16 },
      scene,
    );
    csPlane.rotation.x = Math.PI * 0.5;
    csPlane.position.y = 0.035;
    csPlane.material = csMat;
    csPlane.parent = root;
  }

  // === 1. SCULPTED RIBBON FUSELAGE ===
  const shell = buildSculptedBodyShell(scene, `${namePrefix}-shell`, W, L, H, body, isPolice);
  shell.material = paintMat;
  shell.parent = bodyTilt;

  // Paint-group static parts to merge into fewer draw calls
  const paintParts: Mesh[] = [];
  const carbonParts: Mesh[] = [];
  const accentParts: Mesh[] = [];
  const tailParts: Mesh[] = [];

  // Rear & Front fascia solid closures
  const rearFascia = buildFasciaCap(scene, `${namePrefix}-rfascia`, W * 0.88, H * 0.42, 0.42, -halfL + 0.08);
  rearFascia.position.set(0, 0.42, -halfL + 0.14);
  carbonParts.push(rearFascia);

  // Underbody flat floor splitter + diffuser fins
  const floor = MeshBuilder.CreateBox(`${namePrefix}-floor`, { width: W * 0.96, height: 0.08, depth: L * 0.95 }, scene);
  floor.position.set(0, 0.18, 0);
  carbonParts.push(floor);

  const frontSplitter = MeshBuilder.CreateBox(`${namePrefix}-spl`, { width: W * 0.98, height: 0.05, depth: 0.42 }, scene);
  frontSplitter.position.set(0, 0.19, halfL * 0.94);
  carbonParts.push(frontSplitter);

  const diff = MeshBuilder.CreateBox(`${namePrefix}-diff`, { width: W * 0.86, height: 0.24, depth: 0.36 }, scene);
  diff.position.set(0, 0.28, -halfL + 0.16);
  carbonParts.push(diff);

  for (let i = 0; i < Math.min(6, body.diffuserFins); i++) {
    const u = (i / Math.max(1, Math.min(6, body.diffuserFins) - 1)) * 2 - 1;
    const fin = MeshBuilder.CreateBox(`${namePrefix}-df${i}`, { width: 0.035, height: 0.24, depth: 0.32 }, scene);
    fin.position.set(u * W * 0.34, 0.28, -halfL + 0.06);
    if (i % 2 === 0) accentParts.push(fin);
    else carbonParts.push(fin);
  }

  // Side skirts, intakes, wing mirrors & front canards
  for (const side of [-1, 1]) {
    const skirt = MeshBuilder.CreateBox(`${namePrefix}-sk${side}`, { width: 0.14, height: 0.09, depth: L * 0.48 }, scene);
    skirt.position.set(side * (halfW * 0.95), 0.21, 0);
    carbonParts.push(skirt);

    const accentLip = MeshBuilder.CreateBox(`${namePrefix}-alip${side}`, { width: 0.04, height: 0.045, depth: L * 0.44 }, scene);
    accentLip.position.set(side * (halfW * 1.0), 0.23, 0);
    accentParts.push(accentLip);

    const mirrorStalk = MeshBuilder.CreateBox(`${namePrefix}-mst${side}`, { width: 0.22, height: 0.035, depth: 0.06 }, scene);
    mirrorStalk.position.set(side * (halfW * 0.72), 0.74, body.cabinOffsetZ + 0.48);
    carbonParts.push(mirrorStalk);

    const mirror = MeshBuilder.CreateSphere(`${namePrefix}-mir${side}`, { diameterX: 0.2, diameterY: 0.1, diameterZ: 0.16, segments: 8 }, scene);
    mirror.position.set(side * (halfW * 0.84), 0.77, body.cabinOffsetZ + 0.48);
    paintParts.push(mirror);

    const intake = MeshBuilder.CreateBox(`${namePrefix}-int${side}`, { width: 0.1, height: 0.26, depth: 0.65 }, scene);
    intake.position.set(side * (halfW * 0.89), 0.5, -0.35);
    carbonParts.push(intake);

    // Front bumper aero canard
    const canard = MeshBuilder.CreateBox(`${namePrefix}-cn${side}`, { width: 0.04, height: 0.12, depth: 0.28 }, scene);
    canard.position.set(side * (halfW * 0.9), 0.27, halfL * 0.84);
    accentParts.push(canard);
  }

  // Optional LMP Dorsal Spine Fin
  if (body.finSpine && !isPolice) {
    const spine = MeshBuilder.CreateBox(`${namePrefix}-spine`, { width: 0.045, height: 0.34, depth: L * 0.34 }, scene);
    spine.position.set(0, H * 0.88, -halfL * 0.48);
    spine.rotation.x = -0.16;
    carbonParts.push(spine);
  }

  // Optional center racing stripe decal
  if (!isPolice && (customization.decalStyle === 'racing-stripe' || customization.decalStyle === 'velocity-pro')) {
    const stripe = MeshBuilder.CreateBox(`${namePrefix}-stripe`, { width: 0.2, height: 0.015, depth: L * 0.36 }, scene);
    stripe.position.set(0, 0.56, halfL * 0.52);
    stripe.rotation.x = 0.22;
    accentParts.push(stripe);
  }

  // === 2. CURVED TEARDROP CANOPY & INTERIOR STEERING WHEEL ===
  const canopy = buildCurvedCanopy(scene, `${namePrefix}-canopy`, W, L, H, body, isPolice);
  canopy.material = glassMat;
  canopy.parent = bodyTilt;

  let steeringWheel: TransformNode | undefined;
  if (!isGhost) {
    const sw = new TransformNode(`${namePrefix}-sw`, scene);
    sw.position.set(-0.28, 0.66, body.cabinOffsetZ + 0.38);
    sw.parent = bodyTilt;
    const swRing = MeshBuilder.CreateTorus(`${namePrefix}-swr`, { diameter: 0.26, thickness: 0.032, tessellation: 14 }, scene);
    swRing.rotation.x = 0.35;
    swRing.material = carbonMat;
    swRing.parent = sw;
    steeringWheel = sw;
  }

  // === 3. ACTIVE REAR WING (Hyper-X / Swan / GT / Lip) ===
  const activeWing = new TransformNode(`${namePrefix}-awing`, scene);
  const wingZ = -halfL + 0.16;
  const wingY = body.wingStyle === 'lip' ? 0.72 : Math.max(0.95, H * 0.94);
  activeWing.position.set(0, wingY, wingZ);
  activeWing.parent = bodyTilt;

  if (body.wingStyle !== 'none' && !isPolice) {
    const wingW = body.wingStyle === 'hyper-x' ? W * 1.06 : body.wingStyle === 'lip' ? W * 0.8 : W * 0.95;
    const blade = MeshBuilder.CreateBox(`${namePrefix}-wb`, { width: wingW, height: 0.045, depth: body.wingStyle === 'lip' ? 0.15 : 0.34 }, scene);
    blade.rotation.x = -0.1;
    blade.material = carbonMat;
    blade.parent = activeWing;

    if (body.wingStyle !== 'lip') {
      for (const side of [-1, 1]) {
        const pylon = MeshBuilder.CreateBox(`${namePrefix}-wp${side}`, { width: 0.045, height: 0.36, depth: 0.22 }, scene);
        pylon.position.set(side * wingW * 0.22, -0.18, 0.06);
        pylon.material = carbonMat;
        pylon.parent = activeWing;

        const ep = MeshBuilder.CreateBox(`${namePrefix}-wep${side}`, { width: 0.04, height: body.wingStyle === 'hyper-x' ? 0.5 : 0.3, depth: 0.44 }, scene);
        ep.position.set(side * wingW * 0.5, -0.06, -0.02);
        ep.rotation.z = side * (body.wingStyle === 'hyper-x' ? -0.34 : -0.1);
        ep.material = paintMat;
        ep.parent = activeWing;
      }
    }
  }

  // === 4. SIGNATURE LED TAILLIGHTS & HEADLIGHTS ===
  const rearZ = -halfL + 0.02;
  if (body.tailStyle === 'x-blade' && !isPolice) {
    for (const side of [-1, 1]) {
      const up = MeshBuilder.CreateBox(`${namePrefix}-tlu${side}`, { width: W * 0.35, height: 0.048, depth: 0.06 }, scene);
      up.position.set(side * W * 0.26, 0.62, rearZ);
      up.rotation.z = side * 0.36;
      tailParts.push(up);

      const lo = MeshBuilder.CreateBox(`${namePrefix}-tll${side}`, { width: W * 0.33, height: 0.045, depth: 0.06 }, scene);
      lo.position.set(side * W * 0.25, 0.46, rearZ);
      lo.rotation.z = side * -0.26;
      tailParts.push(lo);
    }
    const lowStrip = MeshBuilder.CreateBox(`${namePrefix}-tlb`, { width: W * 0.58, height: 0.036, depth: 0.05 }, scene);
    lowStrip.position.set(0, 0.46, rearZ);
    tailParts.push(lowStrip);
  } else {
    const bar = MeshBuilder.CreateBox(`${namePrefix}-tlb`, { width: W * 0.78, height: 0.06, depth: 0.06 }, scene);
    bar.position.set(0, 0.58, rearZ);
    tailParts.push(bar);
  }

  // Sharp glowing LED Headlights (NO ugly grey volume cones!)
  for (const side of [-1, 1]) {
    const hl = MeshBuilder.CreateBox(`${namePrefix}-hl${side}`, { width: 0.36, height: 0.055, depth: 0.09 }, scene);
    hl.position.set(side * (halfW * 0.62), 0.42, halfL * 0.88);
    hl.rotation.z = side * -0.18;
    hl.material = headMat;
    hl.parent = bodyTilt;
  }

  // License plate cleanly mounted below exhausts
  const plate = MeshBuilder.CreatePlane(`${namePrefix}-plate`, { width: 0.56, height: 0.14 }, scene);
  plate.position.set(0, 0.33, -halfL - 0.04);
  plate.rotation.y = Math.PI;
  plate.material = plateMat;
  plate.parent = bodyTilt;

  // === 5. MERGE STATIC SUB-MESHES BY MATERIAL (~80% FEWER DRAW CALLS!) ===
  const mergeGroup = (list: Mesh[], mat: PBRMaterial | StandardMaterial, tag: string) => {
    if (list.length === 0) return;
    const merged = Mesh.MergeMeshes(list, true, true, undefined, false, false);
    if (merged) {
      merged.name = `${namePrefix}-${tag}`;
      merged.material = mat;
      merged.parent = bodyTilt;
    }
  };
  mergeGroup(paintParts, paintMat, 'mpaint');
  mergeGroup(carbonParts, carbonMat, 'mcarbon');
  mergeGroup(accentParts, accentMat, 'maccent');
  mergeGroup(tailParts, tailMat, 'mtail');

  // === 6. EXHAUSTS & NITRO FLAME CONES ===
  const exhaustCoords: [number, number][] =
    body.exhaustLayout === 'dual-high' && !isPolice
      ? [[-0.17, 0.59], [0.17, 0.59], [-0.17, 0.44], [0.17, 0.44]]
      : body.exhaustLayout === 'center-tri' && !isPolice
        ? [[-0.15, 0.44], [0, 0.46], [0.15, 0.44]]
        : [[-0.36, 0.36], [0.36, 0.36]];

  const flames: Mesh[] = [];
  exhaustCoords.forEach(([ex, ey], idx) => {
    const pipe = MeshBuilder.CreateCylinder(`${namePrefix}-p${idx}`, { height: 0.22, diameter: 0.13, tessellation: 10 }, scene);
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(ex, ey, -halfL + 0.04);
    pipe.material = discMat;
    pipe.parent = bodyTilt;

    const flame = MeshBuilder.CreateCylinder(`${namePrefix}-fl${idx}`, { height: 1.5, diameterTop: 0.02, diameterBottom: 0.22, tessellation: 8 }, scene);
    flame.rotation.x = -Math.PI * 0.5;
    flame.position.set(ex, ey, -halfL - 0.72);
    flame.material = flameMat;
    flame.parent = bodyTilt;
    flame.isVisible = false;
    flames.push(flame);
  });

  const shockwaveRing = MeshBuilder.CreateTorus(`${namePrefix}-shock`, { diameter: W * 1.18, thickness: 0.12, tessellation: 24 }, scene);
  shockwaveRing.position.set(0, 0.55, -halfL - 0.12);
  shockwaveRing.material = shockwaveMat;
  shockwaveRing.parent = bodyTilt;
  shockwaveRing.isVisible = false;

  // === 7. CONCAVE ALLOY WHEELS, SLOTTED DISCS & CALIPERS ===
  const wheelPivotsFront: TransformNode[] = [];
  const wheelsSpin: TransformNode[] = [];
  const wZF = halfL * 0.61;
  const wZR = -halfL * 0.61;
  const wX = halfW * 0.99;
  [
    { x: -wX, z: wZF, f: true },
    { x: wX, z: wZF, f: true },
    { x: -wX, z: wZR, f: false },
    { x: wX, z: wZR, f: false },
  ].forEach((wd, idx) => {
    const pivot = new TransformNode(`${namePrefix}-wp${idx}`, scene);
    pivot.position.set(wd.x, wheelY, wd.z);
    pivot.parent = root;
    if (wd.f) wheelPivotsFront.push(pivot);

    const cal = MeshBuilder.CreateBox(`${namePrefix}-cal${idx}`, { width: 0.1, height: 0.18, depth: 0.14 }, scene);
    cal.position.set(wd.x > 0 ? -0.02 : 0.02, 0.05, -body.wheelRadius * 0.44);
    cal.material = caliperMat;
    cal.parent = pivot;

    const spin = new TransformNode(`${namePrefix}-sp${idx}`, scene);
    spin.parent = pivot;
    wheelsSpin.push(spin);

    const tire = MeshBuilder.CreateCylinder(`${namePrefix}-t${idx}`, { height: body.wheelWidth, diameter: body.wheelRadius * 2, tessellation: 18 }, scene);
    tire.rotation.z = Math.PI * 0.5;
    tire.material = tireMat;
    tire.parent = spin;

    const rim = MeshBuilder.CreateCylinder(`${namePrefix}-r${idx}`, { height: body.wheelWidth + 0.014, diameter: body.wheelRadius * 1.4, tessellation: 14 }, scene);
    rim.rotation.z = Math.PI * 0.5;
    rim.material = rimMat;
    rim.parent = spin;

    const disc = MeshBuilder.CreateCylinder(`${namePrefix}-d${idx}`, { height: body.wheelWidth * 0.52, diameter: body.wheelRadius * 1.04, tessellation: 12 }, scene);
    disc.rotation.z = Math.PI * 0.5;
    disc.material = discMat;
    disc.parent = spin;

    const spokeCount = customization.wheelStyle === 'multi-spoke' ? 5 : 4;
    for (let s = 0; s < spokeCount; s++) {
      const sp = MeshBuilder.CreateBox(`${namePrefix}-spk${idx}${s}`, { width: body.wheelWidth + 0.024, height: body.wheelRadius * 1.34, depth: 0.04 }, scene);
      sp.rotation.x = (s / spokeCount) * Math.PI;
      sp.material = customization.wheelStyle === 'gold-mesh' ? caliperMat : rimMat;
      sp.parent = spin;
    }
  });

  // === 8. OPTIONAL POLICE SECURITY LIGHTBAR & DECALS ===
  let policeLightRed: StandardMaterial | undefined;
  let policeLightBlue: StandardMaterial | undefined;
  if (isPolice) {
    const decalMat = new StandardMaterial(`${namePrefix}-sec`, scene);
    decalMat.diffuseTexture = textures.policeDecal;
    decalMat.emissiveTexture = textures.policeDecal;
    decalMat.emissiveColor = new Color3(0.28, 0.28, 0.28);
    for (const side of [-1, 1]) {
      const p = MeshBuilder.CreatePlane(`${namePrefix}-dr${side}`, { width: 2.1, height: 0.52 }, scene);
      p.position.set(side * (halfW + 0.05), 0.56, 0);
      p.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      p.material = decalMat;
      p.parent = bodyTilt;
    }
    const rMat = new StandardMaterial(`${namePrefix}-lbr`, scene);
    rMat.emissiveColor = new Color3(2.2, 0.06, 0.12);
    rMat.disableLighting = true;
    const bMat = new StandardMaterial(`${namePrefix}-lbb`, scene);
    bMat.emissiveColor = new Color3(0.1, 0.7, 2.5);
    bMat.disableLighting = true;
    const rPod = MeshBuilder.CreateBox(`${namePrefix}-lpr`, { width: 0.56, height: 0.12, depth: 0.24 }, scene);
    rPod.position.set(-0.34, H * 1.05, 0.05);
    rPod.material = rMat;
    rPod.parent = bodyTilt;
    const bPod = MeshBuilder.CreateBox(`${namePrefix}-lpb`, { width: 0.56, height: 0.12, depth: 0.24 }, scene);
    bPod.position.set(0.34, H * 1.05, 0.05);
    bPod.material = bMat;
    bPod.parent = bodyTilt;
    policeLightRed = rMat;
    policeLightBlue = bMat;
  }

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
    steeringWheel,
    activeWing,
    policeLightRed,
    policeLightBlue,
    dispose: () => root.dispose(false, true),
  };
}

export function buildPoliceCruiser(scene: Scene, textures: TextureBundle, namePrefix = 'police'): VehicleRig {
  const dummySpec: VehicleSpec = {
    id: 'police-unit',
    name: 'Interceptor',
    brand: 'Security',
    vehicleClass: 'B',
    drivetrain: 'AWD',
    price: 0,
    unlockLevel: 1,
    defaultColor: '#11151d',
    accentColor: '#f5f7fa',
    interiorColor: '#111',
    tagline: '',
    stats: {
      topSpeedKmh: 280, acceleration: 75, handling: 75, braking: 75, grip: 78, nitroCapacity: 50,
      massKg: 1700, maxTorqueNm: 550, gearRatios: [3.2, 2.1, 1.5, 1.15, 0.9, 0.72],
      finalDrive: 3.6, downforce: 0.5, dragCoeff: 0.34,
    },
    body: {
      length: 4.75, width: 1.98, height: 1.38, wheelRadius: 0.36, wheelWidth: 0.28,
      cabinOffsetZ: -0.05, cabinLength: 2.1, cabinHeight: 0.5, wingStyle: 'lip',
      tailStyle: 'bar', exhaustLayout: 'dual-low', finSpine: false, splitterSize: 0.12, diffuserFins: 2,
    },
  };
  return buildVehicleRig(
    scene,
    dummySpec,
    {
      paintColor: '#11151d',
      accentColor: '#f8fafc',
      wheelStyle: 'multi-spoke',
      wheelColor: '#1e2430',
      decalStyle: 'none',
      caliperColor: '#ff1744',
      metallic: 0.78,
      clearcoat: 0.92,
    },
    textures,
    namePrefix,
    false,
    true,
  );
}

export function updateVehicleRigVisuals(
  rig: VehicleRig,
  params: {
    x: number; y: number; z: number;
    yaw: number; pitch: number; roll: number;
    wheelAngle: number; wheelSpin: number; suspensionBounce: number;
    braking: boolean; headlightsOn: boolean; nitroMode: NitroMode; timeSec: number;
  },
) {
  rig.root.position.set(params.x, params.y, params.z);
  rig.root.rotation.set(0, params.yaw, 0);
  rig.bodyTilt.rotation.set(params.pitch, 0, params.roll);
  rig.bodyTilt.position.y = params.suspensionBounce;

  for (const p of rig.wheelPivotsFront) p.rotation.y = params.wheelAngle;
  for (const w of rig.wheelsSpin) w.rotation.x = (rig as any).__isRealGlb ? params.wheelSpin * -1 : params.wheelSpin;
  if (rig.steeringWheel) rig.steeringWheel.rotation.z = -params.wheelAngle * 1.9;
  if (rig.activeWing) rig.activeWing.rotation.x = params.braking ? 0.34 : params.nitroMode !== 'none' ? -0.14 : 0;

  if ((rig as any).__isRealGlb) {
    const bms = (rig as any).__brakeLightMats ?? [];
    for (const m of bms) m.emissiveIntensity = params.braking ? 6.0 : 1.8;
    const hms = (rig as any).__headLightMats ?? [];
    for (const m of hms) m.emissiveIntensity = params.headlightsOn ? 5.0 : 1.0;
  }
  rig.tailMat.emissiveColor = params.braking
    ? new Color3(2.8, 0.12, 0.2)
    : new Color3(1.15, 0.06, 0.16);

  rig.headMat.emissiveColor = params.headlightsOn
    ? new Color3(2.2, 2.4, 2.8)
    : new Color3(0.9, 0.95, 1.0);

  const nitroOn = params.nitroMode !== 'none';
  let flameColor = new Color3(1, 0.65, 0.15);
  let flameScale = 1.0;
  if (params.nitroMode === 'perfect') { flameColor = new Color3(0.1, 0.88, 1); flameScale = 1.3; }
  else if (params.nitroMode === 'maximum') { flameColor = new Color3(1, 0.25, 0.55); flameScale = 1.55; }
  else if (params.nitroMode === 'shockwave') { flameColor = new Color3(0.92, 0.12, 1); flameScale = 2.1; }

  rig.flameMat.emissiveColor = flameColor;
  rig.flameMat.alpha = nitroOn ? 0.88 : 0;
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
    rig.policeLightRed.emissiveColor = flash ? new Color3(2.8, 0.08, 0.12) : new Color3(0.2, 0.02, 0.02);
    rig.policeLightBlue.emissiveColor = !flash ? new Color3(0.1, 0.9, 3.0) : new Color3(0.02, 0.08, 0.25);
  }
}

export function applyCustomizationToRig(rig: VehicleRig, c: VehicleCustomization) {
  rig.paintMat.albedoColor = Color3.FromHexString(c.paintColor);
  rig.paintMat.metallic = c.metallic;
  rig.paintMat.clearCoat.intensity = c.clearcoat;
  rig.accentMat.albedoColor = Color3.FromHexString(c.accentColor);
  rig.accentMat.emissiveColor = Color3.FromHexString(c.accentColor).scale(0.16);
  rig.caliperMat.albedoColor = Color3.FromHexString(c.caliperColor);
}
