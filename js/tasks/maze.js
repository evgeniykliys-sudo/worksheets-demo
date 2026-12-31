import { AREA, INK, PEN } from '../sheet.js';

const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const SIZES = { s: [12, 15], m: [18, 23], l: [26, 33] };

export function carve(w, h, rng) {
  const open = Array.from({ length: w * h }, () => 0), seen = new Uint8Array(w * h), stack = [0];
  seen[0] = 1;
  while (stack.length) {
    const c = stack[stack.length - 1], x = c % w, y = Math.floor(c / w);
    const next = DIR.map(([dx, dy], d) => [x + dx, y + dy, d]).filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h && !seen[b * w + a]);
    if (!next.length) { stack.pop(); continue; }
    const [a, b, d] = rng.pick(next), n = b * w + a;
    open[c] |= 1 << d; open[n] |= 1 << ((d + 2) % 4); seen[n] = 1; stack.push(n);
  }
  return open;
}
export function solve(open, w, h) {
  const from = new Int32Array(w * h).fill(-1), q = [0];
  from[0] = 0;
  for (const c of q) DIR.forEach(([dx, dy], d) => {
    if (!(open[c] & (1 << d))) return;
    const n = c + dx + dy * w;
    if (from[n] < 0) { from[n] = c; q.push(n); }
  });
  const path = [w * h - 1];
  while (path[path.length - 1] !== 0) path.push(from[path[path.length - 1]]);
  return path.reverse();
}

const HEROES = {
  mouse: {
    who: 'мышке', what: 'сыру',
    start(p, x, y, r) {
      const g = { fill: '#8d93a3' };
      for (const s of [-1, 1]) p.ellipse(x + s * r * 0.45, y - r * 0.5, r * 0.36, r * 0.36, g);
      p.ellipse(x, y + r * 0.1, r * 0.66, r * 0.6, g);
      for (const s of [-1, 1]) p.ellipse(x + s * r * 0.24, y, r * 0.09, r * 0.11, { fill: INK });
      p.ellipse(x, y + r * 0.36, r * 0.12, r * 0.09, { fill: INK });
    },
    end(p, x, y, r) {
      p.path([['M', x - r * 0.8, y + r * 0.55], ['L', x - r * 0.8, y], ['L', x + r * 0.8, y - r * 0.6], ['L', x + r * 0.8, y + r * 0.55], ['Z']], { fill: '#f6c945', stroke: INK, w: r * 0.07 });
      for (const [a, b, c] of [[-0.35, 0.22, 0.15], [0.3, 0.02, 0.18], [0.12, 0.36, 0.1]]) p.ellipse(x + a * r, y + b * r, c * r, c * r, { fill: '#d99f1e' });
    },
  },
  rocket: {
    who: 'ракете', what: 'планете',
    start(p, x, y, r) {
      p.path([['M', x - r * 0.3, y + r * 0.2], ['L', x - r * 0.65, y + r * 0.65], ['L', x + r * 0.65, y + r * 0.65], ['L', x + r * 0.3, y + r * 0.2], ['Z']], { fill: '#d6453d' });
      p.path([['M', x, y - r * 0.9], ['C', x + r * 0.55, y - r * 0.4, x + r * 0.4, y + r * 0.3, x + r * 0.3, y + r * 0.65], ['L', x - r * 0.3, y + r * 0.65], ['C', x - r * 0.4, y + r * 0.3, x - r * 0.55, y - r * 0.4, x, y - r * 0.9], ['Z']], { fill: '#e8edf5', stroke: INK, w: r * 0.07 });
      p.ellipse(x, y - r * 0.15, r * 0.17, r * 0.17, { fill: '#3f7fd0' });
    },
    end(p, x, y, r) {
      p.ellipse(x, y, r * 0.52, r * 0.52, { fill: '#e08a3c' });
      p.ellipse(x, y + r * 0.05, r * 0.9, r * 0.2, { stroke: INK, w: r * 0.1 });
    },
  },
  bee: {
    who: 'пчеле', what: 'цветку',
    start(p, x, y, r) {
      for (const s of [-1, 1]) p.ellipse(x + s * r * 0.25, y - r * 0.42, r * 0.24, r * 0.34, { fill: '#cfe0f5', stroke: INK, w: r * 0.05 });
      p.ellipse(x, y + r * 0.15, r * 0.7, r * 0.42, { fill: '#f6c945' });
      for (const [a, half] of [[-0.12, 0.41], [0.18, 0.4], [0.44, 0.3]]) p.line(x + a * r, y + r * (0.15 - half * 0.85), x + a * r, y + r * (0.15 + half * 0.85), { w: r * 0.13 });
      p.ellipse(x - r * 0.45, y + r * 0.08, r * 0.07, r * 0.07, { fill: INK });
    },
    end(p, x, y, r) {
      for (let k = 0; k < 6; k++) p.ellipse(x + Math.cos(k * 1.047) * r * 0.46, y + Math.sin(k * 1.047) * r * 0.46, r * 0.29, r * 0.29, { fill: '#d65a9a' });
      p.ellipse(x, y, r * 0.27, r * 0.27, { fill: '#f6c945' });
    },
  },
};

export default {
  id: 'maze', name: 'Лабиринты', title: 'Лабиринт', hasAnswers: true,
  fields: [
    { key: 'size', label: 'Размер', kind: 'seg', options: [['s', 'Небольшой'], ['m', 'Средний'], ['l', 'Большой']] },
    { key: 'count', label: 'Лабиринтов на листе', kind: 'seg', options: [[1, 'Один'], [2, 'Два']] },
    { key: 'hero', label: 'Герой', kind: 'seg', options: [['mouse', 'Мышка'], ['bee', 'Пчела'], ['rocket', 'Ракета']] },
  ],
  preset: (cls, lvl) => ({ size: ['s', 'm', 'l'][Math.min(2, lvl - 1 + (cls > 2 ? 1 : 0))], count: cls === 4 && lvl === 3 ? 2 : 1, hero: ['mouse', 'bee', 'rocket', 'rocket'][cls - 1] }),
  build(s, rng) {
    const [w, tall] = SIZES[s.size], h = s.count === 2 ? Math.floor(tall / 2) - 1 : tall, mazes = [];
    // Длина пути держится в одном коридоре, 28–40 % клеток: новый вариант остаётся той же сложности.
    for (let t = 0; mazes.length < s.count; t++) {
      const open = carve(w, h, rng), path = solve(open, w, h), share = path.length / (w * h);
      if ((share >= 0.28 && share <= 0.4) || t > 400) mazes.push({ open, path });
    }
    const hero = HEROES[s.hero];
    return {
      task: `Помоги ${hero.who} добраться к ${hero.what}.`, keys: mazes.map((m) => m.open.join('')), items: mazes.map((m) => ({ ...m, w, h })),
      facts: `длина пути, клеток: ${mazes.map((m) => m.path.length).join(' и ')}`,
      draw(page, answers) {
        const gap = 8, boxH = (AREA.h - gap * (s.count - 1)) / s.count, c = Math.min(AREA.w / w, boxH / h);
        mazes.forEach(({ open, path }, k) => {
          const x0 = AREA.x + (AREA.w - c * w) / 2, y0 = AREA.y + k * (boxH + gap);
          const at = (i) => [x0 + (i % w + 0.5) * c, y0 + (Math.floor(i / w) + 0.5) * c];
          if (answers) page.poly(path.map(at), { w: c * 0.2 });
          // Соседние стенки одной линией: файл меньше, углы ровные.
          const run = (n, m, wall, seg) => {
            for (let a = 0; a <= n; a++) for (let b = 0, st = -1; b <= m; b++) {
              const on = b < m && wall(a, b);
              if (on && st < 0) st = b;
              if (!on && st >= 0) { seg(a, st, b); st = -1; }
            }
          };
          const o = { w: Math.min(0.9, c * 0.1) };
          run(h, w, (r, q) => r === 0 || r === h || !(open[r * w + q] & 1), (r, a, b) => page.line(x0 + a * c, y0 + r * c, x0 + b * c, y0 + r * c, o));
          run(w, h, (q, r) => q === 0 || q === w || !(open[r * w + q] & 8), (q, a, b) => page.line(x0 + q * c, y0 + a * c, x0 + q * c, y0 + b * c, o));
          hero.start(page, ...at(0), c * 0.42); hero.end(page, ...at(w * h - 1), c * 0.42);
        });
      },
    };
  },
};
