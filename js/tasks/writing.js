import { AREA, INK, TRACE } from '../sheet.js';
import { THEMES, byLetter } from '../words.js';

let pen = null; // { hand, print } — шрифты opentype.js, их подставляет приложение
export const setPen = (p) => { pen = p; };
export const hasPen = () => !!pen;

// Буквы прописей превращаем в контуры: экран и PDF получают одинаковые кривые.
const glyphs = (font, str, x, y, size) => {
  const d = [];
  let px = 0, py = 0;
  for (const c of font.getPath(str, x, y, size, { kerning: true }).commands) {
    if (c.type === 'Z') { d.push(['Z']); continue; }
    if (c.type === 'Q') d.push(['C', px + 2 / 3 * (c.x1 - px), py + 2 / 3 * (c.y1 - py), c.x + 2 / 3 * (c.x1 - c.x), c.y + 2 / 3 * (c.y1 - c.y), c.x, c.y]);
    else if (c.type === 'C') d.push(['C', c.x1, c.y1, c.x2, c.y2, c.x, c.y]);
    else d.push([c.type, c.x, c.y]);
    px = c.x; py = c.y;
  }
  return d;
};
export const cleanText = (t) => String(t ?? '').replace(/[^А-Яа-яЁёA-Za-z0-9 \-,.!?]/g, '').replace(/\s+/g, ' ').slice(0, 24);

export default {
  id: 'writing', name: 'Прописи', title: 'Прописи', hasAnswers: false,
  fields: [
    { key: 'source', label: 'Что писать', kind: 'seg', options: [['own', 'Имя или слово'], ['theme', 'Слова по теме']] },
    { key: 'text', label: 'Имя ребёнка или своё слово', kind: 'text', max: 24, placeholder: 'Например, Маша', show: (s) => s.source === 'own' },
    { key: 'theme', label: 'Тема', kind: 'seg', wrap: true, options: Object.entries(THEMES).map(([k, v]) => [k, v[0]]), show: (s) => s.source === 'theme' },
    { key: 'font', label: 'Буквы', kind: 'seg', options: [['hand', 'Письменные'], ['print', 'Печатные']] },
    { key: 'mode', label: 'Как писать', kind: 'seg', stack: true, options: [['trace', 'Обвести всю строку'], ['half', 'Обвести и продолжить'], ['copy', 'Списать с образца']] },
    { key: 'height', label: 'Высота строчной буквы', kind: 'seg', options: [[8, '8 мм'], [6, '6 мм'], [4, '4 мм']] },
  ],
  preset: (cls, lvl) => ({ source: 'own', text: 'Маша', theme: 'animals', font: 'hand', mode: ['trace', 'half', 'copy'][lvl - 1], height: [8, 6, 4, 4][cls - 1] }),
  build(s, rng) {
    const xh = s.height, pitch = xh * 2.8, rows = Math.floor(AREA.h / pitch);
    const own = cleanText(s.text).trim() || 'Маша';
    let words;
    if (s.source === 'own') {
      const same = rng.shuffle(byLetter(own[0]).filter((w) => w !== own.toLowerCase()));
      const rest = rng.shuffle(Object.values(THEMES).flatMap((t) => t[1])).filter((w) => !same.includes(w) && w !== own.toLowerCase());
      words = [own, ...same, ...rest];
    } else words = rng.shuffle(THEMES[s.theme][1]);
    // Каждому слову две строки, имени — четыре.
    const plan = [];
    for (const w of words) {
      const n = s.source === 'own' && w === own ? 4 : 2;
      for (let k = 0; k < n && plan.length < rows; k++) plan.push({ w, k });
      if (plan.length >= rows) break;
    }
    const used = [...new Set(plan.map((p) => p.w))];
    return {
      task: { trace: 'Обведи слова по серым буквам.', half: 'Обведи серые слова, потом продолжи строку.', copy: 'Прочитай слово и напиши его сам.' }[s.mode],
      keys: used, items: used, facts: `слов: ${used.length}, строк: ${plan.length}`,
      note: s.source === 'own' ? 'Имя остаётся в первых строках, остальные слова в новом варианте другие.' : '',
      draw(page) {
        const font = pen?.[s.font], x1 = AREA.x + AREA.w, slope = 0.42;
        plan.forEach(({ w, k }, i) => {
          const y = AREA.y + i * pitch + xh * 1.75;
          page.line(AREA.x, y, x1, y, { w: 0.25, color: '#7f96c4' });
          page.line(AREA.x, y - xh, x1, y - xh, { w: 0.15, color: '#a9b9da' });
          for (let sx = AREA.x + 4; sx + xh * 1.75 * slope < x1; sx += 15) page.line(sx, y + xh * 0.4, sx + xh * 1.75 * slope, y - xh * 1.35, { w: 0.1, color: '#c9d5ea' });
          if (!font) return;
          let size = xh / 0.507;
          const full = font.getAdvanceWidth(w, size);
          if (full > AREA.w - 6) size *= (AREA.w - 6) / full;
          const adv = font.getAdvanceWidth(w, size), gap = xh * 1.6, fit = Math.max(1, Math.floor((AREA.w - 4 + gap) / (adv + gap)));
          const upto = s.mode === 'trace' ? fit : s.mode === 'half' ? Math.max(1, Math.ceil(fit / 2)) : 1;
          for (let j = 0; j < upto; j++) {
            const model = j === 0 && k % 2 === 0;
            if (s.mode === 'copy' && !model) continue;
            page.path(glyphs(font, w, AREA.x + 2 + j * (adv + gap), y, size), { fill: model ? INK : TRACE });
          }
        });
      },
    };
  },
};
