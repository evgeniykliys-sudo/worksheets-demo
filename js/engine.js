import { makeRng } from './rng.js';
import { frame } from './sheet.js';
import math from './tasks/math.js';
import times from './tasks/times.js';
import column from './tasks/column.js';
import writing from './tasks/writing.js';
import russian from './tasks/russian.js';
import maze from './tasks/maze.js';
import sudoku from './tasks/sudoku.js';

export const TASKS = [math, times, column, writing, russian, maze, sudoku];
export const taskById = (id) => TASKS.find((t) => t.id === id) ?? math;

export const plural = (n, [one, few, many]) => {
  const d = n % 10, h = n % 100;
  return d === 1 && h !== 11 ? one : d > 1 && d < 5 && (h < 12 || h > 14) ? few : many;
};

// cfg = { type, cls, lvl, v, ans, s }. Страницы зависят только от cfg.
export function buildSheet(cfg) {
  const task = taskById(cfg.type);
  const visible = Object.fromEntries(task.fields.filter((f) => !f.show || f.show(cfg.s)).map((f) => [f.key, cfg.s[f.key]]));
  const rng = makeRng(JSON.stringify([task.id, visible, task.usesClass ? cfg.cls : 0, cfg.v]));
  const r = task.build(cfg.s, rng, cfg.cls);
  const make = (answers) => {
    const p = frame({ title: task.title, task: r.task, variant: cfg.v, answers });
    r.draw(p, answers);
    return p;
  };
  const pages = [make(false)];
  if (cfg.ans && task.hasAnswers) pages.push(make(true));

  const n = r.keys.length;
  let note = r.note ?? '';
  if (r.asked && n < r.asked) {
    const word = plural(n, r.unit), uniq = plural(n, ['разный', 'разных', 'разных']);
    note = r.limit === 'fit'
      ? `На один лист помещается ${n} ${word}, чтобы хватило места для записи.`
      : `${note ? note + ' ' : ''}С такими настройками есть только ${n} ${r.unit[0] === 'слово' && n % 10 === 1 && n % 100 !== 11 ? 'разное' : uniq} ${word}. Повторять их на листе не стали.`;
  }
  return { pages, note, facts: r.facts, count: r.asked ? `${n} ${plural(n, r.unit)}` : '', keys: r.keys, items: r.items, title: task.title };
}
export const defaults = (type, cls = 2, lvl = 2) => ({ type, cls, lvl, ans: true, s: taskById(type).preset(cls, lvl) });
