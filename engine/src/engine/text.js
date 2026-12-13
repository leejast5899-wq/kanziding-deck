// GPU typography: each text block rasterises its glyphs into its own canvas atlas and draws them as
// instanced quads, so every glyph can move, rotate, blur, clip and change colour inside the WebGL frame.
import * as THREE from 'three';
import { E, clamp } from './util.js';

export const FAMILIES = { sans: 'NotoSansTC', serif: 'NotoSerifTC', mono: 'JetBrainsMono' };
export const FAMILY = FAMILIES.sans;
export const fontCss = (weight, size, fam = 'sans') => `normal ${Math.min(900, Math.max(300, Math.round(weight / 100) * 100))} ${size}px "${FAMILIES[fam] || FAMILY}", "${FAMILY}", sans-serif`;

export async function loadFonts() {
  const F = window.__FONTS || {};
  const jobs = [];
  for (const key of Object.keys(F)) {
    const [fam, w] = key.split('-'); const src = F[key];
    if (!FAMILIES[fam]) continue;
    jobs.push((async () => { try { const f = new FontFace(FAMILIES[fam], `url(${src})`, { weight: String(w) }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font', w, e && e.message); } })());
  }
  await Promise.all(jobs);
  await document.fonts.ready;
}

const VS = `precision highp float; in vec2 position; in vec4 iRect,iUv,iT,iF,iC,iX; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uFlip; uniform vec3 uSh;
out vec2 vUv; out vec4 vC; out vec4 vF; out vec2 vP; out vec2 vClip; flat out vec4 vCell;
void main(){ vec2 c=iRect.xy+iRect.zw*.5; vec2 q=position*iRect.zw*iX.xy*iT.z; q.x+=-q.y*iF.w; float s=sin(iT.w),k=cos(iT.w); q=vec2(q.x*k-q.y*s,q.x*s+q.y*k);
 vec2 p=c+q+iT.xy; vP=p; p+=uSh.xy*uSh.z; vUv=iUv.xy+(position+.5)*iUv.zw; vCell=vec4(iUv.xy,iUv.xy+iUv.zw); vC=iC; vF=iF; vClip=iX.zw;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,uFlip>.5?-p.y:p.y,0.,1.); }`;
const FS = `precision highp float; in vec2 vUv; in vec4 vC,vF; in vec2 vP; in vec2 vClip; flat in vec4 vCell; out vec4 o;
uniform sampler2D tA; uniform vec2 uPx; uniform float uAlpha,uLinear,uGain,uPpu,uShB; uniform vec4 uShC;
float s(vec2 u){ return any(lessThan(u,vCell.xy))||any(greaterThan(u,vCell.zw))?0.:texture(tA,u).a; }
void main(){ if(vF.z>.5&&(vP.y<vClip.x||vP.y>vClip.y)) discard; float a; float b=(vF.y+uShB)*uPpu;
 if(b<.4) a=s(vUv); else { a=0.; float w=0.; for(int i=0;i<24;i++){ float f=(float(i)+.5)/24.; float r=sqrt(f)*b; float t=float(i)*2.399963; float g=exp(-2.2*f); a+=g*s(vUv+vec2(cos(t),sin(t))*r*uPx); w+=g; } a/=w; }
 a*=vF.x*uAlpha; if(uShC.a>0.) a*=uShC.a; if(a<.002) discard; vec3 c=uShC.a>0.?uShC.rgb:vC.rgb; if(uLinear>.5) c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); c*=uGain; o=vec4(c*a,a*vC.a); }`;

const quad = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; })();
const mctx = document.createElement('canvas').getContext('2d');
const hex = (h) => { if (Array.isArray(h)) return h; const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

export function createType(getPpu) {
  const blocks = new Set();
  class TextBlock {
    constructor(text, o = {}) {
      this.o = { x: 0, y: 0, size: 48, weight: 500, color: '#ffffff', align: 'left', valign: 'top', leading: 1.25, tracking: 0, maxWidth: 0, raster: 1, ...o };
      this.alpha = 1; this.x = this.o.x; this.y = this.o.y; this.scale = 1; this.rotation = 0; this.max = 0; this._ppu = 0;
      const shared = { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uAlpha: { value: 1 }, uLinear: { value: 0 }, uGain: { value: 1 }, uFlip: { value: 0 }, uPpu: { value: 1 } };
      const mk = (extra) => new THREE.RawShaderMaterial({ vertexShader: VS, fragmentShader: FS, glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        uniforms: { ...shared, ...extra } });
      this.mat = mk({ uSh: { value: new THREE.Vector3() }, uShC: { value: new THREE.Vector4(0, 0, 0, 0) }, uShB: { value: 0 } });
      const sz = this.o.size, shOn = this.o.shadow ?? 1;
      this.smat = mk({ uSh: { value: new THREE.Vector3(0, sz * 0.045 + 1.5, 1) }, uShC: { value: new THREE.Vector4(0.012, 0.016, 0.05, 0.62 * shOn) }, uShB: { value: sz * 0.13 + 3 } });
      this.canvas = document.createElement('canvas');
      this.tex = new THREE.CanvasTexture(this.canvas); this.tex.generateMipmaps = false; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.flipY = false; this.tex.premultiplyAlpha = false;
      this.mat.uniforms.tA.value = this.tex;
      const geo0 = new THREE.InstancedBufferGeometry();
      this.body = new THREE.Mesh(geo0, this.mat); this.shadow = new THREE.Mesh(geo0, this.smat);
      this.body.frustumCulled = this.shadow.frustumCulled = false; this.shadow.renderOrder = 0; this.body.renderOrder = 1; this.shadow.visible = shOn > 0;
      this.mesh = new THREE.Group(); this.mesh.add(this.shadow, this.body); this.mesh.renderOrder = o.order ?? 10;
      const sync = () => { this.mat.uniforms.uAlpha.value = this.alpha; };
      this.body.onBeforeRender = sync; this.shadow.onBeforeRender = sync;
      blocks.add(this);
      this.set(text);
    }
    set(text) {
      if (text === this.text) return this;
      this.text = text; this._showKey = ''; this._layout(); this._ppu = 0; this._raster(); this.animate(this._fn); return this;
    }
    style(s) { const re = 'size weight align tracking leading maxWidth color valign font'.split(' ').some((k) => k in s); Object.assign(this.o, s); if ('x' in s) this.x = s.x; if ('y' in s) this.y = s.y; if (re) { const t = this.text; this.text = null; this.set(t); } return this; }
    _layout() {
      const s = this.o; const segs = typeof this.text === 'string' ? [{ t: this.text }] : this.text; const chars = []; let ci = 0;
      for (const sg of segs) for (const ch of sg.t) chars.push({ ch, size: sg.size || s.size, weight: sg.weight || s.weight, color: hex(sg.color || s.color), i: ci++ });
      let lines = [[]]; for (const c of chars) c.ch === '\n' ? lines.push([]) : lines[lines.length - 1].push(c);
      const measure = (line) => {
        let x = 0, i = 0;
        while (i < line.length) {
          let j = i; while (j < line.length && line[j].weight === line[i].weight && line[j].size === line[i].size) j++;
          mctx.font = fontCss(line[i].weight, line[i].size, s.font); let str = '';
          for (let k = i; k < j; k++) { str += line[k].ch; const W = mctx.measureText(str).width, w = mctx.measureText(line[k].ch).width; line[k].x = x + W - w + (k - i) * s.tracking * line[k].size; line[k].w = w; }
          x += mctx.measureText(str).width + (j - i) * s.tracking * line[i].size; i = j;
        }
        return x - (line.length ? s.tracking * line[line.length - 1].size : 0);
      };
      if (s.maxWidth) {
        const out = [];
        for (const line of lines) {
          let cur = [], word = [];
          const flush = () => { if (!word.length) return; const cand = cur.concat(word); if (cur.length && measure(cand) > s.maxWidth) { while (cur.length && cur[cur.length - 1].ch === ' ') cur.pop(); out.push(cur); while (word.length && word[0].ch === ' ') word.shift(); cur = word; } else cur = cand; word = []; };
          for (const c of line) { if (c.ch === ' ') { flush(); word = [c]; flush(); } else word.push(c); }
          flush(); out.push(cur);
        }
        lines = out;
      }
      const lh = lines.map((l) => Math.max(l.length ? 0 : s.size, ...l.map((c) => c.size), 0) * s.leading);
      this.height = lh.reduce((a, b) => a + b, 0); this.width = 0; this.glyphs = []; this.lines = [];
      lines.forEach((l) => { l._w = measure(l); this.width = Math.max(this.width, l._w); });
      const y0 = s.valign === 'middle' ? -this.height / 2 : s.valign === 'bottom' ? -this.height : s.valign === 'base' ? -lh[0] * 0.5 - s.size * 0.35 : 0;
      let yy = 0, word = 0, n = 0;
      lines.forEach((l, li) => {
        const x0 = s.align === 'center' ? -l._w / 2 : s.align === 'right' ? -l._w : 0, h = lh[li];
        const base = y0 + yy + h * 0.5 + Math.max(0, ...l.map((c) => c.size)) * 0.35;
        this.lines.push({ x: x0, y: y0 + yy, w: l._w, h, base });
        let inWord = false;
        l.forEach((c, j) => {
          if (c.ch === ' ') { inWord = false; return; }
          if (!inWord) { word++; inWord = true; }
          this.glyphs.push({ ch: c.ch, n: n++, ci: c.i, line: li, j, word: word - 1, x: x0 + c.x, y: base, w: c.w, size: c.size, weight: c.weight, color: c.color, top: y0 + yy, bot: y0 + yy + h, cx: x0 + c.x + c.w / 2, cy: y0 + yy + h / 2 });
        });
        yy += h;
      });
      this.n = n; this.words = word;
      this.box = { x: s.align === 'center' ? -this.width / 2 : s.align === 'right' ? -this.width : 0, y: y0, w: this.width, h: this.height };
      if (n > this.max || !this.buf) {
        this.max = Math.max(16, n);
        const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
        this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.max * 24), 24, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
        ['iRect', 'iUv', 'iT', 'iF', 'iC', 'iX'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
        this.body.geometry.dispose(); this.body.geometry = g; this.shadow.geometry = g;
      }
      this.body.geometry.instanceCount = n;
    }
    _raster() {
      const ppu = Math.min(getPpu() * this.o.raster, 6);
      if (Math.abs(ppu - this._ppu) < 1e-3) return;
      this._ppu = ppu;
      const pad = (g) => g.size * 0.28 + 3;
      const area = this.glyphs.reduce((a, g) => a + (g.w + 2 * pad(g)) * (g.size * 1.3 + 2 * pad(g)), 0) * ppu * ppu;
      const W = Math.min(8192, Math.max(64, Math.ceil(Math.sqrt(area) * 1.15 + 64)));
      let x = 1, y = 1, rowH = 0; const cells = [];
      for (const g of this.glyphs) {
        const w = Math.ceil((g.w + 2 * pad(g)) * ppu), h = Math.ceil((g.size * 1.3 + 2 * pad(g)) * ppu);
        if (x + w + 1 > W) { x = 1; y += rowH + 1; rowH = 0; }
        cells.push([x, y, w, h]); x += w + 1; rowH = Math.max(rowH, h);
      }
      const H = Math.max(4, Math.min(8192, y + rowH + 1));
      if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; this.tex.dispose(); }
      const c = this.canvas.getContext('2d'); c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
      this.glyphs.forEach((g, i) => {
        const [cx, cy, cw, chh] = cells[i]; const p = pad(g);
        c.font = fontCss(g.weight, g.size * ppu, this.o.font); c.fillText(g.ch, cx + p * ppu, cy + (p + g.size * 0.98) * ppu);
        g.rect = [g.x - p, g.y - p - g.size * 0.98, cw / ppu, chh / ppu]; g.uv = [cx / W, cy / H, cw / W, chh / H];
      });
      this.tex.needsUpdate = true; this.mat.uniforms.uPx.value.set(1 / W, 1 / H); this.mat.uniforms.uPpu.value = ppu;
    }
    // fn(glyph, out, block): out has dx dy rot blur clip skew scale sx sy alpha r g b
    animate(fn) {
      this._raster(); this._fn = fn;
      const a = this.buf.array, out = {};
      this.glyphs.forEach((g, i) => {
        out.dx = out.dy = out.rot = out.blur = out.clip = out.skew = 0; out.scale = out.sx = out.sy = out.alpha = 1; out.r = g.color[0]; out.g = g.color[1]; out.b = g.color[2];
        if (fn) fn(g, out, this);
        const k = i * 24;
        a[k] = g.rect[0]; a[k + 1] = g.rect[1]; a[k + 2] = g.rect[2]; a[k + 3] = g.rect[3];
        a[k + 4] = g.uv[0]; a[k + 5] = g.uv[1]; a[k + 6] = g.uv[2]; a[k + 7] = g.uv[3];
        a[k + 8] = out.dx; a[k + 9] = out.dy; a[k + 10] = out.scale; a[k + 11] = out.rot;
        a[k + 12] = out.alpha; a[k + 13] = out.blur; a[k + 14] = out.clip; a[k + 15] = out.skew;
        a[k + 16] = out.r; a[k + 17] = out.g; a[k + 18] = out.b; a[k + 19] = 1;
        a[k + 20] = out.sx; a[k + 21] = out.sy; a[k + 22] = g.top; a[k + 23] = g.bot;
      });
      this.buf.needsUpdate = true;
      if (!this._world) { this.mesh.position.set(this.x, this.y, 0); this.mesh.scale.setScalar(this.scale); this.mesh.rotation.z = this.rotation; }
      this.mesh.visible = this.alpha > 1e-3;
      return this;
    }
    // reveal p 0..1, exit q 0..1. styles: rise fade blur type scatter drop track
    show(p, { style = 'rise', q = 0, stagger = 0.5, by = 'glyph', seed = 1, blur = 0 } = {}) {
      const N = by === 'word' ? this.words : by === 'line' ? this.lines.length : this.n;
      if (p <= 0 || q >= 1) {
        this._showKey = 'off';
        this.mesh.visible = false;
        return this;
      }
      const pk = Math.round(clamp(p) * 1000), qk = Math.round(clamp(q) * 1000);
      const sk = `${pk}|${qk}|${style}|${stagger}|${by}|${seed}|${blur}|${this._ppu}`;
      if (sk === this._showKey) {
        this.mesh.visible = this.alpha > 1e-3;
        return this;
      }
      this._showKey = sk;
      const anim = (g, d) => {
        const idx = by === 'word' ? g.word : by === 'line' ? g.line : g.n, off = N > 1 ? idx / (N - 1) * stagger : 0;
        const v = clamp((p - off) / (1 - stagger)), m = clamp((q - off) / (1 - stagger)), a = E.out4(v), b = E.in3(m);
        if (style === 'rise') { d.dy = (1 - a) * g.size * 1.1 - b * g.size * 1.1; d.clip = 1; d.alpha = v > 0 ? 1 - b * 0.2 : 0; if (blur) d.blur = (1 - a) * blur; }
        else if (style === 'blur') { d.alpha = E.out2(v) * (1 - b); d.blur = (1 - a + b) * g.size * 0.3; d.dx = (1 - a) * g.size * 0.12; d.scale = 1 + (1 - a) * 0.08; }
        else if (style === 'type') d.alpha = v > 0 && m < 1 ? 1 : 0;
        else if (style === 'fade') d.alpha = E.out2(v) * (1 - b);
        else if (style === 'scatter') { const h = Math.sin((g.n + seed * 17) * 127.1) * 43758.5; const an = (h - Math.floor(h)) * 6.283, R = (1 - a) * (220 + 400 * ((g.n * 7 + seed) % 5) / 5) + b * 500; d.dx = Math.cos(an) * R; d.dy = Math.sin(an) * R; d.rot = (1 - a + b) * ((g.n % 7) / 7 - 0.5) * 4; d.alpha = E.out2(v * 2) * (1 - b); d.blur = (1 - a) * 8; }
        else if (style === 'track') { d.dx = (g.cx - this.box.x - this.box.w / 2) * ((1 - a) * 0.3 + b * 0.4); d.alpha = E.out2(v) * (1 - b); d.blur = (1 - a + b) * 6; }
        else if (style === 'drop') { const y = E.outBack(v, 1.8); d.dy = (1 - y) * -g.size * 0.9 + b * g.size; d.rot = (1 - y) * (((g.n * 13 + seed) % 9) / 9 - 0.5) * 0.8; d.alpha = E.out2(v * 2) * (1 - b); }
      };
      this._fn = anim;
      return this.animate(anim);
    }
    // place this block in a 3D world; units: world units per logical px
    in3D(s = 0.01, { gain = 1, depthTest = true, linear = true } = {}) {
      this._world = true; this.shadow.visible = false; const u = this.mat.uniforms; u.uLinear.value = linear ? 1 : 0; u.uGain.value = gain; u.uFlip.value = 1; this.mat.depthTest = depthTest;
      const grp = new THREE.Group(); grp.scale.setScalar(s); grp.add(this.mesh); this.mesh.position.set(0, 0, 0); this.group = grp; return grp;
    }
    hdr(gain = 1) { this.mat.uniforms.uLinear.value = 1; this.mat.uniforms.uGain.value = gain; return this; }
    dispose() { blocks.delete(this); this.tex.dispose(); this.mat.dispose(); this.smat.dispose(); this.body.geometry.dispose(); }
  }
  return { TextBlock, text: (t, o) => new TextBlock(t, o), refresh() { for (const b of blocks) { b._ppu = 0; b._showKey = ''; b._raster(); b.animate(b._fn); } } };
}
