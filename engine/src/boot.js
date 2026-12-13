const ZH = { 'loading': '讀取中', 'Click to begin': '點擊開始', 'ROTATE': '轉 向', 'Tap to begin': '輕點開始', 'Turn your phone sideways': '請把手機橫過來', 'This film is made for a wide screen — it looks best in landscape.': '這是一部橫向 3D 電影企劃簡報，橫著看，畫面最完整。', 'Continue in portrait': '仍要直式觀看', 'The graphics memory ran out. Reload to continue.': '顯示記憶體不足，畫面停了。重新整理即可繼續。', 'Reload': '重新整理', 'Next': '下一步', 'Previous': '上一步', 'Fullscreen': '全螢幕', 'Autoplay': '自動播放', 'Manual': '手動', 'Sound on/off': '聲音開關', 'Sound off': '聲音關閉', 'Sound on': '聲音開啟', 'Speaker notes': '講者備註', 'Overview': '總覽', 'Help': '說明', 'Black screen': '黑屏', 'Notes': '備註', 'Notes window': '備註視窗', 'Next: ': '下一拍：', 'End': '結束', 'Advance to the next step': '前往下一步', 'All scenes': '全部場景', 'Auto': '自動', '→ · Space · click': '→ · 空白鍵 · 點擊', '🔇 Sound off': '🔇 聲音關閉', '🔊 Sound on': '🔊 聲音開啟', '🔊 Turn sound on': '🔊 開啟聲音', 'This presentation needs WebGL 2. Please open it in a recent version of Chrome, Edge, Safari or Firefox.': '這部簡報需要 WebGL 2，請用最新版的 Chrome、Edge、Safari 或 Firefox 開啟。' };
const tr = (en, ko) => { const l = document.documentElement.lang || ''; return l.startsWith('ko') ? ko : l.startsWith('zh') ? (ZH[en] ?? en) : en; };
// Shared boot: fonts, deck, loader, UI.
import { loadFonts } from './engine/text.js';
import { createDeck } from './engine/deck.js';
import { installUI } from './engine/ui.js';

export async function boot({ scenes, transitions, audio }) {
  const errors = [];
  window.__errors = errors;
  addEventListener('error', (e) => errors.push('error: ' + (e.message || e.type)));
  addEventListener('unhandledrejection', (e) => errors.push('rejection: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  const ce = console.error.bind(console); console.error = (...a) => { errors.push('console: ' + a.map(String).join(' ').slice(0, 1500)); ce(...a); };
  // a crimson camera REC viewfinder reticle that tracks along the loading line
  const BIRD = `<span class="mag"><svg class="b" viewBox="0 0 64 28"><path d="M12 6h-5v5M52 6h5v5M12 22h-5v-5M52 22h5v-5" fill="none" stroke="#e8c98a" stroke-width="1.6" stroke-linecap="square"/><circle cx="24" cy="14" r="3.6" fill="#e03a2f"/><text x="32" y="17.5" fill="#f3e6c8" font-size="9" font-family="monospace" letter-spacing="1.2">REC</text></svg></span>`;
  const qs = new URLSearchParams(location.search), ui = document.getElementById('ui'), canvas = document.getElementById('stage');
  // phones & tablets: coarse pointer. Portrait → a rotate guide over everything until the device is turned (or dismissed).
  const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1 && !matchMedia('(hover:hover)').matches;
  if (touch) document.body.classList.add('touch');
  if (touch && !qs.has('headless')) {
    const rot = document.createElement('div'); rot.className = 'rotate';
    const kart = window.__ASSETS && window.__ASSETS.keyart, ttl = (window.__DECK && window.__DECK.card && window.__DECK.card.title) || document.title;
    rot.innerHTML = `<div class="top"><span>${ttl}</span><b>16 : 9</b></div><div class="pic"${kart ? ` style="background-image:url(${kart})"` : ''}></div>
<div class="ph"><svg viewBox="0 0 120 120" aria-hidden="true"><path class="arc" d="M24 40a44 44 0 0 1 52-22"/><path class="arc" d="M96 80a44 44 0 0 1-52 22"/><path class="tip" d="M70 11l7 7-9 4"/><path class="tip" d="M50 109l-7-7 9-4"/><g class="dev"><rect x="40" y="22" width="40" height="76" rx="7"/><rect class="scr" x="44" y="30" width="32" height="60" rx="2"/><circle cx="60" cy="94" r="1.6"/></g></svg></div>
<div class="hd"><p class="k">${tr('ROTATE', '회전')}</p><h2>${tr('Turn your phone sideways', '휴대폰을 가로로 돌려 주세요')}</h2></div>
<div class="bot"><p class="s">${tr('This film is made for a wide screen — it looks best in landscape.', '가로 화면용 영상이에요. 가로로 볼 때 가장 좋아요.')}</p>
<button type="button">${tr('Continue in portrait', '세로로 계속 보기')}</button></div>`;
    let dismissed = false;
    const sync = () => { const portrait = innerHeight > innerWidth * 1.05; rot.classList.toggle('on', portrait && !dismissed); document.body.classList.toggle('upright', portrait && !dismissed); dispatchEvent(new Event('rotate-sync')); };
    rot.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); try { deck && deck.audio.unlock(); } catch { /* ignore */ } dismissed = true; sync(); });
    for (const ev of ['pointerdown', 'pointerup', 'click']) rot.addEventListener(ev, (e) => e.stopPropagation());
    document.body.append(rot); sync(); addEventListener('resize', sync); addEventListener('orientationchange', () => setTimeout(sync, 250));
  }
  // if the GPU drops the WebGL context (low-memory phones), say so instead of freezing silently
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const d = document.createElement('div'); d.className = 'lost'; d.innerHTML = `<p>${tr('The graphics memory ran out. Reload to continue.', '그래픽 메모리가 부족해요. 새로고침해 주세요.')}</p><button type="button">${tr('Reload', '새로고침')}</button>`; d.querySelector('button').onclick = () => location.reload(); document.body.append(d); });
  if (qs.has('still')) document.body.classList.add('still');
  // Title card: a static key-art "game title screen" (deck/assets/keyart.*), cinematic type, and a hairline 讀取中 fuse.
  const card = (window.__DECK && window.__DECK.card) || {};
  const load = document.createElement('div'); load.className = 'load'; if (qs.has('headless')) load.style.display = 'none';
  const art = window.__ASSETS && window.__ASSETS.keyart;
  const h1 = [...(card.title || document.title)].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
  const cardHTML = (status) => `<div class="art"${art ? ` style="background-image:url(${art})"` : ''}></div><div class="veil"></div>
<div class="lb top"></div><div class="lb bot"></div>
<div class="ttl t">${card.kicker ? `<p class="kick">${card.kicker}</p>` : ''}<h1>${h1}</h1>${card.sub ? `<p class="sub">${card.sub}</p>` : ''}</div>
<div class="credit t">${card.creditHref ? `<a href="${card.creditHref}" target="_blank" rel="noopener noreferrer">${card.credit || ''}</a>` : card.credit || ''}</div>
<div class="st t"><span class="lbl">${status}</span><span class="pct">0</span><span class="trk"><i></i><b></b><span class="fly"><span class="bob">${BIRD}</span></span></span></div>`;
  load.innerHTML = cardHTML(tr('loading', '여는 중'));
  ui.append(load);
  const keepLink = (root) => root.querySelectorAll('.credit a').forEach((a) => ['pointerdown', 'click'].forEach((ev) => a.addEventListener(ev, (e) => e.stopPropagation())));
  keepLink(load);
  const bar = load.querySelector('.trk i'), pct = load.querySelector('.pct'), lbl = load.querySelector('.lbl');
  const fit = () => { const r = ui.getBoundingClientRect(); document.documentElement.style.setProperty('--s', Math.min((r.width || innerWidth) / 1920, (r.height || innerHeight) / 1080).toFixed(4)); }; fit(); addEventListener('resize', fit);
  let deck;
  try {
    await loadFonts(); performance.mark('deck:fonts'); load.classList.add('f');
    deck = await createDeck({ canvas, scenes, transitions, audio, qs }); performance.mark('deck:created');
  } catch (e) {
    console.error(e); load.remove();
    const d = document.createElement('div'); d.className = 'help'; d.textContent = tr('This presentation needs WebGL 2. Please open it in a recent version of Chrome, Edge, Safari or Firefox.', '이 프레젠테이션은 WebGL 2가 필요해요. 최신 Chrome, Edge, Safari 또는 Firefox에서 열어 주세요.'); ui.append(d); return;
  }
  window.__deck = deck;
  deck.errors = errors;
  const isMobile = touch || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  performance.mark('deck:warm0'); if (!qs.has('quick') && !qs.has('headless')) await deck.warmAll((p) => { bar.style.transform = `scaleX(${p.toFixed(3)})`; bar.parentNode.style.setProperty('--p', p.toFixed(3)); pct.textContent = Math.round(p * 100); }, { upTo: qs.has('full') ? 99 : (isMobile ? 1 : 2) });   // fast mobile start: warm only scene 1 up front on phones
  // ready: wait for a click / key (this also unlocks audio). Autoplay and automation start by themselves.
  if (!qs.has('headless')) {
    lbl.textContent = touch ? tr('Tap to begin', '탭하여 시작') : tr('Click to begin', '클릭하여 시작'); load.classList.add('ready');
    await new Promise((res) => {
      // on phones the first tap also goes fullscreen and asks for landscape (Android honours it; iOS ignores it quietly)
      const immerse = () => { if (!touch) return; const de = document.documentElement; try { const p = de.requestFullscreen && de.requestFullscreen({ navigationUI: 'hide' }); p && p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch { /* not supported */ } };
      let done = false;
      const go = (e) => {
        try { deck.audio.unlock(); } catch { /* no audio */ }
        if (done) return;
        done = true;
        if (e && (e.type === 'pointerdown' || e.type === 'click')) immerse();
        removeEventListener('keydown', go);
        res();
      };
      // On touch/iOS, pointerdown often does NOT count as a Web Audio / <audio> unlock gesture,
      // and hiding `load` on pointerdown cancels the subsequent touchend/click! So on touch, trigger start on click/touchend.
      if (touch) {
        load.addEventListener('touchstart', () => { try { deck.audio.unlock(); } catch { /* ignore */ } }, { passive: true });
        load.addEventListener('touchend', (e) => { e.stopPropagation(); go(e); });
        load.addEventListener('click', (e) => { e.stopPropagation(); go(e); });
      } else {
        load.addEventListener('pointerdown', (e) => { e.stopPropagation(); go(e); });
        load.addEventListener('click', (e) => { e.stopPropagation(); go(e); });
      }
      addEventListener('keydown', go);
      if (qs.has('title')) { /* hold on the title card (stills, posters) */ } else if (navigator.webdriver || qs.has('quick')) go(); else if (qs.has('auto')) setTimeout(go, 2600);
    });
  }
  performance.mark('deck:start');
  load.classList.add('gone'); setTimeout(() => load.remove(), 1400);
  // replay the title card from the outline (片頭): a still card; tap / click / any key starts the film from scene 1
  deck.showTitle = () => {
    if (document.querySelector('.load.replay')) return;
    const c = document.createElement('div'); c.className = 'load replay ready'; c.innerHTML = cardHTML(touch ? tr('Tap to begin', '탭하여 시작') : tr('Click to begin', '클릭하여 시작'));
    ui.append(c); keepLink(c); requestAnimationFrame(() => c.classList.add('f'));
    const close = (e) => { if (e) { e.stopImmediatePropagation(); if (e.type === 'keydown') e.preventDefault(); } removeEventListener('keydown', close, true); c.classList.add('gone'); setTimeout(() => c.remove(), 1400); deck.jump(0, 0); };
    c.addEventListener('pointerdown', close); setTimeout(() => addEventListener('keydown', close, true), 200);
  };
  const m = /^#([a-z0-9]+)(?:-(\d+))?$/.exec(location.hash || '');
  const id = m && scenes.some((s) => s.id === m[1]) ? m[1] : scenes[0].id;
  await deck.start(id, m && m[2] ? +m[2] - 1 : 0);
  if (!qs.has('headless')) {
    const unlockNext = () => { try { if (!deck.audio.running()) deck.audio.unlock(); } catch { /* no audio */ } };
    for (const evt of ['touchstart', 'touchend', 'click', 'keydown']) document.addEventListener(evt, unlockNext, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) unlockNext(); });
  }
  if (!qs.has('headless')) { const hold = () => deck.freeze(document.body.classList.contains('upright')); addEventListener('resize', hold); addEventListener('rotate-sync', hold); hold(); }
  if (!qs.has('headless')) installUI(deck, scenes);
  // on desktop, prepare remaining scenes in background; on mobile, load on demand to prevent iOS Safari Jetsam RAM reload
  if (!qs.has('headless') && !qs.has('quick') && !isMobile) setTimeout(() => deck.warmRest(), 1500);
  window.ready = true;
  return deck;
}
