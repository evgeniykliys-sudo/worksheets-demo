import test from 'node:test';
import assert from 'node:assert/strict';
import { TASKS, buildSheet, defaults } from '../js/engine.js';
import { crosses } from '../js/tasks/math.js';
import { carries } from '../js/tasks/column.js';
import { countSolutions, units } from '../js/tasks/sudoku.js';
import { GAPS, parse, choices } from '../js/words.js';
import { W, H, measure } from '../js/sheet.js';

const calc = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b };
const each = (type, fn, runs = 25) => {
  for (let cls = 1; cls <= 4; cls++) for (let lvl = 1; lvl <= 3; lvl++) for (let v = 1; v <= runs; v++) {
    const cfg = { ...defaults(type, cls, lvl), v: 100000 + v * 37 };
    fn(buildSheet(cfg), cfg);
  }
};
const inside = (p, info) => {
  for (const i of p.items) {
    const pts = i.t === 'text' ? [[i.x, i.y - i.size * 0.7], [i.x + measure(i.str, i.size, i.font), i.y]]
      : i.t === 'line' ? [[i.x1, i.y1], [i.x2, i.y2]] : i.d.flatMap(([, ...a]) => (a.length ? [a.slice(-2)] : []));
    for (const [x, y] of pts) assert.ok(x >= 14.5 && x <= W - 14.5 && y >= 14 && y <= H - 8, `за полями ${info}: ${JSON.stringify(i).slice(0, 140)}`);
  }
};

for (const t of TASKS) {
  test(`${t.name}: без повторов, номер воспроизводит лист, всё внутри полей`, () => each(t.id, (r, cfg) => {
    assert.equal(new Set(r.keys).size, r.keys.length, 'повтор задания');
    assert.deepEqual(buildSheet(cfg).pages, r.pages, 'тот же номер дал другой лист');
    assert.notDeepEqual(buildSheet({ ...cfg, v: cfg.v + 1 }).keys, r.keys, 'новый номер дал тот же лист');
    assert.equal(r.pages.length, t.hasAnswers ? 2 : 1);
    r.pages.forEach((p) => inside(p, `${cfg.type} кл.${cfg.cls} ур.${cfg.lvl}`));
  }, 8));
}

test('Любые сочетания настроек: лист собирается и не вылезает за поля', () => {
  for (const t of TASKS) {
    let combos = [{}];
    for (const f of t.fields) {
      const vals = f.kind === 'range' ? [f.min, f.max] : f.kind === 'text' ? ['Маша', ''] : f.kind === 'multi' ? [f.options.map((o) => o[0]), [f.options[0][0]], [f.options.at(-1)[0]]] : f.options.map((o) => o[0]);
      combos = combos.flatMap((c) => vals.map((v) => ({ ...c, [f.key]: v })));
    }
    for (const s of combos) for (const cls of t.usesClass ? [1, 4] : [2]) {
      const r = buildSheet({ type: t.id, cls, lvl: 1, v: 123456, ans: true, s });
      assert.ok(r.keys.length > 0, `пустой лист ${JSON.stringify(s)}`);
      assert.equal(new Set(r.keys).size, r.keys.length);
      r.pages.forEach((p) => inside(p, JSON.stringify(s)));
    }
  }
});

test('Примеры: ответы верны, числа в диапазоне, доля переходов постоянна', () => {
  const share = {};
  each('math', (r, { cls, lvl, s }) => {
    for (const p of r.items) {
      assert.equal(calc[p.op](p.a, p.b), p.c);
      assert.ok(Math.max(p.a, p.b, p.c) <= s.max && p.c > 0 && Number.isInteger(p.c));
    }
    const n = r.items.filter((p) => crosses(p.op, p.a, p.b)).length;
    assert.equal(share[`${cls}${lvl}`] ??= n, n);
  });
});
test('Переход через десяток: граничные случаи', () => {
  assert.equal(crosses('+', 7, 3), false); assert.equal(crosses('+', 7, 4), true);
  assert.equal(crosses('-', 13, 3), false); assert.equal(crosses('-', 13, 4), true); assert.equal(crosses('-', 20, 4), true);
});
test('Мало разных примеров: лист короче и есть пояснение', () => {
  const r = buildSheet({ ...defaults('math', 1, 1), v: 5, s: { ops: ['+'], max: 10, cross: 'no', form: 'result', count: 60 } });
  assert.equal(r.keys.length, 25); assert.match(r.note, /25 разных примеров/);
});
test('Таблица умножения: ответы верны', () => each('times', (r) => { for (const p of r.items) if (p.op) assert.equal(calc[p.op](p.a, p.b), p.c); }));
test('В столбик: ответы верны, число переносов как в настройке', () => each('column', (r, { s }) => {
  for (const p of r.items) {
    assert.equal(calc[p.op](p.a, p.b), p.c);
    if (p.op === '+') { const n = carries('+', p.a, p.b); assert.ok(s.carry === 2 ? n >= 2 : n === s.carry); }
    if (p.op === '-') { const n = carries('-', p.a, p.b), want = Math.min(s.carry, s.digits - 1); assert.ok(want === 2 ? n >= 2 : n === want); }
  }
}));
test('Судоку: решение одно и верное, подсказок поровну', () => each('sudoku', (r, { s, cls, lvl }) => {
  for (const p of r.items) {
    assert.equal(countSolutions(p.grid, s.n), 1);
    for (const g of units(s.n).u) assert.equal(new Set(g.map((c) => p.full[c])).size, s.n);
    p.grid.forEach((v, i) => v && assert.equal(v, p.full[i]));
  }
  assert.equal(new Set(r.items.map((p) => p.left)).size, 1, `разное число подсказок кл.${cls} ур.${lvl}: ${r.items.map((p) => p.left)}`);
}, 6));
test('Лабиринт: путь есть, длина в одном коридоре', () => each('maze', (r) => {
  for (const m of r.items) {
    assert.equal(m.path[0], 0); assert.equal(m.path.at(-1), m.w * m.h - 1);
    const share = m.path.length / (m.w * m.h);
    assert.ok(share >= 0.28 && share <= 0.4, String(share));
  }
}));
test('Банк слов: буквы на выбор и проверочные слова на месте', () => {
  for (const [k, g] of Object.entries(GAPS)) for (const set of Object.values(g.sets)) {
    const words = set.map(parse);
    assert.equal(new Set(words.map((w) => w.word)).size, words.length, k);
    for (const w of words) {
      assert.ok(choices(k, w.letter)?.includes(w.letter), w.word);
      if (g.check) assert.ok(w.check.includes(w.letter) || (w.letter === 'е' && w.check.includes('ё')), w.word);
    }
  }
});
