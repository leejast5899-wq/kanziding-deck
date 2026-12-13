// 05 daynight — 24 小時晝夜旋轉分割舞台（左 01:00 靛藍臥室＋中 Blender 24 小時青銅巨鐘＋右 13:00 拉下鐵門空巷，光影隨三拍從深夜實時推進至正午）
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, paperMat, backdrop } from './lib/paper.js';
import {
  wetStreetTex, woodFloorTex, buildArcade, makeStandee, makeDioramaCard, makePaperSlate, makeDust,
} from './lib/kanziding.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('daynight');

export const daynight = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 35, near: 0.05, far: 300,
      look: { exposure: 1.04, bloom: 0.58, threshold: 0.90, knee: 0.55, contrast: 1.12, saturation: 1.05, vignette: 0.44, grain: 0.034 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#88b4e8', keyDir: [-0.35, 0.72, 0.52], keyI: 1.85,
      sky: '#182842', ground: '#0b101a', hemiI: 0.36,
      fog: '#0f1826', density: 0.018,
      lamp: '#ffae42', lampI: 2.8, lampR: 7.5, lampP: [-2.6, 1.4, 0.4],
    });
    const pbr = addPBRStageLights(scene, {
      ctx, envMode: 'day', envI: 1.15,
      sky: '#5678a8', ground: '#1a1d24', hemiI: 1.15,
      key: '#ffdca8', keyI: 3.4, keyPos: [2.5, 5.5, 4.0],
      rim: '#6ec8f2', rimI: 2.2, rimPos: [-3.5, 3.2, -2.5],
      spot: '#ffae42', spotI: 4.0, spotPos: [0, 2.8, 1.5], spotDist: 10,
    });
    scene.add(backdrop(W, { top: '#0a1426', mid: '#253954', bottom: '#6a7f96', horizon: 0.16 }));

    // Split Floor: Left half dark Taiwanese apartment wood (01:00 AM), Right half dry concrete noon street (13:00 PM)
    const floorNight = new THREE.Mesh(new THREE.PlaneGeometry(16, 22), new THREE.MeshBasicMaterial({ map: woodFloorTex(false) }));
    floorNight.rotation.x = -Math.PI / 2; floorNight.position.set(-8, 0, 0); scene.add(floorNight);

    const floorDay = new THREE.Mesh(new THREE.PlaneGeometry(16, 22), new THREE.MeshBasicMaterial({ map: wetStreetTex(true) }));
    floorDay.rotation.x = -Math.PI / 2; floorDay.position.set(8, 0, 0); scene.add(floorDay);

    // Golden vertical timeline meridian line dividing Night vs Day
    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.02, 12),
      new THREE.MeshBasicMaterial({ color: '#FF9233' })
    );
    divider.position.set(0, 0.015, 0); scene.add(divider);

    // LEFT WORLD (00:45 AM): Sculpted Blender Midnight Bedroom Vignette (walnut bed + rumpled quilt + glowing 00:45 clock + damp rain boots!)
    const bedroomGLB = loadGLB('hero_bedroom_1am', { h: 1.05, x: -2.65, y: 0, z: -0.15, ry: 0.22, envMapIntensity: 1.1 });
    scene.add(bedroomGLB.group);

    const card1am = makeDioramaCard(ctx, W, 'card_bedroom_1am', {
      h: 1.50, title: '00:45 漆黑臥室・鬧鐘響起', sub: '放輕動作穿雨鞋出門上工', accent: '#38BDF8',
    });
    card1am.group.position.set(-2.95, 2.10, -1.95); card1am.group.rotation.y = 0.24; scene.add(card1am.group);

    // CENTERPIECE: Monumental Rotating Blender 24-Hour Split Night/Day Bronze Clock!
    const clockGLB = loadGLB('hero_clock_24h', { h: 2.25, x: 0, y: 0, z: -0.65, ry: Math.PI, envMapIntensity: 1.15 });
    scene.add(clockGLB.group);

    // RIGHT WORLD (13:00 PM): Shuttered Daytime Xiao 1st Road Brick Arcade + Noon Empty Alley Card
    buildArcade(scene, W, { count: 3, spacing: 3.4, xWall: 4.5, daytime: true });
    const cardNoon = makeDioramaCard(ctx, W, 'card_day_alley', {
      h: 1.50, title: '13:00 鐵門全關的孝一路', sub: '正午補眠護嗓的顛倒生理時鐘', accent: '#FF9233',
    });
    cardNoon.group.position.set(2.55, 2.10, -1.95); cardNoon.group.rotation.y = -0.24; scene.add(cardNoon.group);

    const auctioneer = makeStandee(ctx, 'cast_auctioneer_inspect', { h: 1.72, x: 2.15, y: 0, z: 0.75, ry: -0.45 });
    const alleyClutter = loadGLB('hero_market_clutter', { h: 0.84, x: 3.35, y: 0, z: -1.35, ry: -0.2, envMapIntensity: 0.9 });
    scene.add(auctioneer.group, alleyClutter.group);

    // Visual subtraction: removed cluttered floating sl0/sl1/sl2 slates; color-temperature shift carries 24h story!
    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 85 });

    const camRig = rig(cam, [
      { p: [-2.55, 1.72, 4.15], t: [-2.45, 1.18, -0.55], fov: 34 },
      { p: [0.0, 1.92, 4.65], t: [0.0, 1.32, -0.65], fov: 34, ease: 2.4 },
      { p: [2.55, 1.82, 4.35], t: [2.35, 1.38, -0.75], fov: 34, ease: 2.2 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.09; P.y += Math.cos(s.t * 0.18) * 0.03; },
    });

    const colNight = new THREE.Color('#38BDF8');
    const colDawn = new THREE.Color('#FF9233');
    const colNoon = new THREE.Color('#E8EEF5');
    const tmpCol = new THREE.Color();

    const sh = shell(ctx, st, 'daynight', { scrimStrength: 0.46 });
    return {
      update(s) {
        W.tick(s, cam);
        if (dust.U) dust.U.uT.value = s.t;

        const b1 = s.k(1, 0.1, 1.2, E.io2);
        const b2 = s.k(2, 0.1, 1.2, E.io2);

        // Cinema color-temperature progression: 00:45 Deep Indigo -> 05:30 Warm Dawn Orange -> 13:00 Overcast Noon!
        tmpCol.copy(colNight).lerp(colDawn, b1).lerp(colNoon, b2);
        pbr.keyL.color.copy(tmpCol);
        pbr.hemi.intensity = 0.72 + 0.45 * b1 + 0.55 * b2;
        pbr.keyL.intensity = 2.0 + 1.1 * b1 + 0.9 * b2;
        pbr.ptL.position.x = -2.2 + 2.2 * b1 + 2.2 * b2;

        clockGLB.group.rotation.y = Math.PI - 0.35 + 0.35 * b1 + 0.35 * b2 + Math.sin(s.t * 0.4) * 0.05;
        auctioneer.group.rotation.y = -0.45 + Math.sin(s.t * 1.4) * 0.03;

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
