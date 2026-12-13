// Embedded image assets and clickable links that sit over the WebGL stage.
import * as THREE from 'three';

export function assetTexture(name, { srgb = true, aniso = 8 } = {}) {
  const src = (window.__ASSETS || {})[name];
  const tex = new THREE.Texture();
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const ready = new Promise((res) => {
    if (!src) { console.warn('missing asset', name); res(tex); return; }
    const im = new Image();
    im.onload = () => { tex.image = im; tex.needsUpdate = true; res(tex); };
    im.onerror = () => { console.warn('asset decode failed', name); res(tex); };
    im.src = src;
  });
  tex.userData.ready = ready; tex.userData.aspect = 1;
  ready.then(() => { if (tex.image) tex.userData.aspect = tex.image.width / tex.image.height; });
  return tex;
}

// A link pill placed in logical 1920x1080 coordinates. Scenes call place() every update;
// the deck hides every link that was not placed this frame.
export function createLinks(view) {
  const all = [];
  const ui = () => document.getElementById('ui');
  function link({ href, label, sub = '', align = 'left', cls = '', html = '', title = '' }) {
    const a = document.createElement('a');
    a.className = 'deck-link' + (cls ? ' ' + cls : ''); if (title) { a.title = title; a.setAttribute('aria-label', title); } a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.innerHTML = html || `<b>${label}</b>${sub ? `<span>${sub}</span>` : ''}<i>↗</i>`;
    for (const ev of ['pointerdown', 'pointerup', 'click', 'mousedown']) a.addEventListener(ev, (e) => e.stopPropagation());
    a.style.opacity = '0'; a.style.pointerEvents = 'none';
    const L = { a, want: 0, x: 0, y: 0, k: 1, shown: -1, align, attached: false,
      place(x, y, alpha = 1, k = 1) { if (api.muted) return L; L.x = x; L.y = y; L.want = alpha; L.k = k; return L; } };   // k: extra scale (e.g. a zooming slide)
    all.push(L); return L;
  }
  function apply() {
    const root = ui(); if (!root) return;
    const cw = root.clientWidth || innerWidth, ch = root.clientHeight || innerHeight;
    for (const L of all) {
      if (!L.attached) { root.append(L.a); L.attached = true; }
      const al = Math.min(1, L.want);
      if (al > 0.01) {
        const px = (L.x - view.x0) / view.w * cw, py = (L.y - view.y0) / view.h * ch, s = (view.h ? ch / view.h : 1) * L.k;
        L.a.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(${L.align === 'center' ? '-50%' : L.align === 'right' ? '-100%' : '0'}, 0) scale(${s.toFixed(4)})`;
        L.a.style.transformOrigin = L.align === 'center' ? 'top center' : L.align === 'right' ? 'top right' : 'top left';
      }
      if (Math.abs(al - L.shown) > 0.004) { L.a.style.opacity = al.toFixed(3); L.a.style.pointerEvents = al > 0.5 ? 'auto' : 'none'; L.shown = al; }
      L.want = 0;
    }
  }
  // muted: off-screen warm-up draws must not place links (they would flash over the scene that is actually playing)
  const api = { link, apply, all, muted: false };
  return api;
}
