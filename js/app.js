import { TASKS, taskById, buildSheet, defaults } from './engine.js';
import { newVariant } from './rng.js';
import { toSvg } from './render-svg.js';
import { toPdf } from './render-pdf.js';
import { setPen, hasPen } from './tasks/writing.js';
import { store, FREE_PER_DAY } from './store.js';
import { BOOKS, PLANS, itemById, bookPages, bookPreview } from './catalog.js';

const $ = (q, el = document) => el.querySelector(q);
const main = $('#main');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rub = (n) => `${n.toLocaleString('ru-RU')} ₽`;
const day = (iso) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, '');

const I = {
  math: 'M3.5 8.5h8M7.5 4.5v8M13 16.5h7.5M18.5 5l-13 15',
  times: 'M6 6l12 12M18 6L6 18',
  column: 'M3.5 8h5M6 5.5v5M12 5.5h8M12 10.5h8M4 15h16M12 19.5h8',
  writing: 'M4 20h16M6 16l1-4 8.5-8.5 3 3L10 15z',
  russian: 'M4 17L8 6l4 11M5.4 13.5h5.2M15 17h5',
  maze: 'M4 4h16v16H4zM4 9h6M10 9v6M10 15h5M15 4v7M20 15h-1M15 15v5',
  sudoku: 'M4 4h16v16H4zM9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16',
  again: 'M20 11a8 8 0 1 0-2.3 6.6M20 4.5V11h-6.5',
  down: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
};
const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 4200);
}
function drawQuota() {
  $('#quota').innerHTML = store.sub ? `<b>Без ограничений</b> до ${day(store.sub.until)}` : `Бесплатно сегодня: <b>${store.left()} из ${FREE_PER_DAY}</b>`;
}

/* ---------- Генератор ---------- */
let cfg = { ...defaults('math', 2, 2), v: newVariant() };
let built = null;
const memory = {};

const encode = (c) => {
  const q = new URLSearchParams({ k: c.cls, u: c.lvl, v: c.v, a: c.ans ? 1 : 0 });
  for (const f of taskById(c.type).fields) q.set(f.key, f.kind === 'multi' ? c.s[f.key].join('_') : c.s[f.key]);
  return `#/list/${c.type}?${q}`;
};
// Ссылку могли поправить руками, поэтому берём из неё только допустимые значения.
function decode(type, query) {
  const q = new URLSearchParams(query), pick = (v, lo, hi, d) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : d; };
  const c = defaults(type, pick(q.get('k') ?? NaN, 1, 4, cfg.cls), pick(q.get('u') ?? NaN, 1, 3, cfg.lvl));
  c.v = pick(q.get('v') ?? NaN, 1, 999999, newVariant()); c.ans = q.has('a') ? q.get('a') === '1' : cfg.ans;
  for (const f of taskById(type).fields) {
    if (!q.has(f.key)) continue;
    const raw = q.get(f.key), opt = (v) => f.options.find((o) => String(o[0]) === v)?.[0];
    if (f.kind === 'text') c.s[f.key] = raw.slice(0, f.max);
    else if (f.kind === 'range') c.s[f.key] = pick(raw, f.min, f.max, c.s[f.key]);
    else if (f.kind === 'multi') { const l = raw.split('_').map(opt).filter((v) => v !== undefined); if (l.length) c.s[f.key] = [...new Set(l)]; }
    else if (opt(raw) !== undefined) c.s[f.key] = opt(raw);
  }
  return c;
}
const sheetKey = () => encode({ ...cfg, ans: true });

let penLoading;
const loadPen = () => penLoading ??= (async () => {
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/opentype.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  const load = async (u) => window.opentype.parse(await (await fetch(u)).arrayBuffer());
  const [hand, print] = await Promise.all([load('fonts/BadScript.ttf'), load('fonts/Andika-Regular.ttf')]);
  setPen({ hand, print });
})().catch((e) => { penLoading = null; throw e; });

const seg = (name, options, value, { multi = false, stack = false, wrap = false } = {}) => `<div class="seg${stack ? ' stack' : ''}${wrap ? ' wrap' : ''}${multi && !stack ? ' keys' : ''}">${options.map(([v, label]) => {
  const on = multi ? value.includes(v) : value === v, id = `f-${name}-${encodeURIComponent(v)}`;
  return `<label><input type="${multi ? 'checkbox' : 'radio'}" id="${id}" name="${name}" value="${esc(v)}"${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;
}).join('')}</div>`;

function field(f) {
  const v = cfg.s[f.key];
  if (f.kind === 'text') return `<div class="field"><label class="lab" for="f-${f.key}">${f.label}</label><input class="input" id="f-${f.key}" name="${f.key}" type="text" maxlength="${f.max}" placeholder="${f.placeholder}" value="${esc(v)}" autocomplete="off"></div>`;
  if (f.kind === 'range') return `<div class="field"><label class="lab" for="f-${f.key}">${f.label} <output id="o-${f.key}">${v}</output></label><input id="f-${f.key}" name="${f.key}" type="range" min="${f.min}" max="${f.max}" step="${f.step}" value="${v}" style="--p:${(v - f.min) / (f.max - f.min) * 100}%"></div>`;
  return `<fieldset class="field"><legend class="lab">${f.label}</legend>${seg(f.key, f.options, v, { multi: f.kind === 'multi', stack: f.stack, wrap: f.wrap })}</fieldset>`;
}
let moreOpen = innerWidth > 820; // на телефоне подробные настройки свёрнуты, чтобы сразу был виден лист
function drawPanel() {
  const keep = document.activeElement?.id, task = taskById(cfg.type);
  $('#panel').innerHTML = `
    <div class="basics">
      <fieldset class="field"><legend class="lab">Класс</legend>${seg('cls', [1, 2, 3, 4].map((n) => [n, String(n)]), cfg.cls)}</fieldset>
      <fieldset class="field"><legend class="lab">Сложность</legend>${seg('lvl', [[1, 'Легко'], [2, 'Средне'], [3, 'Трудно']], cfg.lvl)}</fieldset>
    </div>
    <details class="more"${moreOpen ? ' open' : ''}><summary id="f-more">${task.name}: настройки<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg></summary>
    <div class="fields">${task.fields.filter((f) => !f.show || f.show(cfg.s)).map(field).join('')}</div></details>`;
  $('.more').addEventListener('toggle', (e) => { moreOpen = e.target.open; });
  if (keep && keep.startsWith('f-')) document.getElementById(keep)?.focus({ preventScroll: true });
}
function drawTypes() {
  $('#types').innerHTML = TASKS.map((t) => `<a href="${encode(typeCfg(t.id))}" data-type="${t.id}"${t.id === cfg.type ? ' aria-current="true"' : ''}>${icon(t.id)}<span>${t.name}</span></a>`).join('');
  const bar = $('#types'), on = $('[aria-current]', bar);
  if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - 16;
}
const typeCfg = (id) => {
  if (id === cfg.type) return cfg;
  const m = memory[id];
  return m && m.cls === cfg.cls && m.lvl === cfg.lvl ? { ...m, ans: cfg.ans } : { ...defaults(id, cfg.cls, cfg.lvl), ans: cfg.ans, v: m?.v ?? cfg.v };
};

async function drawSheet({ fresh = false } = {}) {
  const pages = $('#pages');
  if (!pages) return;
  if (cfg.type === 'writing' && !hasPen()) {
    pages.innerHTML = '<p class="wait">Загружаю шрифт прописей…</p>';
    try { await loadPen(); } catch { pages.innerHTML = '<p class="wait">Шрифт прописей не загрузился. Проверьте интернет и обновите страницу.</p>'; return; }
    if (cfg.type !== 'writing' || !$('#pages')) return;
  }
  built = buildSheet(cfg);
  const old = fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches ? $('.paper', pages)?.parentElement : null;
  const ghost = old?.cloneNode(true);
  pages.classList.toggle('two', built.pages.length > 1);
  pages.innerHTML = built.pages.map((p, i) => `<div class="sheet">${toSvg(p, i ? 'Ответы' : `${built.title}, вариант ${cfg.v}`)}</div>`).join('');
  if (ghost) {
    ghost.classList.add('leaving'); ghost.setAttribute('aria-hidden', 'true');
    pages.firstElementChild.append(ghost);
    ghost.addEventListener('animationend', () => ghost.remove());
  }
  $('#facts').textContent = [built.count, built.facts, `вариант № ${cfg.v}`].filter(Boolean).join(' · ');
  const note = $('#note'); note.textContent = built.note; note.hidden = !built.note;
  const hasAns = taskById(cfg.type).hasAnswers, box = $('#ans');
  box.checked = hasAns && cfg.ans; box.disabled = !hasAns;
  $('#ans-label').textContent = hasAns ? 'Ответы на второй странице' : 'У прописей ответов нет';
  memory[cfg.type] = cfg;
  history.replaceState(null, '', encode(cfg));
  drawTypes();
}
function viewList(rest, query) {
  if (rest) cfg = decode(taskById(rest).id, query);
  if (!$('#panel')) main.innerHTML = `
    <div class="maker">
      <h1 class="sr">Создать лист с заданиями</h1>
      <nav class="types" id="types" aria-label="Вид заданий"></nav>
      <form class="panel" id="panel" aria-label="Настройки листа"></form>
      <section class="desk" aria-label="Готовый лист">
        <div class="tools">
          <button type="button" class="btn" data-act="again">${icon('again')}<span>Новый вариант</span></button>
          <button type="button" class="btn main" data-act="pdf">${icon('down')}<span>Скачать PDF</span></button>
          <button type="button" class="btn quiet" data-act="print">${icon('print')}<span>Печать</span></button>
          <label class="toggle"><input type="checkbox" id="ans"><i></i><span id="ans-label">Ответы на второй странице</span></label>
        </div>
        <p class="facts" id="facts" aria-live="polite"></p>
        <p class="note" id="note" hidden></p>
        <div class="wall" id="wall" hidden></div>
        <div class="pages" id="pages"></div>
      </section>
    </div>`;
  drawTypes(); drawPanel(); drawSheet();
}

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function busy(btn, text, job) {
  const label = $('span', btn), was = label.textContent;
  btn.disabled = true; label.textContent = text;
  try { await job(); } catch (e) { console.error(e); toast('Не получилось собрать PDF. Проверьте интернет и нажмите ещё раз.'); }
  btn.disabled = false; label.textContent = was;
}
function takeSheet() {
  const ok = store.take(sheetKey());
  drawQuota();
  const wall = $('#wall');
  wall.hidden = ok;
  if (!ok) {
    wall.innerHTML = `<h2>На сегодня бесплатные листы закончились</h2>
      <p>Завтра снова будет ${FREE_PER_DAY}. Листы, которые вы уже скачали сегодня, можно скачать повторно.</p>
      <p class="row"><a class="btn main" href="#/podpiska">Снять ограничение</a><button type="button" class="link" data-act="reset-usage">Сбросить счётчик в демо</button></p>`;
    wall.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  return ok;
}

/* ---------- Сборники, оплата, покупки ---------- */
const fan = (b, idx) => `<div class="fan">${idx.map((i) => `<div class="sheet">${toSvg(bookPreview(b, i), `${b.title}, лист ${i + 1}`)}</div>`).join('')}</div>`;
const buyBtn = (b) => store.owns(b.id)
  ? `<button type="button" class="btn main" data-act="book" data-id="${b.id}">${icon('down')}<span>Скачать PDF</span></button>`
  : `<a class="btn main" href="#/oplata/${b.id}">Купить за ${rub(b.price)}</a>`;

function viewBooks(id) {
  const b = id && BOOKS.find((x) => x.id === id);
  if (b) {
    main.innerHTML = `<div class="page"><p class="back"><a href="#/sborniki">Все сборники</a></p>
      <div class="book-head"><div><h1>${b.title}</h1><p class="lead">${b.about}</p></div>
        <div class="buy"><p>${b.cls}, ${b.sheets.length} листов с ответами, PDF А4</p>${buyBtn(b)}</div></div>
      <ul class="parts">${b.parts.map((p) => `<li>${icon('check')}${p}</li>`).join('')}</ul></div>
      <section class="field-green"><h2>Три листа из сборника</h2><div class="trio">${[0, Math.floor(b.sheets.length / 2), b.sheets.length - 1].map((i) => `<div class="sheet">${toSvg(bookPreview(b, i), `Лист ${i + 1}`)}</div>`).join('')}</div></section>`;
    return;
  }
  main.innerHTML = `<div class="page"><h1>Готовые сборники</h1><p class="lead">Листы уже подобраны по порядку, от простого к сложному. Покупка остаётся в личном разделе, скачать её можно с любого устройства.</p>
    <ul class="books">${BOOKS.map((b) => `<li><a class="cover" href="#/sborniki/${b.id}" aria-label="${b.title}: посмотреть листы">${fan(b, [b.sheets.length - 1, Math.floor(b.sheets.length / 2), 0])}</a>
      <div class="info"><h2><a href="#/sborniki/${b.id}">${b.title}</a></h2><p>${b.cls}, ${b.sheets.length} листов с ответами</p>${buyBtn(b)}</div></li>`).join('')}</ul></div>`;
}
function viewPlans() {
  const s = store.sub;
  main.innerHTML = `<div class="page"><h1>Листы без ограничений</h1><p class="lead">Без подписки доступны все семь видов заданий и ${FREE_PER_DAY} листов в день. Подписка убирает дневное ограничение.</p>
    ${s ? `<div class="mine"><p><b>${s.plan}</b> действует до ${day(s.until)}. ${s.renew ? 'Потом продлится автоматически.' : 'Автопродление выключено, списаний больше не будет.'}</p><button type="button" class="btn" data-act="renew"><span>${s.renew ? 'Отключить автопродление' : 'Включить автопродление'}</span></button></div>` : ''}
    <div class="plans">${PLANS.map((p) => `<div><h2>${p.title}</h2><p class="price">${rub(p.price)} <small>${p.per}</small></p><a class="btn main" href="#/oplata/${p.id}">${s ? 'Продлить' : 'Оформить'}</a></div>`).join('')}</div>
    <table class="cmp"><thead><tr><th scope="col">Что входит</th><th scope="col">Бесплатно</th><th scope="col">Подписка</th></tr></thead><tbody>
      <tr><th scope="row">Листов в день</th><td>${FREE_PER_DAY}</td><td>Сколько нужно</td></tr>
      <tr><th scope="row">Виды заданий</th><td>Все семь</td><td>Все семь</td></tr>
      <tr><th scope="row">Страница с ответами</th><td>Да</td><td>Да</td></tr>
      <tr><th scope="row">Регистрация</th><td>Не нужна</td><td>По почте</td></tr>
      <tr><th scope="row">Готовые сборники</th><td>Покупаются отдельно</td><td>Покупаются отдельно</td></tr></tbody></table></div>`;
}
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

function viewPay(id) {
  const it = itemById(id);
  if (!it) return viewBooks();
  main.innerHTML = `<div class="page narrow"><p class="back"><a href="#/${it.months ? 'podpiska' : 'sborniki/' + it.id}">Назад</a></p><h1>Оплата</h1>
    <dl class="order"><div><dt>${it.title}</dt><dd>${rub(it.price)}</dd></div></dl>
    <form id="pay" novalidate>
      <div class="field"><label class="lab" for="email">Почта для доступа к покупке и чека</label><input class="input" id="email" type="email" autocomplete="email" placeholder="name@example.ru" value="${esc(store.email ?? '')}" aria-describedby="email-err"><p class="err" id="email-err" role="alert"></p></div>
      <fieldset class="field"><legend class="lab">Способ оплаты</legend>${seg('how', [['card', 'Карта'], ['sbp', 'СБП']], 'card')}</fieldset>
      <button class="btn main big"><span>Оплатить ${rub(it.price)}</span></button>
      <p class="hint">Это демо: деньги не списываются, данные карты не нужны. В рабочей версии здесь откроется защищённая страница платёжной системы.</p>
    </form></div>`;
  $('#pay').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim().toLowerCase();
    if (!emailOk(email)) { $('#email-err').textContent = 'Проверьте адрес: нужна почта вида name@example.ru.'; $('#email').setAttribute('aria-invalid', 'true'); $('#email').focus(); return; }
    const b = $('button', e.target);
    b.disabled = true; $('span', b).textContent = 'Ждём подтверждение оплаты…';
    await new Promise((r) => setTimeout(r, 900));
    store.pay(email, it); drawQuota();
    if (!location.hash.startsWith(`#/oplata/${id}`)) return;
    main.innerHTML = `<div class="page narrow"><h1>Оплата прошла</h1><p class="lead">${it.months ? `Ограничение снято до ${day(store.sub.until)}.` : `«${it.title}» теперь в ваших покупках.`} Доступ привязан к почте ${esc(email)}.</p>
      <p class="row">${it.months ? '<a class="btn main" href="#/list">Создать лист</a>' : buyBtn(it)}<a class="btn" href="#/pokupki">Мои покупки</a></p></div>`;
    main.focus();
  });
}

function viewOrders() {
  const other = store.device === 'pc' ? 'phone' : 'pc', names = { pc: 'компьютер', phone: 'телефон' };
  const bar = `<div class="device"><p>Проверка для демо: сейчас открыт <b>${names[store.device]}</b>. Второе устройство ничего не знает о первом, пока вы не войдёте по почте.</p><button type="button" class="btn" data-act="device" data-id="${other}"><span>Открыть как ${names[other]}</span></button></div>`;
  if (!store.email) {
    main.innerHTML = `<div class="page narrow"><h1>Мои покупки</h1>${bar}<p class="lead">Войдите по почте, которую указали при оплате. Пароль не нужен, придёт код.</p>
      <form id="login" novalidate><div class="field"><label class="lab" for="email">Почта</label><input class="input" id="email" type="email" autocomplete="email" placeholder="name@example.ru"><p class="err" id="email-err" role="alert"></p></div><button class="btn main"><span>Получить код</span></button></form></div>`;
    $('#login').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = $('#email').value.trim().toLowerCase();
      if (!emailOk(email)) { $('#email-err').textContent = 'Проверьте адрес: нужна почта вида name@example.ru.'; $('#email').focus(); return; }
      const code = String(1000 + Math.floor(Math.random() * 9000));
      e.target.outerHTML = `<form id="code" novalidate><div class="field"><label class="lab" for="digits">Код для ${esc(email)}</label><input class="input code" id="digits" inputmode="numeric" maxlength="4" autocomplete="one-time-code"><p class="err" id="code-err" role="alert"></p></div><p class="hint">В рабочей версии код придёт на почту. В демо он здесь: <b>${code}</b></p><button class="btn main"><span>Войти</span></button></form>`;
      $('#digits').focus();
      $('#code').addEventListener('submit', (ev) => {
        ev.preventDefault();
        if ($('#digits').value.trim() !== code) { $('#code-err').textContent = 'Код не подошёл. Проверьте цифры и введите ещё раз.'; return; }
        store.login(email); drawQuota(); viewOrders();
      });
    });
    return;
  }
  const list = store.orders;
  main.innerHTML = `<div class="page"><h1>Мои покупки</h1><p class="who">${esc(store.email)} <button type="button" class="link" data-act="logout">Выйти</button></p>${bar}
    ${list.length ? `<ul class="orders">${list.map((o) => {
      const b = BOOKS.find((x) => x.id === o.item);
      return `<li><div><h2>${o.title}</h2><p>Заказ № ${o.no} от ${day(o.date)}, ${rub(o.price)}</p></div>${b ? `<button type="button" class="btn main" data-act="book" data-id="${b.id}">${icon('down')}<span>Скачать PDF</span></button>` : '<a class="btn" href="#/podpiska">Управлять подпиской</a>'}</li>`;
    }).join('')}</ul>` : '<p class="lead">Здесь появятся сборники и подписка. Пока покупок с этой почтой нет.</p><p><a class="btn main" href="#/sborniki">Выбрать сборник</a></p>'}</div>`;
}

/* ---------- События ---------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'again') { cfg = { ...cfg, v: newVariant() }; $('#wall').hidden = true; drawSheet({ fresh: true }); }
  if (act === 'pdf' && takeSheet()) busy(b, 'Собираю PDF…', async () => {
    const { pages, title } = built, name = `${cfg.type}-${cfg.cls}-klass-${cfg.v}.pdf`;
    save(await toPdf(pages, `${title}, вариант ${cfg.v}`), name);
    toast(`Скачан вариант № ${cfg.v}, страниц: ${pages.length}`);
  });
  if (act === 'print' && takeSheet()) window.print();
  if (act === 'book') busy(b, 'Собираю сборник…', async () => {
    const book = BOOKS.find((x) => x.id === b.dataset.id);
    await new Promise((r) => setTimeout(r, 30));
    const pages = bookPages(book);
    save(await toPdf(pages, book.title), `${book.id}.pdf`);
    toast(`Сборник скачан, страниц: ${pages.length}`);
  });
  if (act === 'reset-usage') { store.resetUsage(); drawQuota(); $('#wall').hidden = true; toast('Счётчик сброшен'); }
  if (act === 'device') { store.setDevice(b.dataset.id); drawQuota(); viewOrders(); }
  if (act === 'logout') { store.logout(); drawQuota(); viewOrders(); }
  if (act === 'renew') { store.setRenew(!store.sub.renew); viewPlans(); }
  if (act === 'reset-all') { store.resetAll(); drawQuota(); route(); toast('Покупки, вход и счётчик очищены'); }
});

let typing;
main.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'email' || el.id === 'digits') { el.removeAttribute('aria-invalid'); el.closest('.field').querySelector('.err').textContent = ''; return; }
  if (el.id === 'ans') { cfg = { ...cfg, ans: el.checked }; drawSheet(); return; }
  if (!el.closest('#panel')) return;
  const f = taskById(cfg.type).fields.find((x) => x.key === el.name);
  if (el.name === 'cls' || el.name === 'lvl') {
    const c = { ...cfg, [el.name]: Number(el.value) }, fresh = defaults(cfg.type, c.cls, c.lvl);
    // Введённое имя и выбранный шрифт не сбрасываем вместе с уровнем.
    if (cfg.type === 'writing') for (const k of ['source', 'text', 'theme', 'font']) fresh.s[k] = cfg.s[k];
    if (cfg.type === 'maze') fresh.s.hero = cfg.s.hero;
    cfg = { ...fresh, v: cfg.v, ans: cfg.ans };
    drawPanel(); drawSheet(); return;
  }
  if (!f) return;
  const real = (v) => f.options.find((o) => String(o[0]) === v)[0];
  let value;
  if (f.kind === 'text') value = el.value;
  else if (f.kind === 'range') { value = Number(el.value); $(`#o-${f.key}`).textContent = value; el.style.setProperty('--p', `${(value - f.min) / (f.max - f.min) * 100}%`); }
  else if (f.kind === 'multi') {
    value = f.options.map((o) => o[0]).filter((v) => (String(v) === el.value ? el.checked : cfg.s[f.key].includes(v)));
    if (!value.length) { el.checked = true; toast('Оставьте хотя бы один вариант'); return; }
  } else value = real(el.value);
  cfg = { ...cfg, s: { ...cfg.s, [f.key]: value } };
  if (f.kind === 'text' || f.kind === 'range') { clearTimeout(typing); typing = setTimeout(() => drawSheet(), 90); return; }
  drawPanel(); drawSheet();
});
main.addEventListener('submit', (e) => { if (e.target.id === 'panel') e.preventDefault(); });

function route() {
  const [path, query = ''] = location.hash.slice(2).split('?'), [view, id] = path.split('/');
  const views = { sborniki: () => viewBooks(id), podpiska: viewPlans, oplata: () => viewPay(id), pokupki: viewOrders };
  const go = views[view], stay = !go && $('#panel');
  (go ?? (() => viewList(id, query)))();
  document.body.dataset.view = go ? view : 'list';
  document.querySelectorAll('[data-nav]').forEach((a) => { if (a.dataset.nav === (view === 'oplata' ? (itemById(id)?.months ? 'podpiska' : 'sborniki') : go ? view : 'list')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (!stay) { scrollTo(0, 0); $('#toast').classList.remove('on'); }
}
addEventListener('hashchange', route);
drawQuota(); route();
