/* MyKhata engine – money maths, balances, EMI schedule, analytics, budget planner.
   All amounts are INTEGER PAISE (never floating point rupees), so ₹0.1 + ₹0.2 is exact. */
(() => {
'use strict';

const MK = (globalThis.MK = globalThis.MK || {});

// ---------------------------------------------------------------- Money
MK.money = {
  group(intStr) {
    if (intStr.length <= 3) return intStr;
    const last3 = intStr.slice(-3);
    let rest = intStr.slice(0, -3);
    const parts = [];
    while (rest.length > 2) { parts.unshift(rest.slice(-2)); rest = rest.slice(0, -2); }
    if (rest) parts.unshift(rest);
    return parts.join(',') + ',' + last3;
  },
  /** ₹1,23,456.5 (paise shown only when present). whole=true rounds to rupees. */
  inr(p, whole = false) {
    p = Math.round(p || 0);
    const neg = p < 0;
    const a = Math.abs(p);
    let rupees = Math.floor(a / 100);
    let paise = a % 100;
    if (whole) { rupees = Math.round(a / 100); paise = 0; }
    let s = '₹' + MK.money.group(String(rupees));
    if (paise) s += '.' + String(paise).padStart(2, '0').replace(/0$/, '');
    return (neg ? '-' : '') + s;
  },
  whole(p) { return MK.money.inr(p, true); },
  /** ₹1.25L, ₹2.4Cr, ₹45.5K */
  compact(p) {
    const r = Math.abs(p || 0) / 100;
    const sign = p < 0 ? '-' : '';
    const f = (v, s) => sign + '₹' + (Math.round(v * 100) / 100).toString() + s;
    if (r >= 1e7) return f(r / 1e7, 'Cr');
    if (r >= 1e5) return f(r / 1e5, 'L');
    if (r >= 1e3) return f(Math.round(r / 100) / 10, 'K');
    return MK.money.whole(p);
  },
  /** "80000", "1,250.50", "1250,5" → paise, or null. */
  parse(text) {
    if (text === null || text === undefined) return null;
    let s = String(text).replace(/[\s₹]/g, '');
    if (s.includes(',') && !s.includes('.') && (s.match(/,/g) || []).length === 1 && s.split(',')[1].length <= 2) {
      s = s.replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
    const neg = s.startsWith('-');
    if (neg) s = s.slice(1);
    if (!/^\d*(\.\d*)?$/.test(s) || s === '' || s === '.') return null;
    const [i, f = ''] = s.split('.');
    let paise = parseInt(i || '0', 10) * 100 + parseInt((f + '00').slice(0, 2), 10);
    if (f.length > 2 && parseInt(f[2], 10) >= 5) paise += 1; // round half up
    return neg ? -paise : paise;
  },
  /** paise → "1250.5" (for backups & inputs) */
  toPlain(p) {
    p = Math.round(p || 0);
    const neg = p < 0, a = Math.abs(p);
    const r = Math.floor(a / 100), ps = a % 100;
    let s = String(r);
    if (ps) s += '.' + String(ps).padStart(2, '0').replace(/0$/, '');
    return (neg ? '-' : '') + s;
  },
};

// ---------------------------------------------------------------- Dates
MK.date = {
  ms(v) { return typeof v === 'number' ? v : Date.parse(v); },
  startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; },
  addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
  startOfMonth(d) { const x = new Date(d); return new Date(x.getFullYear(), x.getMonth(), 1); },
  addMonths(d, n) { const x = new Date(d); return new Date(x.getFullYear(), x.getMonth() + n, 1); },
  month(d) { const s = MK.date.startOfMonth(d); return { start: s, end: MK.date.addMonths(s, 1) }; },
  year(d) { const x = new Date(d); return { start: new Date(x.getFullYear(), 0, 1), end: new Date(x.getFullYear() + 1, 0, 1) }; },
  startOfWeek(d) { const x = MK.date.startOfDay(d); return MK.date.addDays(x, -((x.getDay() + 6) % 7)); },
  daysBetween(a, b) { return Math.round((MK.date.startOfDay(b) - MK.date.startOfDay(a)) / 864e5); },
  inRange(v, r) { const t = MK.date.ms(v); return t >= +r.start && t < +r.end; },
  dayCount(r) { return Math.max(1, MK.date.daysBetween(r.start, new Date(+r.end - 1)) + 1); },
  fmt(d, opts) { return new Date(d).toLocaleDateString('en-IN', opts); },
  dayMonth(d) { return MK.date.fmt(d, { day: 'numeric', month: 'short' }); },
  dayMonthYear(d) { return MK.date.fmt(d, { day: 'numeric', month: 'short', year: 'numeric' }); },
  monthTitle(d) { return MK.date.fmt(d, { month: 'long', year: 'numeric' }); },
  shortMonth(d) { return MK.date.fmt(d, { month: 'short' }); },
  time(d) { return new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); },
  relativeDay(d) {
    const n = MK.date.daysBetween(new Date(), d);
    if (n === 0) return 'Today';
    if (n === -1) return 'Yesterday';
    if (n === 1) return 'Tomorrow';
    return MK.date.fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
  },
};

const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
MK.sum = sum;

// ---------------------------------------------------------------- Finance
// balance(T) = opening balance + effects of transactions in [openingDate, T].
// Transactions before the opening date are already inside the opening balance.
MK.finance = {
  effect(t, accId) {
    const src = t.accountId === accId, dst = t.toAccountId === accId;
    if (t.kind === 'expense') return src ? -t.amount : 0;
    if (t.kind === 'income') return src ? t.amount : 0;
    return (src ? -t.amount : 0) + (dst ? t.amount : 0);
  },
  txnsFor(acc) { return MK.db.transactions.filter((t) => t.accountId === acc.id || t.toAccountId === acc.id); },
  balance(acc, at = Date.now()) {
    at = +at;
    const open = MK.date.ms(acc.openingDate);
    const txns = MK.finance.txnsFor(acc);
    if (at >= open) {
      return acc.openingBalance + sum(txns.filter((t) => { const x = MK.date.ms(t.date); return x >= open && x <= at; }), (t) => MK.finance.effect(t, acc.id));
    }
    return acc.openingBalance - sum(txns.filter((t) => { const x = MK.date.ms(t.date); return x > at && x < open; }), (t) => MK.finance.effect(t, acc.id));
  },
  totalBalance(at = Date.now()) {
    return sum(MK.db.accounts.filter((a) => !a.isArchived && a.includeInTotal), (a) => MK.finance.balance(a, at));
  },
  summary(txns, range) {
    const s = { income: 0, expense: 0, transfers: 0 };
    for (const t of txns) {
      if (!MK.date.inRange(t.date, range)) continue;
      if (t.kind === 'income') s.income += t.amount;
      else if (t.kind === 'expense') s.expense += t.amount;
      else s.transfers += t.amount;
    }
    s.net = s.income - s.expense;
    s.rate = s.income > 0 ? s.net / s.income : 0;
    return s;
  },
  allTimeSavings(now = Date.now()) {
    return sum(MK.db.transactions.filter((t) => MK.date.ms(t.date) <= now), (t) => (t.kind === 'income' ? t.amount : t.kind === 'expense' ? -t.amount : 0));
  },
  variableExpense(range) {
    return sum(MK.db.transactions.filter((t) => t.kind === 'expense' && !t.recurringId && MK.date.inRange(t.date, range)), (t) => t.amount);
  },
};

// ---------------------------------------------------------------- EMI & recurring
// Installments are generated, never stored. An installment is paid when an expense links to it,
// so a payment can never be deducted twice.
MK.rec = {
  dueDate(r, n) {
    const s = new Date(r.startDate);
    const m = new Date(s.getFullYear(), s.getMonth() + n - 1, 1);
    const dim = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    return new Date(m.getFullYear(), m.getMonth(), Math.min(Math.max(r.dueDay, 1), dim), 9);
  },
  payments(r) { return MK.db.transactions.filter((t) => t.recurringId === r.id).sort((a, b) => MK.date.ms(a.date) - MK.date.ms(b.date)); },
  paymentMap(r) {
    const map = new Map();
    const loose = [];
    for (const p of MK.rec.payments(r)) {
      const n = p.installmentNumber;
      if (n && n > r.prePaidInstallments && !map.has(n)) map.set(n, p); else loose.push(p);
    }
    let k = r.prePaidInstallments + 1;
    for (const p of loose) { while (map.has(k)) k++; map.set(k, p); k++; }
    return map;
  },
  paidCount(r) {
    const c = r.prePaidInstallments + MK.rec.paymentMap(r).size;
    return r.totalInstallments ? Math.min(c, r.totalInstallments) : c;
  },
  remaining(r) { return r.totalInstallments ? Math.max(0, r.totalInstallments - MK.rec.paidCount(r)) : null; },
  isCompleted(r) { return !!r.totalInstallments && MK.rec.paidCount(r) >= r.totalInstallments; },
  progress(r) { return r.totalInstallments ? Math.min(1, MK.rec.paidCount(r) / r.totalInstallments) : 0; },
  nextNumber(r) {
    const map = MK.rec.paymentMap(r);
    let k = r.prePaidInstallments + 1;
    while (map.has(k)) k++;
    if (r.totalInstallments && k > r.totalInstallments) return null;
    return k;
  },
  occ(r, n, payment = null) { return { r, n, due: MK.rec.dueDate(r, n), payment, prePaid: n <= r.prePaidInstallments }; },
  next(r) { const n = MK.rec.nextNumber(r); return n ? MK.rec.occ(r, n) : null; },
  totalPaid(r) { return r.prePaidInstallments * r.amount + sum(MK.rec.payments(r), (p) => p.amount); },
  remainingAmount(r) { const n = MK.rec.remaining(r); return n === null ? null : n * r.amount; },
  unpaidThrough(r, end, limit = 60) {
    if (!r.isActive) return [];
    const map = MK.rec.paymentMap(r);
    const out = [];
    let k = r.prePaidInstallments + 1, guard = 0;
    while (out.length < limit && guard++ < 1200) {
      if (r.totalInstallments && k > r.totalInstallments) break;
      const due = MK.rec.dueDate(r, k);
      if (+due > +end) break;
      if (!map.has(k)) out.push(MK.rec.occ(r, k));
      k++;
    }
    return out;
  },
  schedule(r) {
    const map = MK.rec.paymentMap(r);
    let first, last;
    if (r.totalInstallments) { first = 1; last = Math.min(r.totalInstallments, 600); }
    else { const nx = MK.rec.nextNumber(r) || MK.rec.paidCount(r) + 1; first = Math.max(1, nx - 12); last = nx + 11; }
    const out = [];
    for (let n = first; n <= last; n++) out.push(MK.rec.occ(r, n, map.get(n) || null));
    return out;
  },
  isPaid(o) { return !!o.payment || o.prePaid; },
  amount(o) { return o.payment ? o.payment.amount : o.r.amount; },
  overdue(o, now = new Date()) { return !MK.rec.isPaid(o) && MK.date.startOfDay(o.due) < MK.date.startOfDay(now); },
  dueLabel(o, now = new Date()) {
    if (MK.rec.isPaid(o)) return 'Paid';
    const d = MK.date.daysBetween(now, o.due);
    if (d < -1) return `Overdue by ${-d} days`;
    if (d === -1) return 'Overdue by 1 day';
    if (d === 0) return 'Due today';
    if (d === 1) return 'Due tomorrow';
    return `Due in ${d} days`;
  },
  label(o) { return o.r.totalInstallments ? `${o.n} of ${o.r.totalInstallments}` : `#${o.n}`; },
  upcoming(end) {
    return MK.db.recurring.flatMap((r) => MK.rec.unpaidThrough(r, end)).sort((a, b) => a.due - b.due);
  },
  monthlyCommitment(items = MK.db.recurring) { return sum(items.filter((r) => r.isActive && !MK.rec.isCompleted(r)), (r) => r.amount); },
  predicted(range) {
    return sum(MK.db.recurring.flatMap((r) => MK.rec.unpaidThrough(r, new Date(+range.end - 1))).filter((o) => +o.due >= +range.start), MK.rec.amount);
  },
  outstandingLoans(items = MK.db.recurring) { return sum(items.filter((r) => r.type === 'emi' && r.isActive), (r) => MK.rec.remainingAmount(r) || 0); },
  /** Reducing-balance EMI in paise. rate = annual % as number. */
  emi(principal, rate, months) {
    if (!(principal > 0) || !(months > 0)) return null;
    const p = principal / 100, r = (rate || 0) / 12 / 100;
    const v = r === 0 ? p / months : (p * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
    return isFinite(v) ? Math.round(v) * 100 : null;
  },
};

// ---------------------------------------------------------------- Analytics
MK.an = {
  breakdown(txns, kind = 'expense') {
    const rel = txns.filter((t) => t.kind === kind);
    const total = sum(rel, (t) => t.amount);
    const groups = new Map();
    for (const t of rel) {
      const key = t.categoryId || 'none';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(t);
    }
    return [...groups.entries()].map(([key, list]) => {
      const c = MK.db.categories.find((x) => x.id === key);
      const amount = sum(list, (t) => t.amount);
      return {
        id: key, name: c ? c.name : 'Uncategorized', icon: c ? c.icon : 'questionmark', colorHex: c ? c.colorHex : '94A3B8',
        amount, count: list.length, share: total > 0 ? amount / total : 0, limit: c ? c.monthlyLimit : null,
      };
    }).sort((a, b) => b.amount - a.amount);
  },
  daily(txns, range) {
    const by = new Map();
    for (const t of txns) {
      if (t.kind !== 'expense' || !MK.date.inRange(t.date, range)) continue;
      const k = +MK.date.startOfDay(t.date);
      by.set(k, (by.get(k) || 0) + t.amount);
    }
    const out = [];
    for (let d = MK.date.startOfDay(range.start); d < range.end && out.length < 800; d = MK.date.addDays(d, 1)) out.push({ date: d, value: by.get(+d) || 0 });
    return out;
  },
  weekly(txns, range) {
    const by = new Map();
    for (const t of txns) {
      if (t.kind !== 'expense' || !MK.date.inRange(t.date, range)) continue;
      const k = +MK.date.startOfWeek(t.date);
      by.set(k, (by.get(k) || 0) + t.amount);
    }
    const out = [];
    for (let d = MK.date.startOfWeek(range.start); d < range.end && out.length < 200; d = MK.date.addDays(d, 7)) out.push({ date: d, value: by.get(+d) || 0 });
    return out;
  },
  monthly(txns, months, endIn) {
    const last = MK.date.startOfMonth(endIn);
    const out = [];
    for (let i = Math.max(1, months) - 1; i >= 0; i--) {
      const m = MK.date.addMonths(last, -i);
      const s = MK.finance.summary(txns, MK.date.month(m));
      out.push({ month: m, income: s.income, expense: s.expense, savings: s.income - s.expense });
    }
    return out;
  },
  monthlyCovering(txns, range, min = 6) {
    const endM = new Date(+range.end - 1);
    const s = MK.date.startOfMonth(range.start);
    const count = (endM.getFullYear() - s.getFullYear()) * 12 + (endM.getMonth() - s.getMonth()) + 1;
    return MK.an.monthly(txns, Math.max(count, min), endM);
  },
  cumulative(months) { let run = 0; return months.map((m) => ({ date: m.month, value: (run += m.savings) })); },
  dailyAverage(expense, range, now = new Date()) {
    const end = Math.min(+range.end, +MK.date.addDays(MK.date.startOfDay(now), 1));
    if (end <= +range.start) return 0;
    const days = MK.date.dayCount({ start: range.start, end: new Date(end) });
    return Math.round(expense / days / 100) * 100;
  },
  pct(oldV, newV) { return oldV > 0 ? (newV - oldV) / oldV : null; },
  insights({ summary, previous, slices, daily, range, nextFixed, total, now = new Date() }) {
    const m = MK.money, out = [];
    if (slices[0] && slices[0].amount > 0) {
      const t = slices[0];
      out.push({ icon: t.icon, color: t.colorHex, title: `${t.name} is your biggest expense`, detail: `${m.whole(t.amount)} • ${Math.round(t.share * 100)}% of all spending` });
    }
    if (summary.expense > 0) {
      const end = new Date(Math.min(+range.end, +MK.date.addDays(MK.date.startOfDay(now), 1)));
      out.push({ icon: 'calendar', color: '0EA5E9', title: `You spend ${m.whole(MK.an.dailyAverage(summary.expense, range, now))} per day`, detail: `Average across ${MK.date.dayCount({ start: range.start, end })} days in this period` });
    }
    const peak = daily.reduce((a, b) => (b.value > (a ? a.value : 0) ? b : a), null);
    if (peak && peak.value > 0) out.push({ icon: 'flame', color: 'F97316', title: `Highest spending: ${MK.date.dayMonth(peak.date)}`, detail: `${m.whole(peak.value)} spent that day` });
    const ch = MK.an.pct(previous.expense, summary.expense);
    if (ch !== null) {
      const down = ch <= 0;
      out.push({ icon: down ? 'down' : 'up', color: down ? '16A34A' : 'EF4444', title: `Spending ${down ? 'down' : 'up'} ${Math.round(Math.abs(ch) * 100)}%`, detail: `${m.whole(summary.expense)} vs ${m.whole(previous.expense)} in the previous period` });
    }
    if (summary.income > 0 || summary.expense > 0) {
      if (summary.net >= 0) out.push({ icon: 'leaf', color: '16A34A', title: `You saved ${m.whole(summary.net)}`, detail: `${Math.round(summary.rate * 100)}% of your income in this period` });
      else out.push({ icon: 'warn', color: 'EF4444', title: `Overspent by ${m.whole(-summary.net)}`, detail: 'Expenses were higher than income in this period' });
    }
    if (nextFixed > 0) out.push({ icon: 'clock', color: '4F46E5', title: `${m.whole(nextFixed)} fixed payments next month`, detail: 'Predicted from your EMIs, rent, bills and subscriptions' });
    out.push({ icon: 'wallet', color: '5B4FE0', title: `${m.whole(total)} left across accounts`, detail: 'Current total balance of all included accounts' });
    return out;
  },
};

// ---------------------------------------------------------------- Budget planner
// Never treats the whole balance as spendable: unpaid EMI, rent & bills due this month and the
// savings goal are reserved first.
MK.plan = function (now = new Date()) {
  const month = MK.date.month(now);
  const today = { start: MK.date.startOfDay(now), end: MK.date.addDays(MK.date.startOfDay(now), 1) };
  const p = {};
  p.available = MK.finance.totalBalance(+now);
  p.dues = MK.rec.upcoming(new Date(+month.end - 1));
  p.emiReserve = sum(p.dues.filter((o) => o.r.type === 'emi'), MK.rec.amount);
  p.billsReserve = sum(p.dues.filter((o) => o.r.type !== 'emi'), MK.rec.amount);
  p.fixed = p.emiReserve + p.billsReserve;
  const s = MK.finance.summary(MK.db.transactions, month);
  p.monthIncome = s.income;
  p.monthExpense = s.expense;
  p.variableSpent = MK.finance.variableExpense(month);
  p.spentToday = MK.finance.variableExpense(today);
  const target = MK.db.settings.savingsTarget || 0;
  p.suggestedSavings = target > 0 ? target : Math.round(s.income / 5 / 100) * 100;
  const afterFixed = p.available - p.fixed;
  p.shortfall = afterFixed < 0 ? -afterFixed : 0;
  const free = Math.max(0, afterFixed);
  p.savingsReserve = Math.min(p.suggestedSavings, free);
  let pool = free - p.savingsReserve + p.spentToday;
  p.monthlyBudget = MK.db.settings.monthlyBudget || 0;
  p.budgetRemaining = null;
  if (p.monthlyBudget > 0) {
    p.budgetRemaining = p.monthlyBudget - p.variableSpent;
    pool = Math.min(pool, Math.max(0, p.budgetRemaining + p.spentToday));
  }
  p.spendable = Math.max(0, pool - p.spentToday);
  p.daysLeft = Math.max(1, MK.date.daysBetween(now, new Date(+month.end - 1)) + 1);
  p.safeDaily = Math.round(pool / p.daysLeft / 100) * 100;
  p.remainingToday = p.safeDaily - p.spentToday;
  return p;
};
})();
