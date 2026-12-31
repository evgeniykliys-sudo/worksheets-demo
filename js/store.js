// Имитация серверной части. В рабочей версии всё это хранит сервер, а не браузер:
// покупки привязаны к почте, поэтому видны с любого устройства.
const KEY = 'vkletochku-demo-1';
export const FREE_PER_DAY = 5;

const empty = () => ({ users: {}, sessions: { pc: null, phone: null }, device: 'pc', usage: {}, seq: 1041 });
let db = empty();
try { db = { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* приватное окно: работаем в памяти */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* то же */ } };

const today = () => new Date().toLocaleDateString('sv');
const user = (email) => db.users[email] ??= { orders: [], sub: null };

export const store = {
  get device() { return db.device; },
  get email() { return db.sessions[db.device]; },
  get orders() { return this.email ? user(this.email).orders : []; },
  get sub() {
    const s = this.email && user(this.email).sub;
    return s && new Date(s.until) > new Date() ? s : null;
  },
  setDevice(d) { db.device = d; save(); },
  login(email) { db.sessions[db.device] = email; user(email); save(); },
  logout() { db.sessions[db.device] = null; save(); },
  owns(id) { return this.orders.some((o) => o.item === id); },

  // Считаем скачанные листы, а не просмотренные. Повторное скачивание того же варианта бесплатно.
  used() { const u = db.usage[db.device]; return u?.day === today() ? u.keys : []; },
  left() { return Math.max(0, FREE_PER_DAY - this.used().length); },
  canTake(key) { return !!this.sub || this.used().includes(key) || this.left() > 0; },
  take(key) {
    if (!this.canTake(key)) return false;
    if (!this.sub && !this.used().includes(key)) { db.usage[db.device] = { day: today(), keys: [...this.used(), key] }; save(); }
    return true;
  },
  resetUsage() { db.usage = {}; save(); },

  pay(email, item) {
    this.login(email);
    const u = user(email), date = new Date();
    u.orders.unshift({ no: db.seq++, item: item.id, title: item.title, price: item.price, date: date.toISOString() });
    if (item.months) {
      const from = u.sub && new Date(u.sub.until) > date ? new Date(u.sub.until) : date;
      from.setMonth(from.getMonth() + item.months);
      u.sub = { plan: item.title, until: from.toISOString(), renew: true };
    }
    save();
  },
  setRenew(on) { const s = this.sub; if (s) { s.renew = on; save(); } },
  resetAll() { db = empty(); save(); },
};
