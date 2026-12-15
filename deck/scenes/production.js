// 08 production — 大傳系攝影器材工作桌（Blender ZV-E1 單腳架與 T7 SSD＋動態升起立體預算長條圖＋雙軌片長膠片軸與播放頭）
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, paperMat, backdrop } from './lib/paper.js';
import {
  woodFloorTex, makeStandee, makeDioramaCard, makePaperSlate, makeSoftSpot, makeDust, signTex,
} from './lib/kanziding.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('production');

function makeTimelineTrack(label, color, w = 4.2) {
  const tex = signTex((g, cw, ch) => {
    g.fillStyle = 'rgba(10, 16, 28, 0.92)'; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(4, 4, cw - 8, ch - 8);
    // Film sprocket holes top & bottom
    g.fillStyle = color;
    for (let x = 22; x < cw - 20; x += 36) {
      g.fillRect(x, 10, 14, 10);
      g.fillRect(x, ch - 20, 14, 10);
    }
    g.fillStyle = '#f8f3e8'; g.font = '700 34px "NotoSansTC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, cw / 2, ch / 2);
  }, 896, 128);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, 0.56), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
}

export const production = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 35, near: 0.05, far: 300,
      look: { exposure: 1.06, bloom: 0.64, threshold: 0.88, knee: 0.55, contrast: 1.14, saturation: 1.07, vignette: 0.46, grain: 0.034 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffe2b8', keyDir: [0.35, 0.82, 0.48], keyI: 2.0,
      sky: '#182438', ground: '#0b0e14', hemiI: 0.36,
      fog: '#090f1a', density: 0.019,
      lamp: '#ffae42', lampI: 3.0, lampR: 8.5, lampP: [-0.8, 3.2, 0.5],
    });
    addPBRStageLights(scene, {
      ctx, envMode: 'night', envI: 1.35,
      sky: '#4b6a96', ground: '#14100c', hemiI: 1.25,
      key: '#ffe6c2', keyI: 3.8, keyPos: [2.5, 5.5, 4.5],
      rim: '#38bdf8', rimI: 2.6, rimPos: [-3.5, 3.2, -2.5],
      spot: '#ffae42', spotI: 4.5, spotPos: [-0.9, 3.0, 0.6], spotDist: 10,
    });
    scene.add(backdrop(W, { top: '#050912', mid: '#0e1728', bottom: '#182234', horizon: 0.14 }));

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 26), new THREE.MeshBasicMaterial({ map: woodFloorTex(true) }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);

    // Wide PCCU Production Workbench Desk + Dark Cutting Mat
    const deskM = paperMat(W, { color: '#33241a', color2: '#211710', solid: true, gold: 0.4 });
    const matM = new THREE.MeshStandardMaterial({ color: '#0f1b2b', roughness: 0.72, metalness: 0.15 });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.12, 2.2), deskM);
    deskTop.position.set(0, 0.86, 0.15); scene.add(deskTop);
    const cutMat = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.02, 1.85), matM);
    cutMat.position.set(0, 0.93, 0.15); scene.add(cutMat);
    for (const lx of [-2.6, 2.6]) for (const lz of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.86, 0.11), deskM);
      leg.position.set(lx, 0.43, 0.15 + lz); scene.add(leg);
    }

    // Center-Left Hero: Blender Sculpted Sony ZV-E1 + 24-70mm + Deadcat Shotgun Mic + Monopod + T7 SSD!
    const camRigGLB = loadGLB('hero_zv_e1_rig', { h: 1.26, x: -1.25, y: 0.94, z: 0.25, ry: 0.35 });
    scene.add(camRigGLB.group);
    const camSpot = makeSoftSpot(W, { color: '#38BDF8', opacity: 0.14, r: 1.35, h: 2.8, pos: [-1.25, 2.0, 0.25] });
    scene.add(camSpot.mesh);

    // Center-Right Hero: 4 Compact Sculpted 3D Budget Towers (staying cleanly below overhead filmstrip!)
    const budgetData = [
      { label: '交通 $2,000', h: 0.96, color: '#FF9233' },
      { label: '禮品 $1,500', h: 0.74, color: '#F7F3E8' },
      { label: '防潮 $800', h: 0.46, color: '#38BDF8' },
      { label: '雜支 $700', h: 0.38, color: '#7AA7D8' },
    ];
    const bars = budgetData.map((b, i) => {
      const bx = 0.28 + i * 0.62;
      const g = new THREE.Group(); g.position.set(bx, 0.94, 0.32);
      const colMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, b.h, 0.36),
        new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.36, metalness: 0.28, emissive: b.color, emissiveIntensity: 0.14 })
      );
      colMesh.position.y = b.h / 2;
      const lbl = makePaperSlate(b.label, { w: 0.92, h: 0.22, border: b.color });
      lbl.position.set(0, b.h + 0.20, 0.05);
      g.add(colMesh, lbl);
      scene.add(g);
      return { group: g, colMesh, lbl, h: b.h };
    });

    // Overhead Dual-Track Cinema Filmstrip Timeline lifted cleanly above desk & slates (zero overlap!)
    const track15 = makeTimelineTrack('15 分鐘長版：社會光明面 ／ 神腦原鄉踏查 ／ 全球華文永續', '#FF9233', 4.6);
    track15.position.set(0, 3.42, -1.25); scene.add(track15);
    const track10 = makeTimelineTrack('10 分鐘精簡版：PeoPo 公民新聞獎（學生專題組）', '#38BDF8', 3.6);
    track10.position.set(-0.5, 2.86, -1.25); scene.add(track10);

    // Animated warm-orange playhead bar sweeping cleanly across both tracks
    const playhead = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 1.22, 0.04),
      new THREE.MeshBasicMaterial({ color: '#FF9233' })
    );
    playhead.position.set(-2.1, 3.14, -1.18); scene.add(playhead);

    // Crew Duo standing cleanly at far left & right flanks of the workbench (visual subtraction: removed overlapping floating slGear/slSched!)
    const dp = makeStandee(ctx, 'cast_dp', { h: 1.72, x: -3.25, y: 0, z: -0.35, ry: 0.42 });
    const snd = makeStandee(ctx, 'cast_sound', { h: 1.75, x: 3.30, y: 0, z: -0.35, ry: -0.42 });
    scene.add(dp.group, snd.group);

    const cardGear = makeDioramaCard(ctx, W, 'photo_08_gear', {
      h: 1.16, title: '自有 FE 20-70mm F4 G', sub: '搭配 Sony ZV-E1 零外租高感光實拍', accent: '#38BDF8',
    });
    cardGear.group.position.set(3.25, 2.65, -1.65); cardGear.group.rotation.y = -0.36; scene.add(cardGear.group);

    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 80 });

    const camRig = rig(cam, [
      { p: [0.0, 2.48, 5.65], t: [0.0, 2.15, -0.55], fov: 37 },
      { p: [-0.15, 1.98, 4.75], t: [0.05, 1.72, -0.15], fov: 35, ease: 2.4 },
      { p: [0.15, 2.42, 5.75], t: [0.0, 2.18, -0.55], fov: 37, ease: 2.0 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.09; P.y += Math.cos(s.t * 0.18) * 0.03; },
    });

    const sh = shell(ctx, st, 'production', { scrimStrength: 0.46 });
    return {
      update(s) {
        W.tick(s, cam);
        if (dust.U) dust.U.uT.value = s.t;

        camRigGLB.group.rotation.y = 0.35 + Math.sin(s.t * 0.48) * 0.45;
        dp.group.rotation.y = 0.42 + Math.sin(s.t * 1.3) * 0.03;
        snd.group.rotation.y = -0.42 + Math.cos(s.t * 1.3) * 0.03;

        bars.forEach((b, idx) => {
          const k = s.k(1, idx * 0.16, 0.75 + idx * 0.16, E.out3);
          const sc = Math.max(0.06, 0.12 + 0.88 * k);
          b.colMesh.scale.y = sc;
          b.colMesh.position.y = (b.h * sc) / 2;
          b.lbl.position.y = b.h * sc + 0.22;
          b.lbl.material.opacity = clamp(k);
        });

        const sweep = (s.t * 0.22) % 1;
        playhead.position.x = -2.15 + sweep * 4.3;

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
