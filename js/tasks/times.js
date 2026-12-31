import { AREA, INK, PEN } from '../sheet.js';
import { drawProblems } from './math.js';

export default {
  id: 'times', name: 'Таблица умножения', title: 'Таблица умножения', hasAnswers: true,
  fields: [
    { key: 'nums', label: 'На какие числа', kind: 'multi', options: [2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, String(n)]) },
    { key: 'mode', label: 'Вид листа', kind: 'seg', options: [['mul', 'Умножение'], ['both', 'И деление'], ['grid', 'Пустая таблица']] },
    { key: 'count', label: 'Примеров на листе', kind: 'range', min: 10, max: 60, step: 2, show: (s) => s.mode !== 'grid' },
    { key: 'given', label: 'Подсказок в таблице', kind: 'seg', options: [[24, 'Много'], [12, 'Мало'], [0, 'Нет']], show: (s) => s.mode === 'grid' },
  ],
  preset: (cls, lvl) => {
    const nums = [[[2], [2, 3], [2, 3]], [[2, 3], [2, 3, 4, 5], [4, 5, 6]], [[2, 3, 4, 5], [6, 7, 8, 9], [6, 7, 8, 9]], [[2, 3, 4, 5, 6], [6, 7, 8, 9], [2, 3, 4, 5, 6, 7, 8, 9]]][cls - 1][lvl - 1];
    return { nums, mode: lvl === 1 || cls === 1 ? 'mul' : 'both', count: cls === 1 ? 10 : 30, given: [24, 12, 0][lvl - 1] };
  },
  build(s, rng) {
    if (s.mode === 'grid') {
      const all = [2, 3, 4, 5, 6, 7, 8, 9, 10], top = rng.shuffle(all), side = rng.shuffle(all);
      const cells = rng.shuffle(Array.from({ length: 81 }, (_, i) => i)), given = new Set(cells.slice(0, s.given));
      const c = 18, x0 = AREA.x, y0 = AREA.y + 6;
      return {
        task: 'Заполни таблицу: перемножь числа из строки и столбца.', keys: [top.join() + '|' + side.join()], items: { top, side, given: [...given] },
        facts: `заполнить ${81 - s.given} из 81 клетки`,
        draw(page, answers) {
          page.rect(x0, y0, c * 10, c, { fill: '#e8edf5', stroke: null }); page.rect(x0, y0, c, c * 10, { fill: '#e8edf5', stroke: null });
          for (let i = 0; i <= 10; i++) {
            const w = i < 2 || i === 10 ? 0.5 : 0.2;
            page.line(x0, y0 + i * c, x0 + 10 * c, y0 + i * c, { w }); page.line(x0 + i * c, y0, x0 + i * c, y0 + 10 * c, { w });
          }
          const put = (r, q, v, o) => page.text(v, x0 + (q + 0.5) * c, y0 + (r + 0.63) * c, 6.6, { align: 'center', ...o });
          put(0, 0, '×', { font: 'b' });
          top.forEach((n, i) => put(0, i + 1, n, { font: 'b' })); side.forEach((n, i) => put(i + 1, 0, n, { font: 'b' }));
          for (let i = 0; i < 81; i++) {
            const r = Math.floor(i / 9), q = i % 9;
            if (given.has(i)) put(r + 1, q + 1, side[r] * top[q], { color: INK });
            else if (answers) put(r + 1, q + 1, side[r] * top[q], { color: PEN, font: 'b' });
          }
        },
      };
    }
    const nums = s.nums.length ? s.nums : [2], pool = new Map();
    for (const n of nums) for (let k = 2; k <= 10; k++) {
      const [a, b] = rng.next() < 0.5 ? [n, k] : [k, n];
      const mk = `${Math.min(n, k)}*${Math.max(n, k)}`;
      if (!pool.has(mk)) pool.set(mk, { op: '*', a, b, c: n * k, key: mk });
      if (s.mode === 'both') for (const [d, q] of [[n, k], [k, n]]) pool.set(`${n * k}/${d}`, { op: '/', a: n * k, b: d, c: q, key: `${n * k}/${d}` });
    }
    const all = rng.shuffle([...pool.values()]);
    const mul = all.filter((p) => p.op === '*'), div = all.filter((p) => p.op === '/');
    // Умножения и деления поровну, пока хватает разных примеров.
    let nm = s.mode === 'both' ? Math.min(mul.length, Math.ceil(s.count / 2)) : Math.min(mul.length, s.count);
    const nd = Math.min(div.length, s.count - nm); nm = Math.min(mul.length, s.count - nd);
    const list = rng.shuffle([...mul.slice(0, nm), ...div.slice(0, nd)]);
    return {
      task: 'Реши примеры.', keys: list.map((p) => p.key), items: list, asked: s.count, unit: ['пример', 'примера', 'примеров'],
      facts: nd ? `умножение: ${nm}, деление: ${nd}` : '',
      draw: (page, answers) => drawProblems(page, list, answers),
    };
  },
};
