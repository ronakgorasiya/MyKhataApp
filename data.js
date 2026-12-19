/* MyKhata data layer – storage, defaults, sample data, JSON/CSV backup.
   Backups use the same JSON format as the native iOS app, so data can move between them. */
(() => {
'use strict';

const MKD = (globalThis.MK = globalThis.MK || {});
const STORE_KEY = 'mykhata.db.v1';

MKD.uid = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID().toUpperCase()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }).toUpperCase());

MKD.ACCOUNT_TYPES = {
  bank: { title: 'Bank Account', icon: 'bank', color: '4F46E5' },
  cash: { title: 'Cash', icon: 'cash', color: '16A34A' },
  upi: { title: 'UPI / Wallet', icon: 'upi', color: 'F97316' },
  other: { title: 'Other', icon: 'card', color: '64748B' },
};
MKD.METHODS = { upi: 'UPI', cash: 'Cash', debitCard: 'Debit Card', creditCard: 'Credit Card', netBanking: 'Net Banking', autoDebit: 'Auto Debit', cheque: 'Cheque', other: 'Other' };
MKD.REC_TYPES = {
  emi: { title: 'EMI / Loan', icon: 'percent', color: '4F46E5', cat: 'EMI' },
  rent: { title: 'Rent', icon: 'house.fill', color: '8B5CF6', cat: 'Rent' },
  subscription: { title: 'Subscription', icon: 'play.rectangle.fill', color: 'EC4899', cat: 'Bills' },
  bill: { title: 'Bill', icon: 'bolt.fill', color: 'EAB308', cat: 'Bills' },
  insurance: { title: 'Insurance', icon: 'shield.fill', color: '14B8A6', cat: 'Bills' },
  other: { title: 'Other', icon: 'repeat', color: '64748B', cat: 'Others' },
};
MKD.PALETTE = ['4F46E5', '6366F1', '0EA5E9', '14B8A6', '16A34A', '84CC16', 'EAB308', 'F97316', 'EF4444', 'EC4899', 'A855F7', '64748B'];

// Icons keep the native app's SF Symbol names (for backup compatibility) and show as emoji here.
MKD.ICONS = {
  'fork.knife': '🍽️', 'cup.and.saucer.fill': '☕', 'cart.fill': '🛒', 'bag.fill': '🛍️', 'fuelpump.fill': '⛽', 'car.fill': '🚗',
  'bus.fill': '🚌', airplane: '✈️', 'house.fill': '🏠', 'bolt.fill': '💡', 'drop.fill': '💧', 'flame.fill': '🔥',
  wifi: '📶', iphone: '📱', 'tv.fill': '📺', 'film.fill': '🎬', 'gamecontroller.fill': '🎮', 'music.note': '🎵',
  'cross.case.fill': '💊', 'pills.fill': '💊', 'heart.fill': '❤️', 'figure.run': '🏃', 'book.fill': '📚', 'graduationcap.fill': '🎓',
  'gift.fill': '🎁', 'pawprint.fill': '🐾', 'tshirt.fill': '👕', scissors: '✂️', 'wrench.and.screwdriver.fill': '🔧', 'person.fill': '👤',
  'person.2.fill': '👥', 'briefcase.fill': '💼', laptopcomputer: '💻', 'chart.line.uptrend.xyaxis': '📈', sparkles: '✨', 'banknote.fill': '💵',
  percent: '🏦', 'building.columns.fill': '🏛️', 'shield.fill': '🛡️', 'leaf.fill': '🌿', 'star.fill': '⭐', 'square.grid.2x2.fill': '📦',
  'plus.circle.fill': '➕', 'tag.fill': '🏷️', 'play.rectangle.fill': '▶️', repeat: '🔁', questionmark: '❔',
  bank: '🏛️', cash: '💵', upi: '📲', card: '💳',
};
MKD.emoji = (icon) => MKD.ICONS[icon] || '🏷️';

MKD.DEFAULT_EXPENSE = [
  ['Food', 'fork.knife', 'F97316'], ['Petrol', 'fuelpump.fill', 'EF4444'], ['Shopping', 'bag.fill', 'EC4899'],
  ['Travel', 'airplane', '0EA5E9'], ['Rent', 'house.fill', '8B5CF6'], ['Bills', 'bolt.fill', 'EAB308'],
  ['Recharge', 'iphone', '14B8A6'], ['Medical', 'cross.case.fill', 'DC2626'], ['Entertainment', 'film.fill', 'A855F7'],
  ['Personal', 'person.fill', '6366F1'], ['EMI', 'percent', '4F46E5'], ['Others', 'square.grid.2x2.fill', '64748B'],
];
MKD.DEFAULT_INCOME = [
  ['Salary', 'briefcase.fill', '16A34A'], ['Freelance', 'laptopcomputer', '0EA5E9'],
  ['Other Income', 'plus.circle.fill', '14B8A6'], ['Additional Earnings', 'sparkles', 'EAB308'],
];

MKD.emptyDb = () => ({
  version: 1, accounts: [], categories: [], transactions: [], recurring: [],
  settings: { monthlyBudget: 0, savingsTarget: 0, userName: '', pinHash: '', theme: 'system' },
});

MKD.seed = (db) => {
  if (!db.categories.length) {
    MKD.DEFAULT_EXPENSE.forEach(([name, icon, colorHex], i) => db.categories.push({ id: MKD.uid(), name, icon, colorHex, kind: 'expense', isDefault: true, monthlyLimit: null, sortOrder: i }));
    MKD.DEFAULT_INCOME.forEach(([name, icon, colorHex], i) => db.categories.push({ id: MKD.uid(), name, icon, colorHex, kind: 'income', isDefault: true, monthlyLimit: null, sortOrder: i }));
  }
  db.settings = Object.assign(MKD.emptyDb().settings, db.settings || {});
  return db;
};

MKD.load = () => {
  let db = null;
  try { db = JSON.parse(globalThis.localStorage.getItem(STORE_KEY)); } catch (e) { db = null; }
  return MKD.seed(db && db.version ? db : MKD.emptyDb());
};

MKD.save = () => {
  globalThis.localStorage.setItem(STORE_KEY, JSON.stringify(MKD.db));
};

MKD.catByName = (name, kind) => MKD.db.categories.find((c) => c.kind === kind && c.name.toLowerCase() === String(name).toLowerCase());

// ---------------------------------------------------------------- Sample data (matches the brief's example)
MKD.loadDemo = (now = new Date()) => {
  const db = MKD.db;
  const D = MK.date;
  const thisM = D.startOfMonth(now), lastM = D.addMonths(thisM, -1);
  const at = (m, day, hour = 12) => new Date(m.getFullYear(), m.getMonth(), day, hour);
  const cat = (n, k = 'expense') => (MKD.catByName(n, k) || {}).id || null;
  const R = (r) => Math.round(r * 100); // rupees → paise
  const open = new Date(+lastM - 3600e3).toISOString();
  const acc = (name, type, bal, order) => { const a = { id: MKD.uid(), name, type, openingBalance: R(bal), openingDate: open, colorHex: MKD.ACCOUNT_TYPES[type].color, includeInTotal: true, isArchived: false, sortOrder: order, createdAt: now.toISOString() }; db.accounts.push(a); return a; };
  const bank = acc('Salary Bank Account', 'bank', 80000, 0);
  const cash = acc('Cash Wallet', 'cash', 3000, 1);
  const upi = acc('UPI', 'upi', 6000, 2);
  const rec = (name, type, amount, start, dueDay, account, catName, extra = {}) => {
    const r = Object.assign({ id: MKD.uid(), name, type, amount: R(amount), loanAmount: null, interestRate: null, startDate: start.toISOString(), dueDay, totalInstallments: null, prePaidInstallments: 0, isActive: true, reminderDaysBefore: 1, notes: '', createdAt: now.toISOString(), accountId: account.id, categoryId: cat(catName) }, extra);
    db.recurring.push(r); return r;
  };
  const car = rec('Car Loan', 'emi', 8000, D.addMonths(thisM, -10), 5, bank, 'EMI', { totalInstallments: 36, prePaidInstallments: 9, loanAmount: R(250000), interestRate: '9.5' });
  const rent = rec('House Rent', 'rent', 10000, lastM, 1, bank, 'Rent');
  const net = rec('Broadband', 'bill', 799, lastM, 18, upi, 'Bills');
  const ott = rec('Streaming Subscription', 'subscription', 499, lastM, 25, upi, 'Entertainment');
  const add = (amount, kind, date, title, categoryId, account, o = {}) => {
    if (+date > +now) return;
    db.transactions.push({ id: MKD.uid(), amount: R(amount), kind, date: date.toISOString(), title, notes: '', paymentMethod: o.method || 'upi', installmentNumber: o.n || null, createdAt: now.toISOString(), accountId: account.id, toAccountId: o.to ? o.to.id : null, categoryId, recurringId: o.rec ? o.rec.id : null });
  };
  [lastM, thisM].forEach((m, i) => {
    const cur = i === 1;
    add(40000, 'income', at(m, 1, 10), 'Monthly Salary', cat('Salary', 'income'), bank, { method: 'netBanking' });
    add(10000, 'expense', at(m, 1, 11), 'House Rent', cat('Rent'), bank, { method: 'netBanking', rec: rent, n: i + 1 });
    add(8000, 'expense', at(m, 5, 9), 'Car Loan • EMI', cat('EMI'), bank, { method: 'autoDebit', rec: car, n: 10 + i });
    add(5000, 'transfer', at(m, 2, 18), 'ATM withdrawal', null, bank, { to: cash, method: 'cash' });
    add(799, 'expense', at(m, 18), 'Broadband', cat('Bills'), upi, { rec: net, n: i + 1 });
    if (!cur) {
      add(499, 'expense', at(m, 25), 'Streaming', cat('Entertainment'), upi, { rec: ott, n: 1 });
      add(6500, 'income', at(m, 20), 'Website project', cat('Freelance', 'income'), bank, { method: 'netBanking' });
    }
    add(3000, 'transfer', at(m, 3, 19), 'Top-up UPI', null, bank, { to: upi, method: 'netBanking' });
    const food = cur
      ? [[2, 450, 'Groceries'], [4, 1200, 'Family dinner'], [6, 380, 'Lunch'], [9, 1650, 'Monthly groceries'], [12, 320, 'Snacks'], [15, 600, 'Food delivery'], [17, 400, 'Tea & snacks']]
      : [[3, 900, 'Groceries'], [7, 1400, 'Dinner outside'], [11, 650, 'Lunch'], [16, 2100, 'Groceries'], [22, 480, 'Snacks'], [27, 1100, 'Party']];
    food.forEach(([d, a, t]) => add(a, 'expense', at(m, d, 20), t, cat('Food'), d % 2 === 0 ? upi : cash));
    (cur ? [[3, 1500], [14, 1500]] : [[5, 1800], [19, 1700]]).forEach(([d, a]) => add(a, 'expense', at(m, d, 8), 'Petrol', cat('Petrol'), bank, { method: 'debitCard' }));
    (cur ? [[8, 2500, 'Winter jacket'], [13, 1500, 'Shoes']] : [[10, 3200, 'Clothes'], [24, 1800, 'Home items']]).forEach(([d, a, t]) => add(a, 'expense', at(m, d, 17), t, cat('Shopping'), bank, { method: 'creditCard' }));
    add(cur ? 299 : 349, 'expense', at(m, 6), 'Mobile recharge', cat('Recharge'), upi);
    if (!cur) add(1250, 'expense', at(m, 14), 'Doctor visit', cat('Medical'), cash, { method: 'cash' });
    add(cur ? 650 : 900, 'expense', at(m, 10, 21), 'Movie', cat('Entertainment'), upi);
  });
  db.settings.monthlyBudget = R(15000);
  db.settings.savingsTarget = R(8000);
};

// ---------------------------------------------------------------- JSON backup (same format as the iOS app)
const plain = (p) => (p === null || p === undefined ? null : MK.money.toPlain(p));
const fromPlain = (s) => (s === null || s === undefined || s === '' ? null : MK.money.parse(s));

MKD.exportJSON = () => {
  const db = MKD.db;
  const file = {
    app: 'MyKhata', version: 1, exportedAt: new Date().toISOString(),
    accounts: db.accounts.map((a) => ({ id: a.id, name: a.name, type: a.type, openingBalance: plain(a.openingBalance), openingDate: a.openingDate, colorHex: a.colorHex, includeInTotal: a.includeInTotal, isArchived: a.isArchived, sortOrder: a.sortOrder, createdAt: a.createdAt })),
    categories: db.categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon, colorHex: c.colorHex, kind: c.kind, isDefault: c.isDefault, monthlyLimit: plain(c.monthlyLimit), sortOrder: c.sortOrder })),
    recurring: db.recurring.map((r) => ({ id: r.id, name: r.name, type: r.type, amount: plain(r.amount), loanAmount: plain(r.loanAmount), interestRate: r.interestRate, startDate: r.startDate, dueDay: r.dueDay, totalInstallments: r.totalInstallments, prePaidInstallments: r.prePaidInstallments, isActive: r.isActive, reminderDaysBefore: r.reminderDaysBefore, notes: r.notes, createdAt: r.createdAt, accountId: r.accountId, categoryId: r.categoryId })),
    transactions: db.transactions.slice().sort((a, b) => MK.date.ms(a.date) - MK.date.ms(b.date)).map((t) => ({ id: t.id, amount: plain(t.amount), kind: t.kind, date: t.date, title: t.title, notes: t.notes, paymentMethod: t.paymentMethod, installmentNumber: t.installmentNumber, createdAt: t.createdAt, accountId: t.accountId, toAccountId: t.toAccountId, categoryId: t.categoryId, recurringId: t.recurringId })),
    settings: { monthlyBudget: plain(db.settings.monthlyBudget), savingsTarget: plain(db.settings.savingsTarget), userName: db.settings.userName },
  };
  return JSON.stringify(file, null, 2);
};

/** Merge keeps existing records (same id is skipped); replace wipes accounts/transactions/EMIs/categories first. */
MKD.importJSON = (text, replace) => {
  let f;
  try { f = JSON.parse(text); } catch (e) { throw new Error('This file is not a MyKhata backup.'); }
  if (!f || f.app !== 'MyKhata') throw new Error('This file is not a MyKhata backup.');
  const db = MKD.db;
  if (replace) { db.accounts = []; db.categories = []; db.transactions = []; db.recurring = []; }
  const res = { accounts: 0, categories: 0, recurring: 0, transactions: 0, skipped: 0 };
  const catMap = new Map(db.categories.map((c) => [c.id, c.id]));
  for (const c of f.categories || []) {
    if (catMap.has(c.id)) { res.skipped++; continue; }
    const same = db.categories.find((x) => x.kind === c.kind && x.name.toLowerCase() === String(c.name).toLowerCase());
    if (same) { catMap.set(c.id, same.id); continue; }
    db.categories.push({ id: c.id, name: c.name, icon: c.icon, colorHex: c.colorHex, kind: c.kind === 'income' ? 'income' : 'expense', isDefault: !!c.isDefault, monthlyLimit: fromPlain(c.monthlyLimit), sortOrder: c.sortOrder || 0 });
    catMap.set(c.id, c.id); res.categories++;
  }
  const accIds = new Set(db.accounts.map((a) => a.id));
  for (const a of f.accounts || []) {
    if (accIds.has(a.id)) { res.skipped++; continue; }
    db.accounts.push({ id: a.id, name: a.name, type: MKD.ACCOUNT_TYPES[a.type] ? a.type : 'other', openingBalance: fromPlain(a.openingBalance) || 0, openingDate: a.openingDate, colorHex: a.colorHex, includeInTotal: a.includeInTotal !== false, isArchived: !!a.isArchived, sortOrder: a.sortOrder || 0, createdAt: a.createdAt });
    accIds.add(a.id); res.accounts++;
  }
  const recIds = new Set(db.recurring.map((r) => r.id));
  for (const r of f.recurring || []) {
    if (recIds.has(r.id)) { res.skipped++; continue; }
    db.recurring.push({ id: r.id, name: r.name, type: MKD.REC_TYPES[r.type] ? r.type : 'other', amount: fromPlain(r.amount) || 0, loanAmount: fromPlain(r.loanAmount), interestRate: r.interestRate || null, startDate: r.startDate, dueDay: r.dueDay, totalInstallments: r.totalInstallments || null, prePaidInstallments: r.prePaidInstallments || 0, isActive: r.isActive !== false, reminderDaysBefore: r.reminderDaysBefore ?? 1, notes: r.notes || '', createdAt: r.createdAt, accountId: accIds.has(r.accountId) ? r.accountId : null, categoryId: catMap.get(r.categoryId) || null });
    recIds.add(r.id); res.recurring++;
  }
  const txnIds = new Set(db.transactions.map((t) => t.id));
  for (const t of f.transactions || []) {
    if (txnIds.has(t.id)) { res.skipped++; continue; }
    db.transactions.push({ id: t.id, amount: fromPlain(t.amount) || 0, kind: ['expense', 'income', 'transfer'].includes(t.kind) ? t.kind : 'expense', date: t.date, title: t.title || '', notes: t.notes || '', paymentMethod: MKD.METHODS[t.paymentMethod] ? t.paymentMethod : 'other', installmentNumber: t.installmentNumber || null, createdAt: t.createdAt, accountId: accIds.has(t.accountId) ? t.accountId : null, toAccountId: accIds.has(t.toAccountId) ? t.toAccountId : null, categoryId: catMap.get(t.categoryId) || null, recurringId: recIds.has(t.recurringId) ? t.recurringId : null });
    txnIds.add(t.id); res.transactions++;
  }
  if (f.settings) {
    const s = db.settings;
    if (replace || !s.monthlyBudget) s.monthlyBudget = fromPlain(f.settings.monthlyBudget) || 0;
    if (replace || !s.savingsTarget) s.savingsTarget = fromPlain(f.settings.savingsTarget) || 0;
    if (replace || !s.userName) s.userName = f.settings.userName || '';
  }
  MKD.seed(db);
  return res;
};

// ---------------------------------------------------------------- CSV
const CSV_HEADER = ['Date', 'Type', 'Amount', 'Category', 'Account', 'To Account', 'Payment Method', 'Description', 'Notes'];
const esc = (v) => (/[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
const pad = (n) => String(n).padStart(2, '0');
const csvDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

MKD.exportCSV = () => {
  const db = MKD.db;
  const name = (list, id) => (list.find((x) => x.id === id) || {}).name || '';
  const kindTitle = { expense: 'Expense', income: 'Income', transfer: 'Transfer' };
  const lines = [CSV_HEADER.join(',')];
  db.transactions.slice().sort((a, b) => MK.date.ms(a.date) - MK.date.ms(b.date)).forEach((t) => {
    lines.push([csvDate(new Date(t.date)), kindTitle[t.kind], MK.money.toPlain(t.amount), name(db.categories, t.categoryId), name(db.accounts, t.accountId), name(db.accounts, t.toAccountId), MKD.METHODS[t.paymentMethod] || '', t.title, t.notes].map((v) => esc(String(v ?? ''))).join(','));
  });
  return lines.join('\r\n');
};

MKD.parseCSV = (text) => {
  const rows = []; let row = [], field = '', q = false;
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && !r[0].trim()));
};

MKD.importCSV = (text) => {
  const db = MKD.db;
  const rows = MKD.parseCSV(text);
  if (!rows.length) throw new Error('No transactions were found in this CSV file.');
  const header = rows.shift().map((h) => h.trim().toLowerCase());
  const col = (n) => header.indexOf(n.toLowerCase());
  const iDate = col('Date'), iAmt = col('Amount');
  if (iDate < 0 || iAmt < 0) throw new Error('The CSV needs at least Date and Amount columns.');
  const iType = col('Type'), iCat = col('Category'), iAcc = col('Account'), iTo = col('To Account'), iM = col('Payment Method'), iDesc = col('Description'), iNotes = col('Notes');
  const val = (r, i) => (i >= 0 && i < r.length ? r[i].trim() : '');
  const parseDate = (s) => { const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0)) : null; };
  const key = (ms, amt, kind, title, acc) => `${Math.floor(ms / 60000)}|${amt}|${kind}|${title.toLowerCase()}|${acc.toLowerCase()}`;
  const keys = new Set(db.transactions.map((t) => key(MK.date.ms(t.date), t.amount, t.kind, t.title, (db.accounts.find((a) => a.id === t.accountId) || {}).name || '')));
  const res = { accounts: 0, categories: 0, recurring: 0, transactions: 0, skipped: 0 };
  const parsed = [];
  for (const r of rows) {
    const d = parseDate(val(r, iDate)); const amt = MK.money.parse(val(r, iAmt));
    if (!d || !amt) continue;
    const ty = val(r, iType).toLowerCase();
    parsed.push({ d, amt: Math.abs(amt), kind: ty.startsWith('inc') ? 'income' : ty.startsWith('tra') ? 'transfer' : 'expense', r });
  }
  if (!parsed.length) throw new Error('No transactions were found in this CSV file.');
  const earliest = new Date(Math.min(...parsed.map((p) => +p.d)) - 60000).toISOString();
  const findAcc = (name) => {
    if (!name) return null;
    let a = db.accounts.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!a) {
      const type = name.toLowerCase().includes('cash') ? 'cash' : 'bank';
      a = { id: MKD.uid(), name, type, openingBalance: 0, openingDate: earliest, colorHex: MKD.ACCOUNT_TYPES[type].color, includeInTotal: true, isArchived: false, sortOrder: db.accounts.length, createdAt: new Date().toISOString() };
      db.accounts.push(a); res.accounts++;
    }
    return a;
  };
  const findCat = (name, kind) => {
    if (kind === 'transfer' || !name) return null;
    let c = MKD.catByName(name, kind);
    if (!c) {
      c = { id: MKD.uid(), name, icon: kind === 'income' ? 'plus.circle.fill' : 'tag.fill', colorHex: MKD.PALETTE[db.categories.length % 12], kind, isDefault: false, monthlyLimit: null, sortOrder: db.categories.length };
      db.categories.push(c); res.categories++;
    }
    return c;
  };
  for (const p of parsed) {
    const title = val(p.r, iDesc), accName = val(p.r, iAcc);
    const k = key(+p.d, p.amt, p.kind, title, accName);
    if (keys.has(k)) { res.skipped++; continue; }
    keys.add(k);
    const mt = val(p.r, iM).toLowerCase();
    const method = Object.keys(MKD.METHODS).find((m) => MKD.METHODS[m].toLowerCase() === mt) || 'other';
    const acc = findAcc(accName) || db.accounts[0] || findAcc('Bank Account');
    const cat = findCat(val(p.r, iCat), p.kind) || (p.kind === 'transfer' ? null : findCat(p.kind === 'income' ? 'Other Income' : 'Others', p.kind));
    db.transactions.push({ id: MKD.uid(), amount: p.amt, kind: p.kind, date: p.d.toISOString(), title, notes: val(p.r, iNotes), paymentMethod: method, installmentNumber: null, createdAt: new Date().toISOString(), accountId: acc.id, toAccountId: p.kind === 'transfer' ? (findAcc(val(p.r, iTo)) || {}).id || null : null, categoryId: cat ? cat.id : null, recurringId: null });
    res.transactions++;
  }
  return res;
};
})();
