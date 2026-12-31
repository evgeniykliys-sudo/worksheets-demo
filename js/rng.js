// Одинаковые настройки и номер варианта всегда дают одинаковый лист.
export function makeRng(key) {
  let h = 2166136261;
  for (const c of key) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  return { next, int, shuffle, pick: (list) => list[int(0, list.length - 1)] };
}
export const newVariant = () => 100000 + Math.floor(Math.random() * 900000);
