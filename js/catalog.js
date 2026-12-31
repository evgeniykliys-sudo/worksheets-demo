import { buildSheet, defaults } from './engine.js';

// Сборник — это список листов с закреплёнными номерами вариантов. Цены и состав для примера.
const sheet = (type, cls, lvl, v, s = {}) => { const c = defaults(type, cls, lvl); return { ...c, v, s: { ...c.s, ...s } }; };
const series = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

export const BOOKS = [
  { id: 'schet-20', title: 'Счёт до 20', cls: '1 класс', price: 190,
    about: 'Сначала сложение и вычитание до 10, потом до 20 без перехода и с переходом через десяток.',
    parts: ['4 листа: числа до 10', '4 листа: до 20 без перехода', '4 листа: до 20 с переходом'],
    sheets: series(12, (i) => sheet('math', 1, Math.floor(i / 4) + 1, 201100 + i, { count: 24 })) },
  { id: 'umnozhenie', title: 'Таблица умножения по порядку', cls: '2–3 класс', price: 240,
    about: 'По листу на каждое число от 2 до 9, затем смешанные листы и две пустые таблицы.',
    parts: ['8 листов: от умножения на 2 до умножения на 9', '2 смешанных листа', '2 пустые таблицы'],
    sheets: [...series(8, (i) => sheet('times', 3, 2, 202100 + i, { nums: [i + 2], mode: 'both', count: 24 })),
      ...series(2, (i) => sheet('times', 4, 3, 202200 + i, { mode: 'both', count: 40 })),
      ...series(2, (i) => sheet('times', 4, 3, 202300 + i, { mode: 'grid', given: i ? 0 : 12 }))] },
  { id: 'stolbik', title: 'Вычисления в столбик', cls: '3 класс', price: 190,
    about: 'Сложение и вычитание трёхзначных чисел, умножение на однозначное и деление уголком. В ответах показан весь ход решения.',
    parts: ['4 листа: сложение и вычитание', '3 листа: умножение', '3 листа: деление'],
    sheets: [...series(4, (i) => sheet('column', 3, 1, 203100 + i, { carry: i < 2 ? 1 : 2 })),
      ...series(3, (i) => sheet('column', 3, 2, 203200 + i, { ops: ['*'], count: 16 })),
      ...series(3, (i) => sheet('column', 3, 3, 203300 + i, { ops: ['/'], count: 12 }))] },
  { id: 'bukvy', title: 'Безударные и парные', cls: '2–3 класс', price: 190,
    about: 'Пропущенные буквы с подбором проверочного слова. От букв на выбор к самостоятельной проверке.',
    parts: ['3 листа: буквы на выбор', '3 листа: без подсказок', '4 листа: с проверочным словом'],
    sheets: series(10, (i) => sheet('russian', i < 6 ? 2 : 3, 2, 204100 + i, { topics: i % 2 ? ['pair'] : ['vowel'], help: i < 3 ? 'pick' : i < 6 ? 'none' : 'check', count: 20 })) },
  { id: 'labirinty', title: 'Лабиринты в дорогу', cls: 'от 5 лет', price: 150,
    about: 'Пятнадцать лабиринтов: от небольших до таких, где путь придётся поискать.',
    parts: ['5 небольших', '5 средних', '5 больших'],
    sheets: series(15, (i) => sheet('maze', 2, 1, 205100 + i, { size: 'sml'[Math.floor(i / 5)], hero: ['mouse', 'bee', 'rocket'][i % 3] })) },
  { id: 'sudoku', title: 'Судоку от 4 × 4 до 9 × 9', cls: '1–4 класс', price: 170,
    about: 'Поле и сложность растут постепенно. У каждого судоку одно решение, угадывать не нужно.',
    parts: ['3 листа 4 × 4', '3 листа 6 × 6', '4 листа 9 × 9'],
    sheets: series(10, (i) => sheet('sudoku', 2, 1, 206100 + i, i < 3 ? { n: 4, level: i + 1, count: 6 } : i < 6 ? { n: 6, level: i - 2, count: 4 } : { n: 9, level: Math.min(3, i - 5), count: 2 })) },
];
export const PLANS = [
  { id: 'month', title: 'Подписка на месяц', price: 290, months: 1, per: 'в месяц' },
  { id: 'year', title: 'Подписка на год', price: 1990, months: 12, per: 'в год' },
];
export const itemById = (id) => BOOKS.find((b) => b.id === id) ?? PLANS.find((p) => p.id === id);

// Сначала все листы для ребёнка, в конце страницы с ответами.
export function bookPages(book) {
  const built = book.sheets.map((c) => buildSheet({ ...c, ans: true }).pages);
  return [...built.map((p) => p[0]), ...built.map((p) => p[1]).filter(Boolean)];
}
export const bookPreview = (book, i) => buildSheet({ ...book.sheets[i], ans: false }).pages[0];
