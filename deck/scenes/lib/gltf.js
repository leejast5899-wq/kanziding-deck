// Offline GLB loader + Procedural Cinema HDRI IBL (PMREMGenerator) for kanziding-deck
import * as THREE from 'three';
import { GLTFLoader } from '@three-addons/GLTFLoader.js';

const loader = new GLTFLoader();
const modelCache = new Map();
const pendingCache = new Map();
const envCache = new WeakMap();
const nightUpgradeCallbacks = new WeakMap();

export const IS_MOBILE = typeof window !== 'undefined' && (
  (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) ||
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '')
);
export const isLowPowerGPU = () => IS_MOBILE || (typeof window !== 'undefined' && !!window.__GPU_TIER && window.__GPU_TIER !== 'high');
const texAniso = () => (IS_MOBILE ? 2 : (isLowPowerGPU() ? 4 : 8));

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
      bg: '#03060d',
      panels: [
        // Overhead warm 2700K halogen market strip (crisp specular reflections on wet asphalt & fish)
        { pos: [0, 7, 0.5], rot: [Math.PI / 2, 0, 0], size: [8.5, 3.6], col: '#ffaa44', k: 4.2 },
        // Right warm brick/shopfront spill
        { pos: [8, 2.5, 0], rot: [0, -Math.PI / 2, 0], size: [8, 4.2], col: '#c85e28', k: 1.65 },
        // Left cool Keelung rainy harbor edge rim
        { pos: [-8, 3.5, -1], rot: [0, Math.PI / 2, 0], size: [9, 5], col: '#48b4e6', k: 1.75 },
        // Rear subtle warm street sign glow
        { pos: [0, 3.2, -8], rot: [0, 0, 0], size: [7, 3.0], col: '#ffd294', k: 1.6 },
        // Deep wet asphalt dark floor bounce
        { pos: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], size: [14, 14], col: '#070b14', k: 0.28 },
      ],
    },
    noir: {
      bg: '#020408',
      panels: [
        { pos: [0, 7.5, 0], rot: [Math.PI / 2, 0, 0], size: [5.0, 5.0], col: '#ffba58', k: 5.4 },
        { pos: [-8, 2.5, -2], rot: [0, Math.PI / 2, 0], size: [6.5, 3.8], col: '#3ea4d4', k: 1.45 },
        { pos: [8, 2.0, 2], rot: [0, -Math.PI / 2, 0], size: [5.5, 3.2], col: '#d98438', k: 1.35 },
        { pos: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], size: [12, 12], col: '#06080d', k: 0.22 },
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
  // Skip double PMREM rebuild on mobile/iGPU to prevent VRAM spike & stutter
  if (!isLowPowerGPU() && (mode === 'night' || mode === 'noir') && typeof window !== 'undefined' && window.__ASSETS?.env_night_keelung) {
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
          color: mode === 'noir' ? new THREE.Color(0.28, 0.30, 0.36) : new THREE.Color(0.42, 0.46, 0.54),
          side: THREE.BackSide,
        });
        upScene.add(new THREE.Mesh(skyGeo, skyMat));
        // Keep warm overhead Keelung halogen softbox accent for crisp wet-asphalt & fish highlights
        const boxMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffaa46').multiplyScalar(3.4), side: THREE.DoubleSide });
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
  shadowExtent = 7.5, shadowFar = 24,
} = {}) {
  const lowPower = isLowPowerGPU();
  const renderer = ctx?.gfx?.r || null;
  if (renderer) {
    renderer.shadowMap.enabled = !lowPower;
    if (!lowPower) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const envTex = getCinemaEnv(renderer, envMode);
    if (envTex) {
      scene.environment = envTex;
      scene.environmentIntensity = envI;
      if (!lowPower && (envMode === 'night' || envMode === 'noir')) {
        let set = nightUpgradeCallbacks.get(renderer);
        if (!set) { set = new Set(); nightUpgradeCallbacks.set(renderer, set); }
        set.add(scene);
      }
    }
  }
  const hemi = new THREE.HemisphereLight(sky, ground, hemiI);
  const keyL = new THREE.DirectionalLight(key, keyI);
  keyL.position.set(...keyPos);
  keyL.castShadow = !lowPower;
  const smSize = 1024;
  keyL.shadow.mapSize.set(smSize, smSize);
  keyL.shadow.camera.left = -shadowExtent;
  keyL.shadow.camera.right = shadowExtent;
  keyL.shadow.camera.top = shadowExtent;
  keyL.shadow.camera.bottom = -shadowExtent;
  keyL.shadow.camera.near = 0.5;
  keyL.shadow.camera.far = shadowFar;
  keyL.shadow.bias = -0.0006;
  keyL.shadow.normalBias = 0.02;
  const rimL = new THREE.DirectionalLight(rim, rimI);
  rimL.position.set(...rimPos);
  const ptL = new THREE.PointLight(spot, spotI, spotDist, 1.6);
  ptL.position.set(...spotPos);
  scene.add(hemi, keyL, rimL, ptL);
  // Uniform FogExp2 across every 3D scene so Three.js NEVER recompiles PBR shaders on scene switches
  if (!scene.fog) {
    scene.fog = new THREE.FogExp2(envMode === 'day' ? '#172233' : '#040812', envMode === 'day' ? 0.008 : 0.015);
  }
  return { hemi, keyL, rimL, ptL };
}

export function hasGLB(key) {
  return Boolean(key) && (
    modelCache.has(key) ||
    pendingCache.has(key) ||
    Boolean(typeof window !== 'undefined' && window.__ASSETS && window.__ASSETS[key])
  );
}

/**
 * Load an embedded `.glb` asset from `deck/assets/<key>.glb` into a positioned THREE.Group.
 * Deduplicates concurrent in-flight parses so repeated buildings share ONE parsed geometry/texture set,
 * frees the raw Base64 data URI from JS heap after parse (critical for iOS Safari RAM), and normalizes height to `h`.
 */
export function loadGLB(key, {
  h = 1.72, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0,
  envMapIntensity = 1.25, centerXZ = true, castShadow = true, onReady = null,
} = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.set(rx, ry, rz);

  const hasCached = modelCache.has(key);
  const hasPending = pendingCache.has(key);
  const uri = typeof window !== 'undefined' && window.__ASSETS && window.__ASSETS[key];
  if (!hasCached && !hasPending && !uri) return { group: grp, ready: false };

  const mount = (entry) => {
    const { scene: srcScene, box, size, center } = entry;
    const model = srcScene.clone(true);
    const doCast = castShadow && (!isLowPowerGPU() || h < 4.0);
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = doCast;
        node.receiveShadow = true;
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const m of mats) {
            if ('envMapIntensity' in m) m.envMapIntensity = envMapIntensity;
          }
        }
      }
    });
    const s = size.y > 1e-4 ? h / size.y : 1;
    model.scale.setScalar(s);
    model.position.set(centerXZ ? -center.x * s : 0, -box.min.y * s, centerXZ ? -center.z * s : 0);
    grp.add(model);
    if (onReady) onReady(model, grp);
  };

  if (hasCached) {
    mount(modelCache.get(key));
  } else if (hasPending) {
    pendingCache.get(key).push(mount);
  } else {
    const waiters = [mount];
    pendingCache.set(key, waiters);
    const buf = dataUriToArrayBuffer(uri);
    loader.parse(buf, '', (gltf) => {
      const aniso = texAniso();
      const lowPower = isLowPowerGPU();
      gltf.scene.traverse((node) => {
        if (node.isMesh && node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const m of mats) {
            if (m.aoMap && 'aoMapIntensity' in m) m.aoMapIntensity = 1.15;
            if (lowPower && 'clearcoat' in m) m.clearcoat = 0;
            for (const tk of ['map', 'normalMap', 'roughnessMap']) {
              if (m[tk]) m[tk].anisotropy = aniso;
            }
          }
        }
      });
      gltf.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const entry = { scene: gltf.scene, box, size, center };
      modelCache.set(key, entry);
      pendingCache.delete(key);
      // Release large Base64 string from JS heap now that GPU geometry/textures are parsed & cached
      if (typeof window !== 'undefined' && window.__ASSETS && window.__ASSETS[key]) {
        delete window.__ASSETS[key];
      }
      for (const fn of waiters) fn(entry);
    }, (err) => {
      pendingCache.delete(key);
      console.error(`[loadGLB] failed to parse "${key}":`, err);
    });
  }
  return { group: grp, ready: true };
}

/**
 * Render N repeated copies of an embedded `.glb` using GPU `THREE.InstancedMesh` (one draw call per sub-mesh
 * across ALL placements instead of N × sub-meshes). Crucial for staying under the mobile <100 draw-call 60 FPS budget.
 */
export function mountInstancedGLB(key, placements, {
  h = 1.72, centerXZ = true, castShadow = false, envMapIntensity = 1.0,
} = {}) {
  const grp = new THREE.Group();
  if (!placements || !placements.length) return { group: grp, updateAll: () => {} };

  const hasCached = modelCache.has(key);
  const hasPending = pendingCache.has(key);
  const uri = typeof window !== 'undefined' && window.__ASSETS && window.__ASSETS[key];
  if (!hasCached && !hasPending && !uri) return { group: grp, updateAll: () => {} };

  let instMeshes = [];
  let cachedEntry = null;
  const _mPlace = new THREE.Matrix4();
  const _mNorm = new THREE.Matrix4();
  const _mFinal = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scl = new THREE.Vector3(1, 1, 1);

  const applyMatrices = (list) => {
    if (!cachedEntry || !instMeshes.length) return;
    const { box, size, center } = cachedEntry;
    const s = size.y > 1e-4 ? h / size.y : 1;
    _mNorm.makeTranslation(centerXZ ? -center.x * s : 0, -box.min.y * s, centerXZ ? -center.z * s : 0);
    _mNorm.multiply(new THREE.Matrix4().makeScale(s, s, s));

    for (let pi = 0; pi < list.length; pi++) {
      const p = list[pi];
      _pos.set(p.x || 0, p.y || 0, p.z || 0);
      _euler.set(p.rx || 0, p.ry || 0, p.rz || 0);
      _quat.setFromEuler(_euler);
      _mPlace.compose(_pos, _quat, _scl);
      for (const item of instMeshes) {
        _mFinal.copy(_mPlace).multiply(_mNorm).multiply(item.localMatrix);
        item.mesh.setMatrixAt(pi, _mFinal);
      }
    }
    for (const item of instMeshes) {
      item.mesh.instanceMatrix.needsUpdate = true;
    }
  };

  const buildInstances = (entry) => {
    cachedEntry = entry;
    entry.scene.updateMatrixWorld(true);
    const doCast = castShadow && !isLowPowerGPU();
    instMeshes = [];
    entry.scene.traverse((node) => {
      if (!node.isMesh || !node.geometry) return;
      const srcMat = node.material;
      let mat = srcMat;
      if (Array.isArray(srcMat)) {
        mat = srcMat.map((m) => {
          const c = m.clone();
          if ('envMapIntensity' in c) c.envMapIntensity = envMapIntensity;
          return c;
        });
      } else if (srcMat) {
        mat = srcMat.clone();
        if ('envMapIntensity' in mat) mat.envMapIntensity = envMapIntensity;
      }
      const im = new THREE.InstancedMesh(node.geometry, mat, placements.length);
      im.castShadow = doCast;
      im.receiveShadow = true;
      im.frustumCulled = false; // Bounding sphere covers all bays along the 48m street
      grp.add(im);
      instMeshes.push({ mesh: im, localMatrix: node.matrixWorld.clone() });
    });
    applyMatrices(placements);
  };

  if (hasCached) {
    buildInstances(modelCache.get(key));
  } else if (hasPending) {
    pendingCache.get(key).push(buildInstances);
  } else {
    const waiters = [buildInstances];
    pendingCache.set(key, waiters);
    const buf = dataUriToArrayBuffer(uri);
    loader.parse(buf, '', (gltf) => {
      const aniso = texAniso();
      const lowPower = isLowPowerGPU();
      gltf.scene.traverse((node) => {
        if (node.isMesh && node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const m of mats) {
            if (m.aoMap && 'aoMapIntensity' in m) m.aoMapIntensity = 1.15;
            if (lowPower && 'clearcoat' in m) m.clearcoat = 0;
            for (const tk of ['map', 'normalMap', 'roughnessMap']) {
              if (m[tk]) m[tk].anisotropy = aniso;
            }
          }
        }
      });
      gltf.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const entry = { scene: gltf.scene, box, size, center };
      modelCache.set(key, entry);
      pendingCache.delete(key);
      if (typeof window !== 'undefined' && window.__ASSETS && window.__ASSETS[key]) {
        delete window.__ASSETS[key];
      }
      for (const fn of waiters) fn(entry);
    }, (err) => {
      pendingCache.delete(key);
      console.error(`[mountInstancedGLB] failed to parse "${key}":`, err);
    });
  }

  return { group: grp, updateAll: applyMatrices };
}
