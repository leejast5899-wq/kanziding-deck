// 1:1 Scale Keelung Xiao 1st Road (崁仔頂孝一路) Full-3D Double-Sided Street Builder
import * as THREE from 'three';
import { wetStreetMat, makeSoftSpot } from './kanziding.js';
import { loadGLB, IS_MOBILE } from './gltf.js';

const signLoader = new THREE.TextureLoader();
const signAtlasCache = new Map();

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
 * Create a UV-sliced material from an 8-shop horizontal (stacked vertically) or vertical (side-by-side) WebP atlas.
 */
function makeSlicedSignMat(baseTex, index, total, axis, { daytime = false, emitBoost = 1.0 } = {}) {
  if (!baseTex) {
    return new THREE.MeshStandardMaterial({ color: '#1b3b34', roughness: 0.45 });
  }
  const tex = baseTex.clone();
  tex.needsUpdate = true;
  if (axis === 'v') {
    // Horizontal signboards stacked top-to-bottom in signboards_horiz_atlas.webp (index 0 = top)
    tex.repeat.set(1, 1 / total);
    tex.offset.set(0, 1 - (index + 1) / total);
  } else {
    // Vertical signboards packed left-to-right in signboards_vert_atlas.webp
    tex.repeat.set(1 / total, 1);
    tex.offset.set(index / total, 0);
  }
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: tex,
    emissiveIntensity: daytime ? 0.08 : 0.72 * emitBoost,
    roughness: 0.34,
    metalness: 0.08,
  });
}

const signFrameMat = new THREE.MeshStandardMaterial({ color: '#1b2028', roughness: 0.48, metalness: 0.76 });

/**
 * Mount unique horizontal + projecting vertical Taiwanese fish-house signboards onto a bay wrapper
 * (in local shophouse coordinates: front brick column at x = 0, street faces -X, Y = height, Z = along street).
 */
function attachBaySignboards(parent, { isA, hIdx, vIdx, hAtlas, vAtlas, daytime, addVertical = true }) {
  // 1. Horizontal signboard above 1F arcade beam (facing -X into street)
  const hY = isA ? 4.18 : 3.95;
  const hH = isA ? 0.82 : 0.78;
  const hBox = new THREE.Mesh(new THREE.BoxGeometry(0.10, hH + 0.08, 3.08), signFrameMat);
  hBox.position.set(-0.30, hY, 0);
  parent.add(hBox);

  const hFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.96, hH),
    makeSlicedSignMat(hAtlas, hIdx % 8, 8, 'v', { daytime, emitBoost: 0.85 })
  );
  hFace.rotation.y = -Math.PI / 2;
  hFace.position.set(-0.356, hY, 0);
  parent.add(hFace);

  // 2. Projecting vertical glowing lightbox signboard jutting over Xiao 1st Road
  if (addVertical) {
    const vY = isA ? 6.95 : 6.85;
    const vZ = isA ? 1.42 : -1.32;
    const vH = isA ? 2.74 : 2.66;
    const vBox = new THREE.Mesh(new THREE.BoxGeometry(0.96, vH + 0.10, 0.16), signFrameMat);
    vBox.position.set(-0.82, vY, vZ);
    parent.add(vBox);

    const vMat = makeSlicedSignMat(vAtlas, vIdx % 8, 8, 'h', { daytime, emitBoost: 1.08 });
    const vFront = new THREE.Mesh(new THREE.PlaneGeometry(0.86, vH), vMat);
    vFront.position.set(-0.82, vY, vZ + 0.085);
    const vBack = new THREE.Mesh(new THREE.PlaneGeometry(0.86, vH), vMat);
    vBack.rotation.y = Math.PI;
    vBack.position.set(-0.82, vY, vZ - 0.085);
    parent.add(vFront, vBack);
  }
}

/**
 * Build a unified 1:1 Keelung Xiao 1st Road two-sided 3-story Taiwanese shophouse corridor:
 * - Center deep wet black asphalt roadway (#0b0f17) with high-contrast puddle roughnessMap (0.05..0.55)
 * - Left & right 2.6m-wide brick/terrazzo colonnades with deep open 1F fish-shop interiors
 * - 8 diverse weathered Taiwanese fish-house signboards mounted per bay (no clone repetition)
 * - Exactly ONE green Taiwanese "孝一路 Xiao 1st Rd." street sign at the corner entrance pillar
 * - Local warm 2700K halogen & cool shop fluorescent point lights casting real wet-road reflections
 */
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
  roadSignBay = 1,          // Only ONE "孝一路" street sign mounted at this bay index (set -1 to disable)
} = {}) {
  const grp = new THREE.Group();
  const effBays = IS_MOBILE ? Math.min(bays, 8) : bays;
  const pitch = 3.80;
  const totalLen = effBays * pitch + 20;
  const zMid = zStart - (effBays - 1) * pitch * 0.5;
  const zEnd = zStart - effBays * pitch + 0.8;

  const hAtlas = loadSignAtlas('signboards_horiz_atlas');
  const vAtlas = loadSignAtlas('signboards_vert_atlas');
  const roadSignTex = loadSignAtlas('sign_road_xiao1');

  // 1. Central deep wet black asphalt road (x in [-3.6, +3.6]) — NO flat oval puddle sticker planes!
  const roadMat = wetStreetMat(daytime, { repeat: [3.0, Math.round(totalLen / 3.2)] });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(7.2, totalLen), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, zMid);
  road.receiveShadow = true;
  grp.add(road);

  // Concrete road curbs + steel stormwater grates along x = +-3.32
  const curbMat = new THREE.MeshStandardMaterial({
    color: daytime ? '#646d78' : '#181e28',
    roughness: daytime ? 0.75 : 0.34,
    metalness: 0.10,
  });
  const grateMat = new THREE.MeshStandardMaterial({ color: '#141820', roughness: 0.36, metalness: 0.82 });
  for (const sx of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, totalLen), curbMat);
    curb.position.set(sx * 3.38, 0.07, zMid);
    curb.receiveShadow = true;
    grp.add(curb);
    for (let gz = zStart - 2; gz > zEnd - 2; gz -= 7.6) {
      const gr = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.75), grateMat);
      gr.position.set(sx * 3.12, 0.008, gz);
      grp.add(gr);
    }
  }

  // 2. Left & Right 3-Story Shophouse Colonnades + Diverse Signboards + Practical Local Lights
  const lampCones = [];
  const shutterWraps = [];
  const cableAnchors = [];
  const rightSignOrder = [0, 1, 2, 3, 4, 5, 6, 7, 1, 3, 5, 2];
  const leftSignOrder = [2, 4, 6, 7, 1, 3, 5, 0, 4, 6, 2, 7];

  for (let i = 0; i < effBays; i++) {
    const bz = zStart - i * pitch;
    const isA = (i % 2 === 0);
    const keyR = isA ? 'hero_shophouse_3f_a' : 'hero_shophouse_3f_b';
    const hModelR = isA ? 10.39 : 9.98;
    const keyL = isA ? 'hero_shophouse_3f_b' : 'hero_shophouse_3f_a';
    const hModelL = isA ? 9.98 : 10.39;

    if (rightSide) {
      const bayR = new THREE.Group();
      bayR.position.set(3.52, 0, bz);
      const bR = loadGLB(keyR, { h: hModelR, x: 0, y: 0, z: 0, ry: 0, centerXZ: false, castShadow: !IS_MOBILE, envMapIntensity: daytime ? 0.88 : 0.72 });
      bayR.add(bR.group);
      attachBaySignboards(bayR, {
        isA,
        hIdx: rightSignOrder[i % rightSignOrder.length],
        vIdx: rightSignOrder[(i + 1) % rightSignOrder.length],
        hAtlas, vAtlas, daytime,
        addVertical: i % 2 === 0 || i < 4,
      });

      // Mount the SINGLE unique "孝一路 Xiao 1st Rd." street sign at the street entrance corner pillar
      if (i === roadSignBay && roadSignTex) {
        const rsBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.33, 0.05), signFrameMat);
        rsBox.position.set(-0.36, 3.12, 1.26);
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
        bayR.add(rsBox, rsF, rsB);
      }
      grp.add(bayR);

      if (lampsOn && !daytime && i < (IS_MOBILE ? 5 : 8)) {
        // Subtle volumetric glow cone (kept low opacity so faces retain crisp contrast)
        const baseOp = isA ? 0.065 : 0.035;
        const cone = makeSoftSpot(W, { color: isA ? '#ff942e' : '#a8dcff', opacity: baseOp, r: 1.40, h: 3.10, pos: [4.85, 1.72, bz] });
        grp.add(cone.mesh);
        lampCones.push({ cone, phase: i * 1.15, baseOp });
      }
      if (shuttersClosed || animatedShutters) {
        const sh = loadGLB('hero_shutter_door', { h: 2.76, x: 6.18, y: shuttersClosed ? 0.14 : 2.68, z: bz, ry: 0, centerXZ: true, castShadow: !IS_MOBILE, envMapIntensity: 0.90 });
        grp.add(sh.group);
        shutterWraps.push({ group: sh.group, closedY: 0.14, openY: 2.68 });
      }
    }

    if (leftSide) {
      const bayL = new THREE.Group();
      bayL.position.set(-3.52, 0, bz);
      bayL.rotation.y = Math.PI;
      const bL = loadGLB(keyL, { h: hModelL, x: 0, y: 0, z: 0, ry: 0, centerXZ: false, castShadow: !IS_MOBILE, envMapIntensity: daytime ? 0.88 : 0.72 });
      bayL.add(bL.group);
      attachBaySignboards(bayL, {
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
        const shL = loadGLB('hero_shutter_door', { h: 2.76, x: -6.18, y: shuttersClosed ? 0.14 : 2.68, z: bz, ry: Math.PI, centerXZ: true, castShadow: !IS_MOBILE, envMapIntensity: 0.90 });
        grp.add(shL.group);
        shutterWraps.push({ group: shL.group, closedY: 0.14, openY: 2.68 });
      }
    }

    if (cables && i % 2 === 0 && i < effBays - 1) {
      cableAnchors.push(bz);
    }
  }

  // 2b. Practical Corridor Point Lights (5 on desktop; 2 strategic pools on mobile to keep PBR fragment cost ultra-low)
  if (lampsOn && !daytime) {
    const lightStops = IS_MOBILE
      ? [
          { x: 4.5, y: 3.1, z: zStart - pitch * 2.2, col: '#ff9633', I: 6.4, d: 14.5, enable: rightSide },
          { x: -4.5, y: 3.1, z: zStart - pitch * 4.5, col: '#b8e2ff', I: 4.8, d: 13.5, enable: leftSide },
        ]
      : [
          { x: 4.5, y: 3.1, z: zStart - pitch * 1.0, col: '#ff8f2b', I: 5.5, d: 11.5, enable: rightSide },
          { x: -4.5, y: 3.1, z: zStart - pitch * 2.5, col: '#b8e2ff', I: 4.2, d: 11.0, enable: leftSide },
          { x: 4.5, y: 3.1, z: zStart - pitch * 4.2, col: '#ff9633', I: 6.2, d: 12.5, enable: rightSide },
          { x: -4.5, y: 3.1, z: zStart - pitch * 5.8, col: '#ff8a24', I: 5.0, d: 11.5, enable: leftSide },
          { x: 4.5, y: 3.1, z: zStart - pitch * 7.5, col: '#a8d8ff', I: 4.2, d: 11.5, enable: rightSide && effBays >= 8 },
        ];
    for (const ls of lightStops) {
      if (!ls.enable) continue;
      const pl = new THREE.PointLight(ls.col, ls.I, ls.d, 1.75);
      pl.position.set(ls.x, ls.y, ls.z);
      grp.add(pl);
    }
  }

  // 3. Overhead Taiwanese Street Power Wires (TubeGeometry catenary arcs across 2F facades)
  if (cables && leftSide && rightSide) {
    const wireMat = new THREE.MeshBasicMaterial({ color: daytime ? '#1f2530' : '#090c12' });
    for (const wz of cableAnchors) {
      for (const [yH, dz, sag] of [[5.15, 0.0, 0.42], [5.42, 0.35, 0.32], [6.20, -0.45, 0.38]]) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-3.45, yH, wz + dz),
          new THREE.Vector3(0.0, yH - sag, wz + dz + 0.12),
          new THREE.Vector3(3.45, yH + 0.06, wz + dz)
        );
        grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.012, 5, false), wireMat));
      }
    }
  }

  // 4. Cross-street Far End Block Closure with non-repeating shop signboards
  if (endClosure) {
    const endSpecs = [
      { cx: -3.6, isA: false, hIdx: 5, vIdx: 5 },
      { cx: 0.2, isA: true, hIdx: 6, vIdx: 6 },
      { cx: 4.0, isA: false, hIdx: 7, vIdx: 7 },
    ];
    for (const es of endSpecs) {
      const bayE = new THREE.Group();
      bayE.position.set(es.cx, 0, zEnd - 2.2);
      bayE.rotation.y = Math.PI / 2;
      const endB = loadGLB(es.isA ? 'hero_shophouse_3f_a' : 'hero_shophouse_3f_b', {
        h: es.isA ? 10.39 : 9.98, x: 0, y: 0, z: 0, ry: 0, centerXZ: false, castShadow: !IS_MOBILE, envMapIntensity: 0.68,
      });
      bayE.add(endB.group);
      attachBaySignboards(bayE, {
        isA: es.isA, hIdx: es.hIdx, vIdx: es.vIdx,
        hAtlas, vAtlas, daytime, addVertical: es.isA,
      });
      grp.add(bayE);
    }
  }

  // 5. Traditional Brass Hanging Scales suspended cleanly under Right Arcade Beam
  for (const sz of scaleSpots) {
    const sc = loadGLB('hero_hanging_scale', { h: 1.12, x: 4.18, y: 1.96, z: sz, ry: -0.35, centerXZ: true, envMapIntensity: 1.15 });
    grp.add(sc.group);
  }

  // 6. Parked 3D Vehicles + Animated Blinking Amber Hazard Lights + Low Warm Headlight Spill
  const blinkers = [];
  if (parkedBlueTruck) {
    const bt = loadGLB('hero_taiwan_truck', { h: 2.15, x: parkedBlueTruck.x, y: 0, z: parkedBlueTruck.z, ry: parkedBlueTruck.ry ?? 0.02, envMapIntensity: 1.05 });
    grp.add(bt.group);
    if (hazardLights && !daytime) {
      const bMat = new THREE.MeshBasicMaterial({ color: '#ff961c' });
      const pt = new THREE.PointLight('#ff8c1a', 2.4, 6.5, 1.8);
      const ry = parkedBlueTruck.ry ?? 0.02;
      const sin = Math.sin(ry), cos = Math.cos(ry);
      for (const [lx, ly, lz] of [[-0.82, 0.82, -2.20], [0.82, 0.82, -2.20], [-0.84, 0.58, 2.24], [0.84, 0.58, 2.24]]) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), bMat);
        bulb.position.set(parkedBlueTruck.x + lx * cos + lz * sin, ly, parkedBlueTruck.z - lx * sin + lz * cos);
        grp.add(bulb);
      }
      pt.position.set(parkedBlueTruck.x, 0.95, parkedBlueTruck.z + 2.45);
      grp.add(pt);
      blinkers.push({ mat: bMat, light: pt });
    }
  }
  if (parkedReeferTruck) {
    const rt = loadGLB('hero_reefer_truck', { h: 2.85, x: parkedReeferTruck.x, y: 0, z: parkedReeferTruck.z, ry: parkedReeferTruck.ry ?? (Math.PI + 0.02), envMapIntensity: 0.95 });
    grp.add(rt.group);
  }

  scene.add(grp);

  return {
    group: grp,
    lampCones,
    shutterWraps,
    setShuttersClosed(amt) {
      for (const sw of shutterWraps) {
        sw.group.position.y = sw.openY + (sw.closedY - sw.openY) * amt;
      }
    },
    update(t) {
      if (blinkers.length) {
        const pulse = Math.sin(t * 7.2) > 0.15 ? 1.0 : 0.08;
        for (const b of blinkers) {
          b.mat.color.setRGB(1.0 * pulse, 0.52 * pulse, 0.06 * pulse);
          b.light.intensity = 2.4 * pulse;
        }
      }
    },
  };
}
