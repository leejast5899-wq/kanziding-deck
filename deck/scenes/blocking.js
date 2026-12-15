// 06 blocking — 建築藍圖俯視動線 × 抗噪聲波工程場（工程網格＋2.5m騎樓標尺＋動態行駛 Blender 搬魚拖板車＋A機45°視錐＋雙軌抗噪聲波）
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, paperMat, backdrop } from './lib/paper.js';
import {
  blueprintFloorTex, makeStandee, makeDioramaCard, makePaperSlate, makePulseRings, makeSightline, makeDust, signTex,
} from './lib/kanziding.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('blocking');

export const blocking = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 36, near: 0.05, far: 300,
      look: { exposure: 1.06, bloom: 0.65, threshold: 0.88, knee: 0.55, contrast: 1.15, saturation: 1.08, vignette: 0.45, grain: 0.032 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#9ed8ff', keyDir: [0.3, 0.85, 0.45], keyI: 1.9,
      sky: '#0c223c', ground: '#050d1a', hemiI: 0.42,
      fog: '#061120', density: 0.018,
      lamp: '#58c0e6', lampI: 2.6, lampR: 9.0, lampP: [0, 3.6, 0.5],
    });
    addPBRStageLights(scene, {
      ctx, envMode: 'blueprint', envI: 1.25,
      sky: '#38bdf8', ground: '#0a1628', hemiI: 1.25,
      key: '#e0f2fe', keyI: 3.4, keyPos: [3, 6, 4],
      rim: '#ffae42', rimI: 2.6, rimPos: [-4, 3.5, -2],
      spot: '#58c0e6', spotI: 3.8, spotPos: [0, 3.2, 0.5],
    });
    scene.add(backdrop(W, { top: '#030814', mid: '#08172b', bottom: '#0d223d', horizon: 0.16 }));

    // Architectural cyan blueprint floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 26), new THREE.MeshBasicMaterial({ map: blueprintFloorTex() }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);

    // 2.5m Arcade Structural Cutaway: Back fish-shop wall (x = +2.3) + 2 brick arcade pillars (x = -0.2)
    const wallM = paperMat(W, { color: '#1b3554', color2: '#12243b', solid: true, gold: 0.45 });
    const pillarM = paperMat(W, { color: '#8f3f30', color2: '#5c241b', solid: true, gold: 0.65 });
    const shopWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 9.6), wallM);
    shopWall.position.set(2.35, 1.6, -0.5); scene.add(shopWall);

    for (const pz of [-2.4, 1.4]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.48, 3.2, 0.48), pillarM);
      pil.position.set(-0.2, 1.6, pz); scene.add(pil);
    }

    // Glowing "2.5m 騎樓寬度" blueprint dimension bar + Red "卸貨車道禁區" lane markings on floor
    const dimTex = signTex((g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = '#58c0e6'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(16, h / 2); g.lineTo(w - 16, h / 2); g.stroke();
      g.beginPath(); g.moveTo(16, 12); g.lineTo(16, h - 12); g.moveTo(w - 16, 12); g.lineTo(w - 16, h - 12); g.stroke();
      g.fillStyle = '#081322'; g.fillRect(w * 0.28, 12, w * 0.44, h - 24);
      g.fillStyle = '#58c0e6'; g.font = '700 38px "NotoSansTC", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('騎樓寬 2.5m', w / 2, h / 2);
    }, 512, 96);
    const dimBar = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.46), new THREE.MeshBasicMaterial({ map: dimTex, transparent: true }));
    dimBar.rotation.x = -Math.PI / 2; dimBar.position.set(1.05, 0.02, 2.55); scene.add(dimBar);

    // Red caution zone for outer road unloading / hand-truck lane (x = -1.65)
    const dangerZone = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 9.6),
      new THREE.MeshBasicMaterial({ color: '#ff5247', transparent: true, opacity: 0.16, depthWrite: false })
    );
    dangerZone.rotation.x = -Math.PI / 2; dangerZone.position.set(-1.65, 0.015, -0.5); scene.add(dangerZone);

    // Animated Blender Industrial Fish Hand-Truck (.glb) rolling along the outer lane!
    const truckGLB = loadGLB('hero_handtruck', { h: 1.38, x: -1.65, y: 0, z: -3.5, ry: 0 });
    const arcadeClutter = loadGLB('hero_market_clutter', { h: 0.86, x: 1.78, y: 0, z: -2.25, ry: -0.4, envMapIntensity: 1.0 });
    scene.add(truckGLB.group, arcadeClutter.group);

    // Semi-circular buyer auction zone arc inside the arcade
    const buyerArc = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.05, 36, 1, Math.PI * 0.15, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({ color: '#ffae42', transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    buyerArc.rotation.x = -Math.PI / 2; buyerArc.position.set(1.25, 0.02, -0.55); scene.add(buyerArc);

    // Cast Positions: Auctioneer inside fish shop, A-cam DP aiming ZV-E1 dead-on at 45° corner, B-sound aiming boom mic from pillar!
    const auctioneer = makeStandee(ctx, 'cast_auctioneer', { h: 1.76, x: 1.35, y: 0, z: -0.55, ry: -0.85 });
    const dp = makeStandee(ctx, 'cast_dp', { h: 1.72, x: 1.85, y: 0, z: 1.35, ry: -2.85 });
    const snd = makeStandee(ctx, 'cast_sound', { h: 1.76, x: 0.25, y: 0, z: 1.35, ry: 2.62 });
    scene.add(auctioneer.group, dp.group, snd.group);

    // A-Cam 45° Floor-Projected Architectural Blueprint FOV Sector (flat on floor y=0.028 — zero slicing through characters!)
    const fovConeMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
    const fovCone = new THREE.Mesh(new THREE.CircleGeometry(2.05, 28, -Math.PI * 0.62, Math.PI * 0.28), fovConeMat);
    fovCone.rotation.x = -Math.PI / 2;
    fovCone.position.set(1.85, 0.028, 1.35);
    scene.add(fovCone);

    const sight = makeSightline({ color: '#38BDF8', radius: 0.009 });
    sight.set(new THREE.Vector3(1.82, 1.32, 1.02), new THREE.Vector3(1.38, 1.32, -0.35));
    scene.add(sight.group);

    // Dual-track acoustic rings: Track 1 Warm Orange (-6dB lavalier on auctioneer) + Track 2 Bright Blue (directional shotgun mic)
    const lavRings = makePulseRings(scene, { pos: [1.35, 0.025, -0.55], color: '#FF9233', count: 3, maxR: 1.35 });
    const boomRings = makePulseRings(scene, { pos: [0.25, 0.025, 1.35], color: '#38BDF8', count: 3, maxR: 1.65 });

    // Single tactical zone callout above the red unloading lane + real site reference card at corridor end
    const sl0 = makePaperSlate('紅區：拖板車卸貨動線・嚴禁架腳架', { w: 2.25, h: 0.34, border: '#ff5247' });
    sl0.position.set(-1.65, 2.02, 0.4); sl0.lookAt(-1.65, 2.02, 6.0); scene.add(sl0);

    const cardSite = makeDioramaCard(ctx, W, 'photo_06_blocking', {
      h: 1.26, title: '孝一路窄巷實景對照', sub: '三立新聞現場直擊｜單腳架貼柱一秒讓路', accent: '#38BDF8',
    });
    cardSite.group.position.set(1.05, 2.48, -3.15); cardSite.group.rotation.y = 0.0; scene.add(cardSite.group);

    const dust = makeDust(scene, { color: '#38BDF8', color2: '#FF9233', count: 75 });

    const camRig = rig(cam, [
      { p: [-1.5, 4.35, 5.8], t: [0.25, 0.85, 0.0], fov: 38 },
      { p: [0.35, 2.25, 4.45], t: [1.35, 1.25, 0.35], fov: 32, ease: 2.4 },
      { p: [-1.25, 2.15, 3.85], t: [0.85, 1.25, 0.35], fov: 33, ease: 2.0 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.20) * 0.09; P.y += Math.cos(s.t * 0.16) * 0.03; },
    });

    const sh = shell(ctx, st, 'blocking', { scrimStrength: 0.46 });
    return {
      update(s) {
        W.tick(s, cam);
        if (dust.U) dust.U.uT.value = s.t;

        const loopZ = -4.2 + ((s.t * 1.15) % 8.4);
        truckGLB.group.position.z = loopZ;

        // Subtle live tracking motion for auctioneer, DP camera, and sound boom
        auctioneer.group.rotation.y = -0.85 + Math.sin(s.t * 2.0) * 0.04;
        dp.group.rotation.y = -2.85 + Math.sin(s.t * 1.1) * 0.03;
        snd.group.rotation.y = 2.62 + Math.cos(s.t * 1.3) * 0.035;

        const b1 = s.k(1, 0.15, 0.95, E.out3);
        const b2 = s.k(2, 0.15, 0.95, E.out3);
        fovConeMat.opacity = 0.08 + 0.14 * b1;
        lavRings.update(s.t, 0.35 + 0.65 * b2);
        boomRings.update(s.t, 0.25 + 0.75 * b2);
        sl0.material.opacity = clamp(0.45 + 0.55 * (1 - b1));

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
