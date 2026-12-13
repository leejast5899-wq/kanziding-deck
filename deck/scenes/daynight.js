// 05 daynight — 同一條一比一孝一路 24 小時實時演變：00:45 室內臥室鬧鐘 → 05:30 強力水柱洗地與熱湯蒸氣 → 13:00 貨車駛離、雙側鐵捲門拉下空巷
import * as THREE from 'three';
import { stage, E, clamp } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, backdrop } from './lib/paper.js';
import { woodFloorTex, makeStandee, makeDust, signTex } from './lib/kanziding.js';
import { buildXiaoFirstRoad1to1 } from './lib/kanziding_street.js';
import { loadGLB, addPBRStageLights } from './lib/gltf.js';

const S = byId('daynight');

/**
 * Build an enclosed Taiwanese old-shophouse cutaway bedroom (walls, ceiling, dark-wood window frame with rain-lit glass & blinds)
 * so 00:45 AM reads as a sheltered indoor room rather than a mattress placed on the wet sidewalk.
 */
function buildCutawayBedroom(scene, { x = -5.08, y = 0.14, z = 8.45 } = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const plasterMat = new THREE.MeshStandardMaterial({ color: '#463f38', roughness: 0.88, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.65, metalness: 0.08 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: '#332b25', roughness: 0.86 });
  const floorMat = new THREE.MeshStandardMaterial({ map: woodFloorTex(true), roughness: 0.60 });

  // Interior hardwood floor (2.4m D x 2.95m W) & ceiling
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.10, 2.96), floorMat);
  floor.position.set(0, 0.05, 0); floor.receiveShadow = true; grp.add(floor);
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.12, 3.00), ceilMat);
  ceil.position.set(0, 2.86, 0); grp.add(ceil);

  // Back wall (-X), left side wall (+Z), and right side wall (-Z) with a framed rain-lit window!
  const backW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.82, 2.98), plasterMat);
  backW.position.set(-1.18, 1.44, 0); backW.receiveShadow = true; grp.add(backW);

  const northW = new THREE.Mesh(new THREE.BoxGeometry(2.42, 2.82, 0.12), plasterMat);
  northW.position.set(0, 1.44, 1.44); northW.receiveShadow = true; grp.add(northW);

  // South side wall (-Z) split around a genuine Taiwanese wooden window frame looking out into Keelung rain-blue night
  const southLower = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.02, 0.12), plasterMat);
  southLower.position.set(0, 0.54, -1.44); grp.add(southLower);
  const southUpper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.68, 0.12), plasterMat);
  southUpper.position.set(0, 2.52, -1.44); grp.add(southUpper);
  const southL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.18, 0.12), plasterMat);
  southL.position.set(-0.86, 1.62, -1.44); grp.add(southL);
  const southR = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.18, 0.12), plasterMat);
  southR.position.set(0.88, 1.62, -1.44); grp.add(southR);

  // Wooden window casing + mullions + misty blue midnight rain glass pane
  const winGlassTex = signTex((g, cw, ch) => {
    const grd = g.createLinearGradient(0, 0, 0, ch);
    grd.addColorStop(0, '#091a32'); grd.addColorStop(0.55, '#163558'); grd.addColorStop(1, '#0e243e');
    g.fillStyle = grd; g.fillRect(0, 0, cw, ch);
    // Subtle rain droplets & horizontal blind shadows
    g.fillStyle = 'rgba(130, 195, 240, 0.16)';
    for (let i = 0; i < 48; i++) {
      g.fillRect((i * 53) % cw, (i * 37) % ch, 2, 16 + (i % 22));
    }
    g.fillStyle = 'rgba(8, 14, 24, 0.34)';
    for (let y = 14; y < ch; y += 22) g.fillRect(0, y, cw, 5);
  }, 256, 256);
  const winPane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 1.12),
    new THREE.MeshBasicMaterial({ map: winGlassTex, side: THREE.DoubleSide })
  );
  winPane.position.set(0.02, 1.62, -1.44);
  grp.add(winPane);
  // Dark wood window frame rails + center cross mullion
  for (const wy of [1.05, 1.62, 2.18]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.055, 0.16), trimMat);
    rail.position.set(0.02, wy, -1.44); grp.add(rail);
  }
  for (const wx of [-0.52, 0.02, 0.56]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.18, 0.16), trimMat);
    post.position.set(wx, 1.62, -1.44); grp.add(post);
  }

  // Front cutaway framing edge (+X face): timber door/window surround framing the bedroom interior cleanly
  const header = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 2.98), plasterMat);
  header.position.set(1.16, 2.58, 0); grp.add(header);
  const sillTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.98), trimMat);
  sillTrim.position.set(1.16, 0.12, 0); grp.add(sillTrim);
  for (const fz of [-1.42, 1.42]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.82, 0.14), trimMat);
    jamb.position.set(1.16, 1.44, fz); grp.add(jamb);
  }

  // Baseboards along interior walls (bedside light uses pooled street.extraLight to keep shader count unified)
  const baseB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 2.84), trimMat);
  baseB.position.set(-1.10, 0.16, 0); grp.add(baseB);

  const bedroomGLB = loadGLB('hero_bedroom_1am', { h: 1.05, x: -0.08, y: 0.10, z: 0.05, ry: 1.18, envMapIntensity: 0.95 });
  grp.add(bedroomGLB.group);

  scene.add(grp);
  return { group: grp };
}

/**
 * Build animated 05:30 AM high-pressure hose water stream + rising hot fish-soup steam wisps.
 */
function buildDawnWaterAndSteam(scene, { basePos = [2.35, 0, 0.45] } = {}) {
  const grp = new THREE.Group();
  grp.position.set(...basePos);

  // Translucent arcing water jet streaming from hose onto wet asphalt
  const jetCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.35, 0.28, 0.12),
    new THREE.Vector3(-0.98, 0.42, 0.48),
    new THREE.Vector3(-1.68, 0.04, 0.72)
  );
  const jetMat = new THREE.MeshBasicMaterial({ color: '#c8ecff', transparent: true, opacity: 0.42, depthWrite: false });
  const jetMesh = new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 20, 0.016, 6, false), jetMat);
  grp.add(jetMesh);

  // Fine water splash droplets near nozzle impact zone
  const splashTex = signTex((g, cw, ch) => {
    const rg = g.createRadialGradient(cw / 2, ch / 2, 2, cw / 2, ch / 2, cw * 0.46);
    rg.addColorStop(0.0, 'rgba(220,244,255,0.85)');
    rg.addColorStop(0.5, 'rgba(180,226,252,0.35)');
    rg.addColorStop(1.0, 'rgba(180,226,252,0.0)');
    g.fillStyle = rg; g.fillRect(0, 0, cw, ch);
  }, 128, 128);

  const splashes = [];
  for (let i = 0; i < 8; i++) {
    const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: splashTex, transparent: true, opacity: 0.35, depthWrite: false }));
    sm.scale.set(0.28, 0.22, 1);
    grp.add(sm);
    splashes.push({ sp: sm, phase: i / 8, ox: (i % 3 - 1) * 0.18, oz: ((i * 3) % 5 - 2) * 0.08 });
  }

  // Rising translucent warm steam puffs above the 05:30 AM hot soup pot (around local x = +0.52, y = 0.78)
  const steamTex = signTex((g, cw, ch) => {
    const rg = g.createRadialGradient(cw / 2, ch / 2, 4, cw / 2, ch / 2, cw * 0.48);
    rg.addColorStop(0.0, 'rgba(255,244,228,0.58)');
    rg.addColorStop(0.55, 'rgba(235,238,244,0.22)');
    rg.addColorStop(1.0, 'rgba(235,238,244,0.0)');
    g.fillStyle = rg; g.fillRect(0, 0, cw, ch);
  }, 128, 128);

  const steams = [];
  for (let i = 0; i < 10; i++) {
    const stSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0.0, depthWrite: false }));
    grp.add(stSp);
    steams.push({ sp: stSp, phase: i / 10, drift: (i % 2 === 0 ? 1 : -1) * (0.06 + (i % 3) * 0.03) });
  }

  scene.add(grp);
  return {
    group: grp,
    update(t, strength) {
      grp.visible = strength > 0.01;
      if (!grp.visible) return;
      jetMat.opacity = strength * (0.36 + 0.10 * Math.sin(t * 14.0));
      for (const s of splashes) {
        const p = (t * 1.9 + s.phase) % 1;
        s.sp.position.set(-1.68 + s.ox - p * 0.25, 0.05 + Math.sin(p * Math.PI) * 0.22, 0.72 + s.oz + p * 0.12);
        s.sp.material.opacity = strength * (1 - p) * 0.36;
      }
      for (const st of steams) {
        const p = (t * 0.42 + st.phase) % 1;
        st.sp.position.set(0.46 + Math.sin(t * 1.1 + st.phase * 6) * st.drift, 0.76 + p * 1.05, 0.04 + Math.cos(t * 0.9 + st.phase * 5) * 0.06);
        const sc = 0.22 + p * 0.56;
        st.sp.scale.set(sc, sc * 1.25, 1);
        st.sp.material.opacity = strength * Math.sin(p * Math.PI) * 0.34;
      }
    },
  };
}

export const daynight = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, {
      sky: null, fov: 35, near: 0.05, far: 260,
      look: { exposure: 1.02, bloom: 0.50, threshold: 0.90, knee: 0.55, contrast: 1.14, saturation: 1.05, vignette: 0.44, grain: 0.032 },
    });
    const { scene, cam } = st;
    const W = paperWorld(scene, {
      key: '#7ca8e0', keyDir: [-0.35, 0.72, 0.52], keyI: 1.35,
      sky: '#0c182c', ground: '#040812', hemiI: 0.24,
      fog: '#040812', density: 0.022,
      lamp: '#ff962e', lampI: 2.8, lampR: 9.0, lampP: [-4.6, 2.0, 8.4],
    });
    scene.fog = new THREE.FogExp2('#040812', 0.022);
    const pbr = addPBRStageLights(scene, {
      ctx, envMode: 'night', envI: 0.65,
      sky: '#1d3454', ground: '#050810', hemiI: 0.28,
      key: '#78b4f0', keyI: 1.8, keyPos: [-2.5, 6.5, 4.5],
      rim: '#6ec8f2', rimI: 1.5, rimPos: [-4.0, 3.5, -3.0],
      spot: '#ff9c38', spotI: 4.2, spotPos: [2.4, 2.4, 0.6], spotDist: 10,
      shadowExtent: 12, shadowFar: 30,
    });
    const skyBg = backdrop(W, { top: '#040914', mid: '#122036', bottom: '#384e66', horizon: 0.16 });
    scene.add(skyBg);

    // Full 1:1 Xiao 1st Road with animated 3D corrugated steel shutters ready to pull COMPLETELY shut at 13:00!
    // No permanently parked truck here — we mount an animated dawn truck separately so it drives away before 13:00 empty noon!
    const street = buildXiaoFirstRoad1to1(scene, ctx, W, {
      zStart: 12.0, bays: 9, daytime: false,
      leftSide: true, rightSide: true, endClosure: true, cables: true,
      lampsOn: true, animatedShutters: true, shuttersClosed: false,
      parkedBlueTruck: null,
      parkedReeferTruck: null,
      hazardLights: false,
      roadSignBay: 1,
    });

    // Separate dawn delivery truck that leaves down the street as noon approaches (ZERO overlap with 13:00 clock!)
    const dawnTruck = loadGLB('hero_taiwan_truck', { h: 2.15, x: -2.05, y: 0, z: -6.2, ry: 0.02, envMapIntensity: 0.95 });
    scene.add(dawnTruck.group);

    // 00:45 AM Enclosed Taiwanese Cutaway Bedroom tucked cleanly inside left bay i=1 (z = +8.45, behind Beat 2 noon camera!)
    const bedroom = buildCutawayBedroom(scene, { x: -5.08, y: 0.14, z: 8.45 });
    bedroom.lampL = street.useExtraLight('#ff9a3c', 4.6, 5.2, 1.8, -5.08 - 0.25, 0.14 + 1.45, 8.45 - 0.35);

    // Street-Corner 24-Hour Bronze Chronometer standing cleanly on the left sidewalk edge (clear of center lane & shutter doors!)
    const clockGLB = loadGLB('hero_clock_24h', { h: 1.82, x: -2.42, y: 0, z: -3.4, ry: Math.PI + 0.35, envMapIntensity: 1.12 });
    scene.add(clockGLB.group);

    // 05:30 AM Dawn Washdown Hose + Broom + Wet Floor Sign + Hot-Soup Breakfast Table + Water Jet & Soup Steam
    const dawnSet = loadGLB('hero_dawn_wash_set', { h: 1.38, x: 2.35, y: 0, z: 0.45, ry: -0.48, envMapIntensity: 1.12 });
    scene.add(dawnSet.group);
    const waterSteam = buildDawnWaterAndSteam(scene, { basePos: [2.35, 0, 0.45] });
    const auctioneer = makeStandee(ctx, 'cast_auctioneer_inspect', { h: 1.72, x: 3.35, y: 0.14, z: 0.82, ry: -0.64 });
    scene.add(auctioneer.group);

    const dust = makeDust(scene, { color: '#F7F3E8', color2: '#38BDF8', count: 75 });

    // Beat 0: 00:45 Enclosed Indoor Bedroom (zero pillar blockage!) -> Beat 1: 05:30 Washdown Jet & Steaming Soup -> Beat 2: 13:00 Shuttered Empty Noon Alley
    const camRig = rig(cam, [
      { p: [-1.72, 1.56, 8.72], t: [-5.10, 0.96, 8.42], fov: 36 },
      { p: [-0.35, 1.66, 4.15], t: [2.15, 0.92, 0.38], fov: 35, ease: 2.6 },
      { p: [0.22, 1.85, 4.65], t: [-0.15, 1.48, -9.2], fov: 36, ease: 2.6 },
    ], {
      drift(s, P) { P.x += Math.sin(s.t * 0.22) * 0.05; P.y += Math.cos(s.t * 0.17) * 0.02; },
    });

    const colNight = new THREE.Color('#4a82cc');
    const colDawn = new THREE.Color('#ffaa4f');
    const colNoon = new THREE.Color('#e2eaf4');
    const fogNight = new THREE.Color('#040812');
    const fogDawn = new THREE.Color('#282224');
    const fogNoon = new THREE.Color('#7f8e9e');
    const skyNoon = new THREE.Color('#9ab0c8');
    const skyNight = new THREE.Color('#1d3454');
    const tmpCol = new THREE.Color();
    const tmpFog = new THREE.Color();
    const tmpSky = new THREE.Color();

    const sh = shell(ctx, st, 'daynight', { scrimStrength: 0.44 });
    return {
      update(s) {
        W.tick(s, cam);
        street.update(s.t);
        if (dust.U) dust.U.uT.value = s.t;

        const b1 = s.k(1, 0.1, 1.5, E.io2);
        const b2 = s.k(2, 0.1, 2.0, E.io3);

        // Real-time 24h lighting & fog evolution: Deep Midnight (00:45) -> Golden Dawn (05:30) -> Overcast Keelung Noon (13:00)
        tmpCol.copy(colNight).lerp(colDawn, b1).lerp(colNoon, b2);
        tmpSky.copy(skyNight).lerp(colDawn, b1 * 0.45).lerp(skyNoon, b2);
        pbr.keyL.color.copy(tmpCol);
        pbr.hemi.color.copy(tmpSky);
        pbr.hemi.intensity = 0.28 + 0.45 * b1 + 1.05 * b2;
        pbr.keyL.intensity = 1.6 + 1.2 * b1 + 1.2 * b2;
        scene.environmentIntensity = 0.65 + 0.25 * b1 + 0.45 * b2;

        tmpFog.copy(fogNight).lerp(fogDawn, b1).lerp(fogNoon, b2);
        const dens = 0.022 - 0.004 * b1 - 0.008 * b2;
        if (scene.fog) {
          scene.fog.color.copy(tmpFog);
          scene.fog.density = dens;
        }
        W.set({ fog: '#' + tmpFog.getHexString(), density: dens });

        // Physically pull down ALL 3D corrugated steel roller shutters on both sides at 13:00!
        street.setShuttersClosed(b2);
        street.lampCones.forEach((lp) => {
          lp.cone.u.uA.value = lp.baseOp * (1 - b2);
        });

        // Dawn truck smoothly drives away down Xiao 1st Road & disappears before 13:00 empty noon settles!
        dawnTruck.group.position.z = -6.2 - b2 * 28.0;
        dawnTruck.group.visible = b2 < 0.72;

        // Dawn washdown water spray & hot soup steam active during 05:30 Beat 1, cleared by 13:00 noon
        const dawnActive = clamp(b1 * (1 - b2 * 1.6));
        waterSteam.update(s.t, dawnActive);
        dawnSet.group.visible = b2 < 0.65;
        auctioneer.group.visible = b2 < 0.65;
        bedroom.lampL.intensity = 4.6 * (1 - b1 * 0.8);

        pbr.ptL.position.set(2.4, 2.4, 0.6);
        pbr.ptL.intensity = 4.2 * dawnActive;
        clockGLB.group.rotation.y = Math.PI + 0.35 - 0.20 * b1 + 0.22 * b2 + Math.sin(s.t * 0.4) * 0.03;
        auctioneer.group.rotation.y = -0.64 + Math.sin(s.t * 1.3) * 0.028;

        camRig(s);
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
