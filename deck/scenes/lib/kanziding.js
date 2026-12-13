// Shared 3D hand-cut paper-diorama set pieces & world builders for 《凌晨兩點的崁仔頂》
import * as THREE from 'three';
import { CAST } from './cast.js';
import { paperMat, card, scatter } from './paper.js';
import { signTex, makeSoftSpot, makeDust, makeCinemaCam, makeSightline, makeViewfinderReticle } from './noir.js';
import { loadGLB, hasGLB, IS_MOBILE } from './gltf.js';

export { signTex, makeSoftSpot, makeDust, makeCinemaCam, makeSightline, makeViewfinderReticle };

// ---- 1. Ground textures & PBR reflective wet asphalt material
export function wetStreetTex(daytime = false) {
  return signTex((g, w, h) => {
    g.fillStyle = daytime ? '#7e8792' : '#0b111c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = (i * 97) % w, y = (i * 53) % h;
      g.fillStyle = daytime ? 'rgba(255,255,255,0.06)' : 'rgba(130,180,230,0.045)';
      g.fillRect(x, y, 18 + (i % 34), 3);
    }
    if (!daytime) {
      const rg1 = g.createRadialGradient(w * 0.48, h * 0.52, 10, w * 0.48, h * 0.52, w * 0.30);
      rg1.addColorStop(0, 'rgba(255, 182, 72, 0.28)');
      rg1.addColorStop(1, 'rgba(255, 182, 72, 0)');
      g.fillStyle = rg1; g.fillRect(0, 0, w, h);
      const rg2 = g.createRadialGradient(w * 0.72, h * 0.62, 10, w * 0.72, h * 0.62, w * 0.24);
      rg2.addColorStop(0, 'rgba(88, 192, 230, 0.18)');
      rg2.addColorStop(1, 'rgba(88, 192, 230, 0)');
      g.fillStyle = rg2; g.fillRect(0, 0, w, h);
    }
  }, 512, 512);
}

const assetTexLoader = new THREE.TextureLoader();
const embeddedTexCache = new Map();
const wetRoughCache = new Map();

function loadEmbeddedTex(key, { srgb = true, repeat = [7, 5], anisotropy = IS_MOBILE ? 2 : 8 } = {}) {
  const ck = `${key}_${srgb ? 1 : 0}_${repeat[0]}_${repeat[1]}`;
  if (embeddedTexCache.has(ck)) return embeddedTexCache.get(ck);
  const uri = typeof window !== 'undefined' && window.__ASSETS?.[key];
  if (!uri) return null;
  const t = assetTexLoader.load(uri);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  embeddedTexCache.set(ck, t);
  return t;
}

function makeWetAsphaltRoughnessMap(daytime = false, repeat = [3, 14]) {
  const ck = `${daytime ? 'd' : 'n'}_${repeat[0].toFixed(1)}_${repeat[1].toFixed(1)}`;
  if (wetRoughCache.has(ck)) return wetRoughCache.get(ck);
  const tex = signTex((g, w, h) => {
    // Micro-dry asphalt baseline: roughness ~0.55 at night (#8c8c8c), ~0.78 daytime (#c7c7c7)
    g.fillStyle = daytime ? '#c7c7c7' : '#8c8c8c';
    g.fillRect(0, 0, w, h);

    // Fine aggregate micro-roughness speckle
    for (let i = 0; i < 2400; i++) {
      const x = (i * 173 + (i % 19) * 37) % w;
      const y = (i * 109 + (i % 23) * 41) % h;
      const v = daytime ? (175 + (i % 55)) : (112 + (i % 56));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, 2 + (i % 4), 2 + ((i * 3) % 4));
    }

    // Organic wheel-rut & rainy-night puddle sheen streaks (roughness = 0.05 -> rgb(13,13,13))
    const pools = daytime
      ? [[0.28, 0.30, 0.20, 0.32], [0.72, 0.68, 0.18, 0.30]]
      : [
          [0.24, 0.22, 0.22, 0.42], [0.74, 0.56, 0.24, 0.46],
          [0.48, 0.78, 0.28, 0.34], [0.34, 0.62, 0.18, 0.38],
          [0.66, 0.18, 0.20, 0.36], [0.16, 0.84, 0.18, 0.28],
          [0.82, 0.32, 0.16, 0.30], [0.52, 0.40, 0.22, 0.28],
        ];
    for (const [cx, cy, rx, ry] of pools) {
      g.save();
      g.translate(w * cx, h * cy);
      g.scale(rx, ry);
      const rg = g.createRadialGradient(0, 0, 0.08, 0, 0, 1.0);
      if (daytime) {
        rg.addColorStop(0.0, 'rgba(62,62,62,0.72)');
        rg.addColorStop(0.55, 'rgba(110,110,110,0.45)');
        rg.addColorStop(1.0, 'rgba(199,199,199,0)');
      } else {
        rg.addColorStop(0.0, 'rgba(13,13,13,0.98)');   // roughness ~0.05 mirror wet reflection
        rg.addColorStop(0.48, 'rgba(26,26,26,0.85)');  // slick wet film
        rg.addColorStop(0.78, 'rgba(78,78,78,0.45)');  // damp transition
        rg.addColorStop(1.0, 'rgba(140,140,140,0)');
      }
      g.fillStyle = rg;
      g.beginPath();
      g.arc(0, 0, 1.0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Subtle rain runoff drag lines along street length
    if (!daytime) {
      for (let i = 0; i < 42; i++) {
        const x = ((i * 67) % w);
        const y = ((i * 89) % h);
        g.fillStyle = i % 2 === 0 ? 'rgba(16,16,16,0.42)' : 'rgba(150,150,150,0.16)';
        g.fillRect(x, y, 6 + (i % 14), 48 + (i % 90));
      }
    }
  }, 512, 512);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = IS_MOBILE ? 2 : 8;
  wetRoughCache.set(ck, tex);
  return tex;
}

export function wetStreetMat(daytime = false, { repeat = [14, 10] } = {}) {
  const diff = loadEmbeddedTex('ground_asphalt_diff', { srgb: true, repeat });
  const nor = loadEmbeddedTex('ground_asphalt_nor', { srgb: false, repeat });
  const wetRough = makeWetAsphaltRoughnessMap(daytime, [Math.max(1.5, repeat[0] * 0.55), Math.max(2.0, repeat[1] * 0.42)]);

  if (diff && nor) {
    return new THREE.MeshStandardMaterial({
      map: diff,
      normalMap: nor,
      normalScale: new THREE.Vector2(daytime ? 0.72 : 1.1, daytime ? 0.72 : 1.1),
      roughnessMap: wetRough,
      color: daytime ? new THREE.Color('#6f7782') : new THREE.Color('#0b0f17'),
      roughness: 1.0, // Driven directly by wetRough (0.05 mirror puddles .. 0.55 micro-dry asphalt)
      metalness: daytime ? 0.05 : 0.16,
      envMapIntensity: daytime ? 0.78 : 2.65,
    });
  }

  const map = wetStreetTex(daytime);
  return new THREE.MeshStandardMaterial({
    map,
    roughnessMap: wetRough,
    color: daytime ? new THREE.Color('#7a828d') : new THREE.Color('#0b0f17'),
    roughness: 1.0,
    metalness: daytime ? 0.04 : 0.16,
    envMapIntensity: daytime ? 0.65 : 2.2,
  });
}

export function woodFloorTex(warm = true) {
  return signTex((g, w, h) => {
    g.fillStyle = warm ? '#271c15' : '#181b22';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = (y / 32) % 2 === 0 ? 'rgba(255,215,160,0.05)' : 'rgba(0,0,0,0.12)';
      g.fillRect(0, y, w, 30);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, y + 30, w, 2);
    }
    for (let i = 0; i < 160; i++) {
      g.fillStyle = 'rgba(232,201,138,0.035)';
      g.fillRect((i * 71) % w, (i * 29) % h, 48, 2);
    }
  }, 512, 512);
}

export function blueprintFloorTex() {
  return signTex((g, w, h) => {
    g.fillStyle = '#081322';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(88, 192, 230, 0.14)'; g.lineWidth = 1;
    for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
    for (let j = 0; j <= h; j += 32) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); }
    g.strokeStyle = 'rgba(88, 192, 230, 0.34)'; g.lineWidth = 2;
    for (let i = 0; i <= w; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
    for (let j = 0; j <= h; j += 128) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); }
    // Amber caution lane stripes on road edge
    g.fillStyle = 'rgba(255, 174, 66, 0.22)';
    for (let j = 0; j < h; j += 40) g.fillRect(w * 0.12, j, 16, 22);
  }, 512, 512);
}

// ---- 2. Animated Keelung midnight fine slanted silver-white rain streaks
export function makeRain(scene, { count = 140, area = [10, 6.5, 10], color = '#cbe4f8', opacity = 0.12 } = {}) {
  const effCount = IS_MOBILE ? Math.max(40, Math.round(count * 0.45)) : count;
  const geo = new THREE.BoxGeometry(0.0025, 0.34, 0.0025);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: Math.min(opacity, 0.13),
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, effCount);
  const drops = Array.from({ length: effCount }, (_, i) => ({
    x: ((i * 73 % 100) / 100 - 0.5) * area[0],
    y0: ((i * 41 % 100) / 100) * area[1],
    z: ((i * 59 % 100) / 100 - 0.5) * area[2],
    spd: 5.4 + (i % 5) * 0.75,
  }));
  const dummy = new THREE.Object3D();
  scene.add(mesh);
  return {
    mesh,
    update(t) {
      for (let i = 0; i < effCount; i++) {
        const d = drops[i];
        const y = area[1] - ((d.y0 + t * d.spd) % area[1]);
        dummy.position.set(d.x - (area[1] - y) * 0.06, y, d.z);
        dummy.rotation.set(0, 0, -0.075);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- 3. Keelung Harbor layered paper silhouette (cranes, boats, hills)
export function buildHarborBackdrop(scene, W, { xOffset = -4.8, zOffset = -7.5 } = {}) {
  const grp = new THREE.Group();
  grp.position.set(xOffset, 0, zOffset);
  const hillFar = paperMat(W, { color: '#14243b', color2: '#0f1b2e', trans: 0.12 });
  const hillMid = paperMat(W, { color: '#1d3352', color2: '#162740', trans: 0.14, gold: 0.2 });
  const craneM = paperMat(W, { color: '#263f61', color2: '#1a2d47', solid: true, gold: 0.35 });
  const boatM = paperMat(W, { color: '#2a4366', color2: '#1c2f4a', solid: true, gold: 0.45 });

  const h1 = new THREE.Mesh(card([[-12, 0], [-9, 3.2], [-4, 2.4], [1, 4.1], [7, 2.1], [12, 0]], 0.05), hillFar);
  h1.position.set(0, 0, -3.5); grp.add(h1);
  const h2 = new THREE.Mesh(card([[-10, 0], [-6, 1.8], [-1, 2.6], [4, 1.5], [9, 0]], 0.05), hillMid);
  h2.position.set(-1.2, 0, -1.5); grp.add(h2);

  // Two harbor gantry cranes
  for (const [cx, sc] of [[-2.2, 1.0], [-0.4, 0.85]]) {
    const cr = new THREE.Group(); cr.position.set(cx, 0, -0.8); cr.scale.setScalar(sc);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.06), craneM); legL.position.set(-0.35, 1.3, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.06), craneM); legR.position.set(0.35, 1.3, 0);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.06), craneM); boom.position.set(0.55, 2.45, 0); boom.rotation.z = 0.14;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff6b4a' }));
    beacon.position.set(1.75, 2.66, 0.04);
    cr.add(legL, legR, boom, beacon); grp.add(cr);
  }
  // Cut-paper fishing boat silhouette
  const boat = new THREE.Group(); boat.position.set(-3.6, 0.15, 0.8);
  const hull = new THREE.Mesh(card([[-1.3, 0.45], [1.3, 0.45], [0.95, 0], [-1.05, 0]], 0.06), boatM);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.08), boatM); cabin.position.set(-0.15, 0.72, 0);
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.05), craneM); mast.position.set(0.15, 1.25, 0);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffd98a' }));
  light.position.set(0.15, 1.78, 0.04);
  boat.add(hull, cabin, mast, light); grp.add(boat);
  scene.add(grp);
  return { group: grp, boat };
}

// ---- 4. Upgraded Red-brick arcade with arches, warm lantern & hanging halogen lamps
export function buildArcade(scene, W, { count = 4, spacing = 3.6, xWall = 2.6, daytime = false } = {}) {
  const grp = new THREE.Group();
  const brickM = paperMat(W, {
    color: daytime ? '#944a3c' : '#7d362a',
    color2: daytime ? '#6e3228' : '#4a1d17',
    solid: true, mottle: 2.8, gold: 0.45, rim: 0.35,
  });
  const baseM = paperMat(W, { color: daytime ? '#808a96' : '#475569', solid: true, gold: 0.35 });
  const backWallM = paperMat(W, {
    color: daytime ? '#64707d' : '#131924',
    color2: daytime ? '#525d69' : '#0a0d14',
    solid: true, mottle: 1.8,
  });

  const totalLen = count * spacing + 2.0;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, totalLen), backWallM);
  backWall.position.set(xWall + 0.35, 2.2, -totalLen * 0.32);
  grp.add(backWall);

  const ceil = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, totalLen), paperMat(W, { color: '#2b211c', solid: true }));
  ceil.position.set(xWall - 1.15, 4.15, -totalLen * 0.32);
  grp.add(ceil);

  const lamps = [];
  for (let i = 0; i < count; i++) {
    const z = 1.6 - i * spacing;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.8, 0.46), brickM);
    pillar.position.set(xWall - 2.35, 1.9, z); grp.add(pillar);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.56), baseM);
    plinth.position.set(xWall - 2.35, 0.26, z); grp.add(plinth);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.65, spacing), brickM);
    beam.position.set(xWall - 2.35, 3.85, z - spacing * 0.5); grp.add(beam);

    // Brick arch brackets
    for (const dir of [-1, 1]) {
      const br = new THREE.Mesh(card([[0, 0], [0.55 * dir, 0], [0, -0.58]], 0.38), brickM);
      br.rotation.y = Math.PI / 2;
      br.position.set(xWall - 2.35, 3.52, z - spacing * 0.5 + dir * (spacing * 0.5 - 0.23));
      grp.add(br);
    }
    if (daytime) {
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 3.3, spacing - 0.52),
        paperMat(W, { color: '#6b7785', color2: '#525d6b', solid: true, mottle: 2.2 })
      );
      shutter.position.set(xWall + 0.22, 1.65, z - spacing * 0.5); grp.add(shutter);
    }
    const lampGrp = new THREE.Group();
    lampGrp.position.set(xWall - 1.15, 3.15, z - spacing * 0.48);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 8), new THREE.MeshBasicMaterial({ color: '#1c2026' }));
    cord.position.y = 0.48;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.22, 20, 1, true), paperMat(W, { color: daytime ? '#64748b' : '#3a332e', solid: true, gold: 0.65 }));
    const bulbMat = new THREE.MeshBasicMaterial({ color: daytime ? '#cbd5e1' : '#fff2bd' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), bulbMat);
    bulb.position.y = -0.06;
    lampGrp.add(cord, shade, bulb); grp.add(lampGrp);

    if (!daytime) {
      const cone = makeSoftSpot(W, { color: '#ffae42', opacity: 0.14, r: 1.6, h: 3.3, pos: [xWall - 1.15, 1.5, z - spacing * 0.48] });
      grp.add(cone.mesh);
      lamps.push({ bulb, bulbMat, cone, phase: i * 1.3 });
    }
  }
  // Traditional glowing paper lantern near front arch
  if (!daytime) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), paperMat(W, { color: '#ff9b42', emit: '#ff8a2b', emitK: 1.6, trans: 0.7 }));
    lantern.scale.set(0.85, 1.25, 0.85);
    lantern.position.set(xWall - 1.85, 2.95, 1.0);
    grp.add(lantern);
  }
  scene.add(grp);
  return { group: grp, lamps };
}

// ---- 5. Crushed-ice fish crates (standard + oversized hero auction crate with 3D red-white towel canopy)
export function buildFishCrates(scene, W, positions = []) {
  const grp = new THREE.Group();
  const boxM = paperMat(W, { color: '#eef2f6', color2: '#d8e0e8', solid: true, mottle: 1.4, gold: 0.25 });
  const iceM = paperMat(W, { color: '#bae6fd', color2: '#7dd3fc', trans: 0.45, mottle: 2.5 });
  const fishM = paperMat(W, { color: '#94a3b8', color2: '#e2e8f0', solid: true, gold: 0.55 });
  for (let i = 0; i < positions.length; i++) {
    const [x, y, z, ry = 0] = positions[i];
    const c = new THREE.Group(); c.position.set(x, y, z); c.rotation.y = ry;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.58), boxM); box.position.y = 0.18;
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.5), iceM); ice.position.y = 0.36;
    const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), fishM);
    f1.scale.set(1.7, 0.32, 0.55); f1.position.set(-0.12, 0.41, 0.06); f1.rotation.y = 0.22;
    const f2 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), fishM);
    f2.scale.set(1.6, 0.3, 0.5); f2.position.set(0.14, 0.41, -0.06); f2.rotation.y = -0.3;
    c.add(box, ice, f1, f2); grp.add(c);
  }
  scene.add(grp);
  return grp;
}

export function buildHeroAuctionCrate(scene, W, pos = [0, 0, 0]) {
  const grp = new THREE.Group(); grp.position.set(...pos);
  const boxM = paperMat(W, { color: '#f1f5f9', color2: '#cbd5e1', solid: true, mottle: 1.2, gold: 0.35 });
  const iceM = paperMat(W, { color: '#d8f3ff', color2: '#7dd3fc', trans: 0.55, emit: '#38bdf8', emitK: 0.15 });
  const fishM = paperMat(W, { color: '#cbd5e1', color2: '#64748b', solid: true, gold: 0.85, rim: 0.5 });

  // Pedestal pallet + large crate
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 1.25), paperMat(W, { color: '#5c402c', color2: '#3f2a1c', solid: true }));
  pallet.position.y = 0.07; grp.add(pallet);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 1.02), boxM); box.position.y = 0.42; grp.add(box);
  const ice = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 0.90), iceM); ice.position.y = 0.72; grp.add(ice);

  // Sculpted silver sea bream & mackerel + tails
  for (const [fx, fz, ry, sc] of [[-0.28, 0.16, 0.25, 1.0], [0.22, -0.14, -0.35, 0.95], [-0.04, -0.22, 0.08, 0.85]]) {
    const fg = new THREE.Group(); fg.position.set(fx, 0.80, fz); fg.rotation.y = ry; fg.scale.setScalar(sc);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), fishM); body.scale.set(1.85, 0.32, 0.56);
    const tail = new THREE.Mesh(card([[0, 0], [-0.22, 0.14], [-0.15, 0], [-0.22, -0.14]], 0.02), fishM);
    tail.rotation.x = Math.PI / 2; tail.position.x = -0.36;
    fg.add(body, tail); grp.add(fg);
  }
  // Floating 3D red-and-white striped auction towel canopy
  const towelTex = signTex((g, w, h) => {
    g.fillStyle = '#f6efe4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d4453a';
    for (let x = 24; x < w; x += 54) g.fillRect(x, 0, 20, h);
    g.fillRect(0, h - 38, w, 12); g.fillRect(0, h - 18, w, 8);
  }, 256, 256);
  const towelGeo = new THREE.PlaneGeometry(0.95, 0.65, 10, 6);
  const tp = towelGeo.getAttribute('position');
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), y = tp.getY(i);
    tp.setZ(i, Math.cos(x * 3.1) * 0.14 + Math.sin(y * 3.5) * 0.05);
  }
  towelGeo.computeVertexNormals();
  const towel = new THREE.Mesh(towelGeo, new THREE.MeshBasicMaterial({ map: towelTex, side: THREE.DoubleSide }));
  towel.rotation.x = -Math.PI / 2 + 0.18;
  towel.position.set(0, 1.38, 0);
  grp.add(towel);

  scene.add(grp);
  return { group: grp, towel };
}

// ---- 6. Expanding pulse rings (soundwaves / audio pickup / spotlight ripple)
export function makePulseRings(scene, { pos = [0, 0.03, 0], color = '#ffae42', count = 3, maxR = 2.4 } = {}) {
  const rings = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1.0, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(...pos);
    scene.add(m);
    rings.push({ mesh: m, phase: i / count });
  }
  return {
    rings,
    update(t, power = 1) {
      for (const r of rings) {
        const p = (t * 0.42 + r.phase) % 1;
        const sc = 0.25 + p * maxR;
        r.mesh.scale.set(sc, sc, 1);
        r.mesh.material.opacity = (1 - p) * 0.45 * power;
      }
    },
  };
}

// ---- 7. Cut-paper fishing boat + 3-tier Taiwan comparison podiums (for History scene)
export function buildTaiwanComparison(scene, W) {
  const grp = new THREE.Group();
  const items = [
    { x: -2.4, h: 1.55, color: '#334155', accent: '#38bdf8', title: '都會魚市', sub: '台北・台中 電子拍賣鐘', kind: 'clock' },
    { x: 0.0, h: 1.85, color: '#1e3a5f', accent: '#58c0e6', title: '產地漁港', sub: '東港・新港 漁會公營館', kind: 'hall' },
    { x: 2.4, h: 2.35, color: '#7d362a', accent: '#ffae42', title: '基隆崁仔頂', sub: '全台唯一 私營街屋騎樓', kind: 'arcade' },
  ];
  const podiums = items.map((it) => {
    const pg = new THREE.Group(); pg.position.set(it.x, 0, -0.6);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.36, 1.35),
      paperMat(W, { color: '#162033', color2: '#0f1726', solid: true, gold: 0.45 })
    );
    base.position.y = 0.18; pg.add(base);

    const bldg = new THREE.Group(); bldg.position.y = 0.36;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, it.h, 0.88),
      paperMat(W, { color: it.color, color2: '#0f172a', solid: true, gold: 0.55, rim: 0.35 })
    );
    body.position.y = it.h / 2; bldg.add(body);

    if (it.kind === 'clock') {
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      dial.position.set(0, it.h * 0.68, 0.46); bldg.add(dial);
    } else if (it.kind === 'hall') {
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.38, 18), paperMat(W, { color: '#2b507a', solid: true, gold: 0.5 }));
      roof.position.y = it.h + 0.18; bldg.add(roof);
    } else {
      // Glowing miniature brick roof + amber awning
      const roof = new THREE.Mesh(card([[-0.74, 0], [0, 0.46], [0.74, 0]], 0.96), paperMat(W, { color: '#9c4333', solid: true, gold: 0.75 }));
      roof.position.set(0, it.h, 0); bldg.add(roof);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.75), new THREE.MeshBasicMaterial({ color: '#ffae42', transparent: true, opacity: 0.78 }));
      glow.position.set(0, 0.48, 0.46); bldg.add(glow);
    }
    const lbl = makePaperSlate(it.title, { w: 1.55, h: 0.34, border: it.accent });
    lbl.position.set(0, it.h + 0.75, 0.1); bldg.add(lbl);
    const sub = makePaperSlate(it.sub, { w: 1.65, h: 0.28, border: '#475569', textCol: '#cbd5e1' });
    sub.position.set(0, 0.18, 0.72); pg.add(sub);

    pg.add(bldg); grp.add(pg);
    return { group: pg, bldg, targetY: 0.36 };
  });
  scene.add(grp);
  return { group: grp, podiums };
}

// ---- 8. Plan A 1:35 Architectural Faceless Miniature Maquette loader (auto-maps cast_* -> maquette_*.glb)
let _contactShadowAlpha = null;
function contactShadowAlpha() {
  if (_contactShadowAlpha) return _contactShadowAlpha;
  _contactShadowAlpha = signTex((g, w, h) => {
    const rg = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.48);
    rg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    rg.addColorStop(0.42, 'rgba(255,255,255,0.52)');
    rg.addColorStop(0.76, 'rgba(255,255,255,0.14)');
    rg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
  }, 128, 128);
  return _contactShadowAlpha;
}

export function makeStandee(ctx, key, { h = 1.72, x = 0, y = 0, z = 0, ry = 0 } = {}) {
  const asp = CAST[key] || 0.34;
  const w = h * asp;
  const grp = new THREE.Group();
  grp.position.set(x, y, z); grp.rotation.y = ry;

  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(w * 1.45, 0.82), Math.max(w * 1.45, 0.82)),
    new THREE.MeshBasicMaterial({
      color: '#020408',
      alphaMap: contactShadowAlpha(),
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    })
  );
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.008;
  grp.add(sh);

  const role = key.startsWith('cast_') ? key.slice(5) : null;
  const tripoKey = role ? `tripo_${role}` : null;
  const maqKey = role ? `maquette_${role}` : null;
  const glbKey = hasGLB(tripoKey) ? tripoKey : (hasGLB(maqKey) ? maqKey : null);
  if (glbKey) {
    const figurine = loadGLB(glbKey, { h, x: 0, y: 0, z: 0, ry: 0, envMapIntensity: 1.05, centerXZ: false });
    grp.add(figurine.group);
    return { group: grp, mesh: figurine.group, mat: null, is3D: true };
  }

  const tex = ctx.tex(key);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.14,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.42,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(0, h * 0.5, 0.008);
  grp.add(mesh);
  return { group: grp, mesh, mat, is3D: false };
}

export function makeDioramaCard(ctx, W, key, { h = 1.9, title = '', sub = '', accent = '#e8c98a' } = {}) {
  const asp = CAST[key] || 1.7778;
  const pw = h * asp, ph = h;
  const grp = new THREE.Group();
  const pad = 0.08, fw = pw + pad * 2, fh = ph + pad * 2;
  const backing = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.05), paperMat(W, { color: '#111622', color2: '#1b2436', solid: true, gold: 0.45 }));
  grp.add(backing);
  const trimM = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85 });
  const tB = 0.018;
  const top = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.02, tB, 0.06), trimM); top.position.y = fh / 2;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.02, tB, 0.06), trimM); bot.position.y = -fh / 2;
  const lft = new THREE.Mesh(new THREE.BoxGeometry(tB, fh + 0.02, 0.06), trimM); lft.position.x = -fw / 2;
  const rgt = new THREE.Mesh(new THREE.BoxGeometry(tB, fh + 0.02, 0.06), trimM); rgt.position.x = fw / 2;
  grp.add(top, bot, lft, rgt);
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: ctx.tex(key) }));
  photo.position.z = 0.03; grp.add(photo);
  if (title) {
    const lblTex = signTex((g, cw, ch) => {
      g.fillStyle = 'rgba(10, 14, 24, 0.92)'; g.fillRect(0, 0, cw, ch);
      g.strokeStyle = accent; g.lineWidth = 5; g.strokeRect(4, 4, cw - 8, ch - 8);
      g.fillStyle = '#f8f3e8'; g.font = '700 38px "NotoSansTC", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(title, cw / 2, sub ? ch * 0.38 : ch * 0.5);
      if (sub) { g.fillStyle = '#cbd5e1'; g.font = '400 24px "NotoSansTC", sans-serif'; g.fillText(sub, cw / 2, ch * 0.72); }
    }, 768, 128);
    const lblMesh = new THREE.Mesh(new THREE.PlaneGeometry(fw * 0.88, 0.34), new THREE.MeshBasicMaterial({ map: lblTex, transparent: true }));
    lblMesh.position.set(0, -fh / 2 - 0.24, 0.03); grp.add(lblMesh);
  }
  return { group: grp };
}

export function makePaperSlate(text, { w = 1.6, h = 0.42, border = '#e8c98a', textCol = '#f8f3e8', bg = 'rgba(12, 18, 30, 0.90)' } = {}) {
  const tex = signTex((g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(8, 8, cw - 16, ch - 16);
    g.fillStyle = textCol; g.font = '700 44px "NotoSansTC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, cw / 2, ch / 2);
  }, 640, 168);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
}
