// Number formatting for on-screen counters.
export const tokensToZhChars = (tokens) => Math.round(tokens / 2);
export function fmtWan(n) {
  if (n < 10000) return String(Math.round(n));
  const w = n / 10000;
  return (Number.isInteger(w) ? String(w) : (Math.round(w * 10) / 10).toString()) + ' 萬';
}
