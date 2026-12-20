// 07 interviews — 沿一比一清晨孝一路騎樓橫移跟拍三面向立體受訪視角（義隆魚行老糶手／親近家人與競爭同行／學徒／街角日料主廚／食魚走讀團隊）
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, backdrop } from './lib/paper.js';
import { makeStandee, makePaperSlate, makeSoftSpot, makeDust } from './lib/kanziding.js';
import { buildXiaoFirstRoad1to1 } from './lib/kanziding_street.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('interviews');

export const interviews = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 35, near: 0.05, far: 260,
      look: { exposure: 1.03, bloom: 0.52, threshold: 0.88, knee: 0.55, contrast: 1.13, saturation: 1.06, vignette: 0.43, grain: 0.032 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffe0b2', keyDir: [0.25, 0.82, 0.50], keyI: 1.75,
      sky: '#2a4160', ground: '#101520', hemiI: 0.42,
      fog: '#152030', density: 0.016,
      lamp: '#ffae42', lampI: 2.6, lampR: 10.0, lampP: [2.8, 3.0, 0.2],
    });
    const pbr = addPBRStageLights(scene, {
      ctx, envMode: 'day', envI: 0.96,
      sky: '#4b6c94', ground: '#14171e', hemiI: 0.82,
      key: '#ffe2ba', keyI: 2.9, keyPos: [-3.2, 5.8, 4.8],
      rim: '#58c0e6', rimI: 1.65, rimPos: [-4.5, 3.5, -4.0],
      spot: '#ffe0b8', spotI: 4.8, spotPos: [2.4, 2.8, 4.15], spotDist: 11,
      shadowExtent: 12, shadowFar: 30,
    });
    scene.add(backdrop(W, { top: '#0c1626', mid: '#1d304a', bottom: '#374c66', horizon: 0.16 }));

    // Real 1:1 early-morning Xiao 1st Road colonnade (arch centers at z = +4.16, +0.36, -3.44, -7.24; piers at +6.06, +2.26, -1.54, -5.34, -9.14)
    const street = buildXiaoFirstRoad1to1(scene, ctx, W, {
      zStart: 12.0, bays: 8, daytime: true,
      leftSide: true, rightSide: true, endClosure: true, cables: true, lampsOn: true,
      parkedBlueTruck: { x: -2.12, z: -2.8, ry: 0.05 },
      parkedReeferTruck: null,
      hazardLights: false,
      scaleSpots: [],
      roadSignBay: -1,
    });

    // Station props anchored inside each sequential brick arcade bay centered on the open arches!
    const crateProp = loadGLB('hero_auction_crate', { h: 0.68, x: 4.18, y: 0.14, z: 4.65, ry: -0.35, envMapIntensity: 1.05 });
    const apprenticeClutter = loadGLB('hero_market_clutter', { h: 0.86, x: 5.05, y: 0.14, z: 0.95, ry: -0.22, envMapIntensity: 0.96 });
    const apprenticeCart = loadGLB('hero_handtruck', { h: 1.28, x: 2.42, y: 0, z: 2.05, ry: 0.12, envMapIntensity: 0.95 });
    const sushiGLB = loadGLB('hero_sushi_counter', { h: 0.86, x: 4.52, y: 0.14, z: -3.95, ry: -1.32, envMapIntensity: 1.12 });
    const guideBookRack = loadGLB('hero_archive_rack', { h: 1.50, x: 5.05, y: 0.14, z: -7.55, ry: -1.48, envMapIntensity: 1.02 });
    scene.add(crateProp.group, apprenticeClutter.group, apprenticeCart.group, sushiGLB.group, guideBookRack.group);

    // 4 Real Field Interviewees centered inside each 3.2m clear archway, facing within ±15° of the tracking camera for clean natural lighting!
    const specs = [
      { x: 4.55, y: 0.14, z: 3.96, ry: -1.04, key: 'cast_auctioneer', accent: '#FF9233', label: '01 資深主糶手（彭瑞祺等）' },
      { x: 4.35, y: 0.14, z: 0.36, ry: -1.12, key: 'cast_apprentice', accent: '#38BDF8', label: '02 魚行中青代學徒' },
      { x: 4.58, y: 0.14, z: -3.44, ry: -0.94, key: 'cast_buyer', accent: '#FF9233', label: '03 日料主廚／老魚販' },
      { x: 4.38, y: 0.14, z: -7.18, ry: -0.98, key: 'cast_guide', accent: '#38BDF8', label: '04 海大專刊／雨都漫步' },
    ];
    const stationSpots = [];
    const castNodes = [];

    specs.forEach((sp) => {
      const stn = makeStandee(ctx, sp.key, { h: 1.74, x: sp.x, y: sp.y, z: sp.z, ry: sp.ry });
      scene.add(stn.group);
      castNodes.push({ group: stn.group, baseRy: sp.ry });

      // Nameplates mounted STREET-SIDE in front of the colonnade arch (x = 2.88, >0.6m clear in front of brick piers at x=3.52!)
      // Guarantees ZERO brick-pillar clipping at every single lateral tracking angle!
      const sl = makePaperSlate(sp.label, { w: 1.72, h: 0.28, border: sp.accent });
      sl.position.set(2.88, 2.22, sp.z);
      scene.add(sl);

      // Soft warm accent cone kept subtle (<= 0.085) & slightly behind subject so faces retain crisp natural lighting
      const spot = makeSoftSpot(W, { color: '#ffcf96', opacity: 0.05, r: 1.15, h: 3.2, pos: [sp.x + 0.15, 2.05, sp.z] });
      scene.add(spot.mesh);
      stationSpots.push({ spot, sl, x: sp.x, z: sp.z });
    });

    // Cross-verification light arcs lifted cleanly ABOVE the overhead nameplates (y = 2.48..2.85) so they NEVER cut across faces!
    const arcMats = [];
    for (let i = 0; i < 3; i++) {
      const a = specs[i], b = specs[i + 1];
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(2.92, 2.46, a.z),
        new THREE.Vector3(2.68, 2.86, (a.z + b.z) * 0.5),
        new THREE.Vector3(2.92, 2.46, b.z)
      );
      const m = new THREE.MeshBasicMaterial({ color: i === 1 ? '#FF9233' : '#38BDF8', transparent: true, opacity: 0.25 });
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.010, 8, false), m));
      arcMats.push(m);
    }

    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 70 });

    // Lateral Steadicam tracking walk down Xiao 1st Road aligned cleanly with open archways
    const camRig = rig(cam, [
      { p: [-0.65, 1.72, 6.15], t: [4.15, 1.26, 3.92], fov: 35 },
      { p: [-0.85, 1.76, 1.55], t: [4.20, 1.24, -1.55], fov: 37, ease: 3.2 },
      { p: [-0.75, 1.72, -4.45], t: [4.15, 1.26, -7.12], fov: 35, ease: 3.0 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.05; P.y += Math.cos(s.t * 0.17) * 0.02; },
    });

    const sh = shell(ctx, st, 'interviews', { scrimStrength: 0.44 });
    return {
      update(s) {
        W.tick(s, cam);
        street.update(s.t);
        if (dust.U) dust.U.uT.value = s.t;

        const b1 = s.k(1, 0.1, 1.1, E.io2);
        const b2 = s.k(2, 0.1, 1.1, E.io2);
        const w0 = clamp(1 - b1);
        const w12 = clamp(b1 * (1 - b2));
        const w3 = clamp(b2);
        const weights = [w0, w12, w12, w3];

        stationSpots.forEach((ps, idx) => {
          const w = weights[idx];
          ps.spot.u.uA.value = 0.03 + 0.055 * w;
          ps.sl.lookAt(cam.position.x, 2.22, cam.position.z);
          ps.sl.material.opacity = clamp(0.32 + 0.68 * w);
          castNodes[idx].group.rotation.y = castNodes[idx].baseRy + Math.sin(s.t * (1.3 + idx * 0.2) + idx) * 0.028 * (0.3 + 0.7 * w);
        });

        pbr.ptL.position.set(2.4, 2.8, 3.92 * w0 - 1.5 * w12 - 7.12 * w3);
        arcMats.forEach((m, idx) => {
          m.opacity = 0.18 + 0.30 * Math.sin(s.t * 2.2 + idx * 1.1) * 0.5 + 0.22 * (b1 + b2) * 0.5;
        });

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
