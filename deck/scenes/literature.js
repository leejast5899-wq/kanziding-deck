// 03 literature — 深夜文獻檔案室 × 電影剪輯燈箱室（弧形 7 類媒體展牆＋Blender 35mm 電影捲盤＋微反應觀景框鎖定）
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, paperMat, backdrop } from './lib/paper.js';
import {
  woodFloorTex, makeStandee, makeDioramaCard, makePaperSlate, makeSoftSpot,
  makeDust, makeViewfinderReticle, signTex,
} from './lib/kanziding.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('literature');

function makeArchivePanel(tag, title, gap, accent) {
  const tex = signTex((g, w, h) => {
    g.fillStyle = '#0B162C'; g.fillRect(0, 0, w, h);
    g.fillStyle = accent; g.fillRect(0, 0, w, 12);
    g.strokeStyle = 'rgba(56,189,248,0.28)'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = accent; g.font = '700 26px "JetBrainsMono", monospace'; g.textAlign = 'left';
    g.fillText(tag, 28, 58);
    g.fillStyle = '#F7F3E8'; g.font = '700 38px "NotoSerifTC", serif';
    g.fillText(title, 28, 124);
    g.fillStyle = '#9BB8D8'; g.font = '500 24px "NotoSansTC", sans-serif';
    g.fillText('盲區：' + gap, 28, 184);
  }, 512, 240);
  const grp = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.65), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.78 }));
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.70, 0.04), new THREE.MeshStandardMaterial({ color: '#101D38', roughness: 0.72, metalness: 0.25 }));
  back.position.z = -0.025;
  grp.add(back, face);
  return grp;
}

export const literature = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 35, near: 0.05, far: 300,
      look: { exposure: 1.06, bloom: 0.62, threshold: 0.88, knee: 0.55, contrast: 1.14, saturation: 1.06, vignette: 0.50, grain: 0.036 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffd8a4', keyDir: [0.35, 0.78, 0.48], keyI: 1.9,
      sky: '#1c2438', ground: '#140e0a', hemiI: 0.34,
      fog: '#0c1018', density: 0.020,
      lamp: '#ffbe6b', lampI: 3.0, lampR: 8.0, lampP: [0, 3.0, 0.2],
    });
    addPBRStageLights(scene, { ctx, envMode: 'night', envI: 1.25, key: '#ffe0b2', keyI: 3.4, rim: '#60c8f5', rimI: 2.2, spot: '#ffbe5c', spotI: 4.5, spotPos: [0, 2.8, 0.3] });
    scene.add(backdrop(W, { top: '#05070e', mid: '#0e1320', bottom: '#1b1714', horizon: 0.14 }));

    // Warm dark wood archive room floor + circular brass rug ring
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 26), new THREE.MeshBasicMaterial({ map: woodFloorTex(true) }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const rugRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.66, 64),
      new THREE.MeshBasicMaterial({ color: '#e8c98a', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    rugRing.rotation.x = -Math.PI / 2; rugRing.position.y = 0.01; scene.add(rugRing);

    // Semicircular 7-category media archive gallery wall (cohesive deep-indigo / bright-blue / warm-orange mood!)
    const categories = [
      ['01 電視紀實', '公視《市場待一天》', '缺單一糶手白日作息', '#38BDF8'],
      ['02 行腳綜藝', '八大《台灣第一等》', '偏重美食獵奇搶尾市', '#7AA7D8'],
      ['03 深度圖文', '光華雜誌／鏡週刊', '缺買家專業評價互證', '#FF9233'],
      ['04 即時新聞', '中央社疫情報導', '未追疫後冷鏈衝擊', '#7AA7D8'],
      ['05 影視戲劇', '浪流連／《春行》', '僅作背景未拆定價', '#38BDF8'],
      ['06 地方走讀', '雨都漫步踏查書', '少見魚行真實感受', '#FF9233'],
      ['07 食魚專刊', '海大文化解構專刊', '靜態圖鑑缺臨場張力', '#FF9233'],
    ];
    const archivePanels = categories.map(([tag, title, gap, accent], i) => {
      const ang = -1.08 + (i / 6) * 2.16;
      const r = 4.75;
      const p = makeArchivePanel(tag, title, gap, accent);
      p.position.set(Math.sin(ang) * r, 2.25 + (i % 2 === 0 ? 0.22 : -0.30), -Math.cos(ang) * r + 0.4);
      p.rotation.y = -ang;
      scene.add(p);
      return { mesh: p, baseY: p.position.y, phase: i * 0.85 };
    });

    // Centerpiece: Editorial Wooden Desk + Blender 35mm Cinema Reel & Lightbox (.glb)
    const deskM = paperMat(W, { color: '#302218', color2: '#1B140E', solid: true, gold: 0.35 });
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.35), deskM);
    desk.position.set(0, 0.86, 0.25); scene.add(desk);
    for (const lx of [-1.05, 1.05]) for (const lz of [-0.52, 0.52]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.08), deskM);
      leg.position.set(lx, 0.43, 0.25 + lz); scene.add(leg);
    }
    const reelGLB = loadGLB('hero_cinema_reel', { h: 1.02, x: 0, y: 0.90, z: 0.25, ry: 0.15 });
    scene.add(reelGLB.group);

    // Overhead warm studio desk spotlight cone
    const deskSpot = makeSoftSpot(W, { color: '#FF9233', opacity: 0.16, r: 1.85, h: 3.5, pos: [0, 1.9, 0.25] });
    scene.add(deskSpot.mesh);

    // Beat 2 Featured Story Card: Micro-Reaction Close-up + Clean Viewfinder Reticle (removed redundant floating slMaster!)
    const cardMicro = makeDioramaCard(ctx, W, 'card_towel_bid', {
      h: 1.42, title: '張念慈記者觀察法：未排練微反應', sub: '魚貨破損・買家猶豫時眼神替各方圓場', accent: '#FF9233',
    });
    cardMicro.group.position.set(2.35, 1.65, 0.55); cardMicro.group.rotation.y = -0.58; scene.add(cardMicro.group);

    const cardPts = makeDioramaCard(ctx, W, 'photo_03_literature', {
      h: 1.24, title: '公視《我又在市場待了一整天》', sub: '既有代表作品｜重氛圍而缺糶手白日作息', accent: '#38BDF8',
    });
    cardPts.group.position.set(-2.55, 1.88, -1.05); cardPts.group.rotation.y = 0.46; scene.add(cardPts.group);

    const auctioneer = makeStandee(ctx, 'cast_auctioneer_inspect', { h: 1.72, x: -2.15, y: 0, z: 0.72, ry: 0.52 });
    scene.add(auctioneer.group);

    const reticle = makeViewfinderReticle({ w: 2.38, h: 1.40, color: '#FF9233', label: 'OBS · 微反應觀察清單' });
    reticle.mesh.position.set(2.31, 1.68, 0.62); reticle.mesh.rotation.y = -0.58;
    scene.add(reticle.mesh);

    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 80 });

    const camRig = rig(cam, [
      { p: [0.0, 2.25, 5.6], t: [0.0, 1.75, -1.6], fov: 38 },
      { p: [-1.15, 1.78, 3.05], t: [0.0, 1.38, 0.25], fov: 32, ease: 2.4 },
      { p: [0.55, 1.72, 3.35], t: [2.25, 1.62, 0.55], fov: 29, ease: 2.2 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.09; P.y += Math.cos(s.t * 0.18) * 0.03; },
    });

    const sh = shell(ctx, st, 'literature', { scrimStrength: 0.48 });
    return {
      update(s) {
        W.tick(s, cam);
        if (dust.U) dust.U.uT.value = s.t;

        archivePanels.forEach((p) => {
          p.mesh.position.y = p.baseY + Math.sin(s.t * 1.0 + p.phase) * 0.035;
        });

        reelGLB.group.rotation.y = 0.15 + Math.sin(s.t * 0.52) * 0.18;
        auctioneer.group.rotation.y = 0.52 + Math.sin(s.t * 1.4) * 0.03;

        const b2 = s.k(2, 0.15, 0.95, E.out3);
        reticle.mesh.material.opacity = b2 * (0.78 + 0.16 * Math.sin(s.t * 4.0));
        const sc = 1.15 - 0.15 * b2;
        reticle.mesh.scale.set(sc, sc, 1);

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
