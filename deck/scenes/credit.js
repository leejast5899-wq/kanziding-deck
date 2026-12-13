// 04 credit — 孝一路 02:30 騎樓魚籃中央近距離慢推：毛巾蓋手無紙契約的信用重量 × 喊錯當場自賠 × 食魚轉型引路人
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, backdrop } from './lib/paper.js';
import { makeStandee, makeSoftSpot, makePulseRings, makeDust, makeRain } from './lib/kanziding.js';
import { buildXiaoFirstRoad1to1 } from './lib/kanziding_street.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('credit');

export const credit = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 33, near: 0.05, far: 260,
      look: { exposure: 1.04, bloom: 0.56, threshold: 0.88, knee: 0.55, contrast: 1.16, saturation: 1.07, vignette: 0.52, grain: 0.036 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffc980', keyDir: [0.22, 0.88, 0.42], keyI: 1.4,
      sky: '#0c1628', ground: '#040812', hemiI: 0.22,
      fog: '#040812', density: 0.026,
      lamp: '#ff962e', lampI: 3.6, lampR: 9.0, lampP: [2.2, 3.1, 0.1],
    });
    const lights = addPBRStageLights(scene, {
      ctx, envMode: 'noir', envI: 0.62,
      sky: '#182b48', ground: '#04070d', hemiI: 0.26,
      key: '#ffd294', keyI: 2.1, keyPos: [-1.8, 5.8, 3.8],
      rim: '#48b4e6', rimI: 1.45, rimPos: [-3.5, 3.0, -3.2],
      spot: '#ff9836', spotI: 5.4, spotPos: [2.3, 2.95, 0.25], spotDist: 10,
      shadowExtent: 9, shadowFar: 26,
    });
    scene.add(backdrop(W, { top: '#02040a', mid: '#040812', bottom: '#0a1426', horizon: 0.14 }));

    // Full 1:1 Xiao 1st Road enveloping the midnight auction circle
    const street = buildXiaoFirstRoad1to1(scene, ctx, W, {
      zStart: 12.0, bays: 8, daytime: false,
      leftSide: true, rightSide: true, endClosure: true, cables: true, lampsOn: true,
      parkedBlueTruck: { x: -2.08, z: -4.4, ry: 0.06 },
      parkedReeferTruck: { x: 2.02, z: -10.2, ry: Math.PI },
      hazardLights: true,
      scaleSpots: [-1.45],
      roadSignBay: -1,
    });

    // Subtle overhead warm halogen rim cone positioned slightly behind/above so it NEVER fogs the auctioneer's face
    const heroSpot = makeSoftSpot(W, { color: '#ff9d3b', opacity: 0.085, r: 1.55, h: 3.1, pos: [2.45, 2.15, -0.45] });
    scene.add(heroSpot.mesh);

    // Centerpiece: wet crushed-ice 現流仔 styrofoam box with draped red-and-white auction towel + clutter
    const crateGLB = loadGLB('hero_auction_crate', { h: 0.74, x: 2.25, y: 0, z: 0.20, ry: -0.24, envMapIntensity: 1.15 });
    const clutterSide = loadGLB('hero_market_clutter', { h: 0.88, x: 4.55, y: 0.14, z: -1.85, ry: -0.35, envMapIntensity: 0.95 });
    scene.add(crateGLB.group, clutterSide.group);

    // Intimate bidding circle right under the warm brick colonnade (oriented within ±50° best-lit camera angles)
    const auctioneer = makeStandee(ctx, 'cast_auctioneer', { h: 1.78, x: 3.35, y: 0.14, z: -0.15, ry: -0.68 });
    const buyer = makeStandee(ctx, 'cast_buyer', { h: 1.75, x: 1.10, y: 0, z: -0.05, ry: 0.56 });
    const apprentice = makeStandee(ctx, 'cast_apprentice', { h: 1.72, x: 3.52, y: 0.14, z: -1.55, ry: -0.52 });
    const guide = makeStandee(ctx, 'cast_guide', { h: 1.68, x: 0.35, y: 0, z: -2.25, ry: 0.32 });
    guide.group.visible = false;
    scene.add(auctioneer.group, buyer.group, apprentice.group, guide.group);

    // Subtle glowing "Unwritten Credit Arc" linking auctioneer hand and buyer across the draped towel
    const arcCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(1.55, 0.96, 0.32),
      new THREE.Vector3(2.25, 1.32, 0.14),
      new THREE.Vector3(3.05, 1.05, -0.04)
    );
    const arcMat = new THREE.MeshBasicMaterial({ color: '#FF9233', transparent: true, opacity: 0 });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 40, 0.012, 8, false), arcMat));

    const rings = makePulseRings(scene, { pos: [2.25, 0.02, 0.20], color: '#FF9233', count: 3, maxR: 2.0 });
    const rain = makeRain(scene, { count: 95, area: [10, 7, 15], color: '#cbe4f8', opacity: 0.12 });
    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#FF9233', count: 80 });

    // Slow intimate push-in from street mid-shot toward draped-towel finger bidding & eye-contact credit (generous headroom!)
    const camRig = rig(cam, [
      { p: [0.35, 1.72, 4.75], t: [2.25, 1.15, 0.05], fov: 35 },
      { p: [0.68, 1.66, 3.78], t: [2.25, 1.24, 0.08], fov: 34, ease: 4.5 },
      { p: [-0.25, 1.74, 3.45], t: [1.55, 1.26, -0.75], fov: 33, ease: 2.4 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.20) * 0.05; P.y += Math.cos(s.t * 0.16) * 0.02; },
    });

    const sh = shell(ctx, st, 'credit', { scrimStrength: 0.44 });
    return {
      update(s) {
        W.tick(s, cam);
        street.update(s.t);
        rain.update(s.t);
        if (dust.U) dust.U.uT.value = s.t;

        heroSpot.u.uA.value = 0.08 + 0.015 * Math.sin(s.t * 2.3);
        const b1 = s.k(1, 0.15, 1.1, E.out3);
        const b2 = s.k(2, 0.15, 1.1, E.out3);

        auctioneer.group.rotation.y = -0.68 + Math.sin(s.t * 2.2) * 0.04;
        buyer.group.rotation.y = 0.56 + Math.sin(s.t * 1.4 + 0.9) * 0.028;
        apprentice.group.rotation.y = -0.52 + Math.cos(s.t * 1.1) * 0.024;
        arcMat.opacity = clamp(b1 * (1 - b2 * 0.35)) * (0.76 + 0.24 * Math.sin(s.t * 3.5));
        rings.update(s.t, 0.32 + 0.68 * b1);

        lights.ptL.position.set(2.3 - b2 * 0.9, 2.9, 0.25 - b2 * 1.2);
        guide.group.visible = b2 > 0.02;
        guide.group.position.set(0.35 + 0.55 * b2, 0, -2.55 + 0.55 * b2);

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
