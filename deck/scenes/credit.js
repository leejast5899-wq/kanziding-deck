// 04 credit — 黑金高反差單燈拍賣舞台（全黑劇場＋單道聚光＋Blender 雕塑碎冰魚箱＆紅白毛巾＋金色無紙契約光弧）
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, backdrop } from './lib/paper.js';
import {
  makeStandee, makeDioramaCard, makePaperSlate, makeSoftSpot, makePulseRings, makeDust,
} from './lib/kanziding.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('credit');

export const credit = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 33, near: 0.05, far: 300,
      look: { exposure: 0.96, bloom: 0.46, threshold: 0.92, knee: 0.55, contrast: 1.18, saturation: 1.06, vignette: 0.62, grain: 0.036 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffd18a', keyDir: [0.1, 0.96, 0.25], keyI: 1.7,
      sky: '#0c1018', ground: '#040508', hemiI: 0.20,
      fog: '#040508', density: 0.032,
      lamp: '#ffae42', lampI: 2.6, lampR: 6.5, lampP: [0, 3.2, 0],
    });
    const lights = addPBRStageLights(scene, {
      ctx, envMode: 'noir', envI: 0.65,
      sky: '#223048', ground: '#080604', hemiI: 0.55,
      key: '#ffd89e', keyI: 1.9, keyPos: [1.5, 5.5, 2.5],
      rim: '#58c0e6', rimI: 1.5, rimPos: [-3.2, 2.8, -2.5],
      spot: '#ffae42', spotI: 2.4, spotPos: [0, 3.2, 0.2], spotDist: 9,
    });
    scene.add(backdrop(W, { top: '#020306', mid: '#06080f', bottom: '#0e0a08', horizon: 0.12 }));

    // Obsidian black theater stage floor with concentric gold auction rings
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 64),
      new THREE.MeshStandardMaterial({ color: '#07090f', roughness: 0.28, metalness: 0.55 })
    );
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    for (const [r0, r1, col, op] of [
      [1.35, 1.39, '#ffae42', 0.82],
      [2.55, 2.58, '#e8c98a', 0.35],
      [3.95, 3.97, '#58c0e6', 0.22],
    ]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r0, r1, 72),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.008; scene.add(ring);
    }

    // Single dramatic overhead halogen pendant & volumetric light cone
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.4, 8), new THREE.MeshBasicMaterial({ color: '#1b1d22' }));
    cord.position.set(0, 4.4, 0); scene.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.26, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#26201c', roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide }));
    shade.position.set(0, 3.2, 0); scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3c4' }));
    bulb.position.set(0, 3.12, 0); scene.add(bulb);
    const heroSpot = makeSoftSpot(W, { color: '#ffae42', opacity: 0.22, r: 2.1, h: 3.4, pos: [0, 1.62, 0] });
    scene.add(heroSpot.mesh);

    // Centerpiece: Polished Blender fish crate with physically grounded draped towel (zero floating!)
    const crateGLB = loadGLB('hero_auction_crate', { h: 0.72, x: 0, y: 0, z: 0.05, ry: 0.22, envMapIntensity: 0.95 });
    const clutterSide = loadGLB('hero_market_clutter', { h: 0.84, x: -2.75, y: 0, z: -1.45, ry: 0.55, envMapIntensity: 0.85 });
    scene.add(crateGLB.group, clutterSide.group);

    // Plan A 1:35 Architectural Maquettes facing across the fish crate (cleanly framed inside 16:9!)
    const auctioneer = makeStandee(ctx, 'cast_auctioneer', { h: 1.76, x: 1.18, y: 0, z: 0.16, ry: -0.78 });
    const buyer = makeStandee(ctx, 'cast_buyer', { h: 1.74, x: -1.18, y: 0, z: 0.16, ry: 0.78 });
    const guide = makeStandee(ctx, 'cast_guide', { h: 1.68, x: 3.45, y: 0, z: -1.65, ry: -0.52 });
    guide.group.visible = false;
    scene.add(auctioneer.group, buyer.group, guide.group);

    // Subtle low golden "Unwritten Credit Arc" curving right above the fish crate (never slashes across background poster!)
    const arcCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.92, 0.92, 0.12),
      new THREE.Vector3(0, 1.24, 0.12),
      new THREE.Vector3(0.92, 0.92, 0.12)
    );
    const arcMat = new THREE.MeshBasicMaterial({ color: '#FF9233', transparent: true, opacity: 0 });
    const creditArc = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 40, 0.011, 8, false), arcMat);
    scene.add(creditArc);

    // Glowing hero close-up diorama card lifted cleanly behind the stage (visual subtraction: removed cluttered floating sl0/sl1/sl2!)
    const cardBid = makeDioramaCard(ctx, W, 'card_towel_bid', {
      h: 1.62, title: '毛巾蓋手・無紙契約的信用重量', sub: '三秒看魚鰓定價，喊錯價當場自賠', accent: '#FF9233',
    });
    cardBid.group.position.set(0, 2.28, -2.95); scene.add(cardBid.group);

    const rings = makePulseRings(scene, { pos: [0, 0.015, 0.05], color: '#FF9233', count: 3, maxR: 2.3 });
    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#FF9233', count: 85 });

    const camRig = rig(cam, [
      { p: [0.0, 1.68, 4.95], t: [0.0, 1.12, -0.15], fov: 35 },
      { p: [-0.35, 1.62, 4.05], t: [0.0, 1.15, -0.15], fov: 33, ease: 2.4 },
      { p: [1.15, 1.82, 4.45], t: [1.35, 1.32, -1.0], fov: 34, ease: 2.2 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.20) * 0.10; P.y += Math.cos(s.t * 0.16) * 0.03; },
    });

    const sh = shell(ctx, st, 'credit', { scrimStrength: 0.44 });
    return {
      update(s) {
        W.tick(s, cam);
        if (dust.U) dust.U.uT.value = s.t;

        crateGLB.group.rotation.y = 0.22 + Math.sin(s.t * 0.36) * 0.20;
        heroSpot.u.uA.value = 0.20 + 0.03 * Math.sin(s.t * 2.3);

        // Living bidding interplay between auctioneer and buyer
        const b1 = s.k(1, 0.15, 1.0, E.out3);
        const b2 = s.k(2, 0.15, 1.0, E.out3);
        auctioneer.group.rotation.y = -0.78 + Math.sin(s.t * 2.2) * 0.045;
        buyer.group.rotation.y = 0.78 + Math.sin(s.t * 1.4 + 0.9) * 0.03;
        arcMat.opacity = clamp(b1 * (1 - b2 * 0.5)) * (0.75 + 0.25 * Math.sin(s.t * 3.5));
        rings.update(s.t, 0.35 + 0.65 * b1);

        // Warm-to-hopeful golden rim shift on beat 2 when guide steps cleanly into focus
        lights.ptL.position.x = b2 * 2.1;
        guide.group.visible = b2 > 0.02;
        guide.group.position.x = 3.45 - 0.85 * b2;
        guide.group.position.z = -2.15 + 0.65 * b2;

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
