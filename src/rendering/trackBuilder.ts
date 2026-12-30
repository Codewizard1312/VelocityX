import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  StandardMaterial,
  TransformNode,
  VertexData,
} from '@babylonjs/core';
import type { TrackSpec } from '../types/game';
import type { TrackSpline } from '../tracks/spline';
import type { TextureBundle } from './textures';

export interface BuiltTrack {
  root: TransformNode;
  boostPadMeshes: Mesh[];
  helicopter?: { root: TransformNode; rotor: Mesh; tailRotor: Mesh; baseX: number; baseY: number; baseZ: number };
  dispose: () => void;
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

function createChevronTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('chevron', { width: 128, height: 128 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#0a1420';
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

function buildRoadAndBorders(scene: Scene, spline: TrackSpline, track: TrackSpec, textures: TextureBundle, root: TransformNode) {
  const samples = spline.samples;
  const n = samples.length;

  const rPos: number[] = [];
  const rUv: number[] = [];
  const rIdx: number[] = [];

  const curbPosL: number[] = [];
  const curbPosR: number[] = [];
  const curbUv: number[] = [];
  const curbIdx: number[] = [];

  const railPosL: number[] = [];
  const railPosR: number[] = [];
  const railUv: number[] = [];
  const railIdx: number[] = [];

  const curbW = 1.15;
  const railH = 0.92;
  const railOff = 0.4;

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const hw = s.width * 0.5;
    const vCoord = (i / 4); // tiling every 4 spline samples

    // Road left & right edge
    const lx = s.x - s.rx * hw;
    const ly = s.y - s.ry * hw;
    const lz = s.z - s.rz * hw;
    const rx = s.x + s.rx * hw;
    const ry = s.y + s.ry * hw;
    const rz = s.z + s.rz * hw;

    rPos.push(lx, ly, lz, rx, ry, rz);
    rUv.push(0, vCoord, 1, vCoord);

    // Curbs slightly raised along edges
    curbPosL.push(
      lx - s.rx * curbW, ly - s.ry * curbW + 0.06, lz - s.rz * curbW,
      lx, ly + 0.05, lz,
    );
    curbPosR.push(
      rx, ry + 0.05, rz,
      rx + s.rx * curbW, ry + s.ry * curbW + 0.06, rz + s.rz * curbW,
    );
    curbUv.push(0, vCoord * 1.4, 1, vCoord * 1.4);

    // Guardrail walls outside curbs
    const wlBaseX = lx - s.rx * (curbW + railOff);
    const wlBaseY = ly - s.ry * (curbW + railOff);
    const wlBaseZ = lz - s.rz * (curbW + railOff);
    railPosL.push(
      wlBaseX, wlBaseY, wlBaseZ,
      wlBaseX, wlBaseY + railH, wlBaseZ,
    );

    const wrBaseX = rx + s.rx * (curbW + railOff);
    const wrBaseY = ry + s.ry * (curbW + railOff);
    const wrBaseZ = rz + s.rz * (curbW + railOff);
    railPosR.push(
      wrBaseX, wrBaseY + railH, wrBaseZ,
      wrBaseX, wrBaseY, wrBaseZ,
    );
    railUv.push(0, vCoord, 1, vCoord);

    if (i < n) {
      const bi = i * 2;
      rIdx.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
      curbIdx.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
      railIdx.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
    }
  }

  const roadMat = new PBRMaterial('road-mat', scene);
  roadMat.albedoTexture = textures.road;
  roadMat.roughness = track.surface === 'wet' ? 0.24 : 0.72;
  roadMat.metallic = track.surface === 'wet' ? 0.35 : 0.05;
  roadMat.backFaceCulling = false;

  const roadMesh = buildRibbonMesh('road-mesh', rPos, rUv, rIdx, scene);
  roadMesh.material = roadMat;
  roadMesh.receiveShadows = true;
  roadMesh.parent = root;

  const curbMat = new PBRMaterial('curb-mat', scene);
  curbMat.albedoTexture = textures.curb;
  curbMat.roughness = 0.65;
  curbMat.backFaceCulling = false;
  const curbL = buildRibbonMesh('curb-l', curbPosL, curbUv, curbIdx, scene);
  curbL.material = curbMat;
  curbL.parent = root;
  const curbR = buildRibbonMesh('curb-r', curbPosR, curbUv, curbIdx, scene);
  curbR.material = curbMat;
  curbR.parent = root;

  const railMat = new PBRMaterial('rail-mat', scene);
  railMat.albedoColor = track.environmentType === 'tokyo' || track.environmentType === 'singapore'
    ? Color3.FromHexString('#1d2738')
    : Color3.FromHexString('#b8c2cc');
  railMat.metallic = 0.65;
  railMat.roughness = 0.42;
  if (track.environmentType === 'tokyo' || track.environmentType === 'singapore') {
    railMat.emissiveColor = Color3.FromHexString(track.palette.accentColor).scale(0.18);
  }
  railMat.backFaceCulling = false;
  const railL = buildRibbonMesh('rail-l', railPosL, railUv, railIdx, scene);
  railL.material = railMat;
  railL.parent = root;
  const railR = buildRibbonMesh('rail-r', railPosR, railUv, railIdx, scene);
  railR.material = railMat;
  railR.parent = root;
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

  // 1. Ground plane
  const ground = MeshBuilder.CreateGround('ground', { width: 2800, height: 2800 }, scene);
  ground.position.y = -2.2;
  const groundMat = new PBRMaterial('ground-mat', scene);
  groundMat.albedoTexture = textures.ground;
  groundMat.roughness = 0.92;
  groundMat.metallic = 0.04;
  ground.material = groundMat;
  ground.receiveShadows = true;
  ground.parent = root;

  // 2. Ocean / Bay plane where applicable
  if (track.hasOcean) {
    const water = MeshBuilder.CreateGround('ocean', { width: 2600, height: 2600 }, scene);
    water.position.y = -1.6;
    const wMat = new PBRMaterial('ocean-mat', scene);
    wMat.albedoColor =
      track.environmentType === 'monaco'
        ? Color3.FromHexString('#007fa8')
        : track.environmentType === 'singapore'
          ? Color3.FromHexString('#081e30')
          : Color3.FromHexString('#284b63');
    wMat.metallic = 0.6;
    wMat.roughness = 0.14;
    wMat.alpha = 0.9;
    water.material = wMat;
    water.parent = root;
    ground.position.y = -3.4;
  }

  // 3. Road ribbon, curbs & guardrails
  buildRoadAndBorders(scene, spline, track, textures, root);

  // 4. Shared materials for props
  const chevronTex = createChevronTexture(scene);
  const chevronMat = new StandardMaterial('chevron-mat', scene);
  chevronMat.emissiveTexture = chevronTex;
  chevronMat.diffuseTexture = chevronTex;
  chevronMat.disableLighting = true;
  chevronMat.backFaceCulling = false;

  const poleMat = new PBRMaterial('pole-mat', scene);
  poleMat.albedoColor = new Color3(0.24, 0.28, 0.34);
  poleMat.metallic = 0.85;
  poleMat.roughness = 0.35;

  const lampGlowMat = new StandardMaterial('lamp-glow', scene);
  lampGlowMat.emissiveColor = isNight ? new Color3(1.4, 0.95, 0.62) : new Color3(0.8, 0.9, 1);
  lampGlowMat.disableLighting = true;

  const bldgMat = new PBRMaterial('bldg-mat', scene);
  bldgMat.albedoTexture = track.environmentType === 'tokyo' || track.environmentType === 'singapore'
    ? textures.buildingNeon
    : textures.building;
  bldgMat.emissiveTexture = isNight
    ? track.environmentType === 'tokyo' || track.environmentType === 'singapore'
      ? textures.buildingNeon
      : textures.building
    : null;
  bldgMat.emissiveColor = isNight ? new Color3(0.7, 0.8, 0.95) : Color3.Black();
  bldgMat.roughness = 0.45;
  bldgMat.metallic = 0.35;

  const boostMat = new StandardMaterial('boost-mat', scene);
  boostMat.emissiveColor = new Color3(0.05, 0.95, 1.0);
  boostMat.diffuseColor = new Color3(0.05, 0.95, 1.0);
  boostMat.alpha = 0.78;
  boostMat.disableLighting = true;
  boostMat.backFaceCulling = false;

  const tunnelMat = new PBRMaterial('tunnel-mat', scene);
  tunnelMat.albedoColor = new Color3(0.14, 0.16, 0.2);
  tunnelMat.roughness = 0.85;
  tunnelMat.backFaceCulling = false;

  const coneMat = new StandardMaterial('cone-mat', scene);
  coneMat.diffuseColor = new Color3(1, 0.36, 0.05);
  coneMat.emissiveColor = new Color3(0.35, 0.12, 0.0);

  const barrierMat = new StandardMaterial('bar-mat', scene);
  barrierMat.diffuseTexture = textures.barrier;
  barrierMat.emissiveTexture = textures.barrier;
  barrierMat.emissiveColor = new Color3(0.18, 0.18, 0.2);

  // 5. Start/Finish Gantry (`VELOCITY X`)
  const s0 = spline.samples[0];
  const gantry = new TransformNode('start-gantry', scene);
  gantry.position.set(s0.x, s0.y, s0.z);
  gantry.rotation.y = Math.atan2(s0.tx, s0.tz);
  gantry.parent = root;

  const gw = s0.width + 4;
  for (const side of [-1, 1]) {
    const col = MeshBuilder.CreateBox(`g-col-${side}`, { width: 1.4, height: 10.5, depth: 1.4 }, scene);
    col.position.set(side * (gw * 0.5), 5.2, 0);
    col.material = poleMat;
    col.parent = gantry;
  }
  const banner = MeshBuilder.CreateBox('g-banner', { width: gw + 1.8, height: 2.8, depth: 1.6 }, scene);
  banner.position.set(0, 9.6, 0);
  const bannerMat = new StandardMaterial('g-banner-mat', scene);
  bannerMat.emissiveTexture = textures.startBanner;
  bannerMat.diffuseTexture = textures.startBanner;
  bannerMat.disableLighting = true;
  banner.material = bannerMat;
  banner.parent = gantry;

  // 6. Place trackside props along the spline
  const samples = spline.samples;
  const n = samples.length;
  const propStep = lowSpec ? 9 : 6;
  const neonColors = ['#ff2e93', '#00e5ff', '#7c4dff', '#ffab00'];

  for (let i = 0; i < n; i += propStep) {
    const s = samples[i];
    const yaw = Math.atan2(s.tx, s.tz);
    const hw = s.width * 0.5;

    // Streetlights
    if (i % (propStep * 2) === 0 && !s.tunnel) {
      for (const side of [-1, 1]) {
        const px = s.x + s.rx * side * (hw + 2.4);
        const pz = s.z + s.rz * side * (hw + 2.4);
        const pole = MeshBuilder.CreateCylinder(`pole-${i}-${side}`, { height: 7.5, diameter: 0.25, tessellation: 6 }, scene);
        pole.position.set(px, s.y + 3.7, pz);
        pole.material = poleMat;
        pole.parent = root;

        const bulb = MeshBuilder.CreateBox(`bulb-${i}-${side}`, { width: 1.3, height: 0.22, depth: 0.45 }, scene);
        bulb.position.set(px - s.rx * side * 0.65, s.y + 7.4, pz - s.rz * side * 0.65);
        bulb.rotation.y = yaw;
        bulb.material = lampGlowMat;
        bulb.parent = root;
      }
    }

    // Glowing Cyan Turn Chevrons on sharp corners!
    if (Math.abs(s.curvature) > 0.22 && !s.tunnel) {
      const outside = s.curvature > 0 ? -1 : 1;
      const cx = s.x + s.rx * outside * (hw + 2.2);
      const cz = s.z + s.rz * outside * (hw + 2.2);
      const sign = MeshBuilder.CreatePlane(`chev-${i}`, { width: 3.1, height: 2.3 }, scene);
      sign.position.set(cx, s.y + 2.4, cz);
      sign.rotation.y = yaw + (outside > 0 ? 0.25 : -0.25);
      sign.material = chevronMat;
      sign.parent = root;
    }

    // Tunnel arches
    if (s.tunnel && i % propStep === 0) {
      const arch = MeshBuilder.CreateTorus(`tun-${i}`, { diameter: s.width + 5, thickness: 4.2, tessellation: 14 }, scene);
      arch.position.set(s.x, s.y + 1.5, s.z);
      arch.rotation.y = yaw;
      arch.scaling.set(1, 0.72, 1.35);
      arch.material = tunnelMat;
      arch.parent = root;
    }

    // Bridge support pillars
    if (s.bridge && i % (propStep * 2) === 0 && s.y > 1.2) {
      const pillar = MeshBuilder.CreateBox(`br-${i}`, { width: s.width * 0.85, height: s.y + 5, depth: 2.4 }, scene);
      pillar.position.set(s.x, s.y * 0.5 - 2.5, s.z);
      pillar.rotation.y = yaw;
      pillar.material = tunnelMat;
      pillar.parent = root;
    }

    // Boost pads
    if (s.boostPad && i % propStep === 0) {
      const pad = MeshBuilder.CreatePlane(`pad-${i}`, { width: 6.2, height: 10 }, scene);
      pad.position.set(s.x, s.y + 0.08, s.z);
      pad.rotation.x = Math.PI * 0.5;
      pad.rotation.y = yaw;
      pad.material = boostMat;
      pad.parent = root;
      boostPadMeshes.push(pad);
    }

    // Traffic cones & roadwork chicane barriers on Himalayan coast (visual callback!)
    if (track.hasSecurityChase && i > 12 && i % 24 === 0 && !s.tunnel && !s.ramp) {
      const cone = MeshBuilder.CreateCylinder(`cone-${i}`, { height: 0.9, diameterTop: 0.08, diameterBottom: 0.45, tessellation: 8 }, scene);
      cone.position.set(s.x + s.rx * (hw - 2.8), s.y + 0.45, s.z + s.rz * (hw - 2.8));
      cone.material = coneMat;
      cone.parent = root;

      if (i % 48 === 0) {
        const bar = MeshBuilder.CreateBox(`bar-${i}`, { width: 3.4, height: 1.5, depth: 0.28 }, scene);
        bar.position.set(s.x - s.rx * (hw - 2.4), s.y + 0.78, s.z - s.rz * (hw - 2.4));
        bar.rotation.y = yaw;
        bar.material = barrierMat;
        bar.parent = root;
      }
    }

    // Neon highway gantries in Tokyo & Singapore
    if (s.neonZone && i % (propStep * 6) === 0 && i > 0) {
      const nBar = MeshBuilder.CreateBox(`ng-${i}`, { width: s.width + 5, height: 0.7, depth: 0.6 }, scene);
      nBar.position.set(s.x, s.y + 8.6, s.z);
      nBar.rotation.y = yaw;
      const nm = new StandardMaterial(`nm-${i}`, scene);
      nm.emissiveColor = Color3.FromHexString(neonColors[(i / 6) % neonColors.length]);
      nm.disableLighting = true;
      nBar.material = nm;
      nBar.parent = root;
    }

    // Scenery clusters outside the track
    if (i % (propStep * 2) === 0) {
      for (const side of [-1, 1]) {
        const dist = hw + 22 + ((i * 17 + (side > 0 ? 13 : 5)) % 42);
        const ox = s.x + s.rx * side * dist;
        const oz = s.z + s.rz * side * dist;

        if (track.hasBuildings && (i + (side > 0 ? 3 : 0)) % 4 === 0) {
          const bh =
            track.environmentType === 'tokyo' || track.environmentType === 'dubai' || track.environmentType === 'singapore'
              ? 36 + ((i * 23) % 95)
              : 14 + ((i * 11) % 24);
          const bw = 14 + ((i * 7) % 18);
          const bldg = MeshBuilder.CreateBox(`bldg-${i}-${side}`, { width: bw, height: bh, depth: bw }, scene);
          bldg.position.set(ox, bh * 0.5 - 2.5, oz);
          bldg.rotation.y = yaw;
          bldg.material = bldgMat;
          bldg.parent = root;
        } else if (track.hasForest && !s.tunnel) {
          const treeMat = new PBRMaterial(`tmat-${i}-${side}`, scene);
          treeMat.albedoColor = track.environmentType === 'himalaya'
            ? Color3.FromHexString('#26422b')
            : Color3.FromHexString('#2e6b35');
          treeMat.roughness = 0.9;
          const tree = MeshBuilder.CreateCylinder(
            `tree-${i}-${side}`,
            { height: 10 + (i % 7), diameterTop: 0.4, diameterBottom: 4.5, tessellation: 6 },
            scene,
          );
          tree.position.set(ox, s.y + 4.5, oz);
          tree.material = treeMat;
          tree.parent = root;
        }
      }
    }
  }

  // 7. Grandstands near start/finish for GP, Monaco & Singapore
  if (track.hasGrandstands) {
    const gsMat = new PBRMaterial('gs-mat', scene);
    gsMat.albedoColor = Color3.FromHexString('#2f3948');
    gsMat.roughness = 0.65;
    for (const side of [-1, 1]) {
      const gs = MeshBuilder.CreateBox(`gs-${side}`, { width: 18, height: 11, depth: 82 }, scene);
      gs.position.set(s0.x + s0.rx * side * (s0.width * 0.5 + 16), s0.y + 4.5, s0.z + 20);
      gs.rotation.y = Math.atan2(s0.tx, s0.tz);
      gs.material = gsMat;
      gs.parent = root;
    }
  }

  // 8. Dramatic distant mountains / snow peaks / dunes
  if (track.hasMountains || track.environmentType === 'dubai') {
    const mCount = lowSpec ? 14 : 22;
    const mMat = new PBRMaterial('mtn-mat', scene);
    mMat.albedoColor =
      track.environmentType === 'dubai'
        ? Color3.FromHexString('#d69e66')
        : track.environmentType === 'himalaya'
          ? Color3.FromHexString('#687482')
          : Color3.FromHexString('#4d6b53');
    mMat.roughness = 0.92;
    const snowMat = new PBRMaterial('snow-cap-mat', scene);
    snowMat.albedoColor = Color3.FromHexString('#eef2f6');
    snowMat.roughness = 0.72;

    const cx = (spline.bounds.minX + spline.bounds.maxX) * 0.5;
    const cz = (spline.bounds.minZ + spline.bounds.maxZ) * 0.5;
    for (let k = 0; k < mCount; k++) {
      const ang = (k / mCount) * Math.PI * 2;
      const rad = 520 + (k % 3) * 140;
      const h = track.environmentType === 'dubai' ? 55 + (k % 4) * 28 : 130 + (k % 5) * 58;
      const d = track.environmentType === 'dubai' ? 220 + (k % 3) * 80 : 155 + (k % 4) * 65;
      const m = MeshBuilder.CreateCylinder(
        `mtn-${k}`,
        { height: h, diameterTop: track.environmentType === 'dubai' ? 22 : 10, diameterBottom: d, tessellation: 7 },
        scene,
      );
      m.position.set(cx + Math.cos(ang) * rad, h * 0.42 - 12, cz + Math.sin(ang) * rad);
      m.material = mMat;
      m.parent = root;

      if (track.environmentType === 'himalaya') {
        const cap = MeshBuilder.CreateCylinder(
          `cap-${k}`,
          { height: h * 0.34, diameterTop: 6, diameterBottom: d * 0.36, tessellation: 7 },
          scene,
        );
        cap.position.set(m.position.x, m.position.y + h * 0.34, m.position.z);
        cap.material = snowMat;
        cap.parent = root;
      }
    }
  }

  // 9. Hovering Security Helicopter for cinematic Himalayan Drift / Chase vibes!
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
    hMat.metallic = 0.6;
    hMat.roughness = 0.35;

    const fus = MeshBuilder.CreateBox('heli-body', { width: 2.2, height: 1.8, depth: 5.8 }, scene);
    fus.material = hMat;
    fus.parent = hRoot;
    const boom = MeshBuilder.CreateBox('heli-boom', { width: 0.7, height: 0.7, depth: 6.2 }, scene);
    boom.position.set(0, 0.4, -5.2);
    boom.material = hMat;
    boom.parent = hRoot;

    const rotor = MeshBuilder.CreateBox('heli-rotor', { width: 10.5, height: 0.12, depth: 0.5 }, scene);
    rotor.position.set(0, 1.35, 0);
    rotor.material = hMat;
    rotor.parent = hRoot;

    const tailRotor = MeshBuilder.CreateBox('heli-trotor', { width: 0.12, height: 2.1, depth: 0.3 }, scene);
    tailRotor.position.set(0.45, 0.6, -8.1);
    tailRotor.material = hMat;
    tailRotor.parent = hRoot;

    const searchMat = new StandardMaterial('heli-light', scene);
    searchMat.emissiveColor = new Color3(1.2, 1.4, 2.0);
    searchMat.disableLighting = true;
    const lightPod = MeshBuilder.CreateSphere('heli-pod', { diameter: 0.9 }, scene);
    lightPod.position.set(0, -1.0, 2.5);
    lightPod.material = searchMat;
    lightPod.parent = hRoot;

    helicopter = { root: hRoot, rotor, tailRotor, baseX, baseY, baseZ };
  }

  return {
    root,
    boostPadMeshes,
    helicopter,
    dispose: () => root.dispose(false, true),
  };
}
