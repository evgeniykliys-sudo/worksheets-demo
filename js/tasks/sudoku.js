import { AREA, PEN } from '../sheet.js';

const BOX = { 4: [2, 2], 6: [3, 2], 9: [3, 3] }; // ширина и высота блока
const CLUES = { 4: [9, 7, 5], 6: [22, 17, 13], 9: [42, 34, 28] };
const cache = {};
export function units(n) {
  if (cache[n]) return cache[n];
  const [bw, bh] = BOX[n], u = [], seq = Array.from({ length: n }, (_, k) => k);
  for (let i = 0; i < n; i++) {
    const bx = (i % (n / bw)) * bw, by = Math.floor(i / (n / bw)) * bh;
    u.push(seq.map((k) => i * n + k), seq.map((k) => k * n + i), seq.map((k) => (by + Math.floor(k / bw)) * n + bx + (k % bw)));
  }
  const peers = Array.from({ length: n * n }, (_, c) => [...new Set(u.filter((g) => g.includes(c)).flat())].filter((x) => x !== c));
  return cache[n] = { u, peers };
}
const bits = (m) => { let k = 0; while (m) { m &= m - 1; k++; } return k; };
const cand = (g, n, c, peers) => { let m = (1 << n) - 1; for (const p of peers[c]) if (g[p]) m &= ~(1 << (g[p] - 1)); return m; };

// Решает как ребёнок: только понятные шаги, без угадывания.
// hidden = разрешить приём «единственное место для числа в строке, столбце или блоке».
export function logic(grid, n, hidden) {
  const g = [...grid], { u, peers } = units(n);
  for (let moved = true; moved;) {
    moved = false;
    for (let c = 0; c < n * n; c++) if (!g[c]) { const m = cand(g, n, c, peers); if (bits(m) === 1) { g[c] = Math.log2(m) + 1; moved = true; } }
    if (moved || !hidden) continue;
    for (const group of u) for (let v = 1; v <= n; v++) {
      if (group.some((c) => g[c] === v)) continue;
      const at = group.filter((c) => !g[c] && cand(g, n, c, peers) & (1 << (v - 1)));
      if (at.length === 1) { g[at[0]] = v; moved = true; }
    }
  }
  return g;
}
export function countSolutions(grid, n, limit = 2) {
  const g = [...grid], { peers } = units(n);
  let found = 0;
  const go = () => {
    let best = -1, bm = 0, bk = 99;
    for (let c = 0; c < n * n; c++) if (!g[c]) { const m = cand(g, n, c, peers), k = bits(m); if (k < bk) { best = c; bm = m; bk = k; if (k < 2) break; } }
    if (best < 0) { found++; return; }
    for (let v = 1; v <= n && found < limit; v++) if (bm & (1 << (v - 1))) { g[best] = v; go(); g[best] = 0; }
  };
  go();
  return found;
}
function filled(n, rng) {
  const [bw, bh] = BOX[n], base = (r, c) => (bw * (r % bh) + Math.floor(r / bh) + c) % n;
  const seq = (k) => rng.shuffle(Array.from({ length: k }, (_, i) => i));
  const lines = (size) => seq(n / size).flatMap((g) => seq(size).map((i) => g * size + i));
  const rows = lines(bh), cols = lines(bw), nums = seq(n).map((v) => v + 1);
  return rows.flatMap((r) => cols.map((c) => nums[base(r, c)]));
}
function puzzle(n, level, rng) {
  const target = CLUES[n][level - 1], hidden = level > 1;
  let best = null;
  for (let t = 0; t < 60; t++) {
    const full = filled(n, rng), g = [...full];
    let left = n * n;
    for (const c of rng.shuffle(g.map((_, i) => i))) {
      if (left === target) break;
      const v = g[c]; g[c] = 0;
      if (logic(g, n, hidden).includes(0)) g[c] = v; else left--;
    }
    if (!best || left < best.left) best = { grid: g, full, left };
    if (left === target) break;
  }
  return best;
}

export default {
  id: 'sudoku', name: 'Судоку', title: 'Судоку', hasAnswers: true,
  fields: [
    { key: 'n', label: 'Поле', kind: 'seg', options: [[4, '4 × 4'], [6, '6 × 6'], [9, '9 × 9']] },
    { key: 'level', label: 'Подсказок', kind: 'seg', options: [[1, 'Много'], [2, 'Средне'], [3, 'Мало']] },
    { key: 'count', label: 'Судоку на листе', kind: 'seg', options: [[1, '1'], [2, '2'], [4, '4'], [6, '6']] },
  ],
  preset: (cls, lvl) => ({ n: [4, lvl === 1 ? 4 : 6, 6, 9][cls - 1], level: cls === 2 && lvl > 1 ? lvl - 1 : lvl, count: [6, lvl === 1 ? 6 : 4, 4, 2][cls - 1] }),
  build(s, rng) {
    const n = s.n, list = [], used = new Set(), [bw, bh] = BOX[n];
    while (list.length < s.count) { const p = puzzle(n, s.level, rng), k = p.grid.join(''); if (!used.has(k)) { used.add(k); list.push(p); } }
    return {
      task: `Впиши числа от 1 до ${n}. В строке, столбце и блоке они не повторяются.`, keys: [...used], items: list,
      facts: `подсказок в каждом: ${[...new Set(list.map((p) => p.left))].join(', ')}, решение одно`,
      draw(page, answers) {
        const cols = s.count > 2 ? 2 : 1, rows = Math.ceil(s.count / cols), gap = 12;
        const side = Math.min((AREA.w - gap * (cols - 1)) / cols, (AREA.h - gap * (rows - 1)) / rows, 150), c = side / n;
        const gapY = rows > 1 ? Math.min((AREA.h - rows * side) / (rows - 1), 26) : 0;
        const left = AREA.x + (AREA.w - cols * side - (cols - 1) * gap) / 2;
        list.forEach((p, i) => {
          const x = left + (i % cols) * (side + gap), y = AREA.y + Math.floor(i / cols) * (side + gapY);
          for (let k = 0; k <= n; k++) {
            page.line(x + k * c, y, x + k * c, y + side, { w: k % bw ? 0.2 : 0.7 });
            page.line(x, y + k * c, x + side, y + k * c, { w: k % bh ? 0.2 : 0.7 });
          }
          p.full.forEach((v, q) => {
            const given = p.grid[q];
            if (given || answers) page.text(v, x + (q % n + 0.5) * c, y + (Math.floor(q / n) + 0.5) * c + c * 0.2, c * 0.56, given ? { align: 'center' } : { align: 'center', font: 'b', color: PEN });
          });
        });
      },
    };
  },
};
