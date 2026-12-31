// Лист описан один раз, в миллиметрах, списком простых фигур.
// Экран (render-svg.js) и PDF (render-pdf.js) рисуют один и тот же список,
// поэтому в файл попадает ровно тот вариант, который виден на экране.
import { ADV } from './metrics.js';

export const W = 210, H = 297, M = 15;
export const AREA = { x: M, y: 48, w: W - 2 * M, h: 230 };
export const INK = '#17181c', PEN = '#2a3fb4', TRACE = '#b4b9c6', GRID = '#c3d3e6', FAINT = '#6b7080';

export const measure = (str, size, font = 'r') => {
  let w = 0;
  for (const ch of String(str)) w += ADV[font][ch] ?? 0.55;
  return w * size;
};

export class Page {
  constructor() { this.items = []; }
  text(str, x, y, size, { font = 'r', color = INK, align = 'left' } = {}) {
    str = String(str);
    const w = measure(str, size, font);
    if (align === 'center') x -= w / 2;
    if (align === 'right') x -= w;
    this.items.push({ t: 'text', str, x, y, size, font, color });
    return x + w;
  }
  line(x1, y1, x2, y2, { w = 0.3, color = INK, dash = null } = {}) {
    this.items.push({ t: 'line', x1, y1, x2, y2, w, color, dash });
  }
  rect(x, y, w, h, { fill = null, stroke = INK, sw = 0.3 } = {}) {
    this.items.push({ t: 'path', d: [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']], fill, stroke, w: sw });
  }
  path(d, { fill = null, stroke = null, w = 0.3 } = {}) { this.items.push({ t: 'path', d, fill, stroke, w }); }
  poly(points, { color = PEN, w = 0.8 } = {}) {
    this.path(points.map((p, i) => [i ? 'L' : 'M', p[0], p[1]]), { stroke: color, w });
  }
  ellipse(cx, cy, rx, ry, opt) {
    const k = 0.5523, a = rx * k, b = ry * k;
    this.path([['M', cx + rx, cy],
      ['C', cx + rx, cy + b, cx + a, cy + ry, cx, cy + ry],
      ['C', cx - a, cy + ry, cx - rx, cy + b, cx - rx, cy],
      ['C', cx - rx, cy - b, cx - a, cy - ry, cx, cy - ry],
      ['C', cx + a, cy - ry, cx + rx, cy - b, cx + rx, cy], ['Z']], opt);
  }
}

export function frame({ title, task, variant, answers }) {
  const p = new Page();
  p.text(answers ? `${title}. Ответы` : title, M, 21, 6.4, { font: 'b' });
  if (!answers) {
    let x = p.text('Имя', M, 32, 4.2) + 2;
    p.line(x, 32.6, x + 74, 32.6, { w: 0.2 });
    x = p.text('Класс', x + 79, 32, 4.2) + 2;
    p.line(x, 32.6, x + 18, 32.6, { w: 0.2 });
    x = p.text('Дата', x + 23, 32, 4.2) + 2;
    p.line(x, 32.6, W - M, 32.6, { w: 0.2 });
    p.text(task, M, 42.5, 4.4);
  } else {
    p.text('Лист для проверки. Порядок заданий тот же.', M, 32, 4.2);
  }
  p.text(`Вариант № ${variant}`, M, 288, 2.9, { color: FAINT });
  p.text('В клеточку', W - M, 288, 2.9, { color: FAINT, align: 'right' });
  return p;
}
