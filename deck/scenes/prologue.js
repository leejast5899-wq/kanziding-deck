// 01 prologue — 凌晨兩點孝一路：1:1 雙側三層街屋長街 × 濕黑反光柏油 × 48 公尺一鏡到底慢推運鏡
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { paperWorld, backdrop } from './lib/paper.js';
import { makeSoftSpot, makeStandee, makeRain, makePulseRings, makeDust } from './lib/kanziding.js';
import { buildXiaoFirstRoad1to1 } from './lib/kanziding_street.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('prologue');

export const prologue = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 38, near: 0.05, far: 260,
      look: { exposure: 1.02, bloom: 0.72, threshold: 0.84, knee: 0.55, contrast: 1.18, saturation: 1.08, vignette: 0.48, grain: 0.036 },
    });
    const { scene, cam } = st;
    // Deep 02:15 AM rainy Keelung night: low diffuse ambient so 2700K halogen lamps, shop interiors & neon signs sculpt the wet asphalt
    const W = paperWorld(scene, {
      key: '#ffc982', keyDir: [0.24, 0.82, 0.42], keyI: 1.35,
      sky: '#0c182c', ground: '#040812', hemiI: 0.24,
      fog: '#040812', density: 0.024,
      lamp: '#ff962e', lampI: 3.4, lampR: 13.0, lampP: [2.6, 3.2, 0.3],
    });
    const pbr = addPBRStageLights(scene, {
      ctx, envMode: 'night', envI: 0.68,
      sky: '#1b3152', ground: '#050810', hemiI: 0.28,
      key: '#ffd194', keyI: 2.1, keyPos: [-2.8, 7.2, 6.2],
      rim: '#38bdf8', rimI: 1.45, rimPos: [-4.6, 4.2, -7.0],
      spot: '#ff9233', spotI: 5.4, spotPos: [2.65, 3.05, 0.35], spotDist: 14,
      shadowExtent: 12, shadowFar: 32,
    });
    scene.add(pbr.keyL.target);
    scene.add(backdrop(W, { top: '#02050b', mid: '#040812', bottom: '#0a1426', horizon: 0.14, stars: 0.18 }));

    // 1:1 Keelung Xiao 1st Road two-sided 3-story shophouse canyon
    // Clear center corridor! Blue flatbed truck parked cleanly on left curb; white reefer tucked deep down the street
    const street = buildXiaoFirstRoad1to1(scene, ctx, W, {
      zStart: 19.0, bays: 12, daytime: false,
      leftSide: true, rightSide: true, endClosure: true, cables: true, lampsOn: true,
      parkedBlueTruck: { x: -2.18, z: 6.2, ry: 0.03 },
      parkedReeferTruck: { x: 2.08, z: -13.2, ry: Math.PI - 0.02 },
      hazardLights: true,
      scaleSpots: [-1.15, -7.45],
      roadSignBay: 1, // Single green "孝一路" street sign on right corner entrance pillar (z = 15.2)
    });

    // Handtruck rolling smoothly along left unloading shoulder (never blocking center road axis!)
    const rollingCart = loadGLB('hero_handtruck', { h: 1.32, x: -1.88, y: 0, z: -2.8, ry: Math.PI - 0.04, envMapIntensity: 0.95 });
    scene.add(rollingCart.group);

    // Continuous rows of crushed-ice silver fish baskets & market crates lining BOTH left & right arcade mouths
    const stallProps = [
      // Right arcade mouth row (near -> far)
      loadGLB('hero_market_clutter', { h: 0.88, x: 4.38, y: 0.14, z: 12.6, ry: -0.24, envMapIntensity: 0.92 }),
      loadGLB('hero_auction_crate', { h: 0.70, x: 3.12, y: 0, z: 9.8, ry: -0.18, envMapIntensity: 1.05 }),
      loadGLB('hero_market_clutter', { h: 0.90, x: 4.48, y: 0.14, z: 6.4, ry: -0.32, envMapIntensity: 0.92 }),
      loadGLB('hero_market_clutter', { h: 0.88, x: 4.55, y: 0.14, z: -3.8, ry: -0.20, envMapIntensity: 0.92 }),
      loadGLB('hero_auction_crate', { h: 0.68, x: 3.02, y: 0, z: -6.8, ry: -0.28, envMapIntensity: 1.02 }),
      // Left arcade mouth row (near -> far)
      loadGLB('hero_market_clutter', { h: 0.88, x: -4.35, y: 0.14, z: 11.4, ry: 0.42, envMapIntensity: 0.92 }),
      loadGLB('hero_auction_crate', { h: 0.70, x: -3.08, y: 0, z: 1.8, ry: 0.25, envMapIntensity: 1.05 }),
      loadGLB('hero_market_clutter', { h: 0.88, x: -4.42, y: 0.14, z: -2.4, ry: 0.48, envMapIntensity: 0.92 }),
      loadGLB('hero_market_clutter', { h: 0.86, x: -4.38, y: 0.14, z: -8.6, ry: 0.30, envMapIntensity: 0.90 }),
    ];
    stallProps.forEach((p) => scene.add(p.group));

    // Hero Yilong Fish House Auction Circle (right colonnade bay z = 0.2)
    const heroCrate = loadGLB('hero_auction_crate', { h: 0.74, x: 2.68, y: 0, z: 0.35, ry: -0.28, envMapIntensity: 1.15 });
    scene.add(heroCrate.group);
    // Subtle overhead halogen cone positioned slightly behind/above so it rims without fogging the auctioneer's face
    const auctionSpot = makeSoftSpot(W, { color: '#ff9d3b', opacity: 0.085, r: 1.75, h: 3.3, pos: [2.85, 2.05, -0.15] });
    scene.add(auctionSpot.mesh);

    // 3D Cast stationed along the corridor & hero auction circle (all oriented within ±50° best-lit angles)
    const auctioneer = makeStandee(ctx, 'cast_auctioneer', { h: 1.78, x: 3.76, y: 0.14, z: 0.10, ry: -0.78 });
    const buyer = makeStandee(ctx, 'cast_buyer', { h: 1.75, x: 1.56, y: 0, z: 0.18, ry: 0.28 });
    const apprentice = makeStandee(ctx, 'cast_apprentice', { h: 1.72, x: 4.10, y: 0.14, z: -3.15, ry: -0.62 });
    const buyerNearL = makeStandee(ctx, 'cast_buyer', { h: 1.73, x: -3.55, y: 0.14, z: 9.6, ry: 0.52 });
    const buyerFar = makeStandee(ctx, 'cast_guide', { h: 1.70, x: -3.52, y: 0.14, z: -2.45, ry: 0.48 });
    const dp = makeStandee(ctx, 'cast_dp', { h: 1.72, x: 3.58, y: 0.14, z: -1.62, ry: -0.52 });
    const snd = makeStandee(ctx, 'cast_sound', { h: 1.75, x: 2.34, y: 0, z: -1.78, ry: -0.26 });
    scene.add(auctioneer.group, buyer.group, apprentice.group, buyerNearL.group, buyerFar.group, dp.group, snd.group);

    const voiceRings = makePulseRings(scene, { pos: [3.76, 0.16, 0.10], color: '#FF9233', count: 3, maxR: 2.0 });
    const rain = makeRain(scene, { count: 160, area: [10, 8.0, 28], color: '#cbe4f8', opacity: 0.12 });
    const dust = makeDust(scene, { color: '#ffe6c4', color2: '#8fd4f8', count: 110 });

    // Continuous 26.5s single-take slow cinematic dolly curve down the 48m wet black street (ZERO jumps between beats!)
    const posCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 2.15, 17.50),   // Beat 0 start: wide long-street opening over wet black asphalt
      new THREE.Vector3(-0.08, 1.98, 12.20),  // Beat 0 mid: gliding past "孝一路" corner sign & glowing stalls
      new THREE.Vector3(-0.22, 1.78, 7.60),   // Beat 0->1 seam: passing blinking blue truck on left
      new THREE.Vector3(-0.56, 1.58, 3.75),   // Beat 1 hero: curving smoothly into Yilong Fish House auction circle
      new THREE.Vector3(-1.38, 1.66, 2.75),   // Beat 2 end: graceful arc revealing pillar-tucked DP + Sound 2-person crew
    ], false, 'centripetal', 0.5);

    const lookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.10, 1.72, -14.0),   // Deep corridor vanishing point
      new THREE.Vector3(0.35, 1.54, -7.5),    // Passing stalls & hanging lamps
      new THREE.Vector3(1.15, 1.38, -2.0),    // Gently leading eye toward Yilong Fish House
      new THREE.Vector3(2.42, 1.18, 0.22),    // Focused on veteran auctioneer & crushed-ice silver fish crate
      new THREE.Vector3(2.68, 1.24, -0.48),   // Framing auction circle + 李丞凱 & 孔祥暐 by brick pillar
    ], false, 'centripetal', 0.5);

    const P = new THREE.Vector3(), T = new THREE.Vector3();
    const sh = shell(ctx, st, 'prologue', { scrimStrength: 0.42 });

    return {
      update(s) {
        W.tick(s, cam);
        street.update(s.t);
        rain.update(s.t);
        rain.mesh.position.z = cam.position.z - 8.0;
        if (dust.U) dust.U.uT.value = s.t;

        // Beat 0 Sound-First Dramatic Awakening: colonnade lamps power up down the wet black alley
        const awake = s.k(0, 0.20, 2.0, E.out3);
        pbr.ptL.intensity = 1.0 + 4.4 * awake;
        pbr.keyL.intensity = 0.7 + 1.4 * awake;
        street.lampCones.forEach((lp, idx) => {
          const on = s.k(0, 0.18 + idx * 0.12, 0.95 + idx * 0.12, E.out3);
          lp.cone.u.uA.value = on * (lp.baseOp + 0.012 * Math.sin(s.t * 2.2 + lp.phase));
        });

        // Handtruck gliding along far-left unloading lane clear of sightlines
        rollingCart.group.position.z = -1.8 - ((s.t * 0.52) % 10.5);

        // Subtle living micro-motion on 3D cast
        const b1 = s.k(1, 0.2, 1.5, E.out2);
        auctioneer.group.rotation.y = -0.78 + Math.sin(s.t * 2.1) * 0.045 * (0.4 + 0.6 * b1);
        buyer.group.rotation.y = 0.28 + Math.sin(s.t * 1.4 + 0.8) * 0.028;
        dp.group.rotation.y = -0.52 + Math.sin(s.t * 1.1) * 0.022;
        snd.group.rotation.y = -0.26 + Math.cos(s.t * 1.3) * 0.025;
        voiceRings.update(s.t, 0.28 + 0.72 * b1);

        // Seamless 26.5s single-take push-in progress across Beats 0 (7s), 1 (13s), 2 (6.5s)
        const d0 = s.k(0, 0.0, 7.0, E.lin);
        const d1 = s.k(1, 0.0, 10.5, E.io2);
        const d2 = s.k(2, 0.0, 5.8, E.io2);
        const u = clamp((d0 * 7.0 + d1 * 13.0 + d2 * 6.5) / 26.5, 0, 1);

        posCurve.getPoint(u, P);
        lookCurve.getPoint(u, T);
        // Gentle handheld Steadicam breathing
        P.x += Math.sin(s.t * 0.24) * 0.045;
        P.y += Math.cos(s.t * 0.19) * 0.018;
        cam.position.copy(P);
        cam.lookAt(T);

        const newFov = 38.0 - 4.5 * d1 + 1.0 * d2;
        if (Math.abs(cam.fov - newFov) > 0.02) {
          cam.fov = newFov;
          cam.updateProjectionMatrix();
        }
        // Keep shadow frustum anchored near current camera focus
        pbr.keyL.target.position.set(0, 0, Math.max(-3, P.z - 6.5));
        pbr.keyL.position.set(-2.8, 7.2, Math.max(-3, P.z - 6.5) + 5.5);

        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
