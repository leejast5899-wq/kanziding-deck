// 1:1 Scale Keelung Xiao 1st Road (崁仔頂孝一路) Full-3D Double-Sided Street Builder
// Uses GPU InstancedMesh for repeated shophouses, roller shutters, signboard frames & grates
// + global signboard material cache so mobile stays comfortably inside the <100 draw-call 60 FPS budget.
import * as THREE from 'three';
import { wetStreetMat, makeSoftSpot } from './kanziding.js';
import { loadGLB, mountInstancedGLB, IS_MOBILE } from './gltf.js';

const signLoader = new THREE.TextureLoader();
const signAtlasCache = new Map();
const signMatCache = new Map();

function loadSignAtlas(key) {
  if (signAtlasCache.has(key)) return signAtlasCache.get(key);
  const uri = typeof window !== 'undefined' && window.__ASSETS?.[key];
  if (!uri) return null;
  const t = signLoader.load(uri);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = IS_MOBILE ? 2 : 8;
  signAtlasCache.set(key, t);
  return t;
}

/**
 * Globally cached UV-sliced material from the 8-shop horizontal/vertical WebP atlases
 * (eliminates ~200 redundant GPU texture uploads across 9 scenes).
 */
function getCachedSignMat(atlasKey, baseTex, index, total, axis, { daytime = false, emitBoost = 1.0 } = {}) {
  const ck = `${atlasKey}_${index}_${axis}_${daytime ? 1 : 0}_${emitBoost.toFixed(2)}`;
  if (signMatCache.has(ck)) return signMatCache.get(ck);
  if (!baseTex) {
    const fallback = new THREE.MeshStandardMaterial({ color: '#1b3b34', roughness: 0.45 });
    signMatCache.set(ck, fallback);
    return fallback;
  }
  const tex = baseTex.clone();
  tex.needsUpdate = true;
  if (axis === 'v') {
    tex.repeat.set(1, 1 / total);
    tex.offset.set(0, 1 - (index + 1) / total);
  } else {
    tex.repeat.set(1 / total, 1);
    tex.offset.set(index / total, 0);
  }
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: tex,
    emissiveIntensity: daytime ? 0.08 : 0.72 * emitBoost,
    roughness: 0.34,
    metalness: 0.08,
  });
  signMatCache.set(ck, mat);
  return mat;
}

const signFrameMat = new THREE.MeshStandardMaterial({ color: '#1b2028', roughness: 0.48, metalness: 0.76 });
const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const hPlaneA = new THREE.PlaneGeometry(2.96, 0.82);
const hPlaneB = new THREE.PlaneGeometry(2.96, 0.78);
const vPlaneA = new THREE.PlaneGeometry(0.86, 2.74);
const vPlaneB = new THREE.PlaneGeometry(0.86, 2.66);

/**
 * Mount unique horizontal + projecting vertical Taiwanese fish-house signboards onto a bay wrapper
 * while collecting frame box transforms into a shared InstancedMesh array.
 */
function attachBaySignboards(parent, frameBoxes, bayMatrix, { isA, hIdx, vIdx, hAtlas, vAtlas, daytime, addVertical = true }) {
  const hY = isA ? 4.18 : 3.95;
  const hH = isA ? 0.82 : 0.78;
  frameBoxes.push({ bayMatrix, pos: [-0.30, hY, 0], scl: [0.10, hH + 0.08, 3.08] });

  const hFace = new THREE.Mesh(
    isA ? hPlaneA : hPlaneB,
    getCachedSignMat('h', hAtlas, hIdx % 8, 8, 'v', { daytime, emitBoost: 0.85 })
  );
  hFace.rotation.y = -Math.PI / 2;
  hFace.position.set(-0.356, hY, 0);
  parent.add(hFace);

  if (addVertical) {
    const vY = isA ? 6.95 : 6.85;
    const vZ = isA ? 1.42 : -1.32;
    const vH = isA ? 2.74 : 2.66;
    frameBoxes.push({ bayMatrix, pos: [-0.82, vY, vZ], scl: [0.96, vH + 0.10, 0.16] });

    const vMat = getCachedSignMat('v', vAtlas, vIdx % 8, 8, 'h', { daytime, emitBoost: 1.08 });
    const vpGeo = isA ? vPlaneA : vPlaneB;
    const vFront = new THREE.Mesh(vpGeo, vMat);
    vFront.position.set(-0.82, vY, vZ + 0.085);
    const vBack = new THREE.Mesh(vpGeo, vMat);
    vBack.rotation.y = Math.PI;
    vBack.position.set(-0.82, vY, vZ - 0.085);
    parent.add(vFront, vBack);
  }
}

export function buildXiaoFirstRoad1to1(scene, ctx, W, {
  zStart = 18.0,
  bays = 10,
  daytime = false,
  leftSide = true,
  rightSide = true,
  endClosure = true,
  cables = true,
  shuttersClosed = false,
  animatedShutters = false,
  lampsOn = true,
  parkedBlueTruck = { x: -2.12, z: 6.4, ry: 0.03 },
  parkedReeferTruck = { x: 2.08, z: 11.4, ry: Math.PI + 0.02 },
  hazardLights = true,
  scaleSpots = [],
  roadSignBay = 1,
} = {}) {
  const grp = new THREE.Group();
  const effBays = IS_MOBILE ? (zStart > 14 ? Math.min(bays, 7) : Math.min(bays, 6)) : bays;
  const pitch = 3.80;
  const totalLen = effBays * pitch + 20;
  const zMid = zStart - (effBays - 1) * pitch * 0.5;
  const zEnd = zStart - effBays * pitch + 0.8;

  const hAtlas = loadSignAtlas('signboards_horiz_atlas');
  const vAtlas = loadSignAtlas('signboards_vert_atlas');
  const roadSignTex = loadSignAtlas('sign_road_xiao1');

  // 1. Central deep wet black asphalt road (x in [-3.6, +3.6])
  const roadMat = wetStreetMat(daytime, { repeat: [3.0, Math.round(totalLen / 3.2)] });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(7.2, totalLen), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, zMid);
  road.receiveShadow = true;
  grp.add(road);

  // Concrete road curbs + batched instanced steel stormwater grates
  const curbMat = new THREE.MeshStandardMaterial({
    color: daytime ? '#646d78' : '#181e28',
    roughness: daytime ? 0.75 : 0.34,
    metalness: 0.10,
  });
  const grateMat = new THREE.MeshStandardMaterial({ color: '#141820', roughness: 0.36, metalness: 0.82 });
  const grateCoords = [];
  for (const sx of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, totalLen), curbMat);
    curb.position.set(sx * 3.38, 0.07, zMid);
    curb.receiveShadow = true;
    grp.add(curb);
    for (let gz = zStart - 2; gz > zEnd - 2; gz -= 7.6) {
      grateCoords.push([sx * 3.12, 0.008, gz]);
    }
  }
  if (grateCoords.length) {
    const grateInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.015, 0.75), grateMat, grateCoords.length);
    const dm = new THREE.Object3D();
    grateCoords.forEach(([gx, gy, gz], idx) => {
      dm.position.set(gx, gy, gz);
      dm.updateMatrix();
      grateInst.setMatrixAt(idx, dm.matrix);
    });
    grateInst.instanceMatrix.needsUpdate = true;
    grateInst.frustumCulled = false;
    grp.add(grateInst);
  }

  // 2. Collect ALL Shophouse A / B & Roller Shutter placements for GPU InstancedMesh batching!
  const shophouseAPlacements = [];
  const shophouseBPlacements = [];
  const shutterPlacements = [];
  const frameBoxes = [];
  const lampCones = [];
  const cableAnchors = [];
  const rightSignOrder = [0, 1, 2, 3, 4, 5, 6, 7, 1, 3, 5, 2];
  const leftSignOrder = [2, 4, 6, 7, 1, 3, 5, 0, 4, 6, 2, 7];

  const bayMatFor = (x, z, ry) => {
    const m = new THREE.Matrix4();
    m.makeRotationY(ry);
    m.setPosition(x, 0, z);
    return m;
  };

  for (let i = 0; i < effBays; i++) {
    const bz = zStart - i * pitch;
    const isA = (i % 2 === 0);

    if (rightSide) {
      if (isA) shophouseAPlacements.push({ x: 3.52, y: 0, z: bz, ry: 0 });
      else shophouseBPlacements.push({ x: 3.52, y: 0, z: bz, ry: 0 });

      const bayR = new THREE.Group();
      bayR.position.set(3.52, 0, bz);
      const bmR = bayMatFor(3.52, bz, 0);
      attachBaySignboards(bayR, frameBoxes, bmR, {
        isA,
        hIdx: rightSignOrder[i % rightSignOrder.length],
        vIdx: rightSignOrder[(i + 1) % rightSignOrder.length],
        hAtlas, vAtlas, daytime,
        addVertical: i % 2 === 0 || i < 4,
      });

      if (i === roadSignBay && roadSignTex) {
        frameBoxes.push({ bayMatrix: bmR, pos: [-0.36, 3.12, 1.26], scl: [0.84, 0.33, 0.05] });
        const rsMat = new THREE.MeshStandardMaterial({
          map: roadSignTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveMap: roadSignTex,
          emissiveIntensity: daytime ? 0.04 : 0.28,
          roughness: 0.32,
        });
        const rsF = new THREE.Mesh(new THREE.PlaneGeometry(0.80, 0.30), rsMat);
        rsF.position.set(-0.36, 3.12, 1.29);
        const rsB = new THREE.Mesh(new THREE.PlaneGeometry(0.80, 0.30), rsMat);
        rsB.rotation.y = Math.PI;
        rsB.position.set(-0.36, 3.12, 1.23);
        bayR.add(rsF, rsB);
      }
      grp.add(bayR);

      if (lampsOn && !daytime && i < (IS_MOBILE ? 5 : 8)) {
        const baseOp = isA ? 0.065 : 0.035;
        const cone = makeSoftSpot(W, { color: isA ? '#ff942e' : '#a8dcff', opacity: baseOp, r: 1.40, h: 3.10, pos: [4.85, 1.72, bz] });
        grp.add(cone.mesh);
        lampCones.push({ cone, phase: i * 1.15, baseOp });
      }
      if (shuttersClosed || animatedShutters) {
        shutterPlacements.push({ x: 6.18, y: shuttersClosed ? 0.14 : 2.68, z: bz, ry: 0, closedY: 0.14, openY: 2.68 });
      }
    }

    if (leftSide) {
      if (!isA) shophouseAPlacements.push({ x: -3.52, y: 0, z: bz, ry: Math.PI });
      else shophouseBPlacements.push({ x: -3.52, y: 0, z: bz, ry: Math.PI });

      const bayL = new THREE.Group();
      bayL.position.set(-3.52, 0, bz);
      bayL.rotation.y = Math.PI;
      const bmL = bayMatFor(-3.52, bz, Math.PI);
      attachBaySignboards(bayL, frameBoxes, bmL, {
        isA: !isA,
        hIdx: leftSignOrder[i % leftSignOrder.length],
        vIdx: leftSignOrder[(i + 2) % leftSignOrder.length],
        hAtlas, vAtlas, daytime,
        addVertical: i % 2 === 1 || i < 4,
      });
      grp.add(bayL);

      if (lampsOn && !daytime && i < (IS_MOBILE ? 5 : 8)) {
        const baseOp = !isA ? 0.060 : 0.032;
        const coneL = makeSoftSpot(W, { color: !isA ? '#ff942e' : '#a8dcff', opacity: baseOp, r: 1.38, h: 3.10, pos: [-4.85, 1.72, bz] });
        grp.add(coneL.mesh);
        lampCones.push({ cone: coneL, phase: i * 1.15 + 0.7, baseOp });
      }
      if (shuttersClosed || animatedShutters) {
        shutterPlacements.push({ x: -6.18, y: shuttersClosed ? 0.14 : 2.68, z: bz, ry: Math.PI, closedY: 0.14, openY: 2.68 });
      }
    }

    if (cables && i % 2 === 0 && i < effBays - 1) {
      cableAnchors.push(bz);
    }
  }

  // 4. Cross-street Far End Block Closure merged into the SAME InstancedMesh batches!
  if (endClosure) {
    const endSpecs = [
      { cx: -3.6, isA: false, hIdx: 5, vIdx: 5 },
      { cx: 0.2, isA: true, hIdx: 6, vIdx: 6 },
      { cx: 4.0, isA: false, hIdx: 7, vIdx: 7 },
    ];
    for (const es of endSpecs) {
      const ez = zEnd - 2.2;
      if (es.isA) shophouseAPlacements.push({ x: es.cx, y: 0, z: ez, ry: Math.PI / 2 });
      else shophouseBPlacements.push({ x: es.cx, y: 0, z: ez, ry: Math.PI / 2 });

      const bayE = new THREE.Group();
      bayE.position.set(es.cx, 0, ez);
      bayE.rotation.y = Math.PI / 2;
      const bmE = bayMatFor(es.cx, ez, Math.PI / 2);
      attachBaySignboards(bayE, frameBoxes, bmE, {
        isA: es.isA, hIdx: es.hIdx, vIdx: es.vIdx,
        hAtlas, vAtlas, daytime, addVertical: es.isA,
      });
      grp.add(bayE);
    }
  }

  // Mount all repeated shophouses & roller shutters in single GPU InstancedMesh batches!
  const envI = daytime ? 0.88 : 0.72;
  if (shophouseAPlacements.length) {
    grp.add(mountInstancedGLB('hero_shophouse_3f_a', shophouseAPlacements, { h: 10.39, centerXZ: false, castShadow: false, envMapIntensity: envI }).group);
  }
  if (shophouseBPlacements.length) {
    grp.add(mountInstancedGLB('hero_shophouse_3f_b', shophouseBPlacements, { h: 9.98, centerXZ: false, castShadow: false, envMapIntensity: envI }).group);
  }
  let shutterInst = null;
  if (shutterPlacements.length) {
    shutterInst = mountInstancedGLB('hero_shutter_door', shutterPlacements, { h: 2.76, centerXZ: true, castShadow: false, envMapIntensity: 0.90 });
    grp.add(shutterInst.group);
  }

  // Mount all signboard metal frames in ONE InstancedMesh (1 draw call instead of 35!)
  if (frameBoxes.length) {
    const fbInst = new THREE.InstancedMesh(unitBoxGeo, signFrameMat, frameBoxes.length);
    const localM = new THREE.Matrix4();
    const worldM = new THREE.Matrix4();
    const qId = new THREE.Quaternion();
    const pV = new THREE.Vector3();
    const sV = new THREE.Vector3();
    frameBoxes.forEach((fb, idx) => {
      pV.set(...fb.pos);
      sV.set(...fb.scl);
      localM.compose(pV, qId, sV);
      worldM.copy(fb.bayMatrix).multiply(localM);
      fbInst.setMatrixAt(idx, worldM);
    });
    fbInst.instanceMatrix.needsUpdate = true;
    fbInst.frustumCulled = false;
    grp.add(fbInst);
  }

  // 2b. Fixed 3-PointLight Pool (ALWAYS 3 PointLights in every scene -> total NUM_POINT_LIGHTS === 4 everywhere!
  // Prevents Three.js from recompiling 20+ PBR WebGL shaders on the main thread when switching scenes.)
  const plRight = new THREE.PointLight('#ff9633', (!daytime && lampsOn && rightSide) ? 6.2 : 0, 15.0, 1.75);
  plRight.position.set(4.5, 3.1, zStart - pitch * 2.2);
  const plLeft = new THREE.PointLight('#b8e2ff', (!daytime && lampsOn && leftSide) ? 4.8 : 0, 14.5, 1.75);
  plLeft.position.set(-4.5, 3.1, zStart - pitch * 4.4);
  const extraLight = new THREE.PointLight('#ff8c1a', 0, 7.0, 1.8);
  extraLight.position.set(0, 1.0, 0);
  grp.add(plRight, plLeft, extraLight);

  // 3. Overhead Taiwanese Street Power Wires (TubeGeometry catenary arcs across 2F facades)
  if (cables && leftSide && rightSide) {
    const wireMat = new THREE.MeshBasicMaterial({ color: daytime ? '#1f2530' : '#090c12' });
    for (const wz of cableAnchors) {
      const wireSpec = IS_MOBILE ? [[5.15, 0.0, 0.42], [6.15, -0.35, 0.36]] : [[5.15, 0.0, 0.42], [5.42, 0.35, 0.32], [6.20, -0.45, 0.38]];
      for (const [yH, dz, sag] of wireSpec) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-3.45, yH, wz + dz),
          new THREE.Vector3(0.0, yH - sag, wz + dz + 0.12),
          new THREE.Vector3(3.45, yH + 0.06, wz + dz)
        );
        grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.012, 4, false), wireMat));
      }
    }
  }

  // 5. Traditional Brass Hanging Scales suspended cleanly under Right Arcade Beam
  for (const sz of scaleSpots) {
    const sc = loadGLB('hero_hanging_scale', { h: 1.12, x: 4.18, y: 1.96, z: sz, ry: -0.35, centerXZ: true, envMapIntensity: 1.15 });
    grp.add(sc.group);
  }

  // 6. Parked 3D Vehicles + Animated Blinking Amber Hazard Lights (reuses pooled extraLight!)
  const blinkers = [];
  let extraClaimed = false;
  if (parkedBlueTruck) {
    const bt = loadGLB('hero_taiwan_truck', { h: 2.15, x: parkedBlueTruck.x, y: 0, z: parkedBlueTruck.z, ry: parkedBlueTruck.ry ?? 0.02, envMapIntensity: 1.05 });
    grp.add(bt.group);
    if (hazardLights && !daytime) {
      const bMat = new THREE.MeshBasicMaterial({ color: '#ff961c' });
      const ry = parkedBlueTruck.ry ?? 0.02;
      const sin = Math.sin(ry), cos = Math.cos(ry);
      for (const [lx, ly, lz] of [[-0.82, 0.82, -2.20], [0.82, 0.82, -2.20], [-0.84, 0.58, 2.24], [0.84, 0.58, 2.24]]) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), bMat);
        bulb.position.set(parkedBlueTruck.x + lx * cos + lz * sin, ly, parkedBlueTruck.z - lx * sin + lz * cos);
        grp.add(bulb);
      }
      extraLight.color.set('#ff8c1a');
      extraLight.intensity = 2.4;
      extraLight.distance = 6.5;
      extraLight.decay = 1.8;
      extraLight.position.set(parkedBlueTruck.x, 0.95, parkedBlueTruck.z + 2.45);
      blinkers.push({ mat: bMat, light: extraLight });
    }
  }
  if (parkedReeferTruck) {
    const rt = loadGLB('hero_reefer_truck', { h: 2.85, x: parkedReeferTruck.x, y: 0, z: parkedReeferTruck.z, ry: parkedReeferTruck.ry ?? (Math.PI + 0.02), envMapIntensity: 0.95 });
    grp.add(rt.group);
  }

  scene.add(grp);

  let lastShutterAmt = shuttersClosed ? 1 : 0;
  return {
    group: grp,
    lampCones,
    shutterWraps: shutterPlacements,
    extraLight,
    useExtraLight(color, intensity, distance, decay, x, y, z) {
      extraClaimed = true;
      extraLight.color.set(color);
      extraLight.intensity = intensity;
      extraLight.distance = distance;
      extraLight.decay = decay;
      extraLight.position.set(x, y, z);
      return extraLight;
    },
    setShuttersClosed(amt) {
      if (!shutterInst || Math.abs(amt - lastShutterAmt) < 1e-4) return;
      lastShutterAmt = amt;
      for (const sp of shutterPlacements) {
        sp.y = sp.openY + (sp.closedY - sp.openY) * amt;
      }
      shutterInst.updateAll(shutterPlacements);
    },
    update(t) {
      if (blinkers.length) {
        const pulse = Math.sin(t * 7.2) > 0.15 ? 1.0 : 0.08;
        for (const b of blinkers) {
          b.mat.color.setRGB(1.0 * pulse, 0.52 * pulse, 0.06 * pulse);
          if (!extraClaimed) b.light.intensity = 2.4 * pulse;
        }
      }
    },
  };
}
