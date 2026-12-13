// 06 blocking — 真實一比一孝一路 2.5m 騎樓與發財車卸貨車道實戰站位：A機貼柱 45° × B音挑桿安全哨 × 雙軌 -6dB 抗噪聲波
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, backdrop } from './lib/paper.js';
import {
  makeStandee, makePaperSlate, makePulseRings, makeSightline, makeDust, signTex, makeRain,
} from './lib/kanziding.js';
import { buildXiaoFirstRoad1to1 } from './lib/kanziding_street.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('blocking');

export const blocking = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 38, near: 0.05, far: 260,
      look: { exposure: 1.03, bloom: 0.62, threshold: 0.86, knee: 0.55, contrast: 1.16, saturation: 1.07, vignette: 0.45, grain: 0.032 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#9ed8ff', keyDir: [0.3, 0.85, 0.45], keyI: 1.35,
      sky: '#0c182c', ground: '#040812', hemiI: 0.24,
      fog: '#040812', density: 0.023,
      lamp: '#ff9836', lampI: 3.2, lampR: 11.0, lampP: [4.2, 3.2, -0.2],
    });
    addPBRStageLights(scene, {
      ctx, envMode: 'night', envI: 0.68,
      sky: '#1d3658', ground: '#050810', hemiI: 0.28,
      key: '#d8edff', keyI: 2.1, keyPos: [-3.2, 6.5, 5.0],
      rim: '#ff9836', rimI: 1.9, rimPos: [4.5, 3.8, -2.5],
      spot: '#ffcb8c', spotI: 5.0, spotPos: [3.6, 2.9, 0.5], spotDist: 12,
      shadowExtent: 10, shadowFar: 28,
    });
    scene.add(backdrop(W, { top: '#02050b', mid: '#040812', bottom: '#0a1526', horizon: 0.14 }));

    // Full 1:1 Xiao 1st Road showing genuine 2.5m brick colonnade vs outer road unloading lane
    // No hanging scale above auctioneer's head (moved far away / removed from active bay)
    const street = buildXiaoFirstRoad1to1(scene, ctx, W, {
      zStart: 12.0, bays: 8, daytime: false,
      leftSide: true, rightSide: true, endClosure: true, cables: true, lampsOn: true,
      parkedBlueTruck: { x: -2.08, z: 2.2, ry: 0.04 },
      parkedReeferTruck: { x: 2.04, z: -8.6, ry: Math.PI },
      hazardLights: true,
      scaleSpots: [-4.2],
      roadSignBay: -1,
    });

    // Tactical Floor Overlays projected onto the real wet terrazzo & outer road edge
    // 1. Red unloading hazard lane right outside right street curb (x = +2.08)
    const dangerZone = new THREE.Mesh(
      new THREE.PlaneGeometry(1.70, 14.0),
      new THREE.MeshBasicMaterial({ color: '#ff4b40', transparent: true, opacity: 0.24, depthWrite: false })
    );
    dangerZone.rotation.x = -Math.PI / 2; dangerZone.position.set(2.08, 0.020, -0.4); scene.add(dangerZone);

    // 2. "騎樓寬 2.5m" callout strip placed cleanly inside the open archway center (z = +0.55, >1.4m clear of brick piers at +2.26 / -1.54!)
    const dimTex = signTex((g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = '#58c0e6'; g.lineWidth = 7;
      g.beginPath(); g.moveTo(16, h / 2); g.lineTo(w - 16, h / 2); g.stroke();
      g.beginPath(); g.moveTo(16, 12); g.lineTo(16, h - 12); g.moveTo(w - 16, 12); g.lineTo(w - 16, h - 12); g.stroke();
      g.fillStyle = 'rgba(6, 15, 28, 0.94)'; g.fillRect(w * 0.22, 8, w * 0.56, h - 16);
      g.fillStyle = '#7dd3fc'; g.font = '700 38px "NotoSansTC", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('騎樓寬 2.5m', w / 2, h / 2);
    }, 512, 96);
    const dimBar = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.40), new THREE.MeshBasicMaterial({ map: dimTex, transparent: true, depthWrite: false }));
    dimBar.rotation.x = -Math.PI / 2; dimBar.position.set(4.92, 0.160, 1.46); scene.add(dimBar);

    // 3. Semi-circular buyer auction zone arc inside right colonnade around crate
    const buyerArc = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 0.98, 36, 1, Math.PI * 0.15, Math.PI * 1.05),
      new THREE.MeshBasicMaterial({ color: '#ffae42', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    buyerArc.rotation.x = -Math.PI / 2; buyerArc.position.set(4.55, 0.156, -0.42); scene.add(buyerArc);

    // Rolling Blender handtruck continuously threading the outer red unloading lane (x = 2.08)
    const truckGLB = loadGLB('hero_handtruck', { h: 1.34, x: 2.08, y: 0, z: -4.2, ry: 0, envMapIntensity: 0.95 });
    const crateSpot = loadGLB('hero_auction_crate', { h: 0.68, x: 4.35, y: 0.14, z: -0.45, ry: -0.32, envMapIntensity: 1.05 });
    const arcadeClutter = loadGLB('hero_market_clutter', { h: 0.86, x: 5.12, y: 0.14, z: -2.85, ry: -0.25, envMapIntensity: 0.92 });
    scene.add(truckGLB.group, crateSpot.group, arcadeClutter.group);

    // Real Colonnade Tactical Cast Positions — clearly separated left-to-right across ALL 3 beats (ZERO double-head overlap!):
    // Left-Center: 老糶手 (inside open bay z=-0.82) | Center: 李丞凱 A機貼內柱 45° (z=+0.58) | Right-Outer: 孔祥暐 B音外柱安全哨 (x=2.85, z=+1.88)
    const auctioneer = makeStandee(ctx, 'cast_auctioneer', { h: 1.76, x: 4.95, y: 0.14, z: -0.82, ry: -0.86 });
    const dp = makeStandee(ctx, 'cast_dp', { h: 1.72, x: 4.55, y: 0.14, z: 0.58, ry: -1.18 });
    const snd = makeStandee(ctx, 'cast_sound', { h: 1.75, x: 2.85, y: 0, z: 1.88, ry: -0.92 });
    scene.add(auctioneer.group, dp.group, snd.group);

    // A-Cam 45° Floor-Projected FOV Sector across terrazzo sidewalk pointing from 李丞凱 toward 老糶手
    const fovConeMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false });
    const fovCone = new THREE.Mesh(new THREE.CircleGeometry(1.95, 28, Math.PI * 0.28, Math.PI * 0.26), fovConeMat);
    fovCone.rotation.x = -Math.PI / 2;
    fovCone.position.set(4.55, 0.158, 0.58);
    scene.add(fovCone);

    const sight = makeSightline({ color: '#38BDF8', radius: 0.009 });
    sight.set(new THREE.Vector3(4.58, 1.44, 0.42), new THREE.Vector3(4.92, 1.42, -0.74));
    scene.add(sight.group);

    // Dual-track acoustic rings: Track 1 Amber (-6dB lavalier on auctioneer) + Track 2 Cyan (directional shotgun boom on B-sound)
    const lavRings = makePulseRings(scene, { pos: [4.95, 0.16, -0.82], color: '#FF9233', count: 3, maxR: 1.30 });
    const boomRings = makePulseRings(scene, { pos: [2.85, 0.02, 1.88], color: '#38BDF8', count: 3, maxR: 1.55 });

    // Red unloading lane warning slate shifted further down-lane (z = -1.35) so Beat 0 crane view keeps it cleanly inside frame, far from bottom bar!
    const sl0 = makePaperSlate('紅區：拖板車卸貨動線・嚴禁架腳架', { w: 2.35, h: 0.34, border: '#ff5247' });
    sl0.rotation.x = -Math.PI / 2;
    sl0.position.set(2.08, 0.032, -1.35);
    scene.add(sl0);

    const rain = makeRain(scene, { count: 105, area: [10, 7, 16], color: '#cbe4f8', opacity: 0.12 });
    const dust = makeDust(scene, { color: '#38BDF8', color2: '#FF9233', count: 70 });

    // Beat 0: Crane overview showing BOTH unobstructed "騎樓寬 2.5m" & "紅區" well above bottom letterbox
    // Beat 1 & Beat 2: Side-angle corridor views separating 老糶手 (left), 李丞凱 (center), 孔祥暐 (right) by >10° each!
    const camRig = rig(cam, [
      { p: [-1.15, 4.95, 4.15], t: [3.25, 0.75, -0.35], fov: 40 },
      { p: [-0.85, 2.28, 2.65], t: [4.15, 1.12, 0.25], fov: 38, ease: 2.6 },
      { p: [-1.05, 2.02, 1.55], t: [4.05, 1.15, 0.30], fov: 38, ease: 2.2 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.20) * 0.045; P.y += Math.cos(s.t * 0.16) * 0.02; },
    });

    const sh = shell(ctx, st, 'blocking', { scrimStrength: 0.44 });
    return {
      update(s) {
        W.tick(s, cam);
        street.update(s.t);
        rain.update(s.t);
        if (dust.U) dust.U.uT.value = s.t;

        truckGLB.group.position.z = -5.6 + ((s.t * 1.10) % 9.8);
        auctioneer.group.rotation.y = -0.86 + Math.sin(s.t * 2.0) * 0.038;
        dp.group.rotation.y = -1.18 + Math.sin(s.t * 1.1) * 0.026;
        snd.group.rotation.y = -0.92 + Math.cos(s.t * 1.3) * 0.030;

        const b1 = s.k(1, 0.15, 1.0, E.out3);
        const b2 = s.k(2, 0.15, 1.0, E.out3);
        fovConeMat.opacity = 0.09 + 0.14 * b1;
        lavRings.update(s.t, 0.35 + 0.65 * b2);
        boomRings.update(s.t, 0.28 + 0.72 * b2);
        sl0.material.opacity = clamp(0.45 + 0.55 * (1 - b1));

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
