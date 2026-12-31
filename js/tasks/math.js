import { AREA, PEN, measure } from '../sheet.js';

const SIGN = { '+': '+', '-': '−', '*': '×', '/': ':' };
export const showOp = (o) => SIGN[o];

// Переход через десяток: 8 + 5 (единицы дают больше 10), 13 − 5 (единиц не хватает).
export const crosses = (op, a, b) => op === '+' ? (a % 10) + (b % 10) > 10 : op === '-' ? a % 10 < b % 10 : false;
const keyOf = (op, a, b) => (op === '+' || op === '*') && a > b ? `${b}${op}${a}` : `${a}${op}${b}`;

function drawOne(op, max, rng) {
  if (op === '+') { const a = rng.int(1, max - 1), b = rng.int(1, max - a); return [a, b, a + b]; }
  if (op === '-') { const a = rng.int(2, max), b = rng.int(1, a - 1); return [a, b, a - b]; }
  const big = max >= 1000;
  const x = big ? rng.int(11, 99) : rng.int(2, 10), y = rng.int(2, big ? 9 : 10);
  if (x * y > max) return null;
  const [p, q] = rng.next() < 0.5 && !big ? [y, x] : [x, y];
  return op === '*' ? [p, q, p * q] : [p * q, q, p];
}

export function pickProblems(s, rng) {
  const ops = s.ops.length ? s.ops : ['+'];
  const used = new Set(), out = [];
  const take = (op, want) => {
    for (let t = 0; t < 3000; t++) {
      const r = drawOne(op, s.max, rng);
      if (!r) continue;
      const [a, b, c] = r;
      if (want !== null && (op === '+' || op === '-') && crosses(op, a, b) !== want) continue;
      const k = keyOf(op, a, b);
      if (used.has(k)) continue;
      used.add(k); out.push({ op, a, b, c, key: k });
      return true;
    }
    return false;
  };
  // Доля примеров с переходом фиксирована, поэтому новый вариант не легче и не труднее.
  const seen = { '+': 0, '-': 0 };
  let dead = new Set();
  for (let i = 0; out.length < s.count && dead.size < ops.length; i++) {
    const op = ops[i % ops.length];
    if (dead.has(op)) continue;
    const want = op in seen ? (s.cross === 'mix' ? seen[op]++ % 2 === 0 : s.cross === 'yes') : null;
    if (!take(op, want) && !(s.cross === 'mix' && take(op, !want))) dead.add(op);
  }
  return rng.shuffle(out);
}

export function drawProblems(page, list, answers, { missing = false, rng = null } = {}) {
  const cols = list.length <= 14 ? 2 : list.length <= 45 ? 3 : 4;
  const rows = Math.ceil(list.length / cols), cw = AREA.w / cols, rh = Math.min(AREA.h / rows, 23);
  let size = Math.min(rh * 0.52, 7);
  const gapW = () => size * 1.75;
  const parts = list.map((p) => {
    const hide = missing ? p.hide : 'c';
    return { hide, before: hide === 'c' ? `${p.a} ${SIGN[p.op]} ${p.b} = ` : hide === 'a' ? '' : `${p.a} ${SIGN[p.op]} `,
      after: hide === 'c' ? '' : hide === 'a' ? ` ${SIGN[p.op]} ${p.b} = ${p.c}` : ` = ${p.c}`, value: p[hide] };
  });
  const width = (q) => measure(q.before, size) + gapW() + measure(q.after, size);
  while (Math.max(...parts.map(width)) > cw - 6) size *= 0.95;
  const lead = Math.max(...parts.map((q) => measure(q.before, size)));
  // Столбцы расходятся до правого поля, но не дальше 40 мм друг от друга.
  const wide = missing ? Math.max(...parts.map(width)) : lead + gapW();
  const stride = Math.min((AREA.w - wide) / (cols - 1), wide + 40);
  parts.forEach((q, i) => {
    const x0 = AREA.x + (i % cols) * stride, y = AREA.y + Math.floor(i / cols) * rh + rh * 0.6;
    let x = missing ? x0 : x0 + lead - measure(q.before, size);
    x = page.text(q.before, x, y, size);
    const g = gapW();
    if (missing) page.rect(x, y - size * 0.86, g, size * 1.12, { sw: 0.25 });
    else page.line(x, y + size * 0.14, x + g, y + size * 0.14, { w: 0.25 });
    if (answers) page.text(q.value, x + g / 2, y, size, { font: 'b', color: PEN, align: 'center' });
    page.text(q.after, x + g, y, size);
  });
}

export default {
  id: 'math', name: 'Примеры', title: 'Примеры', hasAnswers: true,
  fields: [
    { key: 'ops', label: 'Действия', kind: 'multi', options: [['+', '+'], ['-', '−'], ['*', '×'], ['/', ':']] },
    { key: 'max', label: 'Числа до', kind: 'seg', options: [[10, '10'], [20, '20'], [50, '50'], [100, '100'], [1000, '1000']] },
    { key: 'cross', label: 'Переход через десяток', kind: 'seg', options: [['no', 'Без перехода'], ['mix', 'Половина'], ['yes', 'Везде']],
      show: (s) => s.max > 10 && (s.ops.includes('+') || s.ops.includes('-')) },
    { key: 'form', label: 'Что искать', kind: 'seg', options: [['result', 'Результат'], ['missing', 'Пропущенное число']] },
    { key: 'count', label: 'Примеров на листе', kind: 'range', min: 10, max: 60, step: 2 },
  ],
  preset: (cls, lvl) => [
    [{ ops: ['+', '-'], max: 10, cross: 'no' }, { ops: ['+', '-'], max: 20, cross: 'no' }, { ops: ['+', '-'], max: 20, cross: 'yes' }],
    [{ ops: ['+', '-'], max: 100, cross: 'no' }, { ops: ['+', '-'], max: 100, cross: 'mix' }, { ops: ['+', '-'], max: 100, cross: 'yes' }],
    [{ ops: ['+', '-', '*'], max: 100, cross: 'mix' }, { ops: ['+', '-', '*', '/'], max: 100, cross: 'yes' }, { ops: ['+', '-', '*', '/'], max: 1000, cross: 'mix' }],
    [{ ops: ['+', '-'], max: 1000, cross: 'mix' }, { ops: ['+', '-', '*', '/'], max: 1000, cross: 'mix' }, { ops: ['+', '-', '*', '/'], max: 1000, cross: 'yes', form: 'missing' }],
  ].map((row) => row.map((r) => ({ form: 'result', count: 30, ...r })))[cls - 1][lvl - 1],
  build(s, rng) {
    const eff = s.max <= 10 ? { ...s, cross: 'no' } : s;
    const list = pickProblems(eff, rng);
    list.forEach((p) => { p.hide = rng.next() < 0.5 ? 'a' : 'b'; });
    const pm = list.filter((p) => p.op === '+' || p.op === '-'), cr = pm.filter((p) => crosses(p.op, p.a, p.b)).length;
    return {
      task: s.form === 'missing' ? 'Впиши пропущенные числа.' : 'Реши примеры.',
      keys: list.map((p) => p.key), items: list, asked: s.count, unit: ['пример', 'примера', 'примеров'],
      facts: pm.length && eff.max > 10 ? `с переходом через десяток: ${cr} из ${pm.length}` : '',
      draw: (page, answers) => drawProblems(page, list, answers, { missing: s.form === 'missing' }),
    };
  },
};
