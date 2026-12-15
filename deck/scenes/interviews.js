// 07 interviews — 四象限圓形聚光訪談劇場（四座主題高台＋專屬3D道具＋金色交叉互證光弧＋聚光燈隨拍輪流切換）
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, paperMat, backdrop } from './lib/paper.js';
import {
  woodFloorTex, makeStandee, makeDioramaCard, makePaperSlate, makeSoftSpot, makeDust,
} from './lib/kanziding.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('interviews');

export const interviews = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 35, near: 0.05, far: 300,
      look: { exposure: 1.05, bloom: 0.64, threshold: 0.88, knee: 0.55, contrast: 1.15, saturation: 1.06, vignette: 0.54, grain: 0.036 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#ffe0b2', keyDir: [0.25, 0.82, 0.50], keyI: 1.9,
      sky: '#162034', ground: '#090b10', hemiI: 0.30,
      fog: '#070a12', density: 0.022,
      lamp: '#ffae42', lampI: 3.0, lampR: 8.5, lampP: [0, 3.5, 0.5],
    });
    const pbr = addPBRStageLights(scene, {
      ctx, envMode: 'noir', envI: 1.25,
      sky: '#364d72', ground: '#100c08', hemiI: 1.0,
      key: '#ffdcb0', keyI: 3.2, keyPos: [2, 6, 4],
      rim: '#58c0e6', rimI: 2.0, rimPos: [-4, 3, -3],
      spot: '#ffae42', spotI: 5.5, spotPos: [-2.4, 3.2, 0.4], spotDist: 9,
    });
    scene.add(backdrop(W, { top: '#04060c', mid: '#0b1220', bottom: '#141926', horizon: 0.14 }));

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 26), new THREE.MeshBasicMaterial({ map: woodFloorTex(false) }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);

    // 4 Elevated Circular Interview Podiums arranged in a dark-stage single-spotlight amphitheater
    const specs = [
      { x: -2.55, z: 0.55, ry: 0.42, key: 'cast_auctioneer', accent: '#FF9233', label: '01 資深主糶手（彭瑞祺等）' },
      { x: -0.88, z: -0.45, ry: 0.18, key: 'cast_apprentice', accent: '#38BDF8', label: '02 魚行中青代學徒' },
      { x: 0.88, z: -0.45, ry: -0.18, key: 'cast_buyer', accent: '#FF9233', label: '03 日料主廚／老魚販' },
      { x: 2.55, z: 0.55, ry: -0.42, key: 'cast_guide', accent: '#38BDF8', label: '04 海大專刊／雨都漫步' },
    ];

    const podMat = paperMat(W, { color: '#0B162C', color2: '#142544', solid: true, gold: 0.42 });
    const podiumSpots = [];
    const castNodes = [];

    specs.forEach((sp) => {
      const pg = new THREE.Group(); pg.position.set(sp.x, 0, sp.z);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.94, 0.24, 32), podMat);
      cyl.position.y = 0.12; pg.add(cyl);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.87, 0.020, 10, 40),
        new THREE.MeshBasicMaterial({ color: sp.accent })
      );
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.245; pg.add(rim);

      const stn = makeStandee(ctx, sp.key, { h: 1.72, x: 0, y: 0.24, z: 0, ry: sp.ry });
      pg.add(stn.group);
      castNodes.push({ group: stn.group, baseRy: sp.ry });

      const sl = makePaperSlate(sp.label, { w: 1.85, h: 0.32, border: sp.accent });
      sl.position.set(0, 2.34, 0); sl.lookAt(0, 2.34, 5.5); pg.add(sl);

      const spot = makeSoftSpot(W, { color: sp.accent, opacity: 0.04, r: 1.15, h: 3.6, pos: [sp.x, 1.95, sp.z] });
      scene.add(spot.mesh);
      podiumSpots.push({ spot, sl, x: sp.x, z: sp.z });
      scene.add(pg);
    });

    // Bespoke 3D Signature Props beside key interviewees (upgraded with Blender sculpted Hinoki Sushi Counter!)
    const crateProp = loadGLB('hero_auction_crate', { h: 0.64, x: -2.02, y: 0.24, z: 0.92, ry: 0.35, envMapIntensity: 0.95 });
    scene.add(crateProp.group);

    const scaleGrp = new THREE.Group(); scaleGrp.position.set(-1.46, 2.02, 0.12);
    const scaleM = new THREE.MeshStandardMaterial({ color: '#d8b068', roughness: 0.3, metalness: 0.85 });
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 8), scaleM); hook.position.y = 0.28;
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 20), scaleM); dial.rotation.x = Math.PI / 2;
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.05, 18), scaleM); pan.position.y = -0.36;
    scaleGrp.add(hook, dial, pan); scene.add(scaleGrp);

    // Sculpted Blender Hinoki Sushi Counter + Yanagiba Sashimi Knife + Indigo Ceramic Plate!
    const sushiGLB = loadGLB('hero_sushi_counter', { h: 0.86, x: 1.25, y: 0.24, z: 0.08, ry: -0.28, envMapIntensity: 1.15 });
    scene.add(sushiGLB.group);

    // Real field photo cards framing the auctioneer & sushi chef cross-verification
    const cardAuc = makeDioramaCard(ctx, W, 'photo_07a_auctioneer', {
      h: 1.28, title: '老糶手魚籃喊價實景', sub: '圖片來源：食力 foodNEXT', accent: '#FF9233',
    });
    cardAuc.group.position.set(-2.35, 2.35, -2.55); cardAuc.group.rotation.y = 0.28; scene.add(cardAuc.group);

    const cardChef = makeDioramaCard(ctx, W, 'photo_07b_chef', {
      h: 1.28, title: '日料主廚板前現流鮮魚', sub: '圖片來源：食力 foodNEXT', accent: '#38BDF8',
    });
    cardChef.group.position.set(2.35, 2.35, -2.55); cardChef.group.rotation.y = -0.28; scene.add(cardChef.group);

    // 3 Subtle Cross-Verification Light Arcs connecting all 4 mirrors
    const arcMats = [];
    for (let i = 0; i < 3; i++) {
      const a = specs[i], b = specs[i + 1];
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(a.x, 1.12, a.z),
        new THREE.Vector3((a.x + b.x) * 0.5, 1.88, (a.z + b.z) * 0.5 - 0.18),
        new THREE.Vector3(b.x, 1.12, b.z)
      );
      const m = new THREE.MeshBasicMaterial({ color: i === 1 ? '#FF9233' : '#38BDF8', transparent: true, opacity: 0.18 });
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.011, 8, false), m));
      arcMats.push(m);
    }

    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 80 });

    const camRig = rig(cam, [
      { p: [-2.15, 1.85, 4.45], t: [-2.25, 1.35, 0.45], fov: 33 },
      { p: [0.0, 1.92, 4.75], t: [0.0, 1.32, -0.35], fov: 34, ease: 2.4 },
      { p: [2.15, 1.85, 4.45], t: [2.15, 1.35, 0.45], fov: 33, ease: 2.2 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.09; P.y += Math.cos(s.t * 0.17) * 0.03; },
    });

    const sh = shell(ctx, st, 'interviews', { scrimStrength: 0.46 });
    return {
      update(s) {
        W.tick(s, cam);
        if (dust.U) dust.U.uT.value = s.t;
        scaleGrp.rotation.z = Math.sin(s.t * 1.4) * 0.05;

        const b1 = s.k(1, 0.1, 1.0, E.io2);
        const b2 = s.k(2, 0.1, 1.0, E.io2);

        // Dark-stage dramatic spotlight & nameplate reveal ONLY on active interviewee(s)!
        const w0 = clamp(1 - b1);
        const w12 = clamp(b1 * (1 - b2));
        const w3 = clamp(b2);
        const weights = [w0, w12, w12, w3];
        podiumSpots.forEach((ps, idx) => {
          const w = weights[idx];
          ps.spot.u.uA.value = 0.025 + 0.22 * w;
          ps.sl.material.opacity = clamp(0.18 + 0.82 * w);
          castNodes[idx].group.rotation.y = castNodes[idx].baseRy + Math.sin(s.t * (1.3 + idx * 0.2) + idx) * 0.032 * (0.3 + 0.7 * w);
        });

        pbr.ptL.position.x = -2.45 * w0 + 0.0 * w12 + 2.45 * w3;
        arcMats.forEach((m, idx) => {
          m.opacity = 0.12 + 0.36 * Math.sin(s.t * 2.2 + idx * 1.1) * 0.5 + 0.28 * (b1 + b2) * 0.5;
        });

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
