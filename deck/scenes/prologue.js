// 01 prologue — 凌晨兩點基隆孝一路：Blender 真 3D 紅磚拱門騎樓 × IBL 濕地倒影 × 雕塑魚箱 × 深夜雨幕 × 喊價聲波
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, backdrop } from './lib/paper.js';
import {
  wetStreetMat, buildHarborBackdrop, buildFishCrates, makeSoftSpot,
  makeStandee, makeDioramaCard, makePaperSlate, makeRain, makePulseRings, makeDust,
} from './lib/kanziding.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('prologue');

export const prologue = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 36, near: 0.05, far: 300,
      look: { exposure: 1.06, bloom: 0.68, threshold: 0.86, knee: 0.55, contrast: 1.15, saturation: 1.07, vignette: 0.48, grain: 0.038 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffcf8c', keyDir: [0.38, 0.74, 0.48], keyI: 2.0,
      sky: '#182840', ground: '#0a0f18', hemiI: 0.34,
      fog: '#0a111d', density: 0.019,
      lamp: '#ffae42', lampI: 3.1, lampR: 9.5, lampP: [1.3, 3.1, 0.3],
    });
    const pbr = addPBRStageLights(scene, {
      ctx, envMode: 'night', envI: 1.05,
      sky: '#365885', ground: '#101828', hemiI: 1.05,
      key: '#FFD8A6', keyI: 2.6, keyPos: [-2.8, 5.8, 4.8],
      rim: '#38BDF8', rimI: 1.9, rimPos: [-4.5, 3.8, -3.0],
      spot: '#FF9233', spotI: 3.6, spotPos: [-0.2, 2.9, 1.8], spotDist: 11,
    });
    scene.add(backdrop(W, { top: '#050B18', mid: '#0B162C', bottom: '#172947', horizon: 0.16, stars: 0.32 }));

    // Real PBR reflective wet Keelung asphalt puddles catching HDRI halogen glow!
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(38, 28), wetStreetMat(false));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    // Distant Harbor Backdrop on Left + 3 Sculpted Blender Red-Brick Archway Bays cleanly framing Xiao 1st Road
    const harbor = buildHarborBackdrop(scene, W, { xOffset: -4.6, zOffset: -6.8 });
    const lampCones = [];
    for (let i = 0; i < 3; i++) {
      const bz = 1.6 - i * 3.55;
      const bay = loadGLB('hero_arcade_bay', { h: 4.35, x: 2.85, y: 0, z: bz, ry: 0, envMapIntensity: 0.95 });
      scene.add(bay.group);
      const cone = makeSoftSpot(W, { color: '#FF9233', opacity: 0.0, r: 1.50, h: 3.2, pos: [2.25, 1.5, bz] });
      scene.add(cone.mesh);
      lampCones.push({ cone, phase: i * 1.25 });
    }

    // Centerpiece Blender Sculpted Fish Crate with Grounded Draped Towel + Authentic Street Crate Clusters
    const heroCrate = loadGLB('hero_auction_crate', { h: 0.72, x: -0.18, y: 0, z: 0.92, ry: 0.28, envMapIntensity: 1.1 });
    scene.add(heroCrate.group);
    const clutterA = loadGLB('hero_market_clutter', { h: 0.92, x: 1.68, y: 0, z: -0.95, ry: -0.35, envMapIntensity: 1.05 });
    const clutterB = loadGLB('hero_market_clutter', { h: 0.88, x: 1.85, y: 0, z: -4.25, ry: 0.42, envMapIntensity: 1.05 });
    scene.add(clutterA.group, clutterB.group);
    buildFishCrates(scene, W, [[-1.25, 0, -0.75, 0.35], [0.85, 0, -1.75, -0.15]]);

    // Plan A 1:35 Architectural Maquette Cast cleanly spaced in front of the arcade
    const auctioneer = makeStandee(ctx, 'cast_auctioneer', { h: 1.78, x: 0.48, y: 0, z: 0.18, ry: -0.42 });
    const buyer = makeStandee(ctx, 'cast_buyer', { h: 1.75, x: -1.25, y: 0, z: 0.95, ry: 0.85 });
    const dp = makeStandee(ctx, 'cast_dp', { h: 1.72, x: -2.45, y: 0, z: 1.85, ry: 0.78 });
    const snd = makeStandee(ctx, 'cast_sound', { h: 1.76, x: -3.15, y: 0, z: 1.35, ry: 0.65 });
    scene.add(auctioneer.group, buyer.group, dp.group, snd.group);

    // Floating editorial diorama card over harbor mist (visual subtraction: removed redundant floating text slates!)
    const cardOverview = makeDioramaCard(ctx, W, 'card_market_overview', {
      h: 1.65, title: '孝一路 02:15 深夜現場', sub: '北台灣最大生鮮魚貨批發集散地', accent: '#FF9233',
    });
    cardOverview.group.position.set(-2.75, 2.25, -2.45);
    cardOverview.group.rotation.y = 0.34;
    scene.add(cardOverview.group);

    const rain = makeRain(scene, { count: 115, area: [11, 6.2, 11], opacity: 0.20 });
    const voiceRings = makePulseRings(scene, { pos: [0.48, 0.03, 0.18], color: '#FF9233', count: 3, maxR: 2.2 });
    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 80 });

    const camRig = rig(cam, [
      { p: [-2.2, 2.05, 6.2], t: [-0.3, 1.45, -1.1], fov: 37 },
      { p: [-0.45, 1.58, 3.45], t: [0.22, 1.18, 0.35], fov: 32, ease: 2.4 },
      { p: [-3.4, 1.78, 4.65], t: [-1.45, 1.35, 0.65], fov: 34, ease: 2.0 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.24) * 0.10; P.y += Math.cos(s.t * 0.19) * 0.03; },
    });

    const sh = shell(ctx, st, 'prologue', { scrimStrength: 0.48 });
    return {
      update(s) {
        W.tick(s, cam);
        rain.update(s.t);
        if (dust.U) dust.U.uT.value = s.t;
        harbor.boat.position.y = 0.15 + Math.sin(s.t * 1.1) * 0.06;
        harbor.boat.rotation.z = Math.sin(s.t * 0.9) * 0.025;

        // Beat 0 Sound-First Dramatic Awakening: halogen lights & street glow ramp up sequentially!
        const awake = s.k(0, 0.25, 1.75, E.out3);
        pbr.ptL.intensity = 0.4 + 2.8 * awake;
        pbr.keyL.intensity = 0.7 + 1.3 * awake;
        lampCones.forEach((lp, idx) => {
          const on = s.k(0, 0.35 + idx * 0.40, 1.05 + idx * 0.40, E.out3);
          lp.cone.u.uA.value = on * (0.14 + 0.022 * Math.sin(s.t * 2.2 + lp.phase));
        });

        // Subtle living micro-animation on maquettes
        const b1 = s.k(1, 0.2, 1.2, E.out2);
        auctioneer.group.rotation.y = -0.42 + Math.sin(s.t * 2.1) * 0.045 * (0.4 + 0.6 * b1);
        buyer.group.rotation.y = 0.85 + Math.sin(s.t * 1.3 + 1.1) * 0.025;
        voiceRings.update(s.t, 0.30 + 0.70 * b1);

        const b2 = s.k(2, 0.1, 1.1, E.out3);
        dp.group.position.z = 2.65 - 0.8 * b2;
        snd.group.position.z = 2.15 - 0.8 * b2;
        dp.group.rotation.y = 0.78 + Math.sin(s.t * 1.4) * 0.03;
        snd.group.rotation.y = 0.65 + Math.cos(s.t * 1.2) * 0.03;

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
