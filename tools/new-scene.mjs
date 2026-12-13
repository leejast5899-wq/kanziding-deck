// Scaffold a new scene + its recap slide — the fast path to "see my first slide".
// Usage: npm run new-scene -- <id> ["Scene title"]
//   1. writes deck/scenes/<id>.js (a lit paper diorama that needs no art assets; one camera key per story beat)
//   2. registers it in deck/scenes/index.js (before the finale, if there is one)
//   3. adds a SCRIPT entry (2 story beats) and a SLIDES entry to deck/script.js — edit the words, then
//      npm run lint && npm run build, open docs/index.html#<id>-3 (or press S on the scene) to see the slide.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const validId = (id) => /^[a-z][a-z0-9]*$/.test(id);

export function sceneTemplate(id) {
  return `// ${id} — scaffolded by tools/new-scene.mjs. A placeholder paper diorama: replace the set pieces, keep the pattern
// (words come from deck/script.js via shell(); one camera key per story beat; the recap slide is added automatically).
import * as THREE from 'three';
import { stage, E } from '@engine/scene.js';
import { byId } from '../script.js';
import { shell } from './lib/shell.js';
import { rig } from './lib/kit.js';
import { paperWorld, paperMat, card, backdrop } from './lib/paper.js';

const S = byId('${id}');
export const ${id} = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const st = stage(ctx, { sky: null, fov: 32, near: 0.05, far: 400,
      look: { exposure: 0.95, bloom: 0.5, threshold: 1.0, contrast: 1.08, saturation: 1.05, vignette: 0.35, grain: 0.035 } });
    const { scene, cam } = st; scene.add(cam);
    const W = paperWorld(scene, { key: '#ffe6c4', keyDir: [0.5, 0.7, 0.4], keyI: 2.0, sky: '#9fb3d8', ground: '#4a3f36', hemiI: 0.4, fog: '#d7dfee', density: 0.03 });
    scene.add(backdrop(W, { top: '#3b4f86', mid: '#9fb3d8', bottom: '#f1d9b8', horizon: 0.22 }));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), paperMat(W, { color: '#cfc3a8', color2: '#bfb193', trans: 0, mottle: 0.6 }));
    ground.rotation.x = -Math.PI / 2; scene.add(ground);
    // layered cut-paper hills + a few standing cards: placeholders for your set
    [['#6f8a6a', 14, 3.2, -14], ['#58745a', 10, 2.4, -9], ['#46614b', 7, 1.6, -5]].forEach(([c, w, h, z], i) => {
      const hill = new THREE.Mesh(card([[-w, 0], [-w * 0.4, h * 0.8], [0, h], [w * 0.5, h * 0.6], [w, 0]], 0.03), paperMat(W, { color: c, color2: c, trans: 0.2 }));
      hill.position.set((i - 1) * 2, 0, z); scene.add(hill);
    });
    const cards = [0, 1, 2].map((i) => { const m = new THREE.Mesh(card([[-0.35, 0], [0.35, 0], [0.35, 1.1], [-0.35, 1.1]], 0.02), paperMat(W, { color: ['#e9dfc9', '#f2c87a', '#9fc0e8'][i], trans: 0.3, gold: 0.4 }));
      m.position.set(-1.2 + i * 1.2, 0, -1 - i * 0.3); m.rotation.y = (i - 1) * 0.25; scene.add(m); return m; });
    const n = S.beats.filter((b) => !b.phone).length;
    const cut = rig(cam, Array.from({ length: n }, (_, b) => ({ p: [Math.sin(b * 0.7) * 2.4, 1.5 + b * 0.15, 6.5 - b * 0.8], t: [0, 0.7, -1.5], fov: 32 })));
    const sh = shell(ctx, st, '${id}');
    return {
      update(s) {
        cut(s); W.tick(s, cam);
        cards.forEach((m, i) => { m.position.y = 0.05 * Math.sin(s.t * 1.2 + i) * s.k(0, 0, 1.5, E.io2); });
        sh.update(s);
      },
      render(rt, s) { st.render(rt, s); },
    };
  },
};
`;
}

export function registerScene(indexSrc, id) {
  if (new RegExp(`import \\{ ${id} \\} from`).test(indexSrc)) return indexSrc;
  let out = indexSrc.replace(/(export const SCENES = \[)/, `import { ${id} } from './${id}.js';\n$1`);
  out = out.replace(/export const SCENES = \[([^\]]*)\]/, (m, list) => {
    const items = list.split(',').map((x) => x.trim()).filter(Boolean); const k = items.indexOf('finale');
    if (k >= 0) items.splice(k, 0, id); else items.push(id); return `export const SCENES = [${items.join(', ')}]`;
  });
  return out;
}

export function scriptStub(id, title = id) {
  return {
    scene: {
      id, title, place: '地點・時間', core: '這一場要讓觀眾帶走的一個重點。', enterWith: 'fade', bed: 'journey', heroBeat: 1,
      beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 10, hold: 3 }],
      headlines: ['', '一句重點'],
      captions: ['旁白第一句：主角來到這裡，遇到一個問題。', '旁白第二句：夥伴長出一種新能力，問題解開了。'],
      notes: ['講者備註：這一拍要講的事。', '講者備註：主戲，把重點講清楚。'],
      sources: [null, null], illustration: [false, true],
    },
    slide: { title, points: ['第一個重點', '第二個重點', '第三個重點'], cap: '主角拿出手機，記下這一課。', note: '講者備註：照著投影片把重點收一次。' },
  };
}

const lit = (v) => JSON.stringify(v, null, 0).replace(/"([a-zA-Z_]\w*)":/g, '$1: ').replace(/,(?=[\w"[{])/g, ', ');
export function insertScript(src, id, title) {
  if (new RegExp(`id: '${id}'`).test(src) || new RegExp(`id: "${id}"`).test(src)) return src;
  const { scene, slide } = scriptStub(id, title);
  const entry = `  ${lit(scene).replace(/"/g, "'")},\n`;
  const fin = src.search(/\n\s*\{\s*(\/\/[^\n]*\n\s*)*id: 'finale'/);
  let out = fin >= 0 ? src.slice(0, fin + 1) + entry + src.slice(fin + 1) : src.replace(/\n\];/, `\n${entry}];`);
  out = out.replace(/export const SLIDES = \{\n?/, (m) => `${m.endsWith('\n') ? m : m + '\n'}  ${id}: ${lit(slide).replace(/"/g, "'")},\n`);
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [id, title] = process.argv.slice(2);
  if (!id || !validId(id)) { console.error('usage: npm run new-scene -- <id> ["Scene title"]   (id: lower-case letters/digits, e.g. harbor)'); process.exit(1); }
  const scenes = new URL('../deck/scenes/', import.meta.url), file = new URL(`${id}.js`, scenes);
  if (existsSync(file)) { console.error(`deck/scenes/${id}.js already exists`); process.exit(1); }
  writeFileSync(file, sceneTemplate(id));
  const idx = new URL('index.js', scenes); writeFileSync(idx, registerScene(readFileSync(idx, 'utf8'), id));
  const sp = new URL('../deck/script.js', import.meta.url); writeFileSync(sp, insertScript(readFileSync(sp, 'utf8'), id, title || id));
  console.log(`created deck/scenes/${id}.js, registered it, and added SCRIPT + SLIDES entries for "${id}".
next: edit the words in deck/script.js → npm run lint → npm run build → open docs/index.html#${id}-3 (or press S) to see the slide.`);
}
