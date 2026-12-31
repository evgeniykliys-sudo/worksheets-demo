import { AREA, GRID, INK, PEN } from '../sheet.js';

export function carries(op, a, b) {
  let n = 0, c = 0;
  while (a > 0 || b > 0) {
    const x = a % 10, y = b % 10;
    c = op === '+' ? (x + y + c >= 10 ? 1 : 0) : (x - y - c < 0 ? 1 : 0);
    n += c; a = Math.floor(a / 10); b = Math.floor(b / 10);
  }
  return n;
}
const digitsNum = (n, rng) => rng.int(10 ** (n - 1), 10 ** n - 1);
const len = (n) => String(n).length;
const SIGN = { '+': '+', '-': '−', '*': '×' };

function one(op, s, rng) {
  const n = s.digits;
  if (op === '+' || op === '-') {
    let a = digitsNum(n, rng), b = digitsNum(n, rng);
    if (op === '-') { if (a < b) [a, b] = [b, a]; if (a - b < 10 ** (n - 2)) return null; }
    const want = op === '-' ? Math.min(s.carry, n - 1) : s.carry;
    const got = carries(op, a, b);
    if (want === 2 ? got < 2 : got !== want) return null;
    return { op, a, b, c: op === '+' ? a + b : a - b };
  }
  if (op === '*') {
    const a = digitsNum(n, rng), b = s.second === 2 ? rng.int(1, 9) * 10 + rng.int(2, 9) : rng.int(2, 9);
    return a % 10 === 0 ? null : { op, a, b, c: a * b };
  }
  const b = rng.int(2, 9), lo = Math.ceil(10 ** (n - 1) / b), hi = Math.floor((10 ** n - 1) / b), q = rng.int(lo, hi);
  return q < 11 || String(q).includes('0') ? null : { op, a: q * b, b, c: q };
}

const rowsOf = (op, s) => op === '/' ? 1 + 2 * s.digits : op === '*' && s.second === 2 ? 5 : 3;
const colsOf = (op, s) => op === '/' ? s.digits * 2 + 1 : op === '*' ? s.digits + s.second + 1 : s.digits + 2;

export default {
  id: 'column', name: 'В столбик', title: 'Вычисления в столбик', hasAnswers: true,
  fields: [
    { key: 'ops', label: 'Действия', kind: 'multi', options: [['+', '+'], ['-', '−'], ['*', '×'], ['/', ':']] },
    { key: 'digits', label: 'Цифр в числе', kind: 'seg', options: [[2, '2'], [3, '3'], [4, '4']] },
    { key: 'second', label: 'Множитель', kind: 'seg', options: [[1, 'Однозначный'], [2, 'Двузначный']], show: (s) => s.ops.includes('*') },
    { key: 'carry', label: 'Переносы в + и −', kind: 'seg', options: [[0, 'Нет'], [1, 'Один'], [2, 'Два и больше']], show: (s) => s.ops.includes('+') || s.ops.includes('-') },
    { key: 'count', label: 'Примеров на листе', kind: 'range', min: 4, max: 24, step: 2 },
  ],
  preset: (cls, lvl) => ({ second: 1, ...[
    [{ ops: ['+'], digits: 2, carry: 0, count: 12 }, { ops: ['+', '-'], digits: 2, carry: 0, count: 16 }, { ops: ['+', '-'], digits: 2, carry: 1, count: 16 }],
    [{ ops: ['+', '-'], digits: 2, carry: 0, count: 16 }, { ops: ['+', '-'], digits: 2, carry: 1, count: 20 }, { ops: ['+', '-'], digits: 3, carry: 1, count: 20 }],
    [{ ops: ['+', '-'], digits: 3, carry: 1, count: 20 }, { ops: ['+', '-', '*'], digits: 3, carry: 2, count: 20 }, { ops: ['*', '/'], digits: 3, carry: 2, count: 12 }],
    [{ ops: ['+', '-'], digits: 4, carry: 2, count: 16 }, { ops: ['*'], digits: 3, second: 2, carry: 2, count: 12 }, { ops: ['*', '/'], digits: 4, second: 2, carry: 2, count: 8 }],
  ][cls - 1][lvl - 1] }),
  build(s, rng) {
    const ops = s.ops.length ? s.ops : ['+'], c = 6, GW = 30, GH = 38;
    const bw = Math.max(...ops.map((o) => colsOf(o, s))), bh = Math.max(...ops.map((o) => rowsOf(o, s)));
    const maxCols = Math.floor((GW + 1) / (bw + 1)), maxRows = Math.floor((GH - 1) / (bh + 1));
    const count = Math.min(s.count, maxCols * maxRows), used = new Set(), list = [];
    for (let i = 0, t = 0; list.length < count && t < 60000; t++) {
      const p = one(ops[i % ops.length], s, rng);
      if (!p) continue;
      const k = p.op === '+' && p.a > p.b ? `${p.b}+${p.a}` : `${p.a}${p.op}${p.b}`;
      if (used.has(k)) continue;
      used.add(k); p.key = k; list.push(p); i++;
    }
    const cols = Math.min(maxCols, Math.max(2, Math.ceil(list.length / maxRows), Math.min(4, maxCols)));
    const rows = Math.ceil(list.length / cols), sw = Math.floor(GW / cols), sh = Math.min(Math.floor((GH - 1) / rows), bh + 5);
    const x0 = AREA.x, y0 = AREA.y;
    return {
      task: 'Реши примеры в столбик.', keys: list.map((p) => p.key), items: list, asked: s.count, limit: 'fit', unit: ['пример', 'примера', 'примеров'],
      facts: ops.some((o) => o === '+' || o === '-') ? `переносов в каждом + и −: ${['нет', 'один', s.digits === 2 ? 'два в +, один в −' : 'не меньше двух'][s.carry]}` : `${s.digits}-значные числа`,
      draw(page, answers) {
        for (let i = 0; i <= GW; i++) page.line(x0 + i * c, y0, x0 + i * c, y0 + GH * c, { w: 0.12, color: GRID });
        for (let i = 0; i <= GH; i++) page.line(x0, y0 + i * c, x0 + GW * c, y0 + i * c, { w: 0.12, color: GRID });
        list.forEach((p, i) => {
          const bx = Math.floor((GW - cols * sw) / 2) + (i % cols) * sw + Math.max(0, Math.floor((sw - bw) / 2)), by = Math.floor(i / cols) * sh + 1;
          const put = (str, endCol, row, o = {}) => [...String(str)].reverse().forEach((ch, k) =>
            page.text(ch, x0 + (bx + endCol - k + 0.5) * c, y0 + (by + row + 0.79) * c, 5.6, { align: 'center', ...o }));
          const rule = (from, to, row, o = {}) => page.line(x0 + (bx + from) * c, y0 + (by + row) * c, x0 + (bx + to) * c, y0 + (by + row) * c, { w: 0.4, ...o });
          const pen = { color: PEN, font: 'b' };
          if (p.op === '/') {
            const n = len(p.a), q = String(p.c);
            put(p.a, n - 1, 0);
            page.line(x0 + (bx + n) * c, y0 + by * c, x0 + (bx + n) * c, y0 + (by + 2) * c, { w: 0.4 });
            rule(n, n + Math.max(q.length, 2), 1); put(p.b, n, 0);
            if (!answers) return;
            put(q, n + q.length - 1, 1, pen);
            let end = n - q.length, cur = Number(String(p.a).slice(0, end + 1));
            [...q].forEach((dq, k) => {
              const prod = dq * p.b;
              put(prod, end, 1 + 2 * k, pen); rule(end + 1 - len(cur), end + 1, 2 + 2 * k, { color: PEN });
              cur -= prod; end++;
              if (end < n) cur = cur * 10 + Number(String(p.a)[end]);
              put(cur, Math.min(end, n - 1), 2 + 2 * k, pen);
            });
            return;
          }
          const right = bw - 1, wide = Math.max(len(p.a), len(p.b), len(p.c));
          put(p.a, right, 0); put(p.b, right, 1);
          page.text(SIGN[p.op], x0 + (bx + right - Math.max(len(p.a), len(p.b)) + 0.5) * c, y0 + (by + 1.3) * c, 5.6, { align: 'center' });
          rule(right + 1 - Math.max(len(p.a), len(p.b)) - 0.2, right + 1, 2);
          if (p.op === '*' && p.b > 9) {
            if (answers) { put(p.a * (p.b % 10), right, 2, pen); put(p.a * Math.floor(p.b / 10), right - 1, 3, pen); put(p.c, right, 4, pen); }
            rule(right + 1 - wide, right + 1, 4, { color: answers ? PEN : INK, w: answers ? 0.4 : 0.2 });
          } else if (answers) put(p.c, right, 2, pen);
        });
      },
    };
  },
};
