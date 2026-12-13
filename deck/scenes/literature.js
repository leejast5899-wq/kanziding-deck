// 03 literature — 孝一路騎樓拱門淨空視角田野文獻工作台（7類報導缺口立體檔案架＋ZV-E1監看螢幕）× 街邊未排練微反應觀景框鎖定
import * as THREE from 'three';
import { stage, E } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, backdrop } from './lib/paper.js';
import { makeStandee, makeSoftSpot, makeDust, makeViewfinderReticle, makeRain, signTex } from './lib/kanziding.js';
import { buildXiaoFirstRoad1to1 } from './lib/kanziding_street.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('literature');

/**
 * Populate the 3-tier metal archive rack with clearly readable 3D hardcover research binders & waterproof field dossier boxes
 * representing the 7 existing media report gaps (so the rack is richly stocked, never an empty bare frame).
 */
function buildStockedArchiveBinders(parent, { x = 5.05, yBase = 0.14, z = -0.36 } = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, yBase, z);

  const dossiers = [
    // Shelf 3 (top, y = 1.38): 4 binders
    { sy: 1.38, dz: -0.26, w: 0.085, h: 0.34, d: 0.28, bg: '#163d6b', acc: '#38BDF8', code: '01', name: '公視紀實' },
    { sy: 1.38, dz: -0.14, w: 0.085, h: 0.34, d: 0.28, bg: '#1b4b61', acc: '#7dd3fc', code: '02', name: '行腳綜藝' },
    { sy: 1.38, dz: -0.02, w: 0.085, h: 0.34, d: 0.28, bg: '#682e18', acc: '#FF9233', code: '03', name: '鏡週刊文' },
    { sy: 1.38, dz: 0.10, w: 0.085, h: 0.34, d: 0.28, bg: '#1e3c68', acc: '#93c5fd', code: '04', name: '中央新聞' },
    // Shelf 2 (mid, y = 0.88): 3 binders + labeled field tape case
    { sy: 0.88, dz: -0.24, w: 0.085, h: 0.34, d: 0.28, bg: '#14486e', acc: '#38BDF8', code: '05', name: '浪流連劇' },
    { sy: 0.88, dz: -0.12, w: 0.085, h: 0.34, d: 0.28, bg: '#703416', acc: '#ffae42', code: '06', name: '雨都走讀' },
    { sy: 0.88, dz: 0.00, w: 0.085, h: 0.34, d: 0.28, bg: '#602a1c', acc: '#FF9233', code: '07', name: '海大專刊' },
  ];

  const pageMat = new THREE.MeshStandardMaterial({ color: '#dcd5c7', roughness: 0.85 });
  for (const item of dossiers) {
    const spineTex = signTex((g, cw, ch) => {
      g.fillStyle = item.bg; g.fillRect(0, 0, cw, ch);
      g.fillStyle = item.acc; g.fillRect(0, 14, cw, 22);
      g.strokeStyle = item.acc; g.lineWidth = 6; g.strokeRect(4, 4, cw - 8, ch - 8);
      g.fillStyle = '#f8f3e8'; g.font = '700 32px "JetBrainsMono", monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(item.code, cw / 2, 68);
      g.font = '700 34px "NotoSerifTC", serif';
      [...item.name].forEach((chStr, idx) => {
        g.fillText(chStr, cw / 2, 128 + idx * 46);
      });
    }, 128, 384);
    const spineMat = new THREE.MeshStandardMaterial({
      map: spineTex, emissive: new THREE.Color('#ffffff'), emissiveMap: spineTex, emissiveIntensity: 0.22, roughness: 0.48,
    });
    const bodyMat = new THREE.MeshStandardMaterial({ color: item.bg, roughness: 0.62 });
    const mats = [bodyMat, spineMat, bodyMat, bodyMat, pageMat, bodyMat]; // -X face (index 1) faces street camera!
    const binder = new THREE.Mesh(new THREE.BoxGeometry(item.d, item.h, item.w), mats);
    binder.position.set(0.0, item.sy + item.h * 0.5, item.dz);
    binder.castShadow = true;
    binder.receiveShadow = true;
    grp.add(binder);
  }

  // Waterproof field tape & T7 SSD archival storage cases filling Shelf 1 (bottom, y = 0.36) & Shelf 2 right side
  const caseTex = signTex((g, cw, ch) => {
    g.fillStyle = '#182230'; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = '#ff9233'; g.lineWidth = 6; g.strokeRect(10, 10, cw - 20, ch - 20);
    g.fillStyle = '#f7f3e8'; g.font = '700 30px "NotoSansTC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('T14 田野母帶・七類缺口', cw / 2, ch * 0.42);
    g.fillStyle = '#38bdf8'; g.font = '600 22px "JetBrainsMono", monospace';
    g.fillText('KANZIDING ARCHIVE 2026', cw / 2, ch * 0.74);
  }, 512, 192);
  const caseMat = new THREE.MeshStandardMaterial({ color: '#1b2430', roughness: 0.50, metalness: 0.25 });
  const caseLabelMat = new THREE.MeshStandardMaterial({
    map: caseTex, emissive: new THREE.Color('#ffffff'), emissiveMap: caseTex, emissiveIntensity: 0.20, roughness: 0.45,
  });
  for (const [sy, dz, w, h] of [[0.36, -0.14, 0.36, 0.24], [0.36, 0.20, 0.28, 0.24], [0.88, 0.22, 0.26, 0.22]]) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, h, w),
      [caseMat, caseLabelMat, caseMat, caseMat, caseMat, caseMat]
    );
    box.position.set(0.0, sy + h * 0.5, dz);
    box.castShadow = true;
    grp.add(box);
  }

  parent.add(grp);
  return grp;
}

export const literature = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 35, near: 0.05, far: 260,
      look: { exposure: 1.03, bloom: 0.58, threshold: 0.86, knee: 0.55, contrast: 1.15, saturation: 1.07, vignette: 0.46, grain: 0.034 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffd194', keyDir: [0.30, 0.78, 0.48], keyI: 1.4,
      sky: '#0c182c', ground: '#040812', hemiI: 0.24,
      fog: '#040812', density: 0.024,
      lamp: '#ff9c38', lampI: 3.4, lampR: 10.5, lampP: [4.6, 2.8, 0.35],
    });
    addPBRStageLights(scene, {
      ctx, envMode: 'night', envI: 0.68,
      sky: '#1c3252', ground: '#050810', hemiI: 0.28,
      key: '#ffdfb0', keyI: 2.2, keyPos: [-2.4, 5.5, 3.8],
      rim: '#38bdf8', rimI: 1.6, rimPos: [3.8, 3.6, -3.5],
      spot: '#ff9c38', spotI: 5.4, spotPos: [4.25, 2.55, 0.35], spotDist: 10,
      shadowExtent: 10, shadowFar: 28,
    });
    scene.add(backdrop(W, { top: '#02050b', mid: '#040812', bottom: '#0a1426', horizon: 0.14 }));

    // Real 1:1 Xiao 1st Road framing the field workstation under the right colonnade
    // Note: With zStart = 12.0 & pitch = 3.80, brick pillars sit at z = +2.26 (i=3) and z = -1.54 (i=4),
    // leaving a completely clear 3.20m-wide open archway from z = -1.25 to +1.95!
    const street = buildXiaoFirstRoad1to1(scene, ctx, W, {
      zStart: 12.0, bays: 8, daytime: false,
      leftSide: true, rightSide: true, endClosure: true, cables: true, lampsOn: true,
      parkedBlueTruck: { x: -2.12, z: 3.6, ry: 0.05 },
      parkedReeferTruck: null,
      hazardLights: true,
      scaleSpots: [-2.9],
      roadSignBay: -1,
    });

    // Inside Right Colonnade open arch bay (z = +0.35, terrazzo y = 0.14):
    // Oriented ry = -Math.PI/2 so the ZV-E1 monitor & 7 hardcover binders face -X directly through the open archway!
    const archiveRack = loadGLB('hero_archive_rack', { h: 1.95, x: 5.05, y: 0.14, z: 0.35, ry: -Math.PI / 2, envMapIntensity: 1.12 });
    const reelGLB = loadGLB('hero_cinema_reel', { h: 0.56, x: 4.92, y: 0.91, z: 1.15, ry: 0.25, envMapIntensity: 1.2 });
    const deskSpot = makeSoftSpot(W, { color: '#ff9d3b', opacity: 0.08, r: 1.35, h: 2.9, pos: [5.05, 1.85, 0.35] });
    // Dedicated warm desk fill light illuminating the 7 binders & monitor without washing out the night street
    const deskLampL = new THREE.PointLight('#ffb866', 4.2, 6.2, 1.8);
    deskLampL.position.set(4.15, 1.95, 0.45);
    scene.add(archiveRack.group, reelGLB.group, deskSpot.mesh, deskLampL);

    // Stock the 3-tier metal rack with all 7 labeled media-gap binders + waterproof archival boxes
    buildStockedArchiveBinders(scene, { x: 5.08, yBase: 0.14, z: -0.38 });

    // Just Outside the Brick Archway in the wet street (z = -2.45): live fish auction micro-reaction observation!
    const crateLive = loadGLB('hero_auction_crate', { h: 0.72, x: 2.05, y: 0, z: -2.45, ry: -0.22, envMapIntensity: 1.15 });
    const handtruck = loadGLB('hero_handtruck', { h: 1.32, x: -1.15, y: 0, z: -3.6, ry: 0.08, envMapIntensity: 0.95 });
    const auctioneer = makeStandee(ctx, 'cast_auctioneer_inspect', { h: 1.75, x: 2.78, y: 0, z: -2.65, ry: -0.68 });
    const buyer = makeStandee(ctx, 'cast_buyer', { h: 1.74, x: 1.25, y: 0, z: -2.30, ry: 0.58 });
    scene.add(crateLive.group, handtruck.group, auctioneer.group, buyer.group);

    // 3D Viewfinder Reticle sized & centered so it NEVER clips viewport edges or overlaps lower-left headline (Beat 2)
    const reticle = makeViewfinderReticle({ w: 1.92, h: 1.18, color: '#FF9233', label: 'OBS · 未排練微反應（眼神圓場）' });
    reticle.mesh.position.set(2.05, 1.32, -2.45);
    scene.add(reticle.mesh);

    const rain = makeRain(scene, { count: 110, area: [10, 7, 16], color: '#cbe4f8', opacity: 0.12 });
    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 75 });

    // ZERO PILLAR / POWER-BOX OCCLUSION:
    // Beat 0 & Beat 1 look straight through the 3.20m clear arch opening (z = 0.35..0.95, >1.5m clear of pillars at z=+2.26 / -1.54!)
    // Beat 2 glides purely on the street side (x < 2.2) toward the unscripted micro-reaction auction outside the arch
    const camRig = rig(cam, [
      { p: [1.35, 1.62, 0.85], t: [5.05, 1.12, 0.22], fov: 36 },
      { p: [2.75, 1.48, 0.72], t: [5.05, 1.12, 0.30], fov: 33, ease: 2.4 },
      { p: [0.35, 1.62, 1.75], t: [2.05, 1.18, -2.45], fov: 35, ease: 2.6 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.04; P.y += Math.cos(s.t * 0.17) * 0.018; },
    });

    const sh = shell(ctx, st, 'literature', { scrimStrength: 0.44 });
    return {
      update(s) {
        W.tick(s, cam);
        street.update(s.t);
        rain.update(s.t);
        if (dust.U) dust.U.uT.value = s.t;

        reelGLB.group.rotation.y = 0.25 + Math.sin(s.t * 0.52) * 0.22;
        handtruck.group.position.z = -2.6 - ((s.t * 0.55) % 8.5);
        auctioneer.group.rotation.y = -0.68 + Math.sin(s.t * 1.4) * 0.038;
        buyer.group.rotation.y = 0.58 + Math.cos(s.t * 1.2) * 0.028;

        const b2 = s.k(2, 0.15, 1.0, E.out3);
        reticle.mesh.lookAt(cam.position);
        reticle.mesh.material.opacity = b2 * (0.86 + 0.12 * Math.sin(s.t * 3.8));
        const sc = 1.12 - 0.12 * b2;
        reticle.mesh.scale.set(sc, sc, 1);

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
