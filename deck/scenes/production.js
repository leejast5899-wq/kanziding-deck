// 08 production — 清晨收工一比一孝一路街口器材工作桌：自有 ZV-E1+FE 20-70mm F4 G 與 T7 SSD × 動態立體預算柱 × 桌面雙軌場記板
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, paperMat, backdrop } from './lib/paper.js';
import { makeStandee, makeSoftSpot, makeDust, signTex } from './lib/kanziding.js';
import { buildXiaoFirstRoad1to1 } from './lib/kanziding_street.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('production');

/**
 * Compact 2-line budget tag positioned cleanly above each 3D column so neighboring labels never collide
 * and NEVER overlap 孔祥暐's face on the right.
 */
function makeBudgetTag(title, amount, color) {
  const tex = signTex((g, cw, ch) => {
    g.fillStyle = 'rgba(10, 16, 28, 0.94)'; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = color; g.lineWidth = 7; g.strokeRect(6, 6, cw - 12, ch - 12);
    g.fillStyle = '#cbd5e1'; g.font = '700 32px "NotoSansTC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(title, cw / 2, ch * 0.34);
    g.fillStyle = '#f8f3e8'; g.font = '700 38px "JetBrainsMono", monospace';
    g.fillText(amount, cw / 2, ch * 0.72);
  }, 256, 136);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.28),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
}

/**
 * Physical 3D Dual-Track Production Clapperboard / Slate resting cleanly on the rear-left of the workbench
 * (replaces the two giant floating mid-air filmstrips so the morning street, camera rig & crew faces stay 100% unobstructed!).
 */
function buildDualTrackSlateStand(scene, { x = -0.82, y = 0.94, z = -0.46 } = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = 0.08;

  const frameM = new THREE.MeshStandardMaterial({ color: '#141a24', roughness: 0.42, metalness: 0.72 });
  // Low-profile weighted metal easel legs on desk
  for (const sx of [-0.50, 0.50]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.26), frameM);
    foot.position.set(sx, 0.015, 0.02); grp.add(foot);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.04), frameM);
    strut.position.set(sx, 0.35, -0.02); strut.rotation.x = -0.10; grp.add(strut);
  }

  // Compact board body (1.42m W x 0.64m H) strictly confined to left half of desk (right edge at x = -0.11, ZERO overlap with budget bars!)
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.64, 0.05), frameM);
  board.position.set(0, 0.36, 0); board.castShadow = true; grp.add(board);

  // Classic diagonal black-and-white cinema clapper bar on top edge
  const clapperTex = signTex((g, cw, ch) => {
    g.fillStyle = '#0e131b'; g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#f4f0e6';
    for (let sx = -ch; sx < cw + ch; sx += 76) {
      g.beginPath();
      g.moveTo(sx, ch); g.lineTo(sx + 34, ch); g.lineTo(sx + 60, 0); g.lineTo(sx + 26, 0);
      g.closePath(); g.fill();
    }
  }, 512, 64);
  const clapperBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.095, 0.055),
    new THREE.MeshStandardMaterial({ map: clapperTex, roughness: 0.38 })
  );
  clapperBar.position.set(0, 0.72, 0.0); clapperBar.rotation.z = 0.035; grp.add(clapperBar);

  // Crisp slate faceplate containing BOTH 15-min & 10-min submission tracks cleanly inside one physical board
  const faceTex = signTex((g, cw, ch) => {
    g.fillStyle = '#0a1220'; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = '#334c6e'; g.lineWidth = 4; g.strokeRect(8, 8, cw - 16, ch - 16);

    g.fillStyle = '#93b4d4'; g.font = '600 22px "JetBrainsMono", monospace';
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('T14 DUAL-TRACK DELIVERY · 崁仔頂', 30, 44);
    g.textAlign = 'right'; g.fillStyle = '#ff9233';
    g.fillText('BUDGET NT$5,000', cw - 30, 44);

    // Track 1: 15 min Long Cut
    g.fillStyle = 'rgba(255, 146, 51, 0.16)'; g.fillRect(26, 84, cw - 52, 108);
    g.strokeStyle = '#FF9233'; g.lineWidth = 4; g.strokeRect(26, 84, cw - 52, 108);
    g.textAlign = 'left'; g.fillStyle = '#FF9233'; g.font = '700 28px "NotoSansTC", sans-serif';
    g.fillText('15 分鐘長版', 44, 118);
    g.fillStyle = '#f7f3e8'; g.font = '500 26px "NotoSansTC", sans-serif';
    g.fillText('社會光明面 ／ 神腦原鄉踏查 ／ 全球華文永續', 44, 162);

    // Track 2: 10 min PeoPo Cut
    g.fillStyle = 'rgba(56, 189, 248, 0.14)'; g.fillRect(26, 218, cw - 52, 108);
    g.strokeStyle = '#38BDF8'; g.lineWidth = 4; g.strokeRect(26, 218, cw - 52, 108);
    g.fillStyle = '#38BDF8'; g.font = '700 28px "NotoSansTC", sans-serif';
    g.fillText('10 分鐘精簡版', 44, 252);
    g.fillStyle = '#f7f3e8'; g.font = '500 26px "NotoSansTC", sans-serif';
    g.fillText('PeoPo 公民新聞獎（學生專題組）', 44, 296);
  }, 896, 360);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.58),
    new THREE.MeshBasicMaterial({ map: faceTex })
  );
  face.position.set(0, 0.36, 0.028);
  grp.add(face);

  // Subtle animated playhead scanning across the physical slate tracks
  const playhead = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.42, 0.012),
    new THREE.MeshBasicMaterial({ color: '#FF9233' })
  );
  playhead.position.set(-0.60, 0.31, 0.036);
  grp.add(playhead);

  scene.add(grp);
  return { group: grp, playhead };
}

export const production = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 36, near: 0.05, far: 260,
      look: { exposure: 1.03, bloom: 0.50, threshold: 0.88, knee: 0.55, contrast: 1.13, saturation: 1.06, vignette: 0.42, grain: 0.032 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffe2b8', keyDir: [0.35, 0.82, 0.48], keyI: 1.85,
      sky: '#2c4466', ground: '#101622', hemiI: 0.42,
      fog: '#172336', density: 0.016,
      lamp: '#ffae42', lampI: 2.6, lampR: 9.5, lampP: [-0.6, 3.2, 0.8],
    });
    addPBRStageLights(scene, {
      ctx, envMode: 'day', envI: 1.02,
      sky: '#4b6a96', ground: '#141418', hemiI: 0.88,
      key: '#ffe6c2', keyI: 3.1, keyPos: [-1.5, 6.2, 5.2],
      rim: '#ffe4c4', rimI: 2.2, rimPos: [4.5, 3.6, 3.2],
      spot: '#ffae42', spotI: 3.8, spotPos: [1.8, 2.8, 1.8], spotDist: 10,
      shadowExtent: 10, shadowFar: 28,
    });
    scene.add(backdrop(W, { top: '#0c1626', mid: '#1d314d', bottom: '#384c66', horizon: 0.16 }));

    // Set inside dawn Xiao 1st Road (shuttered early morning shops + blue truck parked far back)
    const street = buildXiaoFirstRoad1to1(scene, ctx, W, {
      zStart: 12.0, bays: 8, daytime: true,
      leftSide: true, rightSide: true, endClosure: true, cables: true,
      lampsOn: true, shuttersClosed: true,
      parkedBlueTruck: { x: -2.08, z: -6.8, ry: 0.03 },
      parkedReeferTruck: null,
      hazardLights: false,
      roadSignBay: 1,
    });

    // Foreground PCCU Field Workbench neatly proportioned (4.6m W) so both teammates stand completely clear on either side!
    const deskM = paperMat(W, { color: '#33241a', color2: '#211710', solid: true, gold: 0.4 });
    const matM = new THREE.MeshStandardMaterial({ color: '#0f1b2b', roughness: 0.72, metalness: 0.15 });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.12, 1.85), deskM);
    deskTop.position.set(0, 0.86, 0.22); deskTop.castShadow = true; deskTop.receiveShadow = true; scene.add(deskTop);
    const cutMat = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.02, 1.55), matM);
    cutMat.position.set(0, 0.93, 0.22); cutMat.receiveShadow = true; scene.add(cutMat);
    for (const lx of [-2.08, 2.08]) for (const lz of [-0.66, 0.66]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.86, 0.10), deskM);
      leg.position.set(lx, 0.43, 0.22 + lz); leg.castShadow = true; scene.add(leg);
    }

    // Hero Left: Sony ZV-E1 + FE 20-70mm F4 G + Shotgun Mic + Monopod + T7 SSD
    const camRigGLB = loadGLB('hero_zv_e1_rig', { h: 1.08, x: -1.78, y: 0.94, z: 0.42, ry: 0.42, envMapIntensity: 1.2 });
    const camSpot = makeSoftSpot(W, { color: '#38BDF8', opacity: 0.070, r: 1.10, h: 2.4, pos: [-1.78, 2.05, 0.42] });
    scene.add(camRigGLB.group, camSpot.mesh);

    // Rear-Left Desk: Physical 3D Dual-Track Production Clapperboard / Slate Stand strictly on left half (x = -0.82, ends at -0.11!)
    const slateStand = buildDualTrackSlateStand(scene, { x: -0.82, y: 0.94, z: -0.44 });

    // Hero Right: 4 Sculpted 3D Self-Funded Budget Towers (Total NT$5,000) placed cleanly right of the slate (x = 0.30..1.86)
    const budgetData = [
      { title: '交通', amt: '$2,000', h: 0.66, color: '#FF9233' },
      { title: '禮品', amt: '$1,500', h: 0.50, color: '#F7F3E8' },
      { title: '防潮', amt: '$800', h: 0.36, color: '#38BDF8' },
      { title: '授權', amt: '$700', h: 0.28, color: '#7AA7D8' },
    ];
    const bars = budgetData.map((b, i) => {
      const bx = 0.30 + i * 0.52;
      const g = new THREE.Group(); g.position.set(bx, 0.94, 0.38);
      const colMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.30, b.h, 0.30),
        new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.36, metalness: 0.28, emissive: b.color, emissiveIntensity: 0.14 })
      );
      colMesh.position.y = b.h / 2; colMesh.castShadow = true;
      const lbl = makeBudgetTag(b.title, b.amt, b.color);
      lbl.position.set(0, b.h + 0.18, 0.04);
      g.add(colMesh, lbl);
      scene.add(g);
      return { group: g, colMesh, lbl, h: b.h };
    });

    // T14 Two-person documentary duo standing cleanly outside either end of the workbench (fully framed in ALL 3 beats!)
    const dp = makeStandee(ctx, 'cast_dp', { h: 1.72, x: -2.78, y: 0, z: -0.16, ry: 0.32 });
    const snd = makeStandee(ctx, 'cast_sound', { h: 1.75, x: 2.82, y: 0, z: -0.16, ry: -0.32 });
    scene.add(dp.group, snd.group);

    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 70 });

    // Beat 0: Full Workbench + Left ZV-E1 Focus | Beat 1: Full Workbench + Right Budget Focus | Beat 2: Balanced Wide Duo + Dual-Track Slate
    const camRig = rig(cam, [
      { p: [-0.38, 2.08, 6.75], t: [-0.15, 1.32, -0.08], fov: 38 },
      { p: [0.32, 2.05, 6.65], t: [0.18, 1.32, -0.08], fov: 38, ease: 2.6 },
      { p: [0.0, 2.15, 6.85], t: [0.0, 1.38, -0.16], fov: 38, ease: 2.4 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.05; P.y += Math.cos(s.t * 0.18) * 0.02; },
    });

    const sh = shell(ctx, st, 'production', { scrimStrength: 0.44 });
    return {
      update(s) {
        W.tick(s, cam);
        street.update(s.t);
        if (dust.U) dust.U.uT.value = s.t;

        camRigGLB.group.rotation.y = 0.36 + Math.sin(s.t * 0.48) * 0.38;
        dp.group.rotation.y = 0.32 + Math.sin(s.t * 1.3) * 0.026;
        snd.group.rotation.y = -0.32 + Math.cos(s.t * 1.3) * 0.026;

        bars.forEach((b, idx) => {
          const k = s.k(1, idx * 0.16, 0.75 + idx * 0.16, E.out3);
          const sc = Math.max(0.08, 0.15 + 0.85 * k);
          b.colMesh.scale.y = sc;
          b.colMesh.position.y = (b.h * sc) / 2;
          b.lbl.position.y = b.h * sc + 0.19;
          b.lbl.material.opacity = clamp(0.25 + 0.75 * k);
        });

        const sweep = (s.t * 0.22) % 1;
        slateStand.playhead.position.x = -0.60 + sweep * 1.20;

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
