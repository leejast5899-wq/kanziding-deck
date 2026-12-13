// UI strings follow <html lang>: Korean for 'ko', English otherwise.
const ZH = { 'loading': '載入中', 'Previous': '上一步', 'Fullscreen': '全螢幕', 'Autoplay': '自動播放', 'Manual': '手動', 'Sound on/off': '聲音開關', 'Sound off': '聲音關閉', 'Sound on': '聲音開啟', 'Speaker notes': '講者備註', 'Overview': '總覽', 'Help': '說明', 'Paused — stays on this slide': '暫停：停在這一頁', 'Resumed': '繼續播放', 'Pause / resume': '暫停／繼續', 'Paused': '暫停', 'Outline': '目錄', 'Next section': '下一段', 'Previous section': '上一段', 'Go to section': '跳到第 N 段', 'This lesson\'s slide': '本課投影片', 'Slide': '投影片', 'Open outline': '開啟目錄', 'Close': '關閉', 'Title card': '片頭', 'Opening': '開場', 'Tap': '輕點', 'next step': '下一步', 'Swipe': '左右滑', 'previous / next step': '上一步／下一步', 'this list': '這份目錄', 'Black screen': '黑屏', 'Notes': '備註', 'Notes window': '備註視窗', 'Next: ': '下一拍：', 'End': '終', 'Advance to the next step': '前往下一步', 'All scenes': '全部場景', 'Auto': '自動', 'Turn sound on': '開啟聲音', 'Next': '繼續', '→ · Space · click': '→ · 空白鍵 · 點擊', '🔇 Sound off': '🔇 聲音關閉', '🔊 Sound on': '🔊 聲音開啟', '🔊 Turn sound on': '🔊 開啟聲音', 'This presentation needs WebGL 2. Please open it in a recent version of Chrome, Edge, Safari or Firefox.': '這部簡報需要 WebGL 2，請用最新版的 Chrome、Edge、Safari 或 Firefox 開啟。' };
const tr = (en, ko) => { const l = document.documentElement.lang || ''; return l.startsWith('ko') ? ko : l.startsWith('zh') ? (ZH[en] ?? en) : en; };
// On-demand presenter UI: notes, notes window, overview grid, help, toast, sound pill, hash navigation, idle cursor.
import { outlineRows, esc } from './outline.js';
export function installUI(deck, scenes) {
  const ui = document.getElementById('ui');
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  let notes = null, grid = null, help = null, win = null, t0 = 0;
  const clock = () => { if (!t0) return '0:00'; const s = Math.floor((performance.now() - t0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const toast = (msg) => { const d = el('toast', msg); ui.append(d); setTimeout(() => (d.style.opacity = 0), 1300); setTimeout(() => d.remove(), 1800); };
  function refresh() {
    const i = deck.info(), S = scenes[i.index], meta = `${clock()}<br>${i.index + 1} / ${scenes.length} · ${i.beat + 1} / ${S.beats.length}`;
    if (notes) { notes.querySelector('p').textContent = i.notes; notes.querySelector('.meta').innerHTML = meta; }
    if (win && !win.closed) { const d = win.document; d.getElementById('n').textContent = i.notes; d.getElementById('m').innerHTML = meta; d.getElementById('s').textContent = S.title; const nx = nextNote(i); d.getElementById('x').textContent = nx ? tr('Next: ', '다음: ') + nx : ''; }
  }
  function nextNote(i) { const S = scenes[i.index]; if (i.beat + 1 < S.beats.length) return (S.notes || [])[i.beat + 1] || ''; const N = scenes[i.index + 1]; return N ? '[' + N.title + '] ' + ((N.notes || [])[0] || '') : ''; }
  function hash() { const i = deck.info(); try { history.replaceState(null, '', '#' + i.scene + (i.beat ? '-' + (i.beat + 1) : '')); } catch { /* file: may refuse */ } }
  deck.on('move', () => { if (!t0) t0 = performance.now(); refresh(); hash(); });
  setInterval(refresh, 1000);
  const toggleNotes = () => { if (notes) { notes.remove(); notes = null; } else { notes = el('notes', '<p></p><div class="meta"></div>'); ui.append(notes); refresh(); } };
  const toggleGrid = () => {
    if (grid) { grid.remove(); grid = null; return; }
    grid = el('over');
    scenes.forEach((s, i) => {
      const b = document.createElement('button'); b.innerHTML = `<div class="th"></div><span>${i + 1}. ${s.title}</span>`;
      const th = deck.R[i].thumb; const box = b.querySelector('.th'); if (th) box.style.backgroundImage = `url(${th})`; else box.classList.add('empty');
      b.setAttribute('aria-current', String(deck.info().index === i)); b.onclick = () => { toggleGrid(); deck.jump(s.id); }; grid.append(b);
    });
    ui.append(grid); const c = grid.querySelector('[aria-current=true]'); c && c.focus();
  };
  const toggleHelp = () => {
    if (help) { help.remove(); help = null; return; }
    help = el('help', [[tr('Next', '다음'), tr('→ · Space · click', '→ · 스페이스 · 클릭')], [tr('Previous', '이전'), '←'], [tr('Fullscreen', '전체 화면'), 'F'], [tr('Autoplay', '자동 재생'), 'A'], [tr('Pause / resume', '일시 정지'), 'K'], [tr('Sound on/off', '소리 켜기/끄기'), 'M'], [tr('Speaker notes', '발표자 노트'), 'N'], [tr('Notes window', '새 창 노트'), 'P'], [tr('Previous section', '이전 장') + ' / ' + tr('Next section', '다음 장'), 'Shift + ← →  ·  [ ]'], [tr('Go to section', 'N장으로'), '1 – 9, 0'], [tr("This lesson's slide", '이 장의 슬라이드'), 'S'], [tr('Outline', '목차'), 'T · ☰'], [tr('All scenes', '전체 장면'), 'O'], [tr('Black screen', '검은 화면'), '.'], [tr('Help', '도움말'), 'H · ?']].map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join(''));
    ui.append(help);
  };
  const notesWindow = () => {
    try {
      win = open('', 'v2030-notes', 'width=960,height=640'); if (!win) throw 0;
      win.document.title = tr('Speaker notes', '발표자 노트');
      win.document.body.innerHTML = '<style>body{margin:0;background:#0e1118;color:#f2f4f8;font:30px/1.55 "NotoSansTC",system-ui,sans-serif;padding:44px;display:grid;gap:26px}#n{white-space:pre-line}#x{color:#8b93a3;font-size:21px;white-space:pre-line}#m,#s{color:#a4abb8;font-size:20px;font-variant-numeric:tabular-nums}</style><div id="s"></div><div id="n"></div><div id="x"></div><div id="m"></div>';
      win.document.onkeydown = key; refresh();
    } catch { if (!notes) toggleNotes(); }
  };
  // ---- sections: scene starts; slides: a scene's phone (slide) beat, if it has one
  const slideBeat = (S) => S.beats.findIndex((b) => b.phone);
  const nextSection = (d) => { const i = deck.info(); if (d < 0 && i.beat > 0) return deck.jump(i.index, 0); const j = i.index + d; if (j >= 0 && j < scenes.length) deck.jump(j, 0); };
  const toSlide = () => { const i = deck.info(), b = slideBeat(scenes[i.index]); if (b >= 0 && i.beat !== b) deck.jump(i.index, b); };
  // ---- outline drawer (top-right ☰): every scene and every slide, click to jump
  let toc = null;
  const burger = document.createElement('button'); burger.type = 'button'; burger.className = 'burger'; burger.setAttribute('aria-label', tr('Open outline', '목차 열기'));
  burger.innerHTML = '<i></i><i></i><i></i>';
  burger.addEventListener('pointerdown', (e) => e.stopPropagation());
  burger.addEventListener('click', (e) => { e.stopPropagation(); toggleToc(); });
  ui.append(burger);
  const two = (v) => String(v).padStart(2, '0');
  function toggleToc() {
    if (toc) { const t = toc; toc = null; t.classList.remove('open'); burger.classList.remove('x'); setTimeout(() => t.remove(), 420); return; }
    toc = el('toc'); burger.classList.add('x');
    const cur = deck.info(); let lesson = 0;
    // rows come from outline.js (pure, unit-tested): one per scene and one per recap slide, labels escaped
    let li = '';
    const rows = outlineRows(scenes).map((r) => {
      const here = cur.index === r.i, sb = slideBeat(scenes[r.i]);
      if (r.kind === 'scene') { const open = li ? '</li>' : ''; li = 'x';
        return `${open}<li class="${here ? 'here' : ''}"><button data-i="${r.i}" data-b="0" class="sc${here && cur.beat !== sb ? ' on' : ''}"><em>${esc(r.num)}</em><span><b>${esc(r.label)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span></button>`; }
      return `<button data-i="${r.i}" data-b="${r.b}" class="sl${here && cur.beat === r.b ? ' on' : ''}"><em>${tr('Slide', '슬라이드')}</em><span>${esc(r.label)}</span></button>`;
    }).join('') + (li ? '</li>' : '');
    const card = (window.__DECK && window.__DECK.card) || {};
    const opening = deck.showTitle ? `<li class="open-row"><button data-title="1" class="sc"><em>00</em><span><b>${tr('Opening', '오프닝')}</b><small>${tr('Title card', '타이틀')}　${esc(card.title || document.title.split('：')[0])}</small></span></button></li>` : '';
    toc.innerHTML = `<div class="bk"></div><aside><header><p>${tr('Outline', '목차')}</p><h2>${document.title.split('：')[0]}</h2></header><ol>${opening}${rows}</ol>
<footer class="keys"><span><kbd>⇧</kbd><kbd>←</kbd><kbd>→</kbd> ${tr('Previous section', '이전 장')} / ${tr('Next section', '다음 장')}</span><span><kbd>1</kbd>–<kbd>9</kbd> ${tr('Go to section', 'N장으로')}</span><span><kbd>S</kbd> ${tr("This lesson's slide", '이 장의 슬라이드')}</span><span><kbd>K</kbd> ${tr('Pause / resume', '일시 정지')}</span><span><kbd>T</kbd> ${tr('Outline', '목차')}</span></footer><footer class="taps"><span><b>${tr('Tap', '탭')}</b> ${tr('next step', '다음')}</span><span><b>${tr('Swipe', '스와이프')} ← →</b> ${tr('previous / next step', '이전 / 다음')}</span><span><b>☰</b> ${tr('this list', '목차')}</span></footer></aside>`;
    toc.addEventListener('pointerdown', (e) => e.stopPropagation());
    toc.addEventListener('click', (e) => {
      e.stopPropagation(); deck.audio.unlock();
      if (e.target.closest('button[data-title]')) { toggleToc(); deck.showTitle(); return; }
      const b = e.target.closest('button[data-i]'); if (b) { deck.jump(+b.dataset.i, +b.dataset.b); toggleToc(); return; }
      if (e.target.classList.contains('bk')) toggleToc();
    });
    ui.append(toc); requestAnimationFrame(() => requestAnimationFrame(() => { if (!toc) return; toc.classList.add('open'); const on = toc.querySelector('button.on') || toc.querySelector('li.here button'); if (on) { if (cur.index <= 2) toc.querySelector('ol').scrollTop = 0; else on.scrollIntoView({ block: 'center' }); on.focus({ preventScroll: true }); } }));
  }
  function key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key; deck.audio.unlock();
    if (grid && k !== 'Escape' && k !== 'o' && k !== 'O') return;
    if (toc && (k === 'Enter' || k === ' ') && document.activeElement && document.activeElement.closest('.toc')) return;   // let the focused outline row click
    if (toc && (k === 'ArrowDown' || k === 'ArrowUp')) { e.preventDefault(); const bs = [...toc.querySelectorAll('button[data-i],button[data-title]')]; const j = bs.indexOf(document.activeElement); const n = bs[Math.max(0, Math.min(bs.length - 1, (j < 0 ? 0 : j + (k === 'ArrowDown' ? 1 : -1))))]; n && n.focus(); return; }
    if (e.shiftKey && (k === 'ArrowRight' || k === 'ArrowLeft')) { e.preventDefault(); if (!e.repeat) nextSection(k === 'ArrowRight' ? 1 : -1); return; }
    if (k === ']' || k === '[') { nextSection(k === ']' ? 1 : -1); return; }
    if (/^[0-9]$/.test(k)) { const j = k === '0' ? 9 : +k - 1; if (j < scenes.length) deck.jump(j, 0); return; }
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); if (!e.repeat) deck.advance(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); if (!e.repeat) deck.back(); }
    else if (k === 'Home') deck.jump(0);
    else if (k === 'End') deck.jump(scenes.length - 1);
    else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
    else if (k === 'a' || k === 'A') { deck.setAuto(!deck.auto); toast(deck.auto ? tr('Autoplay', '자동 재생') : tr('Manual', '수동 진행')); }
    else if (k === 'k' || k === 'K') { const h = deck.hold(); toast(h ? tr('Paused — stays on this slide', '일시 정지') : tr('Resumed', '계속')); }
    else if (k === 'm' || k === 'M') { deck.mute(); toast(deck.muted ? tr('Sound off', '소리 끔') : tr('Sound on', '소리 켬')); pill.update(); }
    else if (k === 'n' || k === 'N') toggleNotes();
    else if (k === 'p' || k === 'P') notesWindow();
    else if (k === 'o' || k === 'O') toggleGrid();
    else if (k === 't' || k === 'T') toggleToc();
    else if (k === 's' || k === 'S') toSlide();
    else if (k === '?' || k === 'h' || k === 'H') toggleHelp();
    else if (k === '.' || k === 'b' || k === 'B') deck.toggleBlack();
    else if (k === 'Escape') { if (grid) toggleGrid(); if (help) toggleHelp(); if (toc) toggleToc(); }
  }
  addEventListener('keydown', key);
  let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2200); };
  addEventListener('pointermove', wake); addEventListener('pointerdown', wake); wake();
  addEventListener('hashchange', () => { const m = /^#([a-z0-9]+)(?:-(\d+))?$/.exec(location.hash); if (!m) return; const i = deck.info(); const b = m[2] ? +m[2] - 1 : 0; if (m[1] !== i.scene || b !== i.beat) deck.jump(m[1], b); });
  // advance cue: appears only when the current beat has finished and the deck waits for input.
  // Dots show the position inside the scene; in autoplay a ring counts down to the automatic advance.
  (() => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cue'; b.setAttribute('aria-label', tr('Advance to the next step', '다음으로 넘기기'));
    // film-slate cue: scene number · beat ticks | label + hairline arrow (in autoplay the hairline fills as a countdown)
    b.innerHTML = `<span class="sc"><b></b><span></span></span><span class="ticks"></span><span class="sep"></span><span class="lbl"></span><span class="ar"><i></i></span>`;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); deck.audio.unlock(); deck.advance(); });
    ui.append(b);
    const dots = b.querySelector('.ticks'), lbl = b.querySelector('.lbl'), fg = b.querySelector('.ar i'), no = b.querySelector('.sc b'), of = b.querySelector('.sc span');
    const two = (v) => String(v).padStart(2, '0');
    let n = -1, key = '';
    const loop = () => {
      requestAnimationFrame(loop);
      const c = deck.cue();
      const on = !c.paused && !grid && !help && !toc && (c.s === 'wait' || c.s === 'end');
      const k = [on, c.auto, c.held, c.s, c.beat, c.n].join();
      if (k !== key) {
        key = k; b.classList.toggle('on', on); b.classList.toggle('auto', !!c.auto); b.classList.toggle('end', c.s === 'end');
        if (c.n !== n) { n = c.n || 0; dots.innerHTML = '<b></b>'.repeat(n); }
        [...dots.children].forEach((d, i) => { d.className = i < c.beat ? 'done' : i === c.beat ? 'cur' : ''; });
        lbl.textContent = c.s === 'end' ? tr('End', '끝') : c.held ? tr('Paused', '일시 정지') : c.auto ? tr('Auto', '자동') : tr('Next', '다음');
        if (on) { no.textContent = two(deck.info().index + 1); of.textContent = '/ ' + two(scenes.length); }
      }
      fg.style.transform = `scaleX(${(c.auto && c.s === 'wait' ? c.k : 0).toFixed(3)})`;
      const nb = notes ? `calc(${notes.offsetHeight + 16}px + 20 * var(--u))` : ''; if (b.style.bottom !== nb) b.style.bottom = nb;
    };
    requestAnimationFrame(loop);
  })();
  // sound pill: visible until audio runs; dims after a while; toggles mute afterwards
  const pill = (() => {
    const b = document.createElement('button'); b.className = 'sound-pill'; b.type = 'button';
    b.innerHTML = '<svg viewBox="0 0 22 22"><path d="M3 8.5h3.5L11 4.5v13l-4.5-4H3z"/><path class="w" d="M14.5 8a4 4 0 0 1 0 6M17 5.5a7.5 7.5 0 0 1 0 11"/></svg><span></span>';
    const t = b.querySelector('span');
    const update = () => { const run = deck.audio.running && deck.audio.running(); b.classList.toggle('off', !run || deck.muted); t.textContent = !run ? tr('Turn sound on', '소리 켜기') : deck.muted ? tr('Sound off', '소리 꺼짐') : tr('Sound on', '소리 켜짐'); };
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); const run = deck.audio.running && deck.audio.running(); if (!run) deck.audio.unlock(); else deck.mute(); setTimeout(update, 120); });
    ui.append(b); update(); setTimeout(() => b.classList.add('dim'), 5000); setInterval(update, 800);
    return { update };
  })();
}
