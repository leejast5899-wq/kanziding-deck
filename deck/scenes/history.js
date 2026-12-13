// 02 history — 旭川河「崁仔」石階與木造漁船 × 河岸木棧台全台三層魚市 3D 模型 × 孝一路百年街屋
import * as THREE from 'three';
import { stage, E } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, backdrop, water } from './lib/paper.js';
import { makeStandee, makePaperSlate, makeSoftSpot, makeDust, makeRain } from './lib/kanziding.js';
import { buildXiaoFirstRoad1to1 } from './lib/kanziding_street.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('history');

export const history = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 36, near: 0.05, far: 260,
      look: { exposure: 1.02, bloom: 0.62, threshold: 0.86, knee: 0.55, contrast: 1.16, saturation: 1.08, vignette: 0.46, grain: 0.034 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#c8e0ff', keyDir: [0.35, 0.78, 0.52], keyI: 1.35,
      sky: '#0d1c34', ground: '#040812', hemiI: 0.24,
      fog: '#040812', density: 0.022,
      lamp: '#ff962e', lampI: 3.4, lampR: 11.0, lampP: [2.8, 3.0, -1.2],
    });
    addPBRStageLights(scene, {
      ctx, envMode: 'night', envI: 0.68,
      sky: '#1d3658', ground: '#050810', hemiI: 0.28,
      key: '#d8e9ff', keyI: 2.1, keyPos: [-3.5, 7.0, 5.0],
      rim: '#ff9836', rimI: 1.8, rimPos: [4.5, 3.8, -2.5],
      spot: '#ff9c38', spotI: 4.8, spotPos: [-1.4, 3.3, -0.6], spotDist: 12,
      shadowExtent: 12, shadowFar: 30,
    });
    scene.add(backdrop(W, { top: '#02050b', mid: '#040812', bottom: '#0b192e', horizon: 0.16, stars: 0.26 }));

    // 1:1 Xiao 1st Road right-hand shophouse block + far cross-street closure (left opens onto historical Xu-chuan River wharf)
    // Parked blue truck placed far down the alley so it NEVER pokes behind the display deck!
    const street = buildXiaoFirstRoad1to1(scene, ctx, W, {
      zStart: 12.0, bays: 9, daytime: false,
      leftSide: false, rightSide: true, endClosure: true, cables: false, lampsOn: true,
      parkedBlueTruck: { x: 2.02, z: -14.8, ry: Math.PI },
      parkedReeferTruck: null,
      hazardLights: true,
      roadSignBay: 1,
    });

    // Historical Xu-chuan River water channel strictly outside the left road curb (x <= -3.6) — ZERO overlap with asphalt road!
    const riverMesh = water(W, { size: [20, 56], color: '#143b54', color2: '#4895bf', depth: '#040c16', flow: [0.26, 0.14], y: -0.42 });
    riverMesh.position.set(-13.6, -0.42, -4);
    scene.add(riverMesh);

    // 4 weathered granite "崁仔" embankment steps descending cleanly OUTSIDE the left curb (x = -3.72 .. -5.76) into the river
    const stoneM = new THREE.MeshStandardMaterial({ color: '#2b3442', roughness: 0.62, metalness: 0.10 });
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 30), stoneM);
      step.position.set(-3.82 - i * 0.66, 0.02 - i * 0.16, -3.0);
      step.receiveShadow = true;
      step.castShadow = true;
      scene.add(step);
    }

    // Two sculpted 3D Taiwanese wooden sampan fishing boats moored along the stone embankment
    const boatA = loadGLB('hero_fishing_boat', { h: 1.32, x: -6.75, y: -0.40, z: 2.4, ry: 0.16, envMapIntensity: 1.05 });
    const boatB = loadGLB('hero_fishing_boat', { h: 1.18, x: -7.65, y: -0.40, z: -2.6, ry: -2.96, envMapIntensity: 1.05 });
    scene.add(boatA.group, boatB.group);

    // Waterfront Timber Boardwalk Display Platform solidly seated on a granite quay foundation block
    const deckGrp = new THREE.Group();
    deckGrp.position.set(-2.35, 0, -1.15);
    deckGrp.rotation.y = 0.22; // Gently angled parallel to quay wall so river & boats sit left, Xiao 1st Rd right

    const plankM = new THREE.MeshStandardMaterial({ color: '#3a291d', roughness: 0.68, metalness: 0.06 });
    const postM = new THREE.MeshStandardMaterial({ color: '#1e1916', roughness: 0.58, metalness: 0.24 });
    // Solid granite retaining foundation beneath boardwalk (eliminates any awkward overhang over quay wall)
    const quayBase = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.72, 2.48), stoneM);
    quayBase.position.set(0, -0.26, 0); quayBase.receiveShadow = true;
    deckGrp.add(quayBase);
    // Raised boardwalk floor deck + river-side timber railing
    const boardDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 2.35), plankM);
    boardDeck.position.set(0, 0.15, 0); boardDeck.receiveShadow = true; boardDeck.castShadow = true;
    deckGrp.add(boardDeck);
    for (const px of [-2.35, -0.8, 0.8, 2.35]) {
      const railPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.84, 0.08), postM);
      railPost.position.set(px, 0.58, -1.04);
      deckGrp.add(railPost);
    }
    const railBar = new THREE.Mesh(new THREE.BoxGeometry(4.82, 0.06, 0.06), plankM);
    railBar.position.set(0, 0.96, -1.04);
    deckGrp.add(railBar);

    // Timber exhibition pedestal table on the boardwalk (top at y = 0.88 so top slates stay well BELOW background shop signs!)
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.10, 1.30), plankM);
    tableTop.position.set(0, 0.84, 0.05); tableTop.receiveShadow = true; tableTop.castShadow = true;
    deckGrp.add(tableTop);
    for (const lx of [-2.05, 0, 2.05]) {
      for (const lz of [-0.46, 0.56]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 0.09), postM);
        leg.position.set(lx, 0.49, lz); leg.castShadow = true;
        deckGrp.add(leg);
      }
    }

    // 3-Tier Taiwan Fish Market 3D Models + Compact Slates positioned BELOW background shop signboard height
    const marketSpecs = [
      { x: -1.48, h: 0.92, glb: 'hero_mkt_metro', accent: '#38BDF8', title: '都會魚市（排除）', sub: '台北台中 電子拍賣鐘' },
      { x: 0.00, h: 1.04, glb: 'hero_mkt_port', accent: '#38BDF8', title: '產地漁港（排除）', sub: '東港新港 漁會公營館' },
      { x: 1.48, h: 1.34, glb: 'hero_mkt_keelung', accent: '#FF9233', title: '基隆崁仔頂', sub: '全台唯一 私營街屋騎樓' },
    ];
    const podiums = marketSpecs.map((it) => {
      const pg = new THREE.Group();
      pg.position.set(it.x, 0.89, 0.05);
      const bldg = loadGLB(it.glb, { h: it.h, x: 0, y: 0.02, z: 0, ry: 0, envMapIntensity: 1.12 });
      const rim = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.03, 1.04), new THREE.MeshBasicMaterial({ color: it.accent }));
      pg.add(rim, bldg.group);

      // Compact labels tucked cleanly right above each model (zero overlap with upper background signs or bottom-left headline)
      const lbl = makePaperSlate(it.title, { w: 1.18, h: 0.21, border: it.accent });
      lbl.position.set(0, it.h + 0.17, 0.08);
      const sub = makePaperSlate(it.sub, { w: 1.24, h: 0.19, border: '#243B61', textCol: '#F7F3E8' });
      sub.position.set(0, 0.02, 0.62);
      pg.add(lbl, sub);

      deckGrp.add(pg);
      return { group: pg, bldg: bldg.group };
    });

    // Dedicated warm spotlight over the Keelung miniature inside deckGrp
    const keelungSpot = makeSoftSpot(W, { color: '#FF9233', opacity: 0.0, r: 1.15, h: 2.9, pos: [1.48, 2.20, 0.05] });
    deckGrp.add(keelungSpot.mesh);
    scene.add(deckGrp);

    // Subtle cool harbor moonlight on the moored wooden sampan boats so Beat 0 reads crisply
    const harborMoon = new THREE.PointLight('#68b4e8', 4.5, 13.0, 1.6);
    harborMoon.position.set(-5.8, 3.2, 2.2);
    scene.add(harborMoon);

    // Market crates tucked cleanly under the right brick colonnade (never blocking front of display deck!)
    const auctioneer = makeStandee(ctx, 'cast_auctioneer_inspect', { h: 1.72, x: 4.25, y: 0.14, z: -2.45, ry: -0.68 });
    const crates = loadGLB('hero_market_clutter', { h: 0.88, x: 4.45, y: 0.14, z: 2.35, ry: -0.35, envMapIntensity: 0.92 });
    scene.add(auctioneer.group, crates.group);

    const rain = makeRain(scene, { count: 110, area: [14, 7.5, 18], color: '#cbe4f8', opacity: 0.11 });
    const dust = makeDust(scene, { color: '#38BDF8', color2: '#FF9233', count: 75 });

    // Beat 0: Xu-chuan River boats & stone "崁仔" steps -> Beat 1: All 3 comparison models framed cleanly BELOW shop signs -> Beat 2: Keelung miniature bridged to Xiao 1st Rd
    const camRig = rig(cam, [
      { p: [-2.85, 2.35, 7.65], t: [-5.65, 0.55, -0.45], fov: 38 },
      { p: [-0.95, 2.68, 5.15], t: [-2.35, 1.12, -1.15], fov: 36, ease: 2.8 },
      { p: [-0.35, 2.08, 3.25], t: [-0.65, 1.22, -2.05], fov: 34, ease: 2.4 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.055; P.y += Math.cos(s.t * 0.17) * 0.022; },
    });

    const sh = shell(ctx, st, 'history', { scrimStrength: 0.44 });
    return {
      update(s) {
        W.tick(s, cam);
        street.update(s.t);
        rain.update(s.t);
        if (dust.U) dust.U.uT.value = s.t;

        boatA.group.position.x = -6.75 + Math.sin(s.t * 0.40) * 0.16;
        boatA.group.position.y = -0.40 + Math.sin(s.t * 1.4) * 0.04;
        boatA.group.rotation.z = Math.sin(s.t * 1.1) * 0.032;
        boatB.group.position.y = -0.40 + Math.sin(s.t * 1.4 + 2.0) * 0.04;
        boatB.group.rotation.z = Math.sin(s.t * 1.1 + 2.0) * 0.032;

        podiums.forEach((p, idx) => {
          const rise = s.k(1, idx * 0.25, 0.85 + idx * 0.25, E.out3);
          p.bldg.scale.y = Math.max(0.08, 0.25 + 0.75 * rise);
        });

        auctioneer.group.rotation.y = -0.68 + Math.sin(s.t * 1.4) * 0.03;
        const k2 = s.k(2, 0.15, 1.0, E.out2);
        keelungSpot.u.uA.value = k2 * (0.09 + 0.015 * Math.sin(s.t * 2.4));

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
