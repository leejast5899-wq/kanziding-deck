// Robust per-frame cost for adaptive quality — pure, unit-tested (test/costmeter.test.mjs).
// GPU timer samples sometimes include time spent waiting for the display (on a local 60 Hz screen a 0.5 ms frame can
// read 16.6 ms). Those stalls hit some frames, while real overload hits all of them, so a low percentile of a sliding
// window tracks the real work and ignores the stalls.
export const percentile = (xs, q) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.max(0, Math.round((a.length - 1) * q)))] : 0; };

export function createCostMeter({ size = 31, q = 0.3 } = {}) {
  const buf = []; let i = 0;
  return {
    push(c) { if (buf.length < size) buf.push(c); else buf[i] = c; i = (i + 1) % size; },
    ready: () => buf.length >= size,
    value: () => percentile(buf, q),
    reset() { buf.length = 0; i = 0; },
  };
}

// a GPU timer sample within ±15% of the display interval most likely spans the wait for the display (real overload
// reads clearly above it, real light frames clearly below)
export const readsWait = (cost, period) => cost != null && Math.abs(cost - period) < period * 0.15;

// One adaptive-quality decision from the last ~second of playback.
//   cost   robust GPU/CPU frame cost (ms) or null when there is no GPU timer
//   period the display's own frame interval (ms), jank = share of frames whose interval > 1.5 × period
// Lower quality only when frames are actually dropped AND the GPU looks like the cause (heavy, or a timer that just
// reads the display wait, or no timer at all). Raise only when the GPU is measurably light and nothing drops.
export function decideLevel({ cost, period, jank }) {
  const timerReadsWait = readsWait(cost, period);                // the sample spans the display wait — not a measurement
  const heavy = cost == null || timerReadsWait || cost > period * 0.6;
  if (jank > 0.08 && heavy) return 'down';
  if (jank === 0 && cost != null && !timerReadsWait && cost < period * 0.45) return 'up';
  return 'stay';
}

// Which level to step down to. px[i] = relative pixel cost of level i (cost ∝ pixels).
export function stepDown({ i, cost, period, jank, px }) {
  const last = px.length - 1; if (i >= last) return last;
  const reliable = cost != null && !readsWait(cost, period);
  if (!reliable || jank < 0.15) return i + 1;
  let j = i + 1; while (j < last && cost * px[j] / px[i] > period * 0.6) j++;
  return j;
}
