// 02 history — 旭川河水運歷史 × Blender 真 3D 木造舢舨漁船 × 全台三層魚市制度微縮建築
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, paperMat, backdrop, water } from './lib/paper.js';
import {
  buildHarborBackdrop, makeStandee, makeDioramaCard, makePaperSlate, makeSoftSpot, makeDust,
} from './lib/kanziding.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('history');

export const history = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 35, near: 0.05, far: 300,
      look: { exposure: 1.05, bloom: 0.62, threshold: 0.88, knee: 0.55, contrast: 1.13, saturation: 1.08, vignette: 0.44, grain: 0.034 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#d8e9ff', keyDir: [0.35, 0.78, 0.52], keyI: 2.0,
      sky: '#1d3557', ground: '#0a1626', hemiI: 0.38,
      fog: '#0b1829', density: 0.018,
      lamp: '#ffae42', lampI: 3.0, lampR: 7.5, lampP: [2.4, 2.8, -0.4],
    });
    addPBRStageLights(scene, {
      ctx, envMode: 'night', envI: 1.2,
      sky: '#3c6291', ground: '#0b1929', hemiI: 1.05,
      key: '#e2efff', keyI: 3.2, keyPos: [3.2, 6.0, 4.5],
      rim: '#ffae42', rimI: 2.2, rimPos: [4.0, 3.2, -2.0],
      spot: '#ffae42', spotI: 4.5, spotPos: [2.4, 3.0, -0.4], spotDist: 9,
    });
    scene.add(backdrop(W, { top: '#050c1a', mid: '#102542', bottom: '#1e3a5f', horizon: 0.18, stars: 0.4 }));

    // Flowing Xu-chuan River layered cut-paper water
    scene.add(water(W, { size: [50, 50], color: '#1b4965', color2: '#5fa8d3', depth: '#081b29', flow: [0.32, 0.18], y: 0 }));

    // Stone steps ("崁仔" river bank embankment)
    const stoneM = paperMat(W, { color: '#475569', color2: '#334155', solid: true, gold: 0.35, mottle: 2.0 });
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.22, 1.4 - i * 0.22), stoneM);
      step.position.set(0, 0.11 + i * 0.18, -2.4 - i * 0.42);
      scene.add(step);
    }

    const harbor = buildHarborBackdrop(scene, W, { xOffset: 0.5, zOffset: -10.5 });

    // 2 Sculpted Blender 3D Taiwanese Wooden Sampan Fishing Boats gliding on Xu-chuan River!
    const boatA = loadGLB('hero_fishing_boat', { h: 1.35, x: -2.45, y: 0.02, z: 2.05, ry: 0.18, envMapIntensity: 1.3 });
    const boatB = loadGLB('hero_fishing_boat', { h: 1.15, x: 2.05, y: 0.02, z: 1.45, ry: -2.85, envMapIntensity: 1.3 });
    scene.add(boatA.group, boatB.group);
    const boats = [
      { group: boatA.group, baseX: -2.45, phase: 0.0 },
      { group: boatB.group, baseX: 2.05, phase: 2.2 },
    ];

    // Centerpiece: 3 Sculpted Blender Architectural Miniatures (Taiwan 3-Tier Fish Market Elimination!)
    const marketSpecs = [
      { x: -2.4, h: 1.55, glb: 'hero_mkt_metro', accent: '#38BDF8', title: '都會魚市', sub: '台北・台中 電子拍賣鐘' },
      { x: 0.0, h: 1.72, glb: 'hero_mkt_port', accent: '#38BDF8', title: '產地漁港', sub: '東港・新港 漁會公營館' },
      { x: 2.4, h: 2.38, glb: 'hero_mkt_keelung', accent: '#FF9233', title: '基隆崁仔頂', sub: '全台唯一 私營街屋騎樓' },
    ];
    const podiums = marketSpecs.map((it) => {
      const pg = new THREE.Group(); pg.position.set(it.x, 0, -0.6);
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.36, 1.38),
        paperMat(W, { color: '#0B162C', color2: '#142544', solid: true, gold: 0.38 })
      );
      base.position.y = 0.18; pg.add(base);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(1.79, 0.035, 1.42),
        new THREE.MeshBasicMaterial({ color: it.accent })
      );
      rim.position.y = 0.36; pg.add(rim);

      const bldg = new THREE.Group(); bldg.position.y = 0.37;
      const model = loadGLB(it.glb, { h: it.h, x: 0, y: 0, z: 0, ry: 0, envMapIntensity: 1.15 });
      bldg.add(model.group);

      const lbl = makePaperSlate(it.title, { w: 1.48, h: 0.32, border: it.accent });
      lbl.position.set(0, it.h + 0.34, 0.05); bldg.add(lbl);
      const sub = makePaperSlate(it.sub, { w: 1.68, h: 0.26, border: '#243B61', textCol: '#F7F3E8' });
      sub.position.set(0, 0.18, 0.72); pg.add(sub);

      pg.add(bldg); scene.add(pg);
      return { group: pg, bldg };
    });
    const keelungSpot = makeSoftSpot(W, { color: '#FF9233', opacity: 0.0, r: 1.5, h: 4.5, pos: [2.4, 2.25, -0.6] });
    scene.add(keelungSpot.mesh);

    const auctioneer = makeStandee(ctx, 'cast_auctioneer_inspect', { h: 1.62, x: 3.65, y: 0.36, z: -0.15, ry: -0.58 });
    scene.add(auctioneer.group);
    const cardHist = makeDioramaCard(ctx, W, 'card_market_overview', {
      h: 1.45, title: '1970 年代旭川河加蓋轉型', sub: '義隆魚行帶頭由乾貨改做生鮮「現流仔」', accent: '#FF9233',
    });
    cardHist.group.position.set(-3.55, 2.15, -3.25); cardHist.group.rotation.y = 0.28; scene.add(cardHist.group);

    const dust = makeDust(scene, { color: '#38BDF8', color2: '#FF9233', count: 85 });

    const camRig = rig(cam, [
      { p: [-1.8, 1.55, 6.4], t: [-0.2, 1.05, 0.4], fov: 36 },
      { p: [0.0, 2.45, 6.85], t: [0.0, 1.45, -0.6], fov: 34, ease: 2.4 },
      { p: [2.1, 1.85, 4.05], t: [2.35, 1.42, -0.55], fov: 32, ease: 2.0 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.10; P.y += Math.cos(s.t * 0.17) * 0.035; },
    });

    const sh = shell(ctx, st, 'history', { scrimStrength: 0.48 });
    return {
      update(s) {
        W.tick(s, cam);
        if (dust.U) dust.U.uT.value = s.t;
        harbor.boat.position.y = 0.15 + Math.sin(s.t * 1.0) * 0.05;

        boats.forEach((b) => {
          b.group.position.x = b.baseX + Math.sin(s.t * 0.35 + b.phase) * 0.32;
          b.group.position.y = 0.02 + Math.sin(s.t * 1.4 + b.phase) * 0.05;
          b.group.rotation.z = Math.sin(s.t * 1.1 + b.phase) * 0.038;
        });

        podiums.forEach((p, idx) => {
          const rise = s.k(1, idx * 0.28, 0.9 + idx * 0.28, E.out3);
          p.bldg.scale.y = Math.max(0.05, 0.22 + 0.78 * rise);
        });

        auctioneer.group.rotation.y = -0.58 + Math.sin(s.t * 1.5) * 0.035;

        const k2 = s.k(2, 0.15, 1.0, E.out2);
        keelungSpot.u.uA.value = k2 * (0.20 + 0.03 * Math.sin(s.t * 2.4));

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
