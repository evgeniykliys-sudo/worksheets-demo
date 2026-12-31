import { AREA, FAINT, PEN, measure } from '../sheet.js';
import { GAPS, choices, pool } from '../words.js';

export default {
  id: 'russian', name: 'Пропущенные буквы', title: 'Вставь пропущенные буквы', hasAnswers: true, usesClass: true,
  fields: [
    { key: 'topics', label: 'Правила', kind: 'multi', stack: true, options: Object.entries(GAPS).map(([k, v]) => [k, v.name]) },
    { key: 'help', label: 'Помощь', kind: 'seg', stack: true, options: [['pick', 'Буквы на выбор'], ['none', 'Без подсказок'], ['check', 'С проверочным словом']] },
    { key: 'count', label: 'Слов на листе', kind: 'range', min: 10, max: 40, step: 2 },
  ],
  preset: (cls, lvl) => ({
    topics: [
      [['hiss'], ['hiss', 'dict'], ['hiss', 'dict']],
      [['vowel'], ['vowel', 'pair'], ['vowel', 'pair']],
      [['vowel', 'dict'], ['vowel', 'pair', 'sign'], ['vowel', 'pair']],
      [['dict', 'sign'], ['vowel', 'pair', 'dict'], ['vowel', 'pair']],
    ][cls - 1][lvl - 1],
    help: ['pick', 'none', cls === 1 ? 'none' : 'check'][lvl - 1],
    count: [20, 30, cls === 1 ? 36 : 24][lvl - 1],
  }),
  build(s, rng, cls) {
    let topics = s.topics.length ? s.topics : ['vowel'], note = '';
    const checking = s.help === 'check' && topics.some((t) => GAPS[t].check);
    if (checking) {
      const dropped = topics.filter((t) => !GAPS[t].check);
      topics = topics.filter((t) => GAPS[t].check);
      if (dropped.length) note = `Проверочное слово есть не у всех правил, поэтому лист собран без раздела «${dropped.map((t) => GAPS[t].name).join('», «')}».`;
    } else if (s.help === 'check') note = 'У этих правил нет проверочных слов, лист собран без них.';

    const seen = new Set(), queues = topics.map((t) => rng.shuffle(pool(t, cls))), picked = [];
    for (let i = 0; picked.length < s.count && queues.some((q) => q.length); i++) {
      const w = queues[i % queues.length].pop();
      if (w && !seen.has(w.word)) { seen.add(w.word); picked.push(w); }
    }
    const list = rng.shuffle(picked), cols = !checking && s.help !== 'pick' && list.length > 20 ? 3 : 2;
    return {
      task: checking ? 'Вставь букву и напиши проверочное слово.' : s.help === 'pick' ? 'Выбери нужную букву и вставь её в слово.' : 'Вставь пропущенные буквы.',
      keys: list.map((w) => w.word), items: list, asked: s.count, unit: ['слово', 'слова', 'слов'], note,
      facts: `правил на листе: ${topics.length}`,
      draw(page, answers) {
        const rows = Math.ceil(list.length / cols), rh = Math.min(AREA.h / rows, 23), size = Math.min(6.2, rh * 0.5), cw = AREA.w / cols, gap = size * 0.95;
        list.forEach((w, i) => {
          const x0 = AREA.x + (i % cols) * cw, y = AREA.y + Math.floor(i / cols) * rh + rh * 0.6;
          let x = page.text(w.pre, x0, y, size) + 0.3;
          page.line(x, y + 0.7, x + gap, y + 0.7, { w: 0.3 });
          if (answers) page.text(w.letter, x + gap / 2, y, size, { font: 'b', color: PEN, align: 'center' });
          x = page.text(w.post, x + gap + 0.3, y, size);
          if (s.help === 'pick' && !answers) page.text(`(${choices(w.topic, w.letter.toLowerCase()).replace(' ', ', ')})`, x + 2.5, y, size * 0.8, { color: FAINT });
          if (checking) {
            const from = x0 + cw * 0.44, to = x0 + cw - 6;
            page.line(from, y + 0.7, to, y + 0.7, { w: 0.2 });
            if (answers) page.text(w.check, from + 1, y, Math.min(size, (to - from - 2) / measure(w.check, 1, 'b')), { font: 'b', color: PEN });
          }
        });
      },
    };
  },
};
