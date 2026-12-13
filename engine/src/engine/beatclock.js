// Beat timing rules shared by the deck runtime, the phone-slide layer and the cue — pure functions, unit-tested
// (test/beatclock.test.mjs). A beat is { dur, delay?, hold?, phone?, read? }; `since` = seconds since the beat began.
//
// The phone (recap slide) beat: lift the phone → push in → title, points and reference chips appear → [HOLD] →
// pull out → lower. HOLD is the moment the slide is complete. Manual mode and a paused (K) film stay at HOLD until
// the presenter moves on; autoplay stays there for the reading time `read`, then plays the pull-out.

export const PHONE_TAIL = 2.15;                                   // pull-out + lower after HOLD (s)
export const phoneDur = (n) => 6.4 + n * 1.2;                     // n = number of points (2–4)
export const readTime = (n) => Math.max(3, 1.5 * n);              // autoplay dwell on the complete slide (s)
export const holdAt = (b) => b.dur - PHONE_TAIL;
export const slideDoneAt = (n) => 2.0 + 0.8 + n * 1.0 + 0.2 + 0.86; // last reference chip fully in (phone.js timings)

// the slide layer's clock: what moment of the phone animation to show at `since`
export function phoneClock(since, b, { auto = false, held = false } = {}) {
  const h = holdAt(b);
  if (!auto || held) return Math.min(since, h);
  if (since < h) return since;
  if (since < h + (b.read || 0)) return h;
  return since - (b.read || 0);
}

// where a jump / back lands inside the target beat: finished, waiting — a slide lands complete, not pulled out
export const landing = (b) => (b.phone ? holdAt(b) : (b.delay || 0) + b.dur);

// when a beat is done animating in autoplay (the slide's reading time included)
export const autoEnd = (b) => (b.delay || 0) + b.dur + (b.phone ? b.read || 0 : 0);

export function shouldAdvance(b, since, { auto = false, held = false } = {}) {
  return auto && !held && since > autoEnd(b) + (b.hold ?? 2.5);
}

// the advance cue: 'anim' while the beat plays, 'wait' when the presenter can move on, 'end' on the very last beat.
// A held slide (manual / paused) is ready at HOLD; in autoplay `k` counts down to the automatic advance.
export function cueState(b, since, { auto = false, held = false, last = false } = {}) {
  const ready = b.phone && (!auto || held) ? holdAt(b) : auto ? autoEnd(b) : (b.delay || 0) + b.dur;
  const done = since >= ready;
  const k = auto && !held && done ? Math.min(1, Math.max(0, (since - autoEnd(b)) / (b.hold ?? 2.5))) : 0;
  return { s: done ? (last ? 'end' : 'wait') : 'anim', k };
}
