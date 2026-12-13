// Offline GLB loader + Procedural Cinema HDRI IBL (PMREMGenerator) for kanziding-deck
import * as THREE from 'three';
import { GLTFLoader } from '@three-addons/GLTFLoader.js';

const loader = new GLTFLoader();
const modelCache = new Map();
const envCache = new WeakMap();
const nightUpgradeCallbacks = new WeakMap();

function dataUriToArrayBuffer(uri) {
  const b64 = uri.slice(uri.indexOf(',') + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/**
 * Generate a cached studio HDRI environment cubemap via PMREMGenerator so all Blender PBR
 * metallic, wet ice, ceramic, glass, and bronze surfaces catch real cinema specular reflections.
 * Modes: 'night' (halogen amber + Keelung slate blue), 'day' (overcast rain-city), 'blueprint' (cool cyan + amber), 'noir' (dramatic overhead spot).
 */
export function getCinemaEnv(renderer, mode = 'night') {
  if (!renderer) return null;
  let byMode = envCache.get(renderer);
  if (!byMode) {
    byMode = new Map();
    envCache.set(renderer, byMode);
  }
  if (byMode.has(mode)) return byMode.get(mode);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const palettes = {
    night: {
      bg: '#08101c',
      panels: [
        // Overhead warm halogen market softbox strip
        { pos: [0, 7, 0.5], rot: [Math.PI / 2, 0, 0], size: [10, 4.5], col: '#ffba5c', k: 4.8 },
        // Right warm brick bounce
        { pos: [8, 2.5, 0], rot: [0, -Math.PI / 2, 0], size: [9, 5], col: '#d96e3a', k: 2.2 },
        // Left cool Keelung harbor skylight strip
        { pos: [-8, 3.5, -1], rot: [0, Math.PI / 2, 0], size: [10, 6], col: '#58c0e6', k: 2.6 },
        // Rear subtle golden rim
        { pos: [0, 3.2, -8], rot: [0, 0, 0], size: [8, 3.5], col: '#ffe2b0', k: 2.4 },
        // Wet asphalt warm/blue floor bounce
        { pos: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], size: [14, 14], col: '#182436', k: 0.75 },
      ],
    },
    noir: {
      bg: '#040508',
      panels: [
        { pos: [0, 7.5, 0], rot: [Math.PI / 2, 0, 0], size: [5.5, 5.5], col: '#ffc46b', k: 6.2 },
        { pos: [-8, 2.5, -2], rot: [0, Math.PI / 2, 0], size: [7, 4], col: '#48b0dc', k: 2.0 },
        { pos: [8, 2.0, 2], rot: [0, -Math.PI / 2, 0], size: [6, 3.5], col: '#e89b4a', k: 1.8 },
        { pos: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], size: [12, 12], col: '#0c0f16', k: 0.45 },
      ],
    },
    day: {
      bg: '#4e6074',
      panels: [
        { pos: [0, 7, 0], rot: [Math.PI / 2, 0, 0], size: [14, 14], col: '#dbe8f5', k: 2.6 },
        { pos: [-8, 3, 0], rot: [0, Math.PI / 2, 0], size: [10, 6], col: '#8fa9c4', k: 1.6 },
        { pos: [8, 3, 0], rot: [0, -Math.PI / 2, 0], size: [10, 6], col: '#ffdfb8', k: 1.8 },
        { pos: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], size: [14, 14], col: '#3a424d', k: 0.7 },
      ],
    },
    blueprint: {
      bg: '#061224',
      panels: [
        { pos: [0, 7, 0], rot: [Math.PI / 2, 0, 0], size: [12, 8], col: '#7dd3fc', k: 3.4 },
        { pos: [-8, 3, 0], rot: [0, Math.PI / 2, 0], size: [10, 5], col: '#38bdf8', k: 2.8 },
        { pos: [8, 2.5, 1], rot: [0, -Math.PI / 2, 0], size: [8, 4], col: '#ffae42', k: 2.4 },
        { pos: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], size: [14, 14], col: '#0c2038', k: 0.65 },
      ],
    },
  };

  const cfg = palettes[mode] || palettes.night;
  envScene.background = new THREE.Color(cfg.bg);

  for (const p of cfg.panels) {
    const c = new THREE.Color(p.col).multiplyScalar(p.k);
    const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
  }

  const prevTarget = renderer.getRenderTarget();
  const rt = pmrem.fromScene(envScene, 0.035);
  renderer.setRenderTarget(prevTarget);
  pmrem.dispose();

  // Dispose temporary envScene geometries & materials
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });

  byMode.set(mode, rt.texture);

  // Async upgrade for night/noir modes using real Poly Haven street panorama equirectangular texture
  if ((mode === 'night' || mode === 'noir') && typeof window !== 'undefined' && window.__ASSETS?.env_night_keelung) {
    const img = new Image();
    img.onload = () => {
      try {
        const eqTex = new THREE.Texture(img);
        eqTex.colorSpace = THREE.SRGBColorSpace;
        eqTex.mapping = THREE.EquirectangularReflectionMapping;
        eqTex.needsUpdate = true;

        const upScene = new THREE.Scene();
        const skyGeo = new THREE.SphereGeometry(18, 32, 16);
        const skyMat = new THREE.MeshBasicMaterial({
          map: eqTex,
          color: mode === 'noir' ? new THREE.Color(0.55, 0.55, 0.58) : new THREE.Color(0.85, 0.88, 0.96),
          side: THREE.BackSide,
        });
        upScene.add(new THREE.Mesh(skyGeo, skyMat));
        // Keep warm overhead Keelung halogen softbox accent for crisp wet-fish & boot highlights
        const boxMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffba5c').multiplyScalar(3.6), side: THREE.DoubleSide });
        const boxMesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), boxMat);
        boxMesh.position.set(0, 7, 0.5);
        boxMesh.rotation.set(Math.PI / 2, 0, 0);
        upScene.add(boxMesh);

        const p2 = new THREE.PMREMGenerator(renderer);
        p2.compileEquirectangularShader();
        const prevT = renderer.getRenderTarget();
        const rt2 = p2.fromScene(upScene, 0.03);
        renderer.setRenderTarget(prevT);
        p2.dispose();
        skyGeo.dispose(); skyMat.dispose(); eqTex.dispose();
        boxMesh.geometry.dispose(); boxMat.dispose();

        byMode.set(mode, rt2.texture);
        const cbs = nightUpgradeCallbacks.get(renderer);
        if (cbs) {
          for (const sc of cbs) sc.environment = rt2.texture;
        }
      } catch (_) {}
    };
    img.src = window.__ASSETS.env_night_keelung;
  }

  return rt.texture;
}

/**
 * Add physical Three.js cinema lights + real HDRI IBL environment reflections to a scene.
 * Accepts optional `ctx` (or `renderer`) in options so existing callers keep working seamlessly.
 */
export function addPBRStageLights(scene, {
  ctx = null, envMode = 'night', envI = 1.15,
  sky = '#5a78a8', ground = '#1a1410', hemiI = 0.85,
  key = '#ffd296', keyI = 2.8, keyPos = [3.5, 6.0, 4.5],
  rim = '#60c8f5', rimI = 1.9, rimPos = [-4.0, 3.8, -3.5],
  spot = '#ffae42', spotI = 3.2, spotPos = [0, 3.6, 0.5], spotDist = 11,
} = {}) {
  const renderer = ctx?.gfx?.r || null;
  if (renderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const envTex = getCinemaEnv(renderer, envMode);
    if (envTex) {
      scene.environment = envTex;
      scene.environmentIntensity = envI;
      if (envMode === 'night' || envMode === 'noir') {
        let set = nightUpgradeCallbacks.get(renderer);
        if (!set) { set = new Set(); nightUpgradeCallbacks.set(renderer, set); }
        set.add(scene);
      }
    }
  }
  const hemi = new THREE.HemisphereLight(sky, ground, hemiI);
  const keyL = new THREE.DirectionalLight(key, keyI);
  keyL.position.set(...keyPos);
  keyL.castShadow = true;
  keyL.shadow.mapSize.set(2048, 2048);
  keyL.shadow.camera.left = -6;
  keyL.shadow.camera.right = 6;
  keyL.shadow.camera.top = 6;
  keyL.shadow.camera.bottom = -6;
  keyL.shadow.camera.near = 0.5;
  keyL.shadow.camera.far = 18;
  keyL.shadow.bias = -0.0006;
  keyL.shadow.normalBias = 0.02;
  const rimL = new THREE.DirectionalLight(rim, rimI);
  rimL.position.set(...rimPos);
  const ptL = new THREE.PointLight(spot, spotI, spotDist, 1.6);
  ptL.position.set(...spotPos);
  scene.add(hemi, keyL, rimL, ptL);
  return { hemi, keyL, rimL, ptL };
}

/**
 * Load an embedded `.glb` asset from `deck/assets/<key>.glb` into a positioned THREE.Group.
 * Auto-normalizes height to `h`, grounds bottom center at y = 0, and tunes PBR envMapIntensity.
 */
export function loadGLB(key, {
  h = 1.72, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, envMapIntensity = 1.25, centerXZ = true, onReady = null,
} = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.set(rx, ry, rz);

  const uri = typeof window !== 'undefined' && window.__ASSETS && window.__ASSETS[key];
  if (!uri) return { group: grp, ready: false };

  const mount = (srcScene) => {
    const model = srcScene.clone(true);
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const m of mats) {
            if ('envMapIntensity' in m) m.envMapIntensity = envMapIntensity;
            if (m.aoMap && 'aoMapIntensity' in m) m.aoMapIntensity = 1.15;
            for (const tk of ['map', 'normalMap', 'roughnessMap']) {
              if (m[tk]) m[tk].anisotropy = 8;
            }
          }
        }
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const s = size.y > 1e-4 ? h / size.y : 1;
    model.scale.setScalar(s);
    model.position.set(centerXZ ? -center.x * s : 0, -box.min.y * s, centerXZ ? -center.z * s : 0);
    grp.add(model);
    if (onReady) onReady(model, grp);
  };

  if (modelCache.has(key)) {
    mount(modelCache.get(key));
  } else {
    const buf = dataUriToArrayBuffer(uri);
    loader.parse(buf, '', (gltf) => {
      modelCache.set(key, gltf.scene);
      mount(gltf.scene);
    }, (err) => {
      console.error(`[loadGLB] failed to parse "${key}":`, err);
    });
  }
  return { group: grp, ready: true };
}
