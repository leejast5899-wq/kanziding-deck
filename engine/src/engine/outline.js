// The outline drawer's rows (☰ / T), as data — pure, unit-tested (test/outline.test.mjs).
// scenes: [{ title, place?, beats: [{ phone?, label? }] }]. Each row: { kind: 'title'|'scene'|'slide', i, b, num, label, sub }.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function outlineRows(scenes, { title = false } = {}) {
  const rows = []; if (title) rows.push({ kind: 'title', i: -1, b: 0, num: '00' });
  scenes.forEach((S, i) => {
    const sb = S.beats.findIndex((b) => b.phone), fin = sb < 0 && i === scenes.length - 1;
    rows.push({ kind: 'scene', i, b: 0, num: fin ? '終' : String(i + 1).padStart(2, '0'), label: S.title, sub: S.place || '' });
    if (sb >= 0) rows.push({ kind: 'slide', i, b: sb, label: S.beats[sb].label || '' });
  });
  return rows;
}
