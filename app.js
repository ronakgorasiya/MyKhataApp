/* MyKhata web app – UI. Works fully offline; data stays in this browser (localStorage). */
'use strict';

const M = MK.money, D = MK.date, F = MK.finance, R = MK.rec;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const db = () => MK.db;
const find = (list, id) => (id ? list.find((x) => x.id === id) : undefined);
const accOf = (id) => find(db().accounts, id);
const catOf = (id) => find(db().categories, id);
const recOf = (id) => find(db().recurring, id);
const activeAccounts = () => db().accounts.filter((a) => !a.isArchived).sort((a, b) => a.sortOrder - b.sortOrder);
const sortedTxns = () => db().transactions.slice().sort((a, b) => D.ms(b.date) - D.ms(a.date));
const KIND = { expense: 'Expense', income: 'Income', transfer: 'Transfer' };
const pct = (v) => `${Math.round(v * 100)}%`;
const hexA = (hex, a) => `#${hex}${a}`;

const ICON = {
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2 2.8 11a1 1 0 0 0 1.3 1.5L5 11.8V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-8.2l.9.7a1 1 0 0 0 1.3-1.5z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="4" opacity=".18"/><path d="M7 7.5h1.5V9H7zm3 0h7V9h-7zM7 11.25h1.5v1.5H7zm3 0h7v1.5h-7zM7 15h1.5v1.5H7zm3 0h7v1.5h-7z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 2.05A10 10 0 1 0 21.95 13H11z"/><path d="M13 2.05V11h8.95A10 10 0 0 0 13 2.05" opacity=".45"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v5.5a6.5 6.5 0 0 0-9.5 9.5H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zm-2 7v9h5.1A6.5 6.5 0 0 1 19 11V9z"/><path d="M17 13a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9m.75 1.75v2.4l1.7 1.7-1.06 1.06-2.14-2.14v-3.02z"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.7 2.3a1 1 0 0 0-1-.8h-1.4a1 1 0 0 0-1 .8l-.4 2a7.6 7.6 0 0 0-1.6.9l-1.9-.7a1 1 0 0 0-1.2.4l-.7 1.2a1 1 0 0 0 .2 1.3l1.5 1.3a7.7 7.7 0 0 0 0 1.9L4.7 12a1 1 0 0 0-.2 1.3l.7 1.2a1 1 0 0 0 1.2.4l1.9-.7c.5.4 1 .7 1.6.9l.4 2a1 1 0 0 0 1 .8h1.4a1 1 0 0 0 1-.8l.4-2c.6-.2 1.1-.5 1.6-.9l1.9.7a1 1 0 0 0 1.2-.4l.7-1.2a1 1 0 0 0-.2-1.3l-1.5-1.3a7.7 7.7 0 0 0 0-1.9l1.5-1.3a1 1 0 0 0 .2-1.3l-.7-1.2a1 1 0 0 0-1.2-.4l-1.9.7a7.6 7.6 0 0 0-1.6-.9zM12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7" transform="translate(0 2)"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5zm0 2.2V19.8c-3.4-1.4-6-4.9-6-8.8V6.4z"/></svg>',
};

// ---------------------------------------------------------------- state
const ui = {
  tab: 'home',
  txnMonth: +D.startOfMonth(new Date()), txnKind: '', txnAcc: '', txnCat: '', q: '',
  period: 'thisMonth', cs: D.addMonths(new Date(), -1), ce: new Date(), catFilter: new Set(), chart: 'daily',
  emiFilter: 'all',
};
let locked = false;
const sheets = [];

function commit(msg) {
  MK.save();
  render();
  if (msg) toast(msg);
  if (navigator.storage && navigator.storage.persist && !commit.asked) { commit.asked = true; navigator.storage.persist().catch(() => {}); }
}

function toast(text) {
  const old = $('.toast'); if (old) old.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ---------------------------------------------------------------- small render helpers
const badge = (icon, color, cls = '') => `<span class="badge-ic ${cls}" style="background:${hexA(color, '26')};color:#${color}">${MK.emoji(icon)}</span>`;
const bar = (v, color = 'var(--accent)', h = 8) => `<div class="bar" style="height:${h}px"><i style="width:${Math.max(0, Math.min(1, v)) * 100}%;background:${v > 1 ? 'var(--expense)' : color}"></i></div>`;
const empty = (e, title, text, btn = '', action = '') => `<div class="card empty"><div class="e">${e}</div><h3>${esc(title)}</h3><div class="muted small">${esc(text)}</div>${btn ? `<button class="btn" style="margin-top:14px" data-a="${action}">${esc(btn)}</button>` : ''}</div>`;
const sectionH = (title, link = '', action = '') => `<div class="section-h"><h2>${esc(title)}</h2>${link ? `<button class="link" data-a="${action}">${esc(link)}</button>` : ''}</div>`;

function txnTitle(t) {
  if (t.title && t.title.trim()) return t.title.trim();
  if (t.kind === 'transfer') return 'Transfer';
  const c = catOf(t.categoryId); return c ? c.name : KIND[t.kind];
}

function txnRow(t, showDate = false) {
  const c = catOf(t.categoryId), a = accOf(t.accountId), to = accOf(t.toAccountId);
  const ic = t.kind === 'transfer' ? badge('repeat', '0EA5E9') : badge(c ? c.icon : 'tag.fill', c ? c.colorHex : '64748B');
  const parts = [];
  if (t.kind === 'transfer') parts.push(`${a ? a.name : '?'} → ${to ? to.name : '?'}`);
  else { if (c && c.name !== txnTitle(t)) parts.push(c.name); if (a) parts.push(a.name); }
  parts.push(showDate ? `${D.dayMonth(t.date)}, ${D.time(t.date)}` : D.time(t.date));
  const amt = t.kind === 'expense' ? `−${M.inr(t.amount)}` : t.kind === 'income' ? `+${M.inr(t.amount)}` : M.inr(t.amount);
  const cls = t.kind === 'income' ? 'green' : t.kind === 'transfer' ? 'blue' : '';
  return `<button class="item" data-a="editTxn" data-id="${t.id}">${ic}<div class="grow"><div class="title ellipsis">${esc(txnTitle(t))}${t.recurringId ? ' <span class="accent tiny">🔁</span>' : ''}</div><div class="sub ellipsis">${esc(parts.join(' • '))}</div></div><div class="amt num ${cls}">${amt}</div></button>`;
}

function reserveBar(p, onDark) {
  const segs = [['EMI', p.emiReserve, '#818CF8'], ['Bills', p.billsReserve, '#FBBF24'], ['Savings', p.savingsReserve, '#34D399'], ['Free', p.spendable, onDark ? '#fff' : '#0EA5E9']].filter((s) => s[1] > 0);
  const total = MK.sum(segs, (s) => s[1]) || 1;
  return `<div class="stackbar">${segs.map((s) => `<i style="flex:${s[1] / total};background:${s[2]}"></i>`).join('')}</div>
    <div class="legend">${segs.map((s) => `<span style="--c:${s[2]}">${s[0]} ${M.compact(s[1])}</span>`).join('')}</div>`;
}

function occRow(o, payBtn = true) {
  const t = MK.REC_TYPES[o.r.type];
  const od = R.overdue(o);
  return `<div class="item">${badge(t.icon, t.color)}<div class="grow"><div class="title ellipsis">${esc(o.r.name)}</div>
    <div class="sub ${od ? 'red' : ''}">${R.dueLabel(o)} • ${D.dayMonth(o.due)}</div></div>
    <div style="text-align:right"><div class="amt num">${M.whole(R.amount(o))}</div>${payBtn ? `<button class="mini-btn ${od ? 'red' : ''}" style="margin-top:4px" data-a="pay" data-id="${o.r.id}" data-n="${o.n}">Pay</button>` : ''}</div></div>`;
}

// ---------------------------------------------------------------- HOME
function vHome() {
  const now = new Date(), month = D.month(now);
  const s = F.summary(db().transactions, month);
  const total = F.totalBalance(+now);
  const plan = MK.plan(now);
  const accs = activeAccounts();
  const up = R.upcoming(D.addDays(now, 30));
  const hour = now.getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const name = (db().settings.userName || '').trim();
  const savings = F.allTimeSavings(+now);
  const installHint = !isStandalone() ? `<div class="card row"><span style="font-size:28px">📲</span><div class="grow small"><b>Install MyKhata</b><br><span class="muted">In Safari tap <b>Share</b> → <b>Add to Home Screen</b>. It then opens like an app and works offline.</span></div></div>` : '';

  let h = `<div class="row between" style="margin:6px 4px 0"><div><div class="tiny bold muted">${esc(D.fmt(now, { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase())}</div>
    <div style="font-size:24px;font-weight:800">${esc(name ? `${greet}, ${name}` : greet)}</div></div>
    ${accs.length ? `<button class="icon-btn" data-a="quickAdd">${ICON.plus}</button>` : ''}</div>`;

  if (!accs.length) {
    h += installHint + empty('👛', 'Welcome to MyKhata', "Add your bank, cash or UPI account with today's balance. Every expense and income you add is calculated from there.", 'Add First Account', 'addAccount');
    h += `<button class="btn ghost" data-a="loadDemo">Explore with sample data</button>`;
    return `<div class="stack">${h}</div>`;
  }

  h += `<button class="hero" style="text-align:left;width:100%" data-a="openAccounts">
      <div class="row between"><span class="label">Total Balance</span><span class="badge">${accs.filter((a) => a.includeInTotal).length} accounts</span></div>
      <div class="big num">${M.inr(total)}</div>
      <div class="row"><div class="pill"><div class="t">Income • ${D.shortMonth(now)}</div><div class="v num">${M.whole(s.income)}</div></div>
      <div class="pill"><div class="t">Spent • ${D.shortMonth(now)}</div><div class="v num">${M.whole(s.expense)}</div></div></div></button>`;

  h += `<div class="hscroll">${accs.map((a) => `<button class="acc-card" data-a="openAccount" data-id="${a.id}">${badge(MK.ACCOUNT_TYPES[a.type].icon, a.colorHex, 'sm')}<div class="n ellipsis">${esc(a.name)}</div><div class="b num ${F.balance(a) < 0 ? 'red' : ''}">${M.whole(F.balance(a))}</div></button>`).join('')}
    <button class="acc-add" data-a="addAccount">＋<br>Add</button></div>`;

  const left = plan.budgetRemaining;
  h += `<div class="grid2">
    ${stat('Monthly Income', s.income, '↙', '#16A34A', D.monthTitle(now))}
    ${stat('Monthly Expenses', s.expense, '↗', '#EF4444', `${s.income > 0 ? Math.round((s.expense / s.income) * 100) : 0}% of income`)}
    ${left !== null ? stat('Budget Remaining', left, '◔', left >= 0 ? '#0EA5E9' : '#EF4444', `of ${M.whole(plan.monthlyBudget)} budget`) : stat('Left This Month', s.net, '◔', s.net >= 0 ? '#0EA5E9' : '#EF4444', 'Income − expenses')}
    ${stat('Total Savings', savings, '🌿', '#14B8A6', `This month: ${M.whole(s.net)}`)}</div>`;

  h += `<button class="hero budget" style="text-align:left;width:100%" data-a="openPlanner">
    <div class="row between"><span class="label">🛡️ Safe to spend today</span><span>›</span></div>
    <div class="row" style="align-items:baseline;gap:8px;margin:8px 0 12px"><span class="num" style="font-size:34px;font-weight:800">${M.whole(Math.max(0, plan.remainingToday))}</span><span class="small" style="opacity:.85">of ${M.whole(plan.safeDaily)}/day</span></div>
    ${reserveBar(plan, true)}<div class="small" style="opacity:.85;margin-top:8px">${M.whole(plan.spendable)} free till month end • ${plan.daysLeft} days left</div></button>`;

  if (up.length) h += sectionH('Upcoming Payments', 'All', 'goEmi') + `<div class="card tight list">${up.slice(0, 4).map((o) => occRow(o)).join('')}</div>`;

  const recent = sortedTxns().slice(0, 6);
  h += sectionH('Recent Transactions', recent.length ? 'See All' : '', 'goTxns');
  h += recent.length ? `<div class="card tight list">${recent.map((t) => txnRow(t, true)).join('')}</div>` : empty('🧾', 'No transactions yet', 'Tap + to record your first expense or income.');
  h += installHint;
  return `<div class="stack">${h}</div>`;
}

function stat(title, value, ic, color, cap) {
  return `<div class="card stat"><div class="ic" style="background:${color}22;color:${color}">${ic}</div><div class="t">${esc(title)}</div><div class="v num">${M.whole(value)}</div><div class="c ellipsis">${esc(cap)}</div></div>`;
}

// ---------------------------------------------------------------- TRANSACTIONS
function filteredTxns() {
  const q = ui.q.trim().toLowerCase();
  return sortedTxns().filter((t) => {
    if (ui.txnMonth && !D.inRange(t.date, D.month(new Date(ui.txnMonth)))) return false;
    if (ui.txnKind && t.kind !== ui.txnKind) return false;
    if (ui.txnAcc && t.accountId !== ui.txnAcc && t.toAccountId !== ui.txnAcc) return false;
    if (ui.txnCat && t.categoryId !== ui.txnCat) return false;
    if (q) {
      const c = catOf(t.categoryId), a = accOf(t.accountId), to = accOf(t.toAccountId);
      const hay = [t.title, t.notes, c && c.name, a && a.name, to && to.name, M.toPlain(t.amount)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function txnListHtml() {
  const items = filteredTxns();
  const inc = MK.sum(items.filter((t) => t.kind === 'income'), (t) => t.amount);
  const exp = MK.sum(items.filter((t) => t.kind === 'expense'), (t) => t.amount);
  let h = `<div class="row" style="gap:10px">${[['Income', inc, 'green'], ['Expense', exp, 'red'], ['Net', inc - exp, inc >= exp ? 'blue' : 'red']].map(([t, v, c]) => `<div class="card grow" style="padding:12px"><div class="small muted">${t}</div><div class="num bold ${c}">${M.compact(v)}</div></div>`).join('')}</div>`;
  if (!items.length) return h + empty(ui.q ? '🔍' : '🗂️', ui.q ? 'No results' : 'No transactions', ui.q ? 'Try another search or filter.' : 'Nothing recorded for this period yet.');
  const groups = new Map();
  items.forEach((t) => { const k = +D.startOfDay(t.date); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); });
  for (const [day, list] of groups) {
    const spent = MK.sum(list.filter((t) => t.kind === 'expense'), (t) => t.amount);
    h += `<div class="day-h"><span>${D.relativeDay(new Date(day))}</span><span>${spent ? '−' + M.whole(spent) : ''}</span></div><div class="card tight list">${list.map((t) => txnRow(t)).join('')}</div>`;
  }
  return h;
}

function vTxns() {
  const m = ui.txnMonth ? new Date(ui.txnMonth) : null;
  const atCurrent = m && +m >= +D.startOfMonth(new Date());
  const opt = (v, label, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${esc(label)}</option>`;
  return `<div class="page-title">Transactions<button class="icon-btn" data-a="quickAdd">${ICON.plus}</button></div>
  <div class="stack">
    <div class="card row between" style="padding:10px 14px">
      <button class="icon-btn" style="box-shadow:none;width:34px;height:34px" data-a="txnMonth" data-d="-1" ${m ? '' : 'disabled'}>${ICON.left}</button>
      <button class="bold accent" data-a="txnAllTime">${m ? D.monthTitle(m) : 'All Time'}</button>
      <button class="icon-btn" style="box-shadow:none;width:34px;height:34px;${atCurrent || !m ? 'opacity:.3' : ''}" data-a="txnMonth" data-d="1" ${atCurrent || !m ? 'disabled' : ''}>${ICON.right}</button>
    </div>
    <input class="search" type="search" placeholder="Search description, category, amount" value="${esc(ui.q)}" data-i="txnSearch">
    <div class="selects">
      <select data-c="txnFilter" data-k="txnKind">${opt('', 'All types', ui.txnKind)}${Object.keys(KIND).map((k) => opt(k, KIND[k], ui.txnKind)).join('')}</select>
      <select data-c="txnFilter" data-k="txnAcc">${opt('', 'All accounts', ui.txnAcc)}${db().accounts.map((a) => opt(a.id, a.name, ui.txnAcc)).join('')}</select>
      <select data-c="txnFilter" data-k="txnCat">${opt('', 'All categories', ui.txnCat)}${db().categories.map((c) => opt(c.id, c.name, ui.txnCat)).join('')}</select>
    </div>
    <div id="txnList" class="stack">${txnListHtml()}</div>
  </div>`;
}

// ---------------------------------------------------------------- ANALYTICS
const PERIODS = { thisMonth: 'This Month', lastMonth: 'Last Month', m3: '3 Months', m6: '6 Months', year: 'This Year', custom: 'Custom' };
const CHARTS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', cats: 'Categories', ie: 'Income vs Expense', savings: 'Savings', emi: 'EMI' };

function periodRange(now = new Date()) {
  const m = D.month(now);
  switch (ui.period) {
    case 'lastMonth': return D.month(D.addMonths(now, -1));
    case 'm3': return { start: D.addMonths(m.start, -2), end: m.end };
    case 'm6': return { start: D.addMonths(m.start, -5), end: m.end };
    case 'year': return D.year(now);
    case 'custom': {
      const a = D.startOfDay(ui.cs), b = D.startOfDay(ui.ce);
      return { start: a < b ? a : b, end: D.addDays(a < b ? b : a, 1) };
    }
    default: return m;
  }
}
function prevRange(r) {
  switch (ui.period) {
    case 'thisMonth': case 'lastMonth': return D.month(D.addMonths(r.start, -1));
    case 'm3': return { start: D.addMonths(r.start, -3), end: r.start };
    case 'm6': return { start: D.addMonths(r.start, -6), end: r.start };
    case 'year': return D.year(D.addMonths(r.start, -12));
    default: return { start: new Date(+r.start - (r.end - r.start)), end: r.start };
  }
}
const toDateInput = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const toDTInput = (d) => { const x = new Date(d); return `${toDateInput(x)}T${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
const fromDateInput = (s, h = 12) => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : h, m[5] ? +m[5] : 0) : null; };

function vAnalytics() {
  const now = new Date();
  const range = periodRange(now), prev = prevRange(range);
  const base = ui.catFilter.size ? db().transactions.filter((t) => ui.catFilter.has(t.categoryId)) : db().transactions;
  const inP = base.filter((t) => D.inRange(t.date, range));
  const s = F.summary(inP, range), ps = F.summary(base, prev);
  const slices = MK.an.breakdown(inP);
  const daily = MK.an.daily(inP, range);
  const months = MK.an.monthlyCovering(base, range);
  const nextM = D.month(D.addMonths(now, 1));
  const nextFixed = R.predicted(nextM);
  const total = F.totalBalance(+now);
  const ins = MK.an.insights({ summary: s, previous: ps, slices, daily, range, nextFixed, total, now });

  let h = `<div class="page-title">Analytics<button class="icon-btn" data-a="openPlanner">${ICON.shield}</button></div><div class="stack">`;
  h += `<div class="chips">${Object.keys(PERIODS).map((k) => `<button class="chip ${ui.period === k ? 'on' : ''}" data-a="period" data-k="${k}">${PERIODS[k]}</button>`).join('')}</div>`;
  if (ui.period === 'custom') h += `<div class="card row between" style="padding:10px 14px"><input type="date" value="${toDateInput(ui.cs)}" data-c="customDate" data-k="cs" style="border:0;background:none"> → <input type="date" value="${toDateInput(ui.ce)}" data-c="customDate" data-k="ce" style="border:0;background:none"></div>`;
  h += `<div class="row between small" style="margin:-8px 4px 0"><span class="muted">${D.dayMonthYear(range.start)} – ${D.dayMonthYear(new Date(+range.end - 1))}</span><button class="accent bold" data-a="catFilter">${ui.catFilter.size ? `${ui.catFilter.size} categories ●` : 'All categories ▾'}</button></div>`;

  if (!db().transactions.length) return h + empty('📊', 'Nothing to analyse yet', 'Add a few expenses and income entries – MyKhata will show where your money goes.') + '</div>';

  // Money flow: Opening + Income − Expenses = Remaining
  const opening = F.totalBalance(+range.start - 1);
  const remaining = opening + s.income - s.expense;
  const flow = (l, v, cls = '', b = false) => `<div class="row between" style="${b ? 'font-weight:700' : ''}"><span>${l}</span><span class="num ${cls}">${v}</span></div>`;
  h += `<div class="card stack" style="gap:10px"><div class="bold" style="font-size:17px">Money Flow</div>
    ${ui.catFilter.size ? '' : flow('Opening balance', M.inr(opening), '', true)}
    ${flow('+ Income', M.inr(s.income), 'green')}<hr style="border:0;border-top:1px solid var(--line);margin:0">
    ${slices.slice(0, 8).map((x) => `<div class="row between small"><span><span style="color:#${x.colorHex}">●</span> ${esc(x.name)}</span><span class="num">− ${M.inr(x.amount)}</span></div>`).join('')}
    ${slices.length > 8 ? flow('Other categories', '− ' + M.inr(MK.sum(slices.slice(8), (x) => x.amount)), 'muted') : ''}
    ${flow('− Total expenses', M.inr(s.expense), 'red', true)}<hr style="border:0;border-top:1px solid var(--line);margin:0">
    ${ui.catFilter.size ? '' : `<div class="row between"><b>${+range.end > +now ? 'Remaining balance' : 'Closing balance'}</b><b class="num ${remaining >= 0 ? 'accent' : 'red'}" style="font-size:20px">${M.inr(remaining)}</b></div>`}
    ${flow('Saved in this period', M.inr(s.net), s.net >= 0 ? 'green' : 'red')}
    ${s.transfers ? `<div class="tiny muted">${M.inr(s.transfers)} moved between your accounts is not counted as income or expense.</div>` : ''}</div>`;

  // Chart card
  let chart = '';
  if (ui.chart === 'daily') chart = barChart(daily, '#5B4FE0', 'day');
  else if (ui.chart === 'weekly') chart = barChart(MK.an.weekly(inP, range), '#0EA5E9', 'week');
  else if (ui.chart === 'monthly') chart = barChart(months.map((m) => ({ date: m.month, value: m.expense })), '#8B5CF6', 'month');
  else if (ui.chart === 'cats') chart = donutChart(slices);
  else if (ui.chart === 'ie') chart = ieChart(months);
  else if (ui.chart === 'savings') chart = lineChart(MK.an.cumulative(months));
  else chart = emiChart(db().recurring.filter((r) => r.type === 'emi' && r.totalInstallments));
  h += `<div class="card"><div class="chips in" style="margin-bottom:12px">${Object.keys(CHARTS).map((k) => `<button class="chip ${ui.chart === k ? 'on' : ''}" data-a="chartKind" data-k="${k}">${CHARTS[k]}</button>`).join('')}</div>${chart}</div>`;

  // Insights
  const insIcon = { calendar: '📅', flame: '🔥', down: '📉', up: '📈', leaf: '🌿', warn: '⚠️', clock: '⏰', wallet: '👛' };
  h += sectionH('Smart Insights') + ins.map((i) => `<div class="card row" style="padding:12px"><span class="badge-ic" style="background:${hexA(i.color, '26')}">${insIcon[i.icon] || MK.emoji(i.icon)}</span><div class="grow"><div class="bold small" style="font-size:15px">${esc(i.title)}</div><div class="tiny muted" style="font-size:12.5px">${esc(i.detail)}</div></div></div>`).join('');

  // Breakdown
  const oneMonth = ui.period === 'thisMonth' || ui.period === 'lastMonth';
  h += sectionH('Where Your Money Goes');
  h += slices.length ? `<div class="card stack" style="gap:14px">${slices.map((x) => `<div><div class="row">${badge(x.icon, x.colorHex, 'sm')}<div class="grow"><div class="bold small" style="font-size:15px">${esc(x.name)}</div><div class="tiny muted">${x.count} transactions</div></div><div style="text-align:right"><div class="bold num">${M.inr(x.amount)}</div><div class="tiny muted">${pct(x.share)}</div></div></div><div style="margin-top:6px">${bar(x.share, '#' + x.colorHex, 6)}</div>
    ${x.limit && oneMonth ? `<div class="row between tiny bold" style="margin-top:4px"><span class="muted">Monthly limit ${M.whole(x.limit)}</span><span class="${x.amount > x.limit ? 'red' : 'green'}">${x.amount > x.limit ? 'Over by ' + M.whole(x.amount - x.limit) : M.whole(x.limit - x.amount) + ' left'}</span></div>` : ''}</div>`).join('')}</div>` : `<div class="card muted">No expenses in this period.</div>`;

  // Month by month
  const mm = MK.an.monthly(base, 6, now).reverse();
  h += sectionH('Month by Month') + `<div class="card tight list">${mm.map((p, i) => {
    const prevP = mm[i + 1]; const ch = prevP ? MK.an.pct(prevP.expense, p.expense) : null;
    return `<div class="item"><div class="grow"><div class="title">${D.monthTitle(p.month)}</div><div class="sub">In ${M.compact(p.income)} • Saved ${M.compact(p.savings)}</div></div><div style="text-align:right"><div class="amt num">${M.whole(p.expense)}</div>${ch !== null ? `<div class="tiny bold ${ch > 0 ? 'red' : 'green'}">${ch > 0 ? '▲' : '▼'} ${pct(Math.abs(ch))}</div>` : ''}</div></div>`;
  }).join('')}</div>`;

  // Prediction
  const nextItems = R.upcoming(new Date(+nextM.end - 1)).filter((o) => +o.due >= +nextM.start);
  h += sectionH(`Predicted for ${D.monthTitle(nextM.start)}`) + `<div class="card stack" style="gap:8px"><div class="row between"><span>Fixed payments</span><b class="num">${M.inr(nextFixed)}</b></div>
    ${nextItems.length ? nextItems.map((o) => `<div class="row between small"><span>${MK.emoji(MK.REC_TYPES[o.r.type].icon)} ${esc(o.r.name)} <span class="muted">${D.dayMonth(o.due)}</span></span><span class="num bold">${M.whole(R.amount(o))}</span></div>`).join('') : '<div class="small muted">Add EMIs, rent and bills in the EMI tab to predict next month.</div>'}</div>`;
  return h + '</div>';
}

// ---------------------------------------------------------------- charts (SVG)
function niceMax(v) {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
function axisY(max, W, H, pt, pb, pr) {
  let g = '';
  for (let i = 0; i <= 2; i++) {
    const v = (max * i) / 2, y = H - pb - ((H - pt - pb) * i) / 2;
    g += `<line class="grid" x1="0" x2="${W - pr}" y1="${y}" y2="${y}"/><text x="${W - pr + 4}" y="${y + 3}">${M.compact(v)}</text>`;
  }
  return g;
}
function barChart(points, color, unit) {
  if (!points.length || points.every((p) => p.value === 0)) return empty('📉', 'No spending', 'Nothing spent in this range.');
  const W = 340, H = 200, pt = 10, pb = 22, pr = 44;
  const max = niceMax(Math.max(...points.map((p) => p.value)));
  const n = points.length, bw = (W - pr) / n;
  const label = (d) => (unit === 'month' ? D.fmt(d, { month: 'short', year: 'numeric' }) : unit === 'week' ? 'Week of ' + D.dayMonth(d) : D.fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }));
  const tick = (d) => (unit === 'month' ? D.shortMonth(d) : D.dayMonth(d));
  const every = Math.max(1, Math.ceil(n / 5));
  let g = axisY(max, W, H, pt, pb, pr);
  points.forEach((p, i) => {
    const h = ((H - pt - pb) * p.value) / max;
    const x = i * bw + bw * 0.15;
    g += `<rect class="b" data-a="chartSel" data-cap="${esc(label(p.date) + ': ' + M.inr(p.value))}" x="${x}" y="${H - pb - h}" width="${Math.max(1.5, bw * 0.7)}" height="${Math.max(0, h)}" rx="${Math.min(4, bw * 0.3)}" fill="${color}"/>`;
    if (i % every === 0) g += `<text x="${x}" y="${H - 6}">${esc(tick(p.date))}</text>`;
  });
  const total = MK.sum(points, (p) => p.value);
  return `<div class="chart-cap" id="chartCap">Total ${M.inr(total)} • avg ${M.whole(Math.round(total / n))} — tap a bar</div><svg class="chart" viewBox="0 0 ${W} ${H}">${g}</svg>`;
}
function arc(cx, cy, r1, r2, a0, a1) {
  if (a1 - a0 >= Math.PI * 2) a1 = a0 + Math.PI * 2 - 0.0001;
  const L = a1 - a0 > Math.PI ? 1 : 0, P = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  return `M${P(r2, a0)}A${r2} ${r2} 0 ${L} 1 ${P(r2, a1)}L${P(r1, a1)}A${r1} ${r1} 0 ${L} 0 ${P(r1, a0)}Z`;
}
function donutChart(slices) {
  if (!slices.length) return empty('🥧', 'No expenses', 'Nothing to break down yet.');
  const total = MK.sum(slices, (s) => s.amount);
  let a = -Math.PI / 2, g = '';
  slices.forEach((s) => {
    const a1 = a + (s.amount / total) * Math.PI * 2;
    g += `<path data-a="donutSel" data-name="${esc(s.name)}" data-amt="${esc(M.compact(s.amount))}" data-pct="${pct(s.share)}" d="${arc(100, 100, 58, 92, a + 0.015, a1 - 0.015)}" fill="#${s.colorHex}"/>`;
    a = a1;
  });
  return `<div class="donut-wrap"><svg viewBox="0 0 200 200">${g}<text id="dn1" x="100" y="92" text-anchor="middle" style="fill:var(--muted);font-size:13px;font-weight:600">Total</text><text id="dn2" x="100" y="114" text-anchor="middle" style="fill:var(--text);font-size:19px;font-weight:800">${M.compact(total)}</text><text id="dn3" x="100" y="132" text-anchor="middle" style="fill:var(--muted);font-size:11px"></text></svg>
    <div class="lg">${slices.slice(0, 8).map((s) => `<div><i style="background:#${s.colorHex}"></i><span class="grow ellipsis">${esc(s.name)}</span><b class="num">${pct(s.share)}</b></div>`).join('')}</div></div>`;
}
function ieChart(months) {
  const W = 340, H = 200, pt = 10, pb = 22, pr = 44;
  const max = niceMax(Math.max(...months.flatMap((m) => [m.income, m.expense]), 1));
  const n = months.length, bw = (W - pr) / n;
  let g = axisY(max, W, H, pt, pb, pr);
  months.forEach((m, i) => {
    const x = i * bw + bw * 0.12, w = bw * 0.36;
    [[m.income, '#16A34A', 'Income'], [m.expense, '#EF4444', 'Expense']].forEach(([v, c, l], j) => {
      const h = ((H - pt - pb) * v) / max;
      g += `<rect class="b" data-a="chartSel" data-cap="${esc(`${D.fmt(m.month, { month: 'short', year: 'numeric' })} ${l}: ${M.inr(v)}`)}" x="${x + j * w}" y="${H - pb - h}" width="${w - 1}" height="${h}" rx="3" fill="${c}"/>`;
    });
    g += `<text x="${x}" y="${H - 6}">${D.shortMonth(m.month)}</text>`;
  });
  return `<div class="legend" style="margin:0 0 6px"><span style="--c:#16A34A">Income</span><span style="--c:#EF4444">Expense</span></div><div class="chart-cap" id="chartCap">Tap a bar for details</div><svg class="chart" viewBox="0 0 ${W} ${H}">${g}</svg>`;
}
function lineChart(points) {
  const W = 340, H = 200, pt = 14, pb = 22, pr = 44;
  const vals = points.map((p) => p.value);
  const lo = Math.min(0, ...vals), hi = niceMax(Math.max(...vals, 1));
  const n = points.length, step = n > 1 ? (W - pr - 16) / (n - 1) : 0;
  const y = (v) => H - pb - ((H - pt - pb) * (v - lo)) / (hi - lo || 1);
  const xy = points.map((p, i) => [8 + i * step, y(p.value)]);
  let g = axisY(hi, W, H, pt, pb, pr);
  g += `<path d="M${xy.map((p) => p.join(' ')).join('L')}L${xy[xy.length - 1][0]} ${H - pb}L${xy[0][0]} ${H - pb}Z" fill="#14B8A6" opacity=".18"/>`;
  g += `<path d="M${xy.map((p) => p.join(' ')).join('L')}" fill="none" stroke="#14B8A6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  xy.forEach(([x, yy], i) => {
    g += `<circle data-a="chartSel" data-cap="${esc(`${D.monthTitle(points[i].date)}: ${M.inr(points[i].value)} saved in total`)}" cx="${x}" cy="${yy}" r="5" fill="var(--card)" stroke="#14B8A6" stroke-width="2.5"/><text x="${x - 8}" y="${H - 6}">${D.shortMonth(points[i].date)}</text>`;
  });
  return `<div class="chart-cap" id="chartCap">Cumulative savings (income − expenses) — tap a point</div><svg class="chart" viewBox="0 0 ${W} ${H}">${g}</svg>`;
}
function emiChart(loans) {
  if (!loans.length) return empty('🏦', 'No EMIs', 'Add a loan in the EMI tab to see its progress.');
  return `<div class="chart-cap">Outstanding ${M.inr(R.outstandingLoans(loans))} • ${M.whole(R.monthlyCommitment(loans))}/month</div><div class="legend" style="margin:4px 0 12px"><span style="--c:#16A34A">Paid</span><span style="--c:#818CF8">Remaining</span></div>
    <div class="stack" style="gap:14px">${loans.map((r) => {
      const paid = R.paidCount(r), rem = R.remaining(r);
      return `<div><div class="row between small"><b>${esc(r.name)}</b><span class="muted">${paid}/${r.totalInstallments}</span></div><div class="stackbar" style="height:22px;margin-top:6px"><i style="flex:${paid || 0.001};background:#16A34A;color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center;font-style:normal">${paid || ''}</i><i style="flex:${rem || 0.001};background:#818CF8;color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center;font-style:normal">${rem || ''}</i></div></div>`;
    }).join('')}</div>`;
}

// ---------------------------------------------------------------- EMI
function vEmi() {
  const now = new Date(), month = D.month(now);
  const all = db().recurring;
  const items = all.filter((r) => ui.emiFilter === 'all' || (ui.emiFilter === 'emi' ? r.type === 'emi' : r.type !== 'emi'));
  const dueMonth = R.upcoming(new Date(+month.end - 1));
  const dueAmt = MK.sum(dueMonth, R.amount);
  const active = items.filter((r) => r.isActive && !R.isCompleted(r));
  const inactive = items.filter((r) => !r.isActive || R.isCompleted(r));
  const soon = R.upcoming(D.addDays(now, 7)).filter((o) => items.includes(o.r));
  let h = `<div class="page-title">EMI & Bills<button class="icon-btn" data-a="addRec">${ICON.plus}</button></div><div class="stack">
    <div class="hero emi"><div class="label">Monthly commitments</div><div class="big num">${M.inr(R.monthlyCommitment())}</div>
    <div class="row"><div class="pill"><div class="t">Still due this month</div><div class="v num">${M.whole(dueAmt)}</div><div class="t">${dueMonth.length === 1 ? '1 payment' : dueMonth.length + ' payments'}</div></div>
    <div class="pill"><div class="t">Loans outstanding</div><div class="v num">${M.whole(R.outstandingLoans())}</div><div class="t">EMI × remaining</div></div></div></div>
    <div class="seg">${[['all', 'All'], ['emi', 'EMI & Loans'], ['other', 'Bills']].map(([k, l]) => `<button class="${ui.emiFilter === k ? 'on' : ''}" data-a="emiFilter" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (soon.length) h += sectionH('Due Soon') + `<div class="card tight list">${soon.map((o) => occRow(o)).join('')}</div>`;
  if (!all.length) return h + empty('📅', 'No EMIs or recurring payments', 'Add loans, rent, subscriptions and bills. MyKhata reserves money for them and reminds you when they are due.', 'Add EMI / Recurring', 'addRec') + '</div>';
  h += sectionH('Active') + (active.length ? active.map((r) => recCard(r)).join('') : '<div class="muted small" style="margin-left:4px">Nothing active here.</div>');
  if (inactive.length) h += sectionH('Completed & Paused') + inactive.map((r) => `<div style="opacity:.65">${recCard(r)}</div>`).join('');
  return h + '</div>';
}

function recCard(r, clickable = true) {
  const t = MK.REC_TYPES[r.type], nx = R.next(r);
  let h = `<button class="card" style="text-align:left;width:100%" ${clickable ? `data-a="openRec" data-id="${r.id}"` : ''}><div class="row">${badge(t.icon, t.color)}<div class="grow"><div class="bold ellipsis">${esc(r.name)}</div><div class="small muted">${t.title}${r.isActive ? '' : ' • Paused'}${R.isCompleted(r) ? ' • Completed' : ''}</div></div><div style="text-align:right"><div class="bold num">${M.whole(r.amount)}</div><div class="tiny muted">per month</div></div></div>`;
  if (r.totalInstallments) h += `<div style="margin-top:12px">${bar(R.progress(r), '#' + t.color)}<div class="row between small muted" style="margin-top:6px"><span>${R.paidCount(r)} of ${r.totalInstallments} paid</span><span>${R.remaining(r)} left • ${M.compact(R.remainingAmount(r))}</span></div></div>`;
  if (nx && r.isActive) {
    const od = R.overdue(nx);
    h += `<div class="row between" style="margin-top:12px"><span class="small bold ${od ? 'red' : ''}">${od ? '⚠️' : '📅'} ${R.dueLabel(nx)} • ${D.dayMonthYear(nx.due)}</span><span class="mini-btn ${od ? 'red' : ''}" data-a="pay" data-id="${r.id}" data-n="${nx.n}">Pay Now</span></div>`;
  }
  return h + '</button>';
}

// ---------------------------------------------------------------- SETTINGS
function vSettings() {
  const s = db().settings;
  const link = (a, ic, t, extra = '') => `<button class="item" data-a="${a}"><span style="font-size:20px;width:28px;text-align:center">${ic}</span><span class="grow title">${t}</span>${extra}<span class="muted">›</span></button>`;
  return `<div class="page-title">Settings</div><div class="stack">
    <div class="card row"><span style="font-size:42px">💰</span><div class="grow"><input data-c="userName" value="${esc(s.userName)}" placeholder="Your name" style="border:0;background:none;font-weight:700;font-size:18px;outline:none;width:100%"><div class="small muted">${db().accounts.length} accounts • ${db().transactions.length} transactions</div></div></div>
    <div class="card tight list">
      ${link('pinSetup', '🔒', 'App Lock (PIN)', `<span class="small muted">${s.pinHash ? 'On' : 'Off'}</span>`)}
    </div>
    <div class="card tight list">
      ${link('openAccounts', '🏛️', 'Accounts')}${link('openCategories', '🗂️', 'Categories')}${link('openPlanner', '🛡️', 'Budget Planner')}${link('budgetSettings', '🎯', 'Budget & Savings Target')}
    </div>
    <div class="card"><div class="row between"><span class="title">🌓 Theme</span><div class="seg" style="width:210px">${[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button class="${s.theme === k ? 'on' : ''}" data-a="theme" data-k="${k}">${l}</button>`).join('')}</div></div></div>
    <div class="card tight list">
      ${link('exportJSON', '📤', 'Export Full Backup (JSON)')}${link('exportCSV', '📊', 'Export Transactions (CSV)')}${link('importFile', '📥', 'Import Backup (JSON / CSV)')}
    </div>
    <div class="hint">Save the JSON backup in Files or iCloud Drive. The backup format is the same as the MyKhata iPhone app, so you can move your data there later.</div>
    ${db().transactions.length ? '' : `<button class="btn ghost" data-a="loadDemo">Load Sample Data</button>`}
    <div class="card tight list">
      <div class="item">📴<span class="grow">Works fully offline</span></div>
      <div class="item">🙈<span class="grow">No login, no server, no tracking</span></div>
      <div class="item">📱<span class="grow">All data stays on this phone</span></div>
      <div class="item">ℹ️<span class="grow">Version</span><span class="muted">1.0 (web)</span></div>
    </div>
    <div class="hint">Important: data lives inside this web app. Deleting the home-screen icon or clearing Safari website data deletes it – export a backup regularly.</div>
    <button class="btn danger" data-a="eraseAll">Erase All Data</button>
  </div>`;
}

// ---------------------------------------------------------------- sheets
function openSheet(o) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  const s = { o, st: o.state || {}, wrap };
  s.close = () => { const i = sheets.indexOf(s); if (i >= 0) sheets.splice(i, 1); wrap.remove(); };
  s.refresh = () => {
    const body = $('.sheet-b', wrap), top = body ? body.scrollTop : 0;
    wrap.innerHTML = `<div class="sheet ${o.page ? 'page' : ''}"><div class="sheet-h"><button class="l" data-s="close">${o.page ? '‹ Back' : 'Cancel'}</button><div class="t">${esc(typeof o.title === 'function' ? o.title(s) : o.title)}</div>${o.right ? `<button class="r ${o.rightRed ? 'red' : ''}" data-s="right">${esc(o.right)}</button>` : '<span></span>'}</div>
      <div class="sheet-b">${o.body(s)}</div>${o.foot ? `<div class="sheet-f">${o.foot(s)}</div>` : ''}</div>`;
    $('.sheet-b', wrap).scrollTop = top;
    if (o.mounted) o.mounted(s);
  };
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap) return s.close();
    const el = e.target.closest('[data-s]');
    if (!el) return;
    e.stopPropagation();
    const k = el.dataset.s;
    if (k === 'close') return s.close();
    if (k === 'right') return o.onRight && o.onRight(s);
    if (k === 'set') { s.st[el.dataset.k] = el.dataset.v === '' ? null : el.dataset.v; return s.refresh(); }
    if (o.actions && o.actions[k]) o.actions[k](s, el.dataset, el);
  });
  const bind = (e) => {
    const el = e.target.closest('[data-f]');
    if (!el) return;
    s.st[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value;
    if (o.onInput) o.onInput(s, el.dataset.f, e.type);
  };
  wrap.addEventListener('input', bind);
  wrap.addEventListener('change', bind);
  document.body.appendChild(wrap);
  sheets.push(s);
  s.refresh();
  return s;
}
function refreshSheets() { sheets.forEach((s) => { if (s.o.live) s.refresh(); }); }
const field = (label, inner, cls = '') => `<div class="field ${cls}"><label>${label}</label>${inner}</div>`;
const amountInput = (key, val, color = '') => `<div class="amount-in"><span>₹</span><input inputmode="decimal" placeholder="0" data-f="${key}" value="${esc(val ?? '')}" style="${color ? 'color:' + color : ''}" autocomplete="off"></div>`;

// ---- transaction form
function txnForm(t, preset = {}) {
  const accs = activeAccounts();
  const lastAcc = localStorage.getItem('mykhata.lastAccount');
  const st = t ? {
    kind: t.kind, amount: M.toPlain(t.amount), categoryId: t.categoryId, accountId: t.accountId, toAccountId: t.toAccountId,
    method: t.paymentMethod, date: toDTInput(t.date), title: t.title, notes: t.notes,
  } : {
    kind: preset.kind || 'expense', amount: '', categoryId: null,
    accountId: preset.accountId || (accs.find((a) => a.id === lastAcc) || accs[0] || {}).id || null,
    toAccountId: null, method: 'upi', date: toDTInput(new Date()), title: '', notes: '',
  };
  if (!t && accOf(st.accountId) && accOf(st.accountId).type === 'cash') st.method = 'cash';
  const valid = (st) => {
    const a = M.parse(st.amount);
    if (!a || a <= 0) return 'Enter an amount';
    if (!st.accountId) return 'Choose an account';
    if (st.kind === 'transfer') { if (!st.toAccountId) return 'Choose where the money goes'; if (st.toAccountId === st.accountId) return 'Pick two different accounts'; }
    return null;
  };
  openSheet({
    title: (s) => `${t ? 'Edit' : 'New'} ${KIND[s.st.kind]}`, state: st, right: t ? 'Delete' : null, rightRed: true,
    onRight: (s) => { if (confirm('Delete this transaction? Balances and reports will be recalculated.')) { db().transactions = db().transactions.filter((x) => x.id !== t.id); s.close(); commit('Deleted'); } },
    body: (s) => {
      const st = s.st;
      const cats = db().categories.filter((c) => c.kind === (st.kind === 'income' ? 'income' : 'expense')).sort((a, b) => a.sortOrder - b.sortOrder);
      const chipsFor = (key, exclude) => `<div class="chips in">${db().accounts.filter((a) => (!a.isArchived || a.id === st[key]) && a.id !== exclude).map((a) => `<button class="chip ${st[key] === a.id ? 'on' : ''}" style="${st[key] === a.id ? 'background:#' + a.colorHex : ''}" data-s="set" data-k="${key}" data-v="${a.id}">${MK.emoji(MK.ACCOUNT_TYPES[a.type].icon)} ${esc(a.name)}</button>`).join('')}</div>`;
      let h = `<div class="seg">${Object.keys(KIND).map((k) => `<button class="${st.kind === k ? 'on' : ''}" data-s="kind" data-k="${k}">${KIND[k]}</button>`).join('')}</div>`;
      h += amountInput('amount', st.amount, st.kind === 'income' ? 'var(--income)' : st.kind === 'transfer' ? 'var(--transfer)' : '');
      if (!accs.length) h += empty('🏛️', 'No account yet', 'Add an account first so MyKhata knows where the money comes from.', 'Add Account', 'addAccount');
      h += '<div class="stack">';
      if (st.kind !== 'transfer') h += `<div class="card"><div class="fhead">Category</div><div class="cat-grid">${cats.map((c) => `<button class="${st.categoryId === c.id ? 'on' : ''}" style="--c:#${c.colorHex}" data-s="set" data-k="categoryId" data-v="${c.id}">${badge(c.icon, c.colorHex)}<span class="ellipsis" style="max-width:72px">${esc(c.name)}</span></button>`).join('')}</div></div>`;
      h += `<div class="card"><div class="fhead">${st.kind === 'transfer' ? 'From' : st.kind === 'income' ? 'Received in' : 'Paid from'}</div>${chipsFor('accountId')}`;
      if (st.kind === 'transfer') h += `<div class="fhead" style="margin-top:14px">To</div>${chipsFor('toAccountId', st.accountId)}<div class="hint">Transfers move money between your accounts. They are never counted as income or expense.</div>`;
      h += '</div>';
      if (st.kind === 'expense') h += `<div class="card"><div class="fhead">Payment method</div><div class="chips in">${Object.keys(MK.METHODS).map((k) => `<button class="chip ${st.method === k ? 'on' : ''}" data-s="set" data-k="method" data-v="${k}">${MK.METHODS[k]}</button>`).join('')}</div></div>`;
      h += `<div class="card" style="padding:4px 16px">${field('Date & time', `<input type="datetime-local" data-f="date" value="${esc(st.date)}">`)}
        ${field('', `<input data-f="title" placeholder="${st.kind === 'income' ? 'Description (e.g. December salary)' : 'Description (e.g. Lunch with team)'}" value="${esc(st.title)}">`, 'col')}
        ${field('', `<textarea data-f="notes" rows="2" placeholder="Notes">${esc(st.notes)}</textarea>`, 'col')}</div>`;
      if (t && t.recurringId) { const r = recOf(t.recurringId); h += `<div class="hint">🔁 Linked to ${esc(r ? r.name : 'a recurring payment')} installment ${t.installmentNumber || ''}</div>`; }
      return h + '</div>';
    },
    foot: (s) => { const v = valid(s.st); return `<button class="btn" data-s="save" ${v ? 'disabled' : ''} style="${!v && s.st.kind !== 'expense' ? 'background:' + (s.st.kind === 'income' ? 'var(--income)' : 'var(--transfer)') : ''}">${t ? 'Save Changes' : 'Save ' + KIND[s.st.kind]}</button>${v ? `<div class="tiny muted" style="text-align:center;margin-top:6px">${v}</div>` : ''}`; },
    onInput: (s, f) => { if (f === 'amount') { const foot = $('.sheet-f', s.wrap); foot.innerHTML = s.o.foot(s); } },
    mounted: (s) => { if (!t && !s.focused) { s.focused = true; setTimeout(() => { const i = $('[data-f="amount"]', s.wrap); if (i) i.focus(); }, 300); } },
    actions: {
      kind: (s, d) => {
        s.st.kind = d.k;
        const c = catOf(s.st.categoryId);
        if (c && c.kind !== (d.k === 'income' ? 'income' : 'expense')) s.st.categoryId = null;
        if (d.k !== 'transfer') s.st.toAccountId = null;
        s.refresh();
      },
      save: (s) => {
        const st = s.st;
        if (valid(st)) return;
        const amount = M.parse(st.amount);
        const cats = db().categories.filter((c) => c.kind === (st.kind === 'income' ? 'income' : 'expense'));
        const categoryId = st.kind === 'transfer' ? null : st.categoryId || (cats.find((c) => c.name === (st.kind === 'income' ? 'Other Income' : 'Others')) || cats[cats.length - 1] || {}).id || null;
        const method = st.kind === 'expense' ? st.method : accOf(st.accountId).type === 'cash' ? 'cash' : 'netBanking';
        const date = (fromDateInput(st.date) || new Date()).toISOString();
        const fields = { amount, kind: st.kind, date, title: (st.title || '').trim(), notes: (st.notes || '').trim(), paymentMethod: method, accountId: st.accountId, toAccountId: st.kind === 'transfer' ? st.toAccountId : null, categoryId };
        if (t) {
          Object.assign(t, fields);
          if (st.kind !== 'expense') { t.recurringId = null; t.installmentNumber = null; }
        } else {
          db().transactions.push(Object.assign({ id: MK.uid(), installmentNumber: null, recurringId: null, createdAt: new Date().toISOString() }, fields));
        }
        localStorage.setItem('mykhata.lastAccount', st.accountId);
        s.close();
        commit(t ? 'Saved' : `${KIND[st.kind]} added`);
      },
    },
  });
}

// ---- account form
function accountForm(a) {
  openSheet({
    title: a ? 'Edit Account' : 'New Account', right: 'Save',
    state: a ? { name: a.name, type: a.type, bal: M.toPlain(a.openingBalance), date: toDTInput(a.openingDate), color: a.colorHex, inc: a.includeInTotal }
      : { name: '', type: 'bank', bal: '', date: toDTInput(new Date()), color: MK.ACCOUNT_TYPES.bank.color, inc: true },
    body: (s) => {
      const st = s.st;
      return `<div class="muted small" style="text-align:center;margin-top:8px">${a ? 'Opening balance' : 'Current balance'}</div>${amountInput('bal', st.bal)}
      <div class="card" style="padding:4px 16px">${field('Balance as on', `<input type="datetime-local" data-f="date" value="${esc(st.date)}">`)}</div>
      <div class="hint">Example: on 7 December you have ₹80,000 in the bank. Enter 80000 and that date – every later transaction is calculated from it.</div>
      <div class="card" style="padding:4px 16px;margin-top:16px">${field('Name', `<input data-f="name" placeholder="e.g. Savings Bank" value="${esc(st.name)}">`)}
        ${field('Type', `<select data-f="type">${Object.keys(MK.ACCOUNT_TYPES).map((k) => `<option value="${k}" ${st.type === k ? 'selected' : ''}>${MK.ACCOUNT_TYPES[k].title}</option>`).join('')}</select>`)}
        ${field('Include in total balance', `<input type="checkbox" data-f="inc" ${st.inc ? 'checked' : ''} style="flex:0;width:22px;height:22px">`)}</div>
      <div class="card" style="margin-top:16px"><div class="fhead">Colour</div><div class="swatches">${MK.PALETTE.map((c) => `<button class="${st.color === c ? 'on' : ''}" style="background:#${c}" data-s="set" data-k="color" data-v="${c}"></button>`).join('')}</div></div>`;
    },
    onInput: (s, f) => { if (f === 'type') { s.st.color = MK.ACCOUNT_TYPES[s.st.type].color; s.refresh(); } },
    onRight: (s) => {
      const st = s.st, name = (st.name || '').trim();
      const bal = st.bal === '' ? 0 : M.parse(st.bal);
      if (!name) return toast('Enter an account name');
      if (bal === null) return toast('Enter a valid balance');
      const fields = { name, type: st.type, openingBalance: bal, openingDate: (fromDateInput(st.date) || new Date()).toISOString(), colorHex: st.color, includeInTotal: !!st.inc };
      if (a) Object.assign(a, fields);
      else db().accounts.push(Object.assign({ id: MK.uid(), isArchived: false, sortOrder: db().accounts.length, createdAt: new Date().toISOString() }, fields));
      s.close(); commit(a ? 'Account saved' : 'Account added');
    },
  });
}

function setBalanceForm(a) {
  openSheet({
    title: 'Set Balance', right: 'Save', state: { bal: M.toPlain(F.balance(a)), date: toDTInput(new Date()) },
    body: (s) => {
      const d = fromDateInput(s.st.date) || new Date();
      return `<div class="muted small" style="text-align:center;margin-top:8px">Actual balance</div>${amountInput('bal', s.st.bal)}
      <div class="card" style="padding:4px 16px">${field('On', `<input type="datetime-local" data-f="date" value="${esc(s.st.date)}">`)}</div>
      <div class="hint">MyKhata calculated ${M.inr(F.balance(a, +d))} for this moment. Saving makes your amount the new opening balance; transactions after it keep adjusting the balance.</div>`;
    },
    onInput: (s, f) => { if (f === 'date') s.refresh(); },
    onRight: (s) => {
      const v = M.parse(s.st.bal);
      if (v === null) return toast('Enter a valid amount');
      a.openingBalance = v; a.openingDate = (fromDateInput(s.st.date) || new Date()).toISOString();
      s.close(); commit('Balance updated');
    },
  });
}

function accountsPage() {
  openSheet({
    title: 'Accounts', page: true, live: true,
    body: () => {
      const accs = db().accounts.slice().sort((a, b) => a.sortOrder - b.sortOrder);
      const row = (a) => `<button class="item" data-a="openAccount" data-id="${a.id}">${badge(MK.ACCOUNT_TYPES[a.type].icon, a.colorHex)}<div class="grow"><div class="title">${esc(a.name)}</div><div class="sub">${MK.ACCOUNT_TYPES[a.type].title}${a.includeInTotal ? '' : ' • Not in total'}${a.isArchived ? ' • Archived' : ''}</div></div><div class="amt num ${F.balance(a) < 0 ? 'red' : ''}">${M.inr(F.balance(a))}</div></button>`;
      return `<div class="stack"><div class="card"><div class="small muted">Total Balance</div><div class="num" style="font-size:32px;font-weight:800">${M.inr(F.totalBalance())}</div><div class="tiny muted">Opening balance + income − expenses. Transfers only move money between accounts.</div></div>
        ${accs.length ? `<div class="card tight list">${accs.map(row).join('')}</div>` : empty('🏛️', 'No accounts yet', 'Add your bank, cash or UPI account.')}
        <div class="row"><button class="btn" data-a="addAccount">Add Account</button>${activeAccounts().length > 1 ? `<button class="btn ghost" data-a="transfer">Transfer</button>` : ''}</div></div>`;
    },
  });
}

function accountPage(id) {
  openSheet({
    title: () => (accOf(id) || {}).name || 'Account', page: true, live: true,
    body: (s) => {
      const a = accOf(id);
      if (!a) { setTimeout(() => s.close()); return ''; }
      const txns = F.txnsFor(a).sort((x, y) => D.ms(y.date) - D.ms(x.date));
      const month = D.month(new Date());
      const inM = txns.filter((t) => D.inRange(t.date, month));
      const inn = MK.sum(inM, (t) => Math.max(0, F.effect(t, a.id))), out = MK.sum(inM, (t) => Math.max(0, -F.effect(t, a.id)));
      return `<div class="stack"><div class="hero" style="background:linear-gradient(135deg,#${a.colorHex},#${a.colorHex}b3);box-shadow:none">
        <div class="row between"><span style="font-size:28px">${MK.emoji(MK.ACCOUNT_TYPES[a.type].icon)}</span><span class="badge">${MK.ACCOUNT_TYPES[a.type].title}</span></div>
        <div class="label" style="margin-top:10px">Current balance</div><div class="big num" style="margin:4px 0 10px">${M.inr(F.balance(a))}</div>
        <div class="row between small bold"><span>↙ In ${M.compact(inn)}</span><span>↗ Out ${M.compact(out)}</span></div></div>
        <div class="card tight list">
          <button class="item" data-a="setBalance" data-id="${a.id}">📝<span class="grow title">Set Balance on a Date</span></button>
          <button class="item" data-a="addTxnFor" data-id="${a.id}" data-k="expense">↗️<span class="grow title">Add Expense</span></button>
          <button class="item" data-a="addTxnFor" data-id="${a.id}" data-k="income">↙️<span class="grow title">Add Income</span></button>
          <button class="item" data-a="addTxnFor" data-id="${a.id}" data-k="transfer">🔁<span class="grow title">Transfer Money</span></button>
          <button class="item" data-a="editAccount" data-id="${a.id}">✏️<span class="grow title">Edit Account</span></button></div>
        <div class="hint">Opening balance ${M.inr(a.openingBalance)} on ${D.dayMonthYear(a.openingDate)}, ${D.time(a.openingDate)}. Only transactions after this moment change the balance.</div>
        ${sectionH('Transactions')}
        ${txns.length ? `<div class="card tight list">${txns.slice(0, 200).map((t) => `<div style="${D.ms(t.date) < D.ms(a.openingDate) ? 'opacity:.5' : ''}">${txnRow(t, true)}</div>`).join('')}</div>` : '<div class="muted small">No transactions in this account yet.</div>'}
        <button class="btn ghost" data-a="archiveAccount" data-id="${a.id}">${a.isArchived ? 'Unarchive Account' : 'Archive Account'}</button>
        <button class="btn danger" data-a="deleteAccount" data-id="${a.id}">Delete Account</button>
        <div class="hint">Archived accounts are hidden and excluded from the total, but their history is kept.</div></div>`;
    },
  });
}

// ---- recurring
function recForm(r) {
  const st = r ? {
    type: r.type, name: r.name, amount: M.toPlain(r.amount), loan: r.loanAmount ? M.toPlain(r.loanAmount) : '', rate: r.interestRate || '',
    total: r.totalInstallments ? String(r.totalInstallments) : '', paid: String(r.prePaidInstallments), start: toDateInput(r.startDate), dueDay: String(r.dueDay),
    accountId: r.accountId, categoryId: r.categoryId || '', remind: String(r.reminderDaysBefore), notes: r.notes, active: r.isActive,
  } : { type: 'emi', name: '', amount: '', loan: '', rate: '', total: '', paid: '0', start: toDateInput(new Date()), dueDay: String(new Date().getDate()), accountId: (activeAccounts()[0] || {}).id || '', categoryId: '', remind: '1', notes: '', active: true };
  const valid = (st) => {
    const amt = M.parse(st.amount);
    if (!st.name.trim() || !amt || amt <= 0) return false;
    if (st.type === 'emi') { const t = parseInt(st.total, 10), p = parseInt(st.paid || '0', 10); if (!(t > 0) || !(p >= 0) || p > t) return false; }
    return true;
  };
  openSheet({
    title: r ? 'Edit' : 'New EMI / Recurring', right: 'Save', state: st,
    body: (s) => {
      const st = s.st, emi = st.type === 'emi';
      const loanP = M.parse(st.loan), total = parseInt(st.total, 10), amt = M.parse(st.amount);
      const suggested = emi && loanP && total > 0 ? R.emi(loanP, parseFloat(st.rate) || 0, total) : null;
      let summary = 'Enter total installments and how many you already paid before using MyKhata.';
      if (emi && total > 0 && amt) {
        const rem = Math.max(0, total - (parseInt(st.paid, 10) || 0));
        const end = R.dueDate({ startDate: (fromDateInput(st.start) || new Date()).toISOString(), dueDay: parseInt(st.dueDay, 10) || 1 }, total);
        summary = `${rem} installments left • ${M.inr(rem * amt)} to pay • last EMI ${D.fmt(end, { month: 'short', year: 'numeric' })}.`;
        if (loanP && total * amt - loanP > 0) summary += ` Total interest ≈ ${M.whole(total * amt - loanP)}.`;
      }
      return `<div class="chips in" style="margin:6px 0 12px">${Object.keys(MK.REC_TYPES).map((k) => `<button class="chip ${st.type === k ? 'on' : ''}" data-s="set" data-k="type" data-v="${k}">${MK.emoji(MK.REC_TYPES[k].icon)} ${MK.REC_TYPES[k].title}</button>`).join('')}</div>
      <div class="card" style="padding:4px 16px">${field('Name', `<input data-f="name" placeholder="${emi ? 'e.g. Car Loan' : 'e.g. House Rent'}" value="${esc(st.name)}">`)}</div>
      <div class="muted small" style="text-align:center;margin-top:12px">${emi ? 'Monthly EMI' : 'Monthly amount'}</div>${amountInput('amount', st.amount)}
      ${emi ? `<div class="card" style="padding:4px 16px">${field('Total loan amount', `<input inputmode="decimal" data-f="loan" placeholder="Optional" value="${esc(st.loan)}">`)}
        ${field('Interest rate % p.a.', `<input inputmode="decimal" data-f="rate" placeholder="Optional" value="${esc(st.rate)}">`)}
        ${field('Total installments', `<input inputmode="numeric" data-f="total" placeholder="e.g. 36" value="${esc(st.total)}">`)}
        ${field('Already paid', `<input inputmode="numeric" data-f="paid" placeholder="0" value="${esc(st.paid)}">`)}</div>
        ${suggested && suggested !== amt ? `<button class="btn ghost" style="margin-top:10px;height:44px;font-size:15px" data-s="useEmi" data-v="${suggested}">Use calculated EMI ${M.whole(suggested)}</button>` : ''}
        <div class="hint">${esc(summary)}</div>` : ''}
      <div class="card" style="padding:4px 16px;margin-top:16px">${field(emi ? 'EMI start (first installment)' : 'Starts from', `<input type="date" data-f="start" value="${esc(st.start)}">`)}
        ${field('Due on day', `<select data-f="dueDay">${Array.from({ length: 31 }, (_, i) => `<option ${+st.dueDay === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>`)}
        ${field('Remind me', `<select data-f="remind">${[[0, 'On due date'], [1, '1 day before'], [2, '2 days before'], [3, '3 days before'], [5, '5 days before'], [7, '1 week before']].map(([v, l]) => `<option value="${v}" ${+st.remind === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}
        ${r ? field('Active', `<input type="checkbox" data-f="active" ${st.active ? 'checked' : ''} style="flex:0;width:22px;height:22px">`) : ''}</div>
      <div class="card" style="padding:4px 16px;margin-top:16px">${field('Pay from', `<select data-f="accountId"><option value="">Choose when paying</option>${activeAccounts().map((a) => `<option value="${a.id}" ${st.accountId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>`)}
        ${field('Category', `<select data-f="categoryId"><option value="">Automatic (${MK.REC_TYPES[st.type].cat})</option>${db().categories.filter((c) => c.kind === 'expense').map((c) => `<option value="${c.id}" ${st.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`)}
        ${field('', `<textarea data-f="notes" rows="2" placeholder="Notes">${esc(st.notes)}</textarea>`, 'col')}</div>
      <div class="hint">In a web app, reminders appear inside MyKhata (Home and EMI tabs) when you open it.</div>`;
    },
    onInput: (s, f, type) => { if (type === 'change' && ['loan', 'rate', 'total', 'paid', 'start', 'dueDay', 'amount'].includes(f)) s.refresh(); },
    actions: { useEmi: (s, d) => { s.st.amount = M.toPlain(+d.v); s.refresh(); } },
    onRight: (s) => {
      const st = s.st;
      if (!valid(st)) return toast(st.type === 'emi' ? 'Enter name, EMI amount and total installments' : 'Enter a name and amount');
      const emi = st.type === 'emi';
      const fields = {
        name: st.name.trim(), type: st.type, amount: M.parse(st.amount), startDate: (fromDateInput(st.start) || new Date()).toISOString(),
        dueDay: parseInt(st.dueDay, 10) || 1, reminderDaysBefore: parseInt(st.remind, 10) || 0, notes: st.notes || '', isActive: !!st.active,
        accountId: st.accountId || null, categoryId: st.categoryId || null,
        loanAmount: emi ? M.parse(st.loan) : null, interestRate: emi && st.rate ? String(st.rate) : null,
        totalInstallments: emi ? parseInt(st.total, 10) : null, prePaidInstallments: emi ? parseInt(st.paid || '0', 10) : 0,
      };
      if (r) Object.assign(r, fields);
      else db().recurring.push(Object.assign({ id: MK.uid(), createdAt: new Date().toISOString() }, fields));
      s.close(); commit('Saved');
    },
  });
}

function recPage(id) {
  openSheet({
    title: () => (recOf(id) || {}).name || 'EMI', page: true, live: true,
    body: (s) => {
      const r = recOf(id);
      if (!r) { setTimeout(() => s.close()); return ''; }
      const rows = [];
      const lr = (l, v, c = '') => rows.push(`<div class="row between small" style="padding:6px 0"><span class="muted">${l}</span><b class="${c}">${v}</b></div>`);
      if (r.loanAmount) lr('Loan amount', M.inr(r.loanAmount));
      if (r.interestRate) lr('Interest rate', `${esc(r.interestRate)}% p.a.`);
      lr('Monthly amount', M.inr(r.amount));
      lr('Due every month on', `Day ${r.dueDay}`);
      lr('First installment', D.dayMonthYear(R.dueDate(r, 1)));
      if (r.totalInstallments) {
        lr('Last installment', D.dayMonthYear(R.dueDate(r, r.totalInstallments)));
        lr('Total installments', r.totalInstallments); lr('Paid', R.paidCount(r), 'green'); lr('Remaining', R.remaining(r), 'red');
        lr('Remaining amount', M.inr(R.remainingAmount(r)));
      }
      lr('Total paid so far', M.inr(R.totalPaid(r)));
      if (accOf(r.accountId)) lr('Paid from', esc(accOf(r.accountId).name));
      lr('Reminder', r.reminderDaysBefore ? `${r.reminderDaysBefore} day(s) before` : 'On due date');
      const sched = R.schedule(r);
      return `<div class="stack">${recCard(r, false)}<div class="card">${rows.join('')}${r.notes ? `<div class="small muted" style="margin-top:6px">${esc(r.notes)}</div>` : ''}</div>
        ${sectionH(r.totalInstallments ? 'Installment schedule' : 'Schedule (recent & next 12 months)')}
        <div class="card tight list">${sched.map((o) => {
          const paid = R.isPaid(o), od = R.overdue(o);
          const status = o.prePaid ? 'Paid before MyKhata' : o.payment ? `Paid on ${D.dayMonth(o.payment.date)}` : R.dueLabel(o);
          return `<div class="item"><span class="badge-ic sm num" style="border-radius:50%;font-size:12px;font-weight:800;background:${paid ? '#16A34A26' : od ? '#EF444426' : 'rgba(120,120,128,.15)'}">${o.n}</span>
            <div class="grow"><div class="title small" style="font-size:15px">${D.dayMonthYear(o.due)}</div><div class="sub ${paid ? 'green' : od ? 'red' : ''}">${status}</div></div>
            <span class="num bold small">${M.whole(R.amount(o))}</span>
            ${!paid && r.isActive ? `<button class="mini-btn outline" data-a="pay" data-id="${r.id}" data-n="${o.n}">Pay</button>` : o.payment ? `<button class="mini-btn outline" style="color:var(--expense);background:#EF44441a" data-a="unpay" data-id="${o.payment.id}" data-n="${o.n}">Undo</button>` : '<span class="green">✓</span>'}</div>`;
        }).join('')}</div>
        <div class="hint">Paying an installment records one expense linked to it, so it is never deducted twice.</div>
        <div class="row"><button class="btn ghost" data-a="editRec" data-id="${r.id}">Edit</button><button class="btn ghost" data-a="toggleRec" data-id="${r.id}">${r.isActive ? 'Pause' : 'Resume'}</button></div>
        <button class="btn danger" data-a="deleteRec" data-id="${r.id}">Delete</button></div>`;
    },
  });
}

function payForm(r, n) {
  const o = R.occ(r, n);
  openSheet({
    title: 'Record Payment', right: 'Pay',
    state: { amount: M.toPlain(r.amount), accountId: r.accountId || (activeAccounts()[0] || {}).id || '', method: r.type === 'emi' ? 'autoDebit' : 'upi', date: toDTInput(new Date()) },
    body: (s) => {
      const st = s.st, t = MK.REC_TYPES[r.type];
      const catName = (catOf(r.categoryId) || {}).name || t.cat;
      return `<div style="text-align:center;margin-top:10px">${badge(t.icon, t.color, 'lg')}<div class="bold" style="margin-top:8px;font-size:18px">${esc(r.name)}</div><div class="small muted">Installment ${R.label(o)} • due ${D.dayMonthYear(o.due)}</div></div>
        ${amountInput('amount', st.amount)}
        <div class="card" style="padding:4px 16px">${field('Paid from', `<select data-f="accountId"><option value="">Choose account</option>${activeAccounts().map((a) => `<option value="${a.id}" ${st.accountId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>`)}
        ${field('Method', `<select data-f="method">${Object.keys(MK.METHODS).map((k) => `<option value="${k}" ${st.method === k ? 'selected' : ''}>${MK.METHODS[k]}</option>`).join('')}</select>`)}
        ${field('Paid on', `<input type="datetime-local" data-f="date" value="${esc(st.date)}">`)}</div>
        <div class="hint">Records one expense under ${esc(catName)} and marks this installment paid.</div>`;
    },
    onRight: (s) => {
      const amt = M.parse(s.st.amount);
      if (!amt || amt <= 0) return toast('Enter the amount');
      if (!s.st.accountId) return toast('Choose an account');
      const catId = r.categoryId || (MK.catByName(MK.REC_TYPES[r.type].cat, 'expense') || {}).id || null;
      const label = r.type === 'emi' ? `EMI ${R.label(o)}` : D.fmt(o.due, { month: 'short', year: 'numeric' });
      db().transactions.push({ id: MK.uid(), amount: amt, kind: 'expense', date: (fromDateInput(s.st.date) || new Date()).toISOString(), title: `${r.name} • ${label}`, notes: '', paymentMethod: s.st.method, installmentNumber: n, createdAt: new Date().toISOString(), accountId: s.st.accountId, toAccountId: null, categoryId: catId, recurringId: r.id });
      s.close(); commit('Payment recorded');
    },
  });
}

// ---- planner
function plannerPage() {
  openSheet({
    title: 'Budget Planner', page: true, live: true,
    body: () => {
      const now = new Date(), p = MK.plan(now);
      const row = (l, v, c = '', b = false) => `<div class="row between" style="${b ? 'font-weight:700' : ''}"><span class="small" style="font-size:15px">${l}</span><span class="num ${c}" style="font-weight:${b ? 800 : 600}">${M.inr(v)}</span></div>`;
      const s = db().settings;
      const month = D.month(now);
      const limited = db().categories.filter((c) => c.monthlyLimit > 0);
      const saved = p.monthIncome - p.monthExpense;
      return `<div class="stack"><div class="hero budget"><div class="label">Safe daily spending</div><div class="big num" style="font-size:44px">${M.whole(p.safeDaily)}</div>
        <div class="small" style="opacity:.9;margin:-6px 0 12px">${p.spentToday > p.safeDaily ? `You spent ${M.whole(p.spentToday)} today – ${M.whole(p.spentToday - p.safeDaily)} over. Tomorrow's limit adjusts automatically.` : `Spent today ${M.whole(p.spentToday)} • ${M.whole(Math.max(0, p.remainingToday))} left for today`}</div>${reserveBar(p, true)}</div>
        ${p.shortfall ? `<div class="card warnbox">⚠️ Your balance is ${M.whole(p.shortfall)} short of this month's fixed payments.</div>` : ''}
        <div class="card stack" style="gap:10px"><div class="bold" style="font-size:17px">How it's calculated</div>
          ${row('Available balance', p.available, '', true)}${row('− Reserved for EMI', p.emiReserve, 'accent')}${row('− Reserved for rent & bills', p.billsReserve, '')}${row('− Savings goal', p.savingsReserve, 'green')}
          ${p.budgetRemaining !== null ? row('Monthly budget left (lower one wins)', Math.max(0, p.budgetRemaining), 'blue') : ''}
          <hr style="border:0;border-top:1px solid var(--line);margin:0">${row(`Free to spend till ${D.dayMonth(new Date(+month.end - 1))}`, p.spendable, 'accent', true)}${row(`÷ ${p.daysLeft} days left = per day`, p.safeDaily, 'accent')}
          <div class="tiny muted" style="font-size:12px">Your whole bank balance is never treated as spendable. Unpaid EMIs, rent and bills due this month and your savings goal are set aside first.</div></div>
        <div class="card"><div class="row"><span class="badge-ic sm" style="background:#05966926">🌿</span><div class="grow"><div class="bold small" style="font-size:15px">Suggested savings this month</div><div class="tiny muted">${s.savingsTarget > 0 ? 'Your monthly target' : "20% of this month's income"}</div></div><b class="num">${M.whole(p.suggestedSavings)}</b></div>
          <div style="margin-top:10px">${bar(p.suggestedSavings > 0 ? Math.max(0, saved) / p.suggestedSavings : 0, '#059669')}</div><div class="tiny muted" style="margin-top:6px">Saved so far this month: ${M.whole(saved)}</div></div>
        ${p.monthlyBudget > 0 ? `<div class="card"><div class="row between"><b class="small" style="font-size:15px">Monthly spending budget</b><b class="num small">${M.whole(p.variableSpent)} / ${M.whole(p.monthlyBudget)}</b></div><div style="margin:10px 0 6px">${bar(p.variableSpent / p.monthlyBudget)}</div><div class="tiny muted">Everyday spending only – EMI, rent and bills are planned separately.</div></div>` : ''}
        ${limited.length ? sectionH('Category Limits') + `<div class="card stack" style="gap:14px">${limited.map((c) => { const spent = MK.sum(db().transactions.filter((t) => t.kind === 'expense' && t.categoryId === c.id && D.inRange(t.date, month)), (t) => t.amount); return `<div><div class="row">${badge(c.icon, c.colorHex, 'sm')}<b class="grow small" style="font-size:15px">${esc(c.name)}</b><span class="small bold num">${M.whole(spent)} / ${M.whole(c.monthlyLimit)}</span></div><div style="margin-top:6px">${bar(spent / c.monthlyLimit, '#' + c.colorHex, 6)}</div></div>`; }).join('')}</div>` : ''}
        ${p.dues.length ? sectionH('Reserved Payments') + `<div class="card tight list">${p.dues.map((o) => occRow(o)).join('')}</div>` : ''}
        <button class="btn" data-a="budgetSettings">Edit Budget & Savings Target</button></div>`;
    },
  });
}

function budgetForm() {
  const s0 = db().settings;
  const st = { budget: s0.monthlyBudget ? M.toPlain(s0.monthlyBudget) : '', savings: s0.savingsTarget ? M.toPlain(s0.savingsTarget) : '' };
  db().categories.forEach((c) => { st['lim_' + c.id] = c.monthlyLimit ? M.toPlain(c.monthlyLimit) : ''; });
  openSheet({
    title: 'Budget & Savings', right: 'Save', state: st,
    body: (s) => `<div class="card" style="padding:4px 16px">${field('Monthly spending budget', `<input inputmode="decimal" data-f="budget" placeholder="Not set" value="${esc(s.st.budget)}">`)}</div>
      <div class="hint">Limit for everyday spending (food, shopping, travel…). EMIs, rent and bills are reserved separately. Leave empty for no limit.</div>
      <div class="card" style="padding:4px 16px;margin-top:16px">${field('Monthly savings target', `<input inputmode="decimal" data-f="savings" placeholder="20% of income" value="${esc(s.st.savings)}">`)}</div>
      <div class="hint">This amount is set aside before calculating your safe daily budget.</div>
      <div class="fhead" style="margin:18px 4px 8px">Category limits</div>
      <div class="card" style="padding:4px 16px">${db().categories.filter((c) => c.kind === 'expense').map((c) => field(`${MK.emoji(c.icon)} ${esc(c.name)}`, `<input inputmode="decimal" data-f="lim_${c.id}" placeholder="No limit" value="${esc(s.st['lim_' + c.id])}">`)).join('')}</div>`,
    onRight: (s) => {
      db().settings.monthlyBudget = Math.max(0, M.parse(s.st.budget) || 0);
      db().settings.savingsTarget = Math.max(0, M.parse(s.st.savings) || 0);
      db().categories.forEach((c) => { if (c.kind === 'expense') { const v = M.parse(s.st['lim_' + c.id]); c.monthlyLimit = v > 0 ? v : null; } });
      s.close(); commit('Budget saved');
    },
  });
}

// ---- categories
function categoriesPage() {
  openSheet({
    title: 'Categories', page: true, live: true, state: { kind: 'expense' },
    body: (s) => {
      const list = db().categories.filter((c) => c.kind === s.st.kind).sort((a, b) => a.sortOrder - b.sortOrder);
      return `<div class="stack"><div class="seg">${['expense', 'income'].map((k) => `<button class="${s.st.kind === k ? 'on' : ''}" data-s="set" data-k="kind" data-v="${k}">${KIND[k]}</button>`).join('')}</div>
        <div class="card tight list">${list.map((c) => `<button class="item" data-a="editCat" data-id="${c.id}">${badge(c.icon, c.colorHex, 'sm')}<div class="grow"><div class="title">${esc(c.name)}</div>${c.monthlyLimit ? `<div class="sub">Limit ${M.whole(c.monthlyLimit)}/month</div>` : ''}</div><span class="small muted">${db().transactions.filter((t) => t.categoryId === c.id).length}</span></button>`).join('')}</div>
        <button class="btn" data-a="addCat" data-k="${s.st.kind}">Add Category</button></div>`;
    },
  });
}

function catForm(c, kind = 'expense') {
  openSheet({
    title: c ? 'Edit Category' : 'New Category', right: 'Save',
    state: c ? { name: c.name, icon: c.icon, color: c.colorHex, kind: c.kind, limit: c.monthlyLimit ? M.toPlain(c.monthlyLimit) : '' } : { name: '', icon: 'tag.fill', color: MK.PALETTE[0], kind, limit: '' },
    body: (s) => {
      const st = s.st;
      const icons = Object.keys(MK.ICONS).filter((k) => !['bank', 'cash', 'upi', 'card', 'questionmark'].includes(k));
      return `<div style="text-align:center;margin:10px 0 16px">${badge(st.icon, st.color, 'lg')}</div>
        <div class="card" style="padding:4px 16px">${field('Name', `<input data-f="name" placeholder="Category name" value="${esc(st.name)}">`)}
        ${c ? '' : field('Kind', `<select data-f="kind"><option value="expense" ${st.kind === 'expense' ? 'selected' : ''}>Expense</option><option value="income" ${st.kind === 'income' ? 'selected' : ''}>Income</option></select>`)}
        ${st.kind === 'expense' ? field('Monthly limit', `<input inputmode="decimal" data-f="limit" placeholder="Optional" value="${esc(st.limit)}">`) : ''}</div>
        <div class="card" style="margin-top:16px"><div class="fhead">Colour</div><div class="swatches">${MK.PALETTE.map((p) => `<button class="${st.color === p ? 'on' : ''}" style="background:#${p}" data-s="set" data-k="color" data-v="${p}"></button>`).join('')}</div></div>
        <div class="card" style="margin-top:16px"><div class="fhead">Icon</div><div class="icons" style="--c:#${st.color}">${icons.map((i) => `<button class="${st.icon === i ? 'on' : ''}" data-s="set" data-k="icon" data-v="${i}">${MK.ICONS[i]}</button>`).join('')}</div></div>
        ${c && !c.isDefault ? `<button class="btn danger" style="margin-top:16px" data-s="del">Delete Category</button><div class="hint">Its transactions become uncategorized.</div>` : ''}`;
    },
    onInput: (s, f) => { if (f === 'kind') s.refresh(); },
    actions: {
      del: (s) => {
        if (!confirm(`Delete ${c.name}?`)) return;
        db().categories = db().categories.filter((x) => x.id !== c.id);
        db().transactions.forEach((t) => { if (t.categoryId === c.id) t.categoryId = null; });
        db().recurring.forEach((r) => { if (r.categoryId === c.id) r.categoryId = null; });
        s.close(); commit('Category deleted');
      },
    },
    onRight: (s) => {
      const st = s.st, name = st.name.trim();
      if (!name) return toast('Enter a name');
      const lim = M.parse(st.limit);
      const fields = { name, icon: st.icon, colorHex: st.color, monthlyLimit: st.kind === 'expense' && lim > 0 ? lim : null };
      if (c) Object.assign(c, fields);
      else db().categories.push(Object.assign({ id: MK.uid(), kind: st.kind, isDefault: false, sortOrder: db().categories.length }, fields));
      s.close(); commit('Category saved');
    },
  });
}

function catFilterSheet() {
  openSheet({
    title: 'Filter Categories', right: 'Done',
    body: () => ['expense', 'income'].map((k) => `<div class="fhead" style="margin:14px 4px 8px">${KIND[k]}</div><div class="card tight list">${db().categories.filter((c) => c.kind === k).map((c) => `<button class="item" data-s="tog" data-id="${c.id}">${badge(c.icon, c.colorHex, 'sm')}<span class="grow title">${esc(c.name)}</span>${ui.catFilter.has(c.id) ? '<span class="check">✓</span>' : ''}</button>`).join('')}</div>`).join('') + `<button class="btn ghost" style="margin-top:16px" data-s="clear">Clear filter</button>`,
    actions: {
      tog: (s, d) => { ui.catFilter.has(d.id) ? ui.catFilter.delete(d.id) : ui.catFilter.add(d.id); s.refresh(); render(); },
      clear: (s) => { ui.catFilter.clear(); s.refresh(); render(); },
    },
    onRight: (s) => s.close(),
  });
}

// ---- PIN lock
async function hashPin(pin) {
  const data = new TextEncoder().encode('mykhata-pin:' + pin);
  if (globalThis.crypto && crypto.subtle) {
    const h = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let x = 0; for (const b of data) x = (x * 31 + b) >>> 0; return 'h' + x;
}

function pinSetup() {
  const has = !!db().settings.pinHash;
  openSheet({
    title: 'App Lock', right: 'Save', state: { p1: '', p2: '' },
    body: (s) => `<div style="text-align:center;font-size:48px;margin:14px 0">🔒</div>
      <div class="card" style="padding:4px 16px">${field('New PIN', `<input type="password" inputmode="numeric" maxlength="6" data-f="p1" placeholder="4–6 digits" value="${esc(s.st.p1)}">`)}${field('Confirm PIN', `<input type="password" inputmode="numeric" maxlength="6" data-f="p2" placeholder="Repeat" value="${esc(s.st.p2)}">`)}</div>
      <div class="hint">MyKhata asks for this PIN every time you open it. If you forget it, the only way back in is to erase all data, so keep a backup.</div>
      ${has ? `<button class="btn danger" style="margin-top:18px" data-s="off">Turn Off App Lock</button>` : ''}`,
    actions: { off: (s) => { db().settings.pinHash = ''; s.close(); commit('App Lock turned off'); } },
    onRight: async (s) => {
      const { p1, p2 } = s.st;
      if (!/^\d{4,6}$/.test(p1)) return toast('PIN must be 4–6 digits');
      if (p1 !== p2) return toast('PINs do not match');
      db().settings.pinHash = await hashPin(p1);
      s.close(); commit('App Lock is on');
    },
  });
}

function showLock() {
  if (!db().settings.pinHash || locked) return;
  locked = true;
  let entry = '';
  const el = document.createElement('div');
  el.className = 'lock';
  const draw = () => {
    el.innerHTML = `<div class="logo">💰</div><h1>MyKhata</h1><div style="opacity:.85">Enter your PIN</div>
      <div class="dots">${Array.from({ length: 6 }, (_, i) => `<i class="${i < entry.length ? 'on' : ''}" style="${i >= 4 && entry.length <= 4 ? 'opacity:.35' : ''}"></i>`).join('')}</div>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}<button class="blank" data-k="ok" style="font-size:16px">OK</button><button data-k="0">0</button><button class="blank" data-k="del">⌫</button></div>
      <button data-k="forgot" style="color:#fff;opacity:.75;margin-top:16px;font-size:14px">Forgot PIN?</button>`;
  };
  const tryUnlock = async (final) => {
    if (entry.length < 4) return;
    if ((await hashPin(entry)) === db().settings.pinHash) { el.remove(); locked = false; return; }
    if (final || entry.length === 6) { entry = ''; draw(); $('.dots', el).classList.add('shake'); }
  };
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'del') entry = entry.slice(0, -1);
    else if (k === 'ok') return tryUnlock(true);
    else if (k === 'forgot') {
      if (confirm('Forgot PIN? The only way to remove it is to ERASE ALL MyKhata data on this phone. This cannot be undone. Continue?')) {
        MK.db = MK.seed(MK.emptyDb()); MK.save(); el.remove(); locked = false; render(); toast('All data erased');
      }
      return;
    } else if (entry.length < 6) entry += k;
    draw();
    await tryUnlock(false);
  });
  draw();
  document.body.appendChild(el);
}

// ---------------------------------------------------------------- backup
async function shareFile(name, text, type) {
  const blob = new Blob([text], { type });
  try {
    const file = new File([blob], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const stamp = () => toDateInput(new Date());
function importMessage(r) {
  const parts = [];
  if (r.accounts) parts.push(`${r.accounts} accounts`);
  if (r.categories) parts.push(`${r.categories} categories`);
  if (r.recurring) parts.push(`${r.recurring} EMIs`);
  parts.push(`${r.transactions} transactions`);
  return `Imported ${parts.join(', ')}.${r.skipped ? ` ${r.skipped} duplicates skipped.` : ''}`;
}
function pickImport() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,.csv,application/json,text/csv,text/plain';
  input.onchange = async () => {
    const f = input.files && input.files[0]; if (!f) return;
    const text = await f.text();
    try {
      if (/\.json$/i.test(f.name) || text.trim().startsWith('{')) {
        openSheet({
          title: 'Import backup',
          body: () => `<div class="card small" style="margin-top:10px">Merge keeps everything you have and adds what's new. Replace deletes current accounts, transactions and EMIs first.</div>
            <button class="btn" style="margin-top:16px" data-s="merge">Merge with Existing Data</button><button class="btn danger" style="margin-top:10px" data-s="replace">Replace All Data</button>`,
          actions: {
            merge: (s) => { try { const r = MK.importJSON(text, false); s.close(); commit(importMessage(r)); } catch (e) { toast(e.message); } },
            replace: (s) => { if (!confirm('Replace ALL current data with this backup?')) return; try { const r = MK.importJSON(text, true); s.close(); commit(importMessage(r)); } catch (e) { toast(e.message); } },
          },
        });
      } else {
        commit(importMessage(MK.importCSV(text)));
      }
    } catch (e) { toast(e.message); }
  };
  input.click();
}

// ---------------------------------------------------------------- actions
function findOcc(id, n) { const r = recOf(id); return r ? [r, +n] : null; }
const A = {
  tab: (d) => { ui.tab = d.tab; while (sheets.length) sheets[sheets.length - 1].close(); render(); window.scrollTo(0, 0); },
  goTxns: () => A.tab({ tab: 'txns' }),
  goEmi: () => A.tab({ tab: 'emi' }),
  quickAdd: () => txnForm(null, { kind: 'expense' }),
  transfer: () => txnForm(null, { kind: 'transfer' }),
  addTxnFor: (d) => txnForm(null, { kind: d.k, accountId: d.id }),
  editTxn: (d) => { const t = find(db().transactions, d.id); if (t) txnForm(t); },
  addAccount: () => accountForm(null),
  editAccount: (d) => accountForm(accOf(d.id)),
  openAccounts: () => accountsPage(),
  openAccount: (d) => accountPage(d.id),
  setBalance: (d) => setBalanceForm(accOf(d.id)),
  archiveAccount: (d) => { const a = accOf(d.id); a.isArchived = !a.isArchived; commit(a.isArchived ? 'Archived' : 'Unarchived'); },
  deleteAccount: (d) => {
    const a = accOf(d.id);
    const n = db().transactions.filter((t) => t.accountId === a.id).length;
    if (!confirm(`Delete ${a.name}? This permanently deletes ${n} transactions recorded in this account. Consider archiving instead.`)) return;
    db().transactions = db().transactions.filter((t) => t.accountId !== a.id);
    db().transactions.forEach((t) => { if (t.toAccountId === a.id) t.toAccountId = null; });
    db().recurring.forEach((r) => { if (r.accountId === a.id) r.accountId = null; });
    db().accounts = db().accounts.filter((x) => x.id !== a.id);
    commit('Account deleted');
  },
  txnMonth: (d) => { if (!ui.txnMonth) return; ui.txnMonth = +D.addMonths(new Date(ui.txnMonth), +d.d); render(); },
  txnAllTime: () => { ui.txnMonth = ui.txnMonth ? null : +D.startOfMonth(new Date()); render(); },
  period: (d) => { ui.period = d.k; render(); },
  chartKind: (d) => { ui.chart = d.k; render(); },
  catFilter: () => catFilterSheet(),
  chartSel: (d, el) => {
    const cap = $('#chartCap'); if (cap) cap.textContent = d.cap;
    el.parentNode.querySelectorAll('[data-a="chartSel"]').forEach((x) => (x.style.opacity = x === el ? 1 : 0.35));
  },
  donutSel: (d, el) => {
    $('#dn1').textContent = d.name; $('#dn2').textContent = d.amt; $('#dn3').textContent = d.pct;
    el.parentNode.querySelectorAll('path').forEach((p) => (p.style.opacity = p === el ? 1 : 0.4));
  },
  openPlanner: () => plannerPage(),
  budgetSettings: () => budgetForm(),
  emiFilter: (d) => { ui.emiFilter = d.k; render(); },
  addRec: () => recForm(null),
  editRec: (d) => recForm(recOf(d.id)),
  openRec: (d) => recPage(d.id),
  toggleRec: (d) => { const r = recOf(d.id); r.isActive = !r.isActive; commit(r.isActive ? 'Resumed' : 'Paused'); },
  deleteRec: (d) => {
    const r = recOf(d.id);
    if (!confirm(`Delete ${r.name}? Payments already recorded stay in your transactions.`)) return;
    db().recurring = db().recurring.filter((x) => x.id !== r.id);
    db().transactions.forEach((t) => { if (t.recurringId === r.id) { t.recurringId = null; } });
    sheets.filter((s) => s.o.page).forEach((s) => s.refresh());
    commit('Deleted');
  },
  pay: (d) => { const x = findOcc(d.id, d.n); if (x) payForm(x[0], x[1]); },
  unpay: (d) => {
    if (!confirm(`Mark installment ${d.n} as unpaid? The linked expense will be removed and the amount returned to the account balance.`)) return;
    db().transactions = db().transactions.filter((t) => t.id !== d.id);
    commit('Payment removed');
  },
  openCategories: () => categoriesPage(),
  addCat: (d) => catForm(null, d.k),
  editCat: (d) => catForm(catOf(d.id)),
  pinSetup: () => pinSetup(),
  theme: (d) => { db().settings.theme = d.k; commit(); },
  exportJSON: () => shareFile(`MyKhata-Backup-${stamp()}.json`, MK.exportJSON(), 'application/json'),
  exportCSV: () => shareFile(`MyKhata-Transactions-${stamp()}.csv`, MK.exportCSV(), 'text/csv'),
  importFile: () => pickImport(),
  loadDemo: () => {
    if (db().transactions.length) return toast('Sample data can only be loaded into an empty app');
    MK.loadDemo(); commit('Sample data added – explore Home, Analytics and EMI');
  },
  eraseAll: () => {
    if (!confirm('Erase ALL MyKhata data on this phone? Export a backup first. This cannot be undone.')) return;
    if (!confirm('Are you sure? Everything will be deleted.')) return;
    MK.db = MK.seed(MK.emptyDb()); commit('All data erased');
  },
};
const C = {
  txnFilter: (el) => { ui[el.dataset.k] = el.value; render(); },
  customDate: (el) => { const d = fromDateInput(el.value); if (d) { ui[el.dataset.k] = d; render(); } },
  userName: (el) => { db().settings.userName = el.value.trim(); MK.save(); },
};

// ---------------------------------------------------------------- shell
function isStandalone() { return window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches; }

const VIEWS = { home: vHome, txns: vTxns, analytics: vAnalytics, emi: vEmi, settings: vSettings };
function render() {
  const theme = db().settings.theme;
  if (theme === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = theme;
  $('#app').innerHTML = VIEWS[ui.tab]();
  document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  const dueSoon = R.upcoming(D.addDays(new Date(), 3)).length;
  const emiBtn = $('.tabbar [data-tab="emi"] .dot'); if (emiBtn) emiBtn.style.display = dueSoon ? 'block' : 'none';
  $('.fab').style.display = (ui.tab === 'home' || ui.tab === 'txns') && activeAccounts().length ? 'grid' : 'none';
  refreshSheets();
}

function boot() {
  MK.db = MK.load();
  document.body.insertAdjacentHTML('beforeend', `<button class="fab" data-a="quickAdd" aria-label="Add transaction">${ICON.plus}</button>
    <nav class="tabbar">${[['home', 'Home', ICON.home], ['txns', 'Transactions', ICON.list], ['analytics', 'Analytics', ICON.chart], ['emi', 'EMI', ICON.cal], ['settings', 'Settings', ICON.gear]]
      .map(([k, l, ic]) => `<button data-a="tab" data-tab="${k}" style="position:relative">${ic}${l}${k === 'emi' ? '<span class="dot" style="display:none;position:absolute;top:6px;right:calc(50% - 16px);width:8px;height:8px;border-radius:50%;background:var(--expense)"></span>' : ''}</button>`).join('')}</nav>`);
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.closest('[data-s]')) return;
    const fn = A[el.dataset.a];
    if (fn) { e.preventDefault(); e.stopPropagation(); fn(el.dataset, el); }
  });
  document.addEventListener('change', (e) => { const el = e.target.closest('[data-c]'); if (el && C[el.dataset.c]) C[el.dataset.c](el); });
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-i="txnSearch"]');
    if (el) { ui.q = el.value; $('#txnList').innerHTML = txnListHtml(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { showLock(); render(); } });
  window.addEventListener('storage', (e) => { if (e.key === 'mykhata.db.v1') { MK.db = MK.load(); render(); } });
  render();
  showLock();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
