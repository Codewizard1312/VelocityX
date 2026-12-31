import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  VertexData,
} from '@babylonjs/core';
import type { TrackSpec } from '../types/game';
import type { TrackSpline } from '../tracks/spline';
import type { TextureBundle } from './textures';
import { applyVegetationTranslucency } from './materials/surfaceMaterials';
import { buildTrackVolumetricStreetCones } from './lighting/volumetricLighting';
import { buildPuddleSystem } from './weather/wetnessAndPuddles';

export interface BuiltTrack {
  root: TransformNode;
  boostPadMeshes: Mesh[];
  roadMat: PBRMaterial | null;
  puddleMat: PBRMaterial | null;
  helicopter?: { root: TransformNode; rotor: Mesh; tailRotor: Mesh; baseX: number; baseY: number; baseZ: number };
  dispose: () => void;
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fbmAngle(ang: number, r: number, seed: number): number {
  let v = 0;
  v += Math.sin(ang * 3 + seed) * 0.45;
  v += Math.sin(ang * 7 - seed * 1.4 + r * 0.008) * 0.28;
  v += Math.sin(ang * 13 + seed * 2.1) * 0.16;
  v += Math.cos(ang * 23 - r * 0.015) * 0.11;
  return v;
}

function buildRibbonMesh(
  name: string,
  positions: number[],
  uvs: number[],
  indices: number[],
  scene: Scene,
): Mesh {
  const mesh = new Mesh(name, scene);
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const vd = new VertexData();
  vd.positions = positions;
  vd.uvs = uvs;
  vd.indices = indices;
  vd.normals = normals;
  vd.applyToMesh(mesh);
  return mesh;
}

function mergeStatic(list: Mesh[], mat: PBRMaterial | StandardMaterial, name: string, parent: TransformNode, receiveShadows = false) {
  if (list.length === 0) return null;
  const merged = Mesh.MergeMeshes(list, true, true, undefined, false, false);
  if (!merged) return null;
  merged.name = name;
  merged.material = mat;
  merged.receiveShadows = receiveShadows;
  merged.parent = parent;
  merged.freezeWorldMatrix();
  return merged;
}

function createChevronTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('chevron', { width: 128, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#07121e';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(32, 22);
  ctx.lineTo(94, 64);
  ctx.lineTo(32, 106);
  ctx.stroke();
  tex.update(true);
  return tex;
}

/**
 * Generates a realistic FBM-displaced mountain/dune/cliff terrain ring using vertex colors
 * instead of ugly triangular cone placeholders!
 */
function buildTerrainRing(
  scene: Scene,
  track: TrackSpec,
  spline: TrackSpline,
  root: TransformNode,
  lowDetail: boolean,
) {
  const cx = (spline.bounds.minX + spline.bounds.maxX) * 0.5;
  const cz = (spline.bounds.minZ + spline.bounds.maxZ) * 0.5;
  const segAng = lowDetail ? 56 : 96;
  const segRad = lowDetail ? 6 : 9;
  const trackSpan = Math.max(spline.bounds.maxX - spline.bounds.minX, spline.bounds.maxZ - spline.bounds.minZ);
  const innerR = Math.max(390, trackSpan * 0.54);
  const outerR = innerR + Math.max(850, trackSpan * 0.45);
  const seed = track.environmentType === 'himalaya' ? 1.7 : track.environmentType === 'dubai' ? 3.2 : 5.4;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const isSnow = track.environmentType === 'himalaya';
  const isDesert = track.environmentType === 'dubai';

  for (let ir = 0; ir <= segRad; ir++) {
    const rf = ir / segRad;
    const rad = innerR + (outerR - innerR) * rf;
    const ridgeMask = Math.sin(rf * Math.PI); // 0 at inner & outer edge, 1 at crest

    for (let ia = 0; ia <= segAng; ia++) {
      const ang = (ia / segAng) * Math.PI * 2;
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;

      const n = Math.max(-0.2, 0.55 + fbmAngle(ang, rad, seed));
      const peakScale = isDesert ? 78 : isSnow ? 245 : 135;
      const y = -4 + Math.pow(Math.max(0, n), isSnow ? 1.35 : 1.05) * ridgeMask * peakScale;

      positions.push(x, y, z);

      // Natural altitude-based vertex coloring
      if (isSnow) {
        if (y > 95) {
          colors.push(0.92, 0.94, 0.97, 1); // Snow crest
        } else if (y > 42) {
          const t = (y - 42) / 53;
          colors.push(0.36 + t * 0.45, 0.39 + t * 0.44, 0.44 + t * 0.42, 1); // Granite rock -> snow blend
        } else {
          colors.push(0.18, 0.28, 0.2, 1); // Alpine forest base
        }
      } else if (isDesert) {
        const s = 0.72 + rf * 0.16;
        colors.push(0.84 * s, 0.62 * s, 0.39 * s, 1);
      } else {
        const g = Math.min(1, y / 90);
        colors.push(0.22 + g * 0.18, 0.38 + g * 0.08, 0.22 + g * 0.14, 1);
      }
    }
  }

  const rowStride = segAng + 1;
  for (let ir = 0; ir < segRad; ir++) {
    for (let ia = 0; ia < segAng; ia++) {
      const a = ir * rowStride + ia;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const mesh = new Mesh('terrain-ring', scene);
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.normals = normals;
  vd.colors = colors;
  vd.applyToMesh(mesh);

  const mat = new PBRMaterial('terrain-mat', scene);
  mat.albedoColor = Color3.White();
  mat.roughness = isDesert ? 0.94 : 0.88;
  mat.metallic = 0.02;
  mat.backFaceCulling = false;
  mesh.material = mat;
  mesh.parent = root;
  mesh.freezeWorldMatrix();
}

function buildRoadAndBorders(scene: Scene, spline: TrackSpline, track: TrackSpec, textures: TextureBundle, root: TransformNode) {
  const samples = spline.samples;
  const n = samples.length;

  const rPos: number[] = [];
  const rUv: number[] = [];
  const rIdx: number[] = [];

  const shPosL: number[] = [];
  const shPosR: number[] = [];
  const shUv: number[] = [];
  const shIdx: number[] = [];

  const curbPosL: number[] = [];
  const curbPosR: number[] = [];
  const curbUv: number[] = [];
  const curbIdx: number[] = [];

  const railPosL: number[] = [];
  const railPosR: number[] = [];
  const railUv: number[] = [];
  const railIdx: number[] = [];

  const curbW = 1.2;
  const shoulderW = 2.6;
  const railH = 0.96;
  const railOff = 0.45;

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const hw = s.width * 0.5;
    const vCoord = i / 4;

    const lx = s.x - s.rx * hw;
    const ly = s.y - s.ry * hw;
    const lz = s.z - s.rz * hw;
    const rx = s.x + s.rx * hw;
    const ry = s.y + s.ry * hw;
    const rz = s.z + s.rz * hw;

    rPos.push(lx, ly, lz, rx, ry, rz);
    rUv.push(0, vCoord, 1, vCoord);

    curbPosL.push(lx - s.rx * curbW, ly - s.ry * curbW + 0.055, lz - s.rz * curbW, lx, ly + 0.045, lz);
    curbPosR.push(rx, ry + 0.045, rz, rx + s.rx * curbW, ry + s.ry * curbW + 0.055, rz + s.rz * curbW);
    curbUv.push(0, vCoord * 1.5, 1, vCoord * 1.5);

    shPosL.push(
      lx - s.rx * (curbW + shoulderW), ly - s.ry * (curbW + shoulderW) - 0.05, lz - s.rz * (curbW + shoulderW),
      lx - s.rx * curbW, ly - s.ry * curbW, lz - s.rz * curbW,
    );
    shPosR.push(
      rx + s.rx * curbW, ry + s.ry * curbW, rz + s.rz * curbW,
      rx + s.rx * (curbW + shoulderW), ry + s.ry * (curbW + shoulderW) - 0.05, rz + s.rz * (curbW + shoulderW),
    );
    shUv.push(0, vCoord, 1, vCoord);

    const wlBaseX = lx - s.rx * (curbW + railOff);
    const wlBaseY = ly - s.ry * (curbW + railOff);
    const wlBaseZ = lz - s.rz * (curbW + railOff);
    railPosL.push(wlBaseX, wlBaseY, wlBaseZ, wlBaseX, wlBaseY + railH, wlBaseZ);

    const wrBaseX = rx + s.rx * (curbW + railOff);
    const wrBaseY = ry + s.ry * (curbW + railOff);
    const wrBaseZ = rz + s.rz * (curbW + railOff);
    railPosR.push(wrBaseX, wrBaseY + railH, wrBaseZ, wrBaseX, wrBaseY, wrBaseZ);
    railUv.push(0, vCoord, 1, vCoord);

    if (i < n) {
      const bi = i * 2;
      rIdx.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
      curbIdx.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
      shIdx.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
      railIdx.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
    }
  }

  // Real PBR road material with normal + roughness maps (wet puddles reflect sky & neon!)
  const roadMat = new PBRMaterial('road-mat', scene);
  const pbrSet = track.environmentType === 'gp' || track.environmentType === 'monaco' ? 'pit_lane' : 'highway';
  const phDiff = new Texture(`/assets/textures/asphalt/${pbrSet}/diffuse.jpg`, scene);
  phDiff.uScale = 1; phDiff.vScale = 2.0; phDiff.anisotropicFilteringLevel = 8;
  const phNorm = new Texture(`/assets/textures/asphalt/${pbrSet}/normal.jpg`, scene);
  phNorm.uScale = 1; phNorm.vScale = 2.0; phNorm.level = 0.55;
  const phRough = new Texture(`/assets/textures/asphalt/${pbrSet}/roughness.jpg`, scene);
  phRough.uScale = 1; phRough.vScale = 2.0;
  roadMat.albedoTexture = phDiff;
  roadMat.bumpTexture = phNorm;
  roadMat.metallicTexture = phRough;
  
  if (roadMat.bumpTexture) roadMat.bumpTexture.level = 0.22;
  
  roadMat.useRoughnessFromMetallicTextureAlpha = false;
  roadMat.useRoughnessFromMetallicTextureGreen = true;
  roadMat.roughness = track.surface === 'wet' ? 0.44 : 0.88;
  roadMat.metallic = track.surface === 'wet' ? 0.14 : 0.03;
  roadMat.environmentIntensity = track.surface === 'wet' ? 0.95 : 0.45;
  roadMat.backFaceCulling = false;

  const roadMesh = buildRibbonMesh('road-mesh', rPos, rUv, rIdx, scene);
  roadMesh.material = roadMat;
  roadMesh.receiveShadows = true;
  roadMesh.parent = root;
  roadMesh.freezeWorldMatrix();

  const curbMat = new PBRMaterial('curb-mat', scene);
  curbMat.albedoTexture = textures.curb;
  curbMat.roughness = 0.62;
  curbMat.backFaceCulling = false;
  const curbL = buildRibbonMesh('curb-l', curbPosL, curbUv, curbIdx, scene);
  curbL.material = curbMat; curbL.parent = root; curbL.freezeWorldMatrix();
  const curbR = buildRibbonMesh('curb-r', curbPosR, curbUv, curbIdx, scene);
  curbR.material = curbMat; curbR.parent = root; curbR.freezeWorldMatrix();

  const shMat = new PBRMaterial('shoulder-mat', scene);
  shMat.albedoColor = track.environmentType === 'gp'
    ? Color3.FromHexString('#b5a58a') // gravel trap runoff!
    : track.environmentType === 'himalaya'
      ? Color3.FromHexString('#6b727a')
      : Color3.FromHexString('#232936');
  shMat.roughness = 0.92;
  shMat.backFaceCulling = false;
  const shL = buildRibbonMesh('sh-l', shPosL, shUv, shIdx, scene);
  shL.material = shMat; shL.parent = root; shL.freezeWorldMatrix();
  const shR = buildRibbonMesh('sh-r', shPosR, shUv, shIdx, scene);
  shR.material = shMat; shR.parent = root; shR.freezeWorldMatrix();

  const railMat = new PBRMaterial('rail-mat', scene);
  railMat.albedoColor = track.environmentType === 'tokyo' || track.environmentType === 'singapore'
    ? Color3.FromHexString('#1d2738')
    : Color3.FromHexString('#c0c8d2');
  railMat.metallic = 0.65;
  railMat.roughness = 0.4;
  if (track.environmentType === 'tokyo' || track.environmentType === 'singapore') {
    railMat.emissiveColor = Color3.FromHexString(track.palette.accentColor).scale(0.22);
  }
  railMat.backFaceCulling = false;
  const railL = buildRibbonMesh('rail-l', railPosL, railUv, railIdx, scene);
  railL.material = railMat; railL.parent = root; railL.freezeWorldMatrix();
  const railR = buildRibbonMesh('rail-r', railPosR, railUv, railIdx, scene);
  railR.material = railMat; railR.parent = root; railR.freezeWorldMatrix();
}

export function buildTrackEnvironment(
  scene: Scene,
  track: TrackSpec,
  spline: TrackSpline,
  textures: TextureBundle,
  isNight: boolean,
  lowSpec: boolean,
): BuiltTrack {
  const root = new TransformNode(`track-${track.id}`, scene);
  const boostPadMeshes: Mesh[] = [];

  // 1. Ground & Ocean
  const ground = MeshBuilder.CreateGround('ground', { width: 6800, height: 6800 }, scene);
  ground.position.y = track.hasOcean ? -3.4 : -2.2;
  const groundMat = new PBRMaterial('ground-mat', scene);
  const gSet = track.environmentType === 'dubai' ? 'sand' : track.environmentType === 'himalaya' ? 'rock' : 'grass';
  const gDiff = new Texture(`/assets/textures/terrain/${gSet}/diffuse.jpg`, scene);
  gDiff.uScale = 48; gDiff.vScale = 48;
  const gNorm = new Texture(`/assets/textures/terrain/${gSet}/normal.jpg`, scene);
  gNorm.uScale = 48; gNorm.vScale = 48; gNorm.level = 0.6;
  groundMat.albedoTexture = gDiff;
  groundMat.bumpTexture = gNorm;
  groundMat.roughness = 0.94;
  groundMat.metallic = 0.02;
  ground.material = groundMat;
  ground.receiveShadows = true;
  ground.parent = root;
  ground.freezeWorldMatrix();

  if (track.hasOcean) {
    const water = MeshBuilder.CreateGround('ocean', { width: 6600, height: 6600 }, scene);
    water.position.y = -1.6;
    const wMat = new PBRMaterial('ocean-mat', scene);
    wMat.albedoColor =
      track.environmentType === 'monaco'
        ? Color3.FromHexString('#007ea8')
        : track.environmentType === 'singapore'
          ? Color3.FromHexString('#081f34')
          : Color3.FromHexString('#284c66');
    wMat.metallic = 0.72;
    wMat.roughness = 0.1;
    wMat.environmentIntensity = 1.6;
    wMat.alpha = 0.92;
    water.material = wMat;
    water.parent = root;
    water.freezeWorldMatrix();
  }

  // 2. Road ribbon, shoulders, curbs & guardrails
  buildRoadAndBorders(scene, spline, track, textures, root);

  // 3. Shared materials
  const poleMat = new PBRMaterial('pole-mat', scene);
  poleMat.albedoColor = new Color3(0.24, 0.28, 0.35);
  poleMat.metallic = 0.85;
  poleMat.roughness = 0.35;

  const lampGlowMat = new StandardMaterial('lamp-glow', scene);
  lampGlowMat.emissiveColor = isNight ? new Color3(1.5, 1.0, 0.65) : new Color3(0.85, 0.92, 1.0);
  lampGlowMat.disableLighting = true;

  const chevronTex = createChevronTexture(scene);
  const chevronMat = new StandardMaterial('chevron-mat', scene);
  chevronMat.emissiveTexture = chevronTex;
  chevronMat.diffuseTexture = chevronTex;
  chevronMat.disableLighting = true;
  chevronMat.backFaceCulling = false;

  const bldgMat = new PBRMaterial('bldg-mat', scene);
  const bTex = track.environmentType === 'tokyo' || track.environmentType === 'singapore'
    ? textures.buildingNeon
    : textures.building;
  bldgMat.albedoTexture = bTex;
  if (isNight) {
    bldgMat.emissiveTexture = bTex;
    bldgMat.emissiveColor = new Color3(0.75, 0.82, 0.96);
  }
  bldgMat.roughness = track.environmentType === 'dubai' ? 0.18 : 0.48;
  bldgMat.metallic = track.environmentType === 'dubai' ? 0.72 : 0.3;

  const trunkMat = new PBRMaterial('trunk-mat', scene);
  trunkMat.albedoColor = Color3.FromHexString('#4a3728');
  trunkMat.roughness = 0.95;

  const leafMat = new PBRMaterial('leaf-mat', scene);
  leafMat.albedoTexture = textures.foliage;
  leafMat.roughness = 0.88;

  const tunnelMat = new PBRMaterial('tunnel-mat', scene);
  tunnelMat.albedoColor = new Color3(0.14, 0.16, 0.21);
  tunnelMat.roughness = 0.82;
  tunnelMat.backFaceCulling = false;

  const coneMat = new StandardMaterial('cone-mat', scene);
  coneMat.diffuseColor = new Color3(1, 0.36, 0.05);
  coneMat.emissiveColor = new Color3(0.35, 0.12, 0);

  const barrierMat = new StandardMaterial('bar-mat', scene);
  barrierMat.diffuseTexture = textures.barrier;
  barrierMat.emissiveTexture = textures.barrier;
  barrierMat.emissiveColor = new Color3(0.2, 0.2, 0.22);

  const sponsorMat = new StandardMaterial('sponsor-mat', scene);
  sponsorMat.diffuseTexture = textures.sponsor;
  sponsorMat.emissiveTexture = textures.sponsor;
  sponsorMat.emissiveColor = new Color3(0.2, 0.22, 0.26);

  const boostMat = new StandardMaterial('boost-mat', scene);
  boostMat.emissiveColor = new Color3(0.05, 0.95, 1.0);
  boostMat.diffuseColor = new Color3(0.05, 0.95, 1.0);
  boostMat.alpha = 0.75;
  boostMat.disableLighting = true;
  boostMat.backFaceCulling = false;

  // Batched mesh arrays -> merged into minimal draw calls!
  const poles: Mesh[] = [];
  const bulbs: Mesh[] = [];
  const chevrons: Mesh[] = [];
  const bldgs: Mesh[] = [];
  const trunks: Mesh[] = [];
  const leaves: Mesh[] = [];
  const tunnels: Mesh[] = [];
  const bridges: Mesh[] = [];
  const cones: Mesh[] = [];
  const barriers: Mesh[] = [];
  const sponsors: Mesh[] = [];
  const neonStrips: Mesh[] = [];
  const puddles: Mesh[] = [];
  const antennas: Mesh[] = [];
  const palmFronds: Mesh[] = [];
  const isPalmEnv = track.environmentType === 'dubai' || track.environmentType === 'monaco' || track.environmentType === 'singapore';

  // 4. Start / Finish Gantry
  const s0 = spline.samples[0];
  const gYaw = Math.atan2(s0.tx, s0.tz);
  const gw = s0.width + 4.5;
  for (const side of [-1, 1]) {
    const col = MeshBuilder.CreateBox(`gcol${side}`, { width: 1.4, height: 10.6, depth: 1.4 }, scene);
    col.position.set(s0.x + s0.rx * side * gw * 0.5, s0.y + 5.2, s0.z + s0.rz * side * gw * 0.5);
    col.rotation.y = gYaw;
    poles.push(col);
  }
  const banner = MeshBuilder.CreateBox('g-banner', { width: gw + 2, height: 2.8, depth: 1.4 }, scene);
  banner.position.set(s0.x, s0.y + 9.6, s0.z);
  banner.rotation.y = gYaw;
  const bannerMat = new StandardMaterial('g-banner-mat', scene);
  bannerMat.emissiveTexture = textures.startBanner;
  bannerMat.diffuseTexture = textures.startBanner;
  bannerMat.disableLighting = true;
  banner.material = bannerMat;
  banner.parent = root;
  banner.freezeWorldMatrix();

  // 5. Collect scenery meshes along spline
  const samples = spline.samples;
  const n = samples.length;
  const propStep = lowSpec ? 6 : (spline.totalLength > 4500 ? 2 : 6);
  for (let i = 0; i < n; i += propStep) {
    const s = samples[i];
    const yaw = Math.atan2(s.tx, s.tz);
    const hw = s.width * 0.5;

    if (i % (propStep * 2) === 0 && !s.tunnel) {
      for (const side of [-1, 1]) {
        const px = s.x + s.rx * side * (hw + 2.7);
        const pz = s.z + s.rz * side * (hw + 2.7);
        const p = MeshBuilder.CreateCylinder(`p${i}${side}`, { height: 7.4, diameter: 0.24, tessellation: 5 }, scene);
        p.position.set(px, s.y + 3.7, pz);
        poles.push(p);

        const b = MeshBuilder.CreateBox(`b${i}${side}`, { width: 1.35, height: 0.2, depth: 0.42 }, scene);
        b.position.set(px - s.rx * side * 0.7, s.y + 7.4, pz - s.rz * side * 0.7);
        b.rotation.y = yaw;
        bulbs.push(b);
      }
    }

    if (Math.abs(s.curvature) > 0.22 && !s.tunnel) {
      const outside = s.curvature > 0 ? -1 : 1;
      const sign = MeshBuilder.CreatePlane(`ch${i}`, { width: 3.1, height: 2.2 }, scene);
      sign.position.set(s.x + s.rx * outside * (hw + 2.4), s.y + 2.4, s.z + s.rz * outside * (hw + 2.4));
      sign.rotation.y = yaw + (outside > 0 ? 0.25 : -0.25);
      chevrons.push(sign);
    }

    if (s.tunnel) {
      const arch = MeshBuilder.CreateTorus(`tn${i}`, { diameter: s.width + 5.6, thickness: 4.0, tessellation: 12 }, scene);
      arch.position.set(s.x, s.y + 1.5, s.z);
      arch.rotation.y = yaw;
      arch.scaling.set(1, 0.72, 1.4);
      tunnels.push(arch);
    }

    if (s.bridge && i % (propStep * 2) === 0 && s.y > 1.2) {
      const pil = MeshBuilder.CreateBox(`br${i}`, { width: s.width * 0.85, height: s.y + 5, depth: 2.4 }, scene);
      pil.position.set(s.x, s.y * 0.5 - 2.5, s.z);
      pil.rotation.y = yaw;
      bridges.push(pil);
    }

    if (track.surface === 'wet' && i % 18 === 0 && !s.tunnel) {
      const pd = MeshBuilder.CreateDisc(`pud${i}`, { radius: 2.8 + hash1(i) * 2.2, tessellation: 10 }, scene);
      const latP = (hash1(i + 9) - 0.5) * (s.width * 0.55);
      pd.position.set(s.x + s.rx * latP, s.y + 0.032, s.z + s.rz * latP);
      pd.rotation.x = Math.PI * 0.5;
      puddles.push(pd);
    }
    if (s.boostPad && i % propStep === 0) {
      const pad = MeshBuilder.CreatePlane(`pad${i}`, { width: 6.2, height: 10 }, scene);
      pad.position.set(s.x, s.y + 0.08, s.z);
      pad.rotation.x = Math.PI * 0.5;
      pad.rotation.y = yaw;
      pad.material = boostMat;
      pad.parent = root;
      pad.freezeWorldMatrix();
      boostPadMeshes.push(pad);
    }

    if (track.hasSecurityChase && i > 12 && i % 24 === 0 && !s.tunnel && !s.ramp) {
      const c = MeshBuilder.CreateCylinder(`cn${i}`, { height: 0.9, diameterTop: 0.08, diameterBottom: 0.45, tessellation: 6 }, scene);
      c.position.set(s.x + s.rx * (hw - 2.8), s.y + 0.45, s.z + s.rz * (hw - 2.8));
      cones.push(c);
      if (i % 48 === 0) {
        const bar = MeshBuilder.CreateBox(`ba${i}`, { width: 3.4, height: 1.5, depth: 0.28 }, scene);
        bar.position.set(s.x - s.rx * (hw - 2.4), s.y + 0.78, s.z - s.rz * (hw - 2.4));
        bar.rotation.y = yaw;
        barriers.push(bar);
      }
    }

    if (i % 24 === 0 && i > 0 && !s.tunnel) {
      const sp = MeshBuilder.CreatePlane(`sp${i}`, { width: 10.5, height: 2.1 }, scene);
      const sd = i % 48 === 0 ? 1 : -1;
      sp.position.set(s.x + s.rx * sd * (hw + 2.2), s.y + 1.55, s.z + s.rz * sd * (hw + 2.2));
      sp.rotation.y = yaw + (sd > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      sponsors.push(sp);
    }

    if (s.neonZone && i % (propStep * 6) === 0 && i > 0) {
      const ng = MeshBuilder.CreateBox(`ng${i}`, { width: s.width + 5.2, height: 0.65, depth: 0.55 }, scene);
      ng.position.set(s.x, s.y + 8.6, s.z);
      ng.rotation.y = yaw;
      neonStrips.push(ng);
    }

    // Trackside buildings & multi-tier foliage trees
    if (i % (propStep * 2) === 0) {
      for (const side of [-1, 1]) {
        const r = hash1(i * 3.1 + side * 7.7);
        const dist = hw + 22 + r * 42;
        const ox = s.x + s.rx * side * dist;
        const oz = s.z + s.rz * side * dist;

        if (track.hasBuildings && (i + (side > 0 ? 3 : 0)) % 4 === 0) {
          const isHigh = track.environmentType === 'tokyo' || track.environmentType === 'dubai' || track.environmentType === 'singapore';
          const bh = isHigh ? 36 + r * 105 : 14 + r * 22;
          const bw = 14 + hash1(i + side) * 18;
          const bl = MeshBuilder.CreateBox(`bl${i}${side}`, { width: bw, height: bh, depth: bw }, scene);
          bl.position.set(ox, bh * 0.5 - 2.5, oz);
          bl.rotation.y = yaw;
          bldgs.push(bl);
          // Stepped skyscraper crown for realistic silhouette!
          if (isHigh && r > 0.42) {
            const top = MeshBuilder.CreateBox(`bt${i}${side}`, { width: bw * 0.68, height: bh * 0.25, depth: bw * 0.68 }, scene);
            top.position.set(ox, bh + bh * 0.1 - 2.5, oz);
            top.rotation.y = yaw;
            bldgs.push(top);
          }
        } else if (isPalmEnv && !s.tunnel && i % (propStep * 2) === 0) {
          // Graceful Palm Tree with curved trunk + radiating fronds
          const sc = 0.85 + r * 0.55;
          const pDist = hw + 8 + r * 14;
          const px = s.x + s.rx * side * pDist;
          const pz = s.z + s.rz * side * pDist;
          const trunk = MeshBuilder.CreateCylinder(`pt${i}${side}`, { height: 9.5 * sc, diameterTop: 0.32 * sc, diameterBottom: 0.62 * sc, tessellation: 6 }, scene);
          trunk.position.set(px, s.y + 4.4 * sc, pz);
          trunk.rotation.z = side * -0.09;
          trunks.push(trunk);
          for (let f = 0; f < 5; f++) {
            const ang = (f / 5) * Math.PI * 2 + r;
            const frond = MeshBuilder.CreateBox(`pf${i}${side}${f}`, { width: 4.8 * sc, height: 0.14, depth: 0.9 * sc }, scene);
            frond.position.set(px + Math.cos(ang) * 2.1 * sc, s.y + 8.9 * sc, pz + Math.sin(ang) * 2.1 * sc);
            frond.rotation.y = -ang;
            frond.rotation.z = -0.35;
            palmFronds.push(frond);
          }
        } else if (track.hasForest && !s.tunnel) {
          // Realistic multi-tier cedar/pine tree (NOT a single bare cone!)
          const scale = 0.8 + r * 0.65;
          const tr = MeshBuilder.CreateCylinder(`tr${i}${side}`, { height: 4.5 * scale, diameter: 0.7 * scale, tessellation: 5 }, scene);
          tr.position.set(ox, s.y + 1.8 * scale, oz);
          trunks.push(tr);
          for (let tier = 0; tier < 3; tier++) {
            const lf = MeshBuilder.CreateCylinder(
              `lf${i}${side}${tier}`,
              { height: (4.6 - tier * 0.7) * scale, diameterTop: 0.5 * scale, diameterBottom: (5.2 - tier * 1.25) * scale, tessellation: 7 },
              scene,
            );
            lf.position.set(ox, s.y + (4.2 + tier * 2.5) * scale, oz);
            leaves.push(lf);
          }
        }
      }
    }
  }

  // Grandstands & Pit Complex for GP / Monaco / Singapore
  if (track.hasGrandstands) {
    for (const side of [-1, 1]) {
      const gs = MeshBuilder.CreateBox(`gs${side}`, { width: 16, height: 11, depth: 82 }, scene);
      gs.position.set(s0.x + s0.rx * side * (s0.width * 0.5 + 24), s0.y + 4.8, s0.z + 24);
      gs.rotation.y = gYaw;
      bldgs.push(gs);
      const roof = MeshBuilder.CreateBox(`gsr${side}`, { width: 19, height: 0.9, depth: 84 }, scene);
      roof.position.set(s0.x + s0.rx * side * (s0.width * 0.5 + 22), s0.y + 10.4, s0.z + 24);
      roof.rotation.y = gYaw;
      poles.push(roof);
    }
  }

  // Monaco Marina Yachts
  if (track.environmentType === 'monaco') {
    const yachtMat = new PBRMaterial('yacht-mat', scene);
    yachtMat.albedoColor = Color3.FromHexString('#f4f6f9');
    yachtMat.roughness = 0.25;
    yachtMat.metallic = 0.2;
    const yachts: Mesh[] = [];
    for (let y = 0; y < 5; y++) {
      const hull = MeshBuilder.CreateBox(`yacht${y}`, { width: 4.5, height: 2.2, depth: 16 + (y % 2) * 5 }, scene);
      hull.position.set(170 + y * 28, -0.8, 120 + (y % 2) * 24);
      hull.rotation.y = 0.35;
      yachts.push(hull);
    }
    mergeStatic(yachts, yachtMat, 'monaco-yachts', root);
  }

  // MERGE EVERYTHING INTO ~12 TOTAL DRAW CALLS (massive FPS jump!)
  mergeStatic(poles, poleMat, 'merged-poles', root);
  mergeStatic(bulbs, lampGlowMat, 'merged-bulbs', root);
  mergeStatic(chevrons, chevronMat, 'merged-chevrons', root);
  mergeStatic(bldgs, bldgMat, 'merged-buildings', root, false);
  mergeStatic(trunks, trunkMat, 'merged-trunks', root);
  applyVegetationTranslucency(leafMat, true, '#4fa350');
  mergeStatic(leaves, leafMat, 'merged-leaves', root);
  mergeStatic(tunnels, tunnelMat, 'merged-tunnels', root);
  mergeStatic(bridges, tunnelMat, 'merged-bridges', root);
  mergeStatic(cones, coneMat, 'merged-cones', root);
  mergeStatic(barriers, barrierMat, 'merged-barriers', root);
  mergeStatic(sponsors, sponsorMat, 'merged-sponsors', root);
  const neonMat = new StandardMaterial('neon-gantry-mat', scene);
  neonMat.emissiveColor = Color3.FromHexString(track.palette.accentColor);
  neonMat.disableLighting = true;
  mergeStatic(neonStrips, neonMat, 'merged-neon', root);
  mergeStatic(antennas, poleMat, 'merged-antennas', root);
  const palmMat = new PBRMaterial('palm-mat', scene);
  palmMat.albedoColor = Color3.FromHexString('#2e6b34');
  palmMat.roughness = 0.85;
  applyVegetationTranslucency(palmMat, true, '#55a846');
  mergeStatic(palmFronds, palmMat, 'merged-palms', root);
  if (puddles.length > 0) {
    const puddleMat = new PBRMaterial('puddle-mat', scene);
    puddleMat.albedoColor = Color3.FromHexString(track.environmentType === 'tokyo' ? '#192a46' : '#0f283e');
    puddleMat.metallic = 0.85;
    puddleMat.roughness = 0.08;
    puddleMat.alpha = 0.44;
    puddleMat.environmentIntensity = 2.0;
    mergeStatic(puddles, puddleMat, 'merged-puddles', root);
  }

  // 6. Smooth FBM Mountain / Dune Terrain Ring (NO triangular cone placeholders!)
  if (track.hasMountains || track.environmentType === 'dubai') {
    buildTerrainRing(scene, track, spline, root, lowSpec);
  }

  // 7. Hovering Security Helicopter for cinematic chase tracks
  let helicopter: BuiltTrack['helicopter'];
  if (track.hasSecurityChase) {
    const hs = spline.samples[Math.floor(n * 0.14)];
    const hRoot = new TransformNode('heli-root', scene);
    const baseX = hs.x + hs.rx * 18;
    const baseY = hs.y + 18;
    const baseZ = hs.z + hs.rz * 18;
    hRoot.position.set(baseX, baseY, baseZ);
    hRoot.rotation.y = Math.atan2(hs.tx, hs.tz) + Math.PI * 0.65;
    hRoot.parent = root;

    const hMat = new PBRMaterial('heli-mat', scene);
    hMat.albedoColor = Color3.FromHexString('#1e293b');
    hMat.metallic = 0.65; hMat.roughness = 0.35;
    const fus = MeshBuilder.CreateBox('heli-body', { width: 2.2, height: 1.8, depth: 5.8 }, scene);
    fus.material = hMat; fus.parent = hRoot;
    const boom = MeshBuilder.CreateBox('heli-boom', { width: 0.7, height: 0.7, depth: 6.2 }, scene);
    boom.position.set(0, 0.4, -5.2); boom.material = hMat; boom.parent = hRoot;
    const rotor = MeshBuilder.CreateBox('heli-rotor', { width: 10.5, height: 0.12, depth: 0.5 }, scene);
    rotor.position.set(0, 1.35, 0); rotor.material = hMat; rotor.parent = hRoot;
    const tailRotor = MeshBuilder.CreateBox('heli-trotor', { width: 0.12, height: 2.1, depth: 0.3 }, scene);
    tailRotor.position.set(0.45, 0.6, -8.1); tailRotor.material = hMat; tailRotor.parent = hRoot;
    const searchMat = new StandardMaterial('heli-light', scene);
    searchMat.emissiveColor = new Color3(1.2, 1.4, 2.0); searchMat.disableLighting = true;
    const lightPod = MeshBuilder.CreateSphere('heli-pod', { diameter: 0.85 }, scene);
    lightPod.position.set(0, -1.0, 2.5); lightPod.material = searchMat; lightPod.parent = hRoot;
    helicopter = { root: hRoot, rotor, tailRotor, baseX, baseY, baseZ };
  }

  const roadMat = scene.getMaterialByName('road-mat') as PBRMaterial | null;
  const puddleSys = buildPuddleSystem(scene, track, spline, root, !lowSpec);
  if (!lowSpec) { buildTrackVolumetricStreetCones(scene, track, spline, isNight, 'medium', root); }
  return {
    root,
    boostPadMeshes,
    roadMat,
    puddleMat: puddleSys.material,
    helicopter,
    dispose: () => { puddleSys.maskTex?.dispose(); root.dispose(false, true); },
  };
}
