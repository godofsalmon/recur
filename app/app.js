'use strict';
/* RECUR — recurring expense tracker. All data lives in this window's localStorage. */

// ---------------------------------------------------------------- helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const ICONS = {
  logo: '<rect x="3" y="3" width="18" height="18"/><rect x="8" y="8" width="8" height="8" fill="currentColor"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  calendar: '<rect x="3" y="4" width="18" height="18"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  pause: '<path d="M10 4H6v16h4zM18 4h-4v16h4z"/>',
  play: '<path d="m6 3 14 9-14 9z"/>',
  dollar: '<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  repeat: '<path d="m17 1 4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><path d="M7.5 7.5h.01"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  trend: '<path d="m22 7-8.5 8.5-5-5L2 17M16 7h6v6"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  note: '<path d="M4 3h16v12l-6 6H4z"/><path d="M14 21v-6h6M8 8h8M8 12h5"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
  columns: '<rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M15 3v18"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  eraser: '<path d="m7 21-4-4 10-10 8 8-6 6zM21 21H7M9 11l6 6"/>',
};
const ic = name => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const hydrateIcons = (root = document) => $$('i[data-ic]', root).forEach(el => { el.outerHTML = ic(el.dataset.ic); });

// ---------------------------------------------------------------- dates
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
const diffDays = (a, b) => Math.round((b - a) / 86400000);
const endOfMonth = d => new Date(d.getFullYear(), d.getMonth() + 1, 0);
function addMonthsAnchored(start, n) {
  const total = start.getMonth() + n;
  const y = start.getFullYear() + Math.floor(total / 12);
  const m = ((total % 12) + 12) % 12;
  return new Date(y, m, Math.min(start.getDate(), daysInMonth(y, m)));
}
const fmtShort = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase();
const fmtLong = d => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const monShort = d => d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();

// ---------------------------------------------------------------- recurrence
const FREQS = {
  weekly:     { label: 'Weekly',          days: 7,    perMonth: 52 / 12 },
  biweekly:   { label: 'Every 2 weeks',   days: 14,   perMonth: 26 / 12 },
  monthly:    { label: 'Monthly',         months: 1,  perMonth: 1 },
  quarterly:  { label: 'Every 3 months',  months: 3,  perMonth: 1 / 3 },
  semiannual: { label: 'Every 6 months',  months: 6,  perMonth: 1 / 6 },
  yearly:     { label: 'Yearly',          months: 12, perMonth: 1 / 12 },
};

function occ(e, n) {
  const s = fromISO(e.start), f = FREQS[e.freq];
  return f.days ? addDays(s, f.days * n) : addMonthsAnchored(s, f.months * n);
}
function firstIndexOnOrAfter(e, from) {
  const s = fromISO(e.start);
  if (s >= from) return 0;
  const f = FREQS[e.freq];
  let n;
  if (f.days) n = Math.ceil(diffDays(s, from) / f.days);
  else n = Math.max(0, Math.floor(((from.getFullYear() - s.getFullYear()) * 12 + from.getMonth() - s.getMonth()) / f.months) - 1);
  while (occ(e, n) < from) n++;
  return n;
}
function occurrencesBetween(e, a, b) {
  if (!e.active) return [];
  const out = [], end = e.end ? fromISO(e.end) : null;
  let n = firstIndexOnOrAfter(e, a);
  for (let i = 0; i < 600; i++, n++) {
    const d = occ(e, n);
    if (d > b || (end && d > end)) break;
    out.push(d);
  }
  return out;
}
function nextDue(e, from = today()) {
  if (!e.active) return null;
  const d = occ(e, firstIndexOnOrAfter(e, from));
  return e.end && d > fromISO(e.end) ? null : d;
}
const isEnded = e => e.end && fromISO(e.end) < today();

// ---------------------------------------------------------------- amounts
// Fixed bills use e.amount. Bills whose amount changes (e.varies, e.g. water, electricity)
// treat e.amount as the estimate and keep the real amount per deadline in e.actual
// (ISO date → number), entered when paying or as soon as the bill arrives.
const round2 = n => Math.round(n * 100) / 100;
const actualMap = e => (e.actual && typeof e.actual === 'object' && !Array.isArray(e.actual) ? e.actual : (e.actual = {}));
const actualOf = (e, d) => (e.varies ? actualMap(e)[toISO(d)] ?? null : null);
// With "update the estimate" on, the estimate is the average of the last 3 real amounts
// e.amountLog: [{ to: ISO, amount }] sorted by `to` — the amount that applied to deadlines
// before `to`. Written when an expense's amount is edited, so past deadlines keep the price
// they had (a subscription going up doesn't rewrite your history).
function baseAmount(e, d) {
  if (d && Array.isArray(e.amountLog)) {
    const iso = toISO(d);
    for (const x of e.amountLog) if (iso < x.to) return x.amount;
  }
  return e.amount;
}
function estimateOf(e, d) {
  if (!e.varies || !e.autoEst) return baseAmount(e, d);
  const last = Object.entries(actualMap(e)).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 3).map(([, v]) => v);
  return last.length ? round2(last.reduce((s, v) => s + v, 0) / last.length) : baseAmount(e, d);
}
const amtFor = (e, d) => actualOf(e, d) ?? estimateOf(e, d);
const isEstimate = (e, d) => !!e.varies && actualOf(e, d) === null;
// "~$92.40" for estimates, "$104.10" for real amounts
const amtText = (e, d, fmt = money) => `${isEstimate(e, d) ? '~' : ''}${fmt(amtFor(e, d))}`;
const amtHTML = (e, d, fmt = money) => isEstimate(e, d)
  ? `<span class="est" title="Estimate — set the real amount when the bill arrives">~${esc(fmt(amtFor(e, d)))}</span>` : esc(fmt(amtFor(e, d)));
const monthlyEq = e => (e.active && !isEnded(e) ? estimateOf(e) * FREQS[e.freq].perMonth : 0);

function upcoming(a, b) {
  const out = [];
  for (const e of state.expenses) for (const d of occurrencesBetween(e, a, b)) out.push({ e, d });
  return out.sort((x, y) => x.d - y.d || amtFor(y.e, y.d) - amtFor(x.e, x.d));
}
const sumOf = list => list.reduce((s, x) => s + amtFor(x.e, x.d), 0);
const anyEstimate = list => list.some(x => isEstimate(x.e, x.d));
// total of a list of bills; starts with ~ when any of them is still an estimate
const sumText = (list, fmt = money) => `${anyEstimate(list) ? '~' : ''}${fmt(sumOf(list))}`;

// ---------------------------------------------------------------- paid tracking
// e.paid maps a deadline (ISO date) → the day it was marked paid.
// Autopay deadlines count as paid once the date has passed; manual ones only when marked.
const paidMap = e => (e.paid && typeof e.paid === 'object' && !Array.isArray(e.paid) ? e.paid : (e.paid = {}));
const isMarkedPaid = (e, d) => !!paidMap(e)[toISO(d)];
const isPaid = (e, d) => isMarkedPaid(e, d) || (!!e.autopay && d < today());
const unpaid = list => list.filter(x => !isPaid(x.e, x.d));
// Manual deadlines that have passed without being marked paid (only since the expense was
// added — older dates were before you started tracking it — and at most 90 days back).
function overdueFor(e) {
  if (e.autopay || !e.active) return [];
  const t = today(), created = e.created ? fromISO(e.created) : t;
  const from = new Date(Math.max(created, addDays(t, -90)));
  return occurrencesBetween(e, from, addDays(t, -1)).filter(d => !isPaid(e, d));
}
const overdueAll = () => state.expenses.flatMap(e => overdueFor(e).map(d => ({ e, d }))).sort((x, y) => x.d - y.d);
// The deadline that needs attention next: the oldest overdue one, else the next unpaid one.
function openDue(e) {
  const od = overdueFor(e)[0];
  if (od) return od;
  const t = today();
  for (const d of occurrencesBetween(e, t, addDays(t, 800))) if (!isPaid(e, d)) return d;
  return null;
}
function togglePaid(id, iso) {
  const e = state.expenses.find(x => x.id === id);
  if (!e) return;
  const m = paidMap(e), d = fromISO(iso), was = !!m[iso];
  if (was) delete m[iso]; else m[iso] = toISO(today());
  save(); render();
  toast(was ? `${e.name} · ${fmtShort(d)} marked unpaid` : `${e.name} · ${fmtShort(d)} marked paid`, false, () => togglePaid(id, iso));
}

// ---------------------------------------------------------------- state
const KEY = 'recur.data.v1';
const DEFAULT_CATS = ['Housing', 'Utilities', 'Subscriptions', 'Insurance', 'Loans & Credit', 'Phone & Internet', 'Transport', 'Health', 'Savings', 'Other'];
// Category colours: the palette's light tones plus lighter tints of tea, red passion and lavender.
// All carry muted-black text at 5:1 or better.
const PALETTE = ['#EAC119', '#ED773C', '#808BC5', '#9ED6DF', '#E68E8B', '#B7BDE2', '#F4B48E', '#EAA7C7', '#93C4B8', '#CFC5B3'];
// Colours from the previous palette, in the same order, so saved categories move to the new look
const OLD_PALETTE = ['#FFE45E', '#FF8C82', '#4FD1C5', '#A78BFA', '#FFB86B', '#7CB7FF', '#9BE38B', '#F9A8D4', '#B5E8F7', '#D6D3CB'];
const migrateColor = c => { const i = OLD_PALETTE.indexOf(String(c).toUpperCase()); return i >= 0 ? PALETTE[i] : c; };
const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'PHP', 'INR', 'SGD', 'JPY', 'CHF', 'ZAR', 'MXN', 'BRL', 'AED'];

function defaultColor(name) {
  const i = DEFAULT_CATS.indexOf(name);
  if (i >= 0) return PALETTE[i];
  let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
function catColor(name) {
  return state?.lists?.categories.find(c => c.name === name)?.color || defaultColor(name);
}

// WCAG contrast for coloured tags. Text is muted black when it reaches 4.5:1 on the colour,
// else white; a colour where neither passes is lightened until muted black does.
const INK = '#1D1D1B';
const relLum = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const x = relLum(a), y = relLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
  .toString(16).padStart(2, '0')).join('');
const tagCache = {};
function tagColors(color) {
  const c = /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : '#CFC5B3';
  if (tagCache[c]) return tagCache[c];
  let out = contrast(c, INK) >= 4.5 ? { bg: c, fg: INK } : contrast(c, '#FFFFFF') >= 4.5 ? { bg: c, fg: '#FFFFFF' } : null;
  for (let t = 0.1; !out; t += 0.1) { const b = mixHex(c, '#FFFFFF', Math.min(t, 1)); if (contrast(b, INK) >= 4.5) out = { bg: b, fg: INK }; }
  return (tagCache[c] = out);
}
// inline style for anything that shows text on a category colour
const tagStyle = name => { const { bg, fg } = tagColors(catColor(name)); return `background:${bg};color:${fg};--cat:${bg}`; };

// Categories and "paid from" accounts are user-managed lists. Expenses store the
// name; syncLists() adds any name an expense uses that the list doesn't have yet.
function cleanLists(l) {
  const ok = x => x && typeof x.name === 'string' && x.name.trim();
  return {
    categories: (Array.isArray(l?.categories) ? l.categories : []).filter(ok)
      .map(c => ({ id: String(c.id || uid()), name: c.name.trim().slice(0, 40), color: /^#[0-9a-f]{6}$/i.test(c.color) ? migrateColor(c.color) : defaultColor(c.name) })),
    accounts: (Array.isArray(l?.accounts) ? l.accounts : []).filter(ok)
      .map(a => ({ id: String(a.id || uid()), name: a.name.trim().slice(0, 40) })),
  };
}
function syncLists(s = state) {
  const cats = s.lists.categories, accts = s.lists.accounts;
  for (const e of s.expenses) {
    if (e.category && !cats.some(c => c.name === e.category)) cats.push({ id: uid(), name: e.category, color: defaultColor(e.category) });
    if (e.account && !accts.some(a => a.name === e.account)) accts.push({ id: uid(), name: e.account });
  }
  if (!cats.length) cats.push({ id: uid(), name: 'Other', color: defaultColor('Other') });
}

function loadState() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* corrupt → fresh */ }
  s = s && typeof s === 'object' ? s : {};
  s.expenses = Array.isArray(s.expenses) ? s.expenses : [];
  s.settings = Object.assign({ currency: 'USD', soonDays: 7, balance: '', theme: 'light' }, s.settings);
  s.lists = s.lists ? cleanLists(s.lists)
    : { categories: DEFAULT_CATS.map(name => ({ id: uid(), name, color: defaultColor(name) })), accounts: [] };
  syncLists(s);
  s.notes = cleanNotes(s.notes);
  return s;
}

// Notes: free-form lists (not scheduled). Each has 2–4 typed columns; cells are stored as strings.
const NOTE_TYPES = { text: 'Text', amount: 'Amount', date: 'Date', check: 'Checkbox' };
// "1,234.50", "$12" → number; blank or junk → null
const parseAmt = v => { const s = String(v ?? '').replace(/[^\d.\-]/g, ''); const n = parseFloat(s); return s && isFinite(n) ? n : null; };
function cleanCell(type, v) {
  v = v == null ? '' : String(v);
  if (type === 'check') return v === '1' || v === 'true' ? '1' : '';
  if (type === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  if (type === 'amount') return parseAmt(v) === null ? '' : v.trim().slice(0, 20);
  return v.slice(0, 200);
}
function cleanNotes(arr) {
  return (Array.isArray(arr) ? arr : []).filter(n => n && typeof n === 'object').map(n => {
    const cols = (Array.isArray(n.cols) ? n.cols : []).slice(0, 4)
      .map((c, i) => ({ name: String(c?.name || `Column ${i + 1}`).slice(0, 24), type: NOTE_TYPES[c?.type] ? c.type : 'text' }));
    while (cols.length < 2) cols.push({ name: cols.length ? 'Amount' : 'Item', type: cols.length ? 'amount' : 'text' });
    const rows = (Array.isArray(n.rows) ? n.rows : []).filter(r => r && Array.isArray(r.cells))
      .map(r => ({ id: String(r.id || uid()), cells: cols.map((c, i) => cleanCell(c.type, r.cells[i])) }));
    return { id: String(n.id || uid()), title: String(n.title || '').slice(0, 60), color: /^#[0-9a-f]{6}$/i.test(n.color) ? n.color : PALETTE[0], cols, rows };
  });
}
let state = loadState();
const save = () => { syncLists(); localStorage.setItem(KEY, JSON.stringify(state)); };
const applyTheme = () => { document.documentElement.dataset.theme = state.settings.theme === 'dark' ? 'dark' : 'light'; };
applyTheme();

const ui = { view: 'overview', calMonth: new Date(today().getFullYear(), today().getMonth(), 1), q: '', cat: '', freq: '', sort: 'next', exView: 'months', status: 'all', period: 'next3' };

// ---------------------------------------------------------------- money
function money(n, compact = false) {
  try {
    return new Intl.NumberFormat(undefined, compact
      ? { style: 'currency', currency: state.settings.currency, notation: 'compact', maximumFractionDigits: 1 }
      : { style: 'currency', currency: state.settings.currency }).format(n);
  } catch { return (compact ? Math.round(n) : n.toFixed(2)).toString(); }
}

// exact but short: no cents once the amount is 100+
function moneyShort(n) {
  if (n < 100) return money(n);
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: state.settings.currency, maximumFractionDigits: 0 }).format(n); }
  catch { return String(Math.round(n)); }
}

function whenLabel(d) {
  const n = diffDays(today(), d);
  if (n < 0) return n === -1 ? 'YESTERDAY' : `${-n} DAYS AGO`;
  if (n === 0) return 'TODAY';
  if (n === 1) return 'TOMORROW';
  return `IN ${n} DAYS`;
}
function whenClass(d) {
  const n = diffDays(today(), d);
  if (n < 0) return 'past';
  if (n <= 2) return 'hot';
  if (n <= state.settings.soonDays) return 'warm';
  return '';
}
const catTag = c => `<span class="cat-tag" style="--cat:${catColor(c)}">${esc(c)}</span>`;
const autoTag = e => (e.autopay ? `<span class="auto">${ic('zap')}AUTO</span>` : '<span class="manual">MANUAL</span>');

// ---------------------------------------------------------------- render shell
const TITLES = { overview: 'Overview', expenses: 'Expenses', calendar: 'Calendar', notes: 'Notes', lists: 'Lists', settings: 'Settings' };

function render() {
  $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === ui.view));
  $('#topTitle').textContent = TITLES[ui.view];
  $('#todayChip').textContent = today().toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  const view = $('#view');
  Controls.close();
  view.innerHTML = updateStrip() + ({ overview: viewOverview, expenses: viewExpenses, calendar: viewCalendar, notes: viewNotes, lists: viewLists, settings: viewSettings })[ui.view]();
  Controls.enhance(view);
  renderBell();
  renderNextUp();
  if (histModal.open) drawHistory();
  if (ui.view === 'overview') { updateBalance(); drawOutlook(); }
  else { outlookObserver?.disconnect(); }
}

function pageHead(title, tag, actions = '') {
  return `<div class="page-head"><div><h1>${title}</h1><span class="tagline">${tag}</span></div><div class="head-actions">${actions}</div></div>`;
}
// a newer RECUR is on GitHub (see update.js): a banner on every page until it's installed or "Later" is clicked
const updLink = (cls = 'sm') => {
  const u = Updater.info;
  return u.exe ? `<a class="btn ${cls}" href="${esc(u.exe)}" target="_blank" rel="noopener">${ic('download')}Download</a>
    <a class="btn ${cls}" href="${esc(u.page)}" target="_blank" rel="noopener">What's new</a>`
    : `<a class="btn ${cls}" href="${esc(u.page)}" target="_blank" rel="noopener">${ic('download')}Get it</a>`;
};
function updateStrip() {
  if (!Updater.available() || Updater.hidden()) return '';
  return `<div class="alert-strip update">${ic('sparkle')}<span class="grow">RECUR ${esc(Updater.info.version)} is available (you have ${esc(Updater.current)}).
    Download it and run the setup; your expenses are kept.</span>${updLink()}<button class="btn sm" data-act="upd-later">Later</button></div>`;
}
function updateRow() {
  const s = Updater.status;
  const hint = !Updater.repo ? 'Update checks are off in this copy.'
    : Updater.available() ? `RECUR ${esc(Updater.info.version)} is available. Download it and run the setup; your data is kept.`
    : s === 'checking' ? 'Checking…' : s === 'error' ? "Couldn't reach GitHub. Check your internet connection." : s === 'latest' ? "You're on the latest version." : 'RECUR checks for a new version when it opens.';
  const act = Updater.available() ? updLink('') : Updater.repo ? `<button class="btn" data-act="upd-check" ${s === 'checking' ? 'disabled' : ''}>${ic('clock')}Check now</button>` : '';
  return `<div class="set-row"><div><div class="lbl">Version ${esc(Updater.current)}</div><div class="hint">${hint}</div></div><div class="head-actions">${act}</div></div>`;
}

const addBtn = `<button class="btn dark" data-act="add">${ic('plus')}Add expense</button>`;
const exportBtn = `<button class="btn" data-act="export-report">${ic('download')}Export</button>`;

// Tock, the mascot, standing and writing with a big pencil — shown on empty pages.
// Limbs are an ink stroke with tea on top, for the outlined look. Animated in app.css (.tock-write).
const LIMB = (d, w = 10) => `<path d="${d}" stroke="#1D1D1B" stroke-width="${w}"/><path d="${d}" stroke="#245E55" stroke-width="${w / 2}"/>`;
const TOCK_WRITE = `<svg class="tock-write" viewBox="0 0 170 180" role="img" aria-label="Tock the clock writing with a pencil">
  <ellipse class="tw-shadow" cx="88" cy="172" rx="62" ry="6" fill="#1D1D1B" opacity=".14"/>
  <path class="scribble" d="M28 166 q4 -6 8 0 t8 0 t8 0" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- legs: they start behind the body, so they read as attached -->
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">${LIMB('M85 108 L80 162')}${LIMB('M107 108 L112 162')}</g>
  <ellipse cx="74" cy="165" rx="10" ry="5" fill="#1D1D1B"/><ellipse cx="118" cy="165" rx="10" ry="5" fill="#1D1D1B"/>
  <!-- pencil arm, behind the body; moves with the pencil -->
  <g class="pencil-move"><g class="pencil-wiggle">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">${LIMB('M74 92 Q58 98 47 101')}</g>
  </g></g>
  <!-- the upper body bobs along as he writes -->
  <g class="tw-bob">
    <g class="tw-swing">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">${LIMB('M122 96 Q137 106 139 124')}</g>
      <circle cx="139" cy="128" r="7" fill="#F8F5EF" stroke="#1D1D1B" stroke-width="3"/>
    </g>
    <g class="tw-head"><g transform="translate(96 84) scale(.5) translate(-150 -150)">
      <g transform="translate(104 78) rotate(-32)"><path d="M-26 14 Q-26 -20 0 -20 Q26 -20 26 14 Z" fill="#EAC119" stroke="#1D1D1B" stroke-width="5" stroke-linejoin="round"/><rect x="-30" y="11" width="60" height="8" rx="4" fill="#EAC119" stroke="#1D1D1B" stroke-width="5"/></g>
      <g transform="translate(196 78) rotate(32)"><path d="M-26 14 Q-26 -20 0 -20 Q26 -20 26 14 Z" fill="#EAC119" stroke="#1D1D1B" stroke-width="5" stroke-linejoin="round"/><rect x="-30" y="11" width="60" height="8" rx="4" fill="#EAC119" stroke="#1D1D1B" stroke-width="5"/></g>
      <circle cx="158" cy="158" r="74" fill="#1D1D1B"/>
      <circle cx="150" cy="150" r="74" fill="#ED773C" stroke="#1D1D1B" stroke-width="6"/>
      <circle cx="150" cy="152" r="54" fill="#F8F5EF" stroke="#1D1D1B" stroke-width="5"/>
      <g stroke="#1D1D1B" stroke-width="5" stroke-linecap="round"><path d="M150 104v8M150 192v8M102 152h8M190 152h8"/></g>
      <ellipse cx="121" cy="166" rx="8" ry="5" fill="#EAA7C7"/><ellipse cx="179" cy="166" rx="8" ry="5" fill="#EAA7C7"/>
      <g class="tw-eyes"><g class="eyes"><ellipse cx="134" cy="146" rx="7" ry="9.5" fill="#1D1D1B"/><ellipse cx="166" cy="146" rx="7" ry="9.5" fill="#1D1D1B"/>
        <circle cx="136.5" cy="142.5" r="2.6" fill="#F8F5EF"/><circle cx="168.5" cy="142.5" r="2.6" fill="#F8F5EF"/></g></g>
      <path d="M136 166 Q150 180 164 166" fill="none" stroke="#1D1D1B" stroke-width="5.5" stroke-linecap="round"/>
    </g></g>
  </g>
  <!-- the pencil and the hand holding it, in front; slides along the line as he writes and wiggles -->
  <g class="pencil-move"><g class="pencil-wiggle">
    <g transform="rotate(-6 38 150)">
      <rect x="27" y="36" width="22" height="16" rx="6" fill="#EAA7C7" stroke="#1D1D1B" stroke-width="3.5"/>
      <rect x="27" y="50" width="22" height="9" fill="#CFC5B3" stroke="#1D1D1B" stroke-width="3.5"/>
      <rect x="27" y="57" width="22" height="78" fill="#EAC119" stroke="#1D1D1B" stroke-width="3.5"/>
      <path d="M38 61 V131" stroke="#1D1D1B" stroke-width="2" opacity=".35"/>
      <path d="M27 135 L49 135 L38 158 Z" fill="#F4D9B0" stroke="#1D1D1B" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M34.5 150.5 L41.5 150.5 L38 158 Z" fill="#1D1D1B" stroke="#1D1D1B" stroke-width="2" stroke-linejoin="round"/>
    </g>
    <circle cx="45" cy="103" r="7" fill="#F8F5EF" stroke="#1D1D1B" stroke-width="3"/>
  </g></g>
</svg>`;

function emptyState() {
  return `<div class="card empty">${TOCK_WRITE}
    <h2>No recurring expenses yet</h2>
    <p>Add the bills and subscriptions that come out of your account on a schedule. RECUR works out every upcoming deduction date for you.</p>
    <div class="acts">${addBtn}<button class="btn" data-act="sample">${ic('sparkle')}Load sample data</button></div></div>`;
}

// ---------------------------------------------------------------- overview
function stat({ label, value, sub = '', badge = '', icon, cls = '' }) {
  return `<div class="card stat ${cls}">
    <div class="stat-top"><span class="icon-box">${ic(icon)}</span>${badge ? `<span class="badge">${badge}</span>` : ''}</div>
    <div class="stat-label">${label}</div>
    <div class="stat-value" title="${esc(value)}">${value}${sub ? `<small>${sub}</small>` : ''}</div>
  </div>`;
}

function viewOverview() {
  const head = pageHead('Overview', `Recurring expense tracker v${esc(Updater.current)}`, state.expenses.length ? exportBtn + addBtn : addBtn);
  if (!state.expenses.length) return head + emptyState();

  const t = today();
  const active = state.expenses.filter(e => e.active && !isEnded(e));
  const monthly = active.reduce((s, e) => s + monthlyEq(e), 0);
  const week = unpaid(upcoming(t, addDays(t, 6)));
  const next = unpaid(upcoming(t, addDays(t, 400)))[0];
  const restOfMonth = unpaid(upcoming(t, endOfMonth(t)));
  const soon = unpaid(upcoming(t, addDays(t, 2)));
  const late = overdueAll();

  const alert = (late.length
    ? `<div class="alert-strip">${ic('alert')}<span class="grow">${late.length} payment${late.length > 1 ? 's are' : ' is'} overdue — ${sumText(late)}. Pay ${late.length > 1 ? 'them' : 'it'}, then tap <b>Mark paid</b>.</span></div>` : '')
    + (soon.length
    ? `<div class="alert-strip soft">${ic('clock')}<span class="grow">${soon.length} deduction${soon.length > 1 ? 's' : ''} in the next 3 days — ${sumText(soon)} total. Make sure the money is there.</span>
       <button class="btn sm" data-act="go" data-view="calendar">View</button></div>` : '');

  const stats = `<div class="grid stats">
    ${stat({ label: 'Monthly cost', value: `${active.some(e => e.varies) ? '~' : ''}${money(monthly)}`, icon: 'dollar', cls: 'yellow', badge: `${active.length} active` })}
    ${stat({ label: 'Due in 7 days', value: sumText(week), icon: 'clock', badge: `${week.length} payment${week.length === 1 ? '' : 's'}` })}
    ${stat({ label: 'Next deduction', value: next ? fmtShort(next.d) : '—', sub: next ? `${esc(next.e.name)} · ${esc(amtText(next.e, next.d))}` : 'Nothing scheduled', icon: 'zap', badge: next ? whenLabel(next.d) : '' })}
    ${stat({ label: 'Left this month', value: sumText(restOfMonth), icon: 'wallet', badge: `${restOfMonth.length} to go` })}
  </div>`;

  // past deadlines you marked paid today stay in the list (so rows don't jump under the cursor)
  const tISO = toISO(t);
  const justPaid = state.expenses.flatMap(e => Object.entries(paidMap(e))
    .filter(([k, v]) => v === tISO && k < tISO && e.active).map(([k]) => ({ e, d: fromISO(k) })));
  const list = [...[...late, ...justPaid].sort((x, y) => x.d - y.d), ...upcoming(t, addDays(t, 30))];
  const toPay = unpaid(list);
  const shown = Math.max(10, late.length);
  const upHtml = list.length
    ? `<div class="up-list">${list.slice(0, shown).map(upRow).join('')}</div>
       ${list.length > shown ? `<div style="margin-top:14px"><button class="btn sm" data-act="go" data-view="calendar">+${list.length - shown} more · open calendar</button></div>` : ''}`
    : `<p class="hint">Nothing is due in the next 30 days.</p>`;

  return head + alert + stats + `
  <div class="grid row-2-1">
    <div class="card chart chart-card">
      <div class="card-head"><div><h3>12-month outlook</h3><div class="sub">Total deductions per month</div></div><span class="pill">${money(monthly * 12, true)} / yr</span></div>
      <div class="chart-box" id="outlookBox"></div>
    </div>
    <div class="card">
      <div class="card-head"><div><h3>By category</h3><div class="sub">Monthly equivalent</div></div></div>
      ${categoryBars(active)}
    </div>
  </div>
  <div class="grid row-2-1">
    <div class="card">
      <div class="card-head"><div><h3>Upcoming deductions</h3><div class="sub">Next 30 days · ${sumText(toPay)} still to pay</div></div>
        <button class="btn sm" data-act="go" data-view="calendar">${ic('calendar')}Calendar</button></div>
      ${upHtml}
    </div>
    <div class="card bal-card">
      <div class="card-head"><div><h3>Balance check</h3><div class="sub">Will your balance cover it?</div></div></div>
      <label class="bal-input"><span>BALANCE</span><input id="balInput" type="number" step="0.01" placeholder="Enter current balance" value="${esc(state.settings.balance)}"></label>
      <div id="balOut"></div>
    </div>
  </div>`;
}

// Time tag for a deadline: overdue → "N DAYS LATE" (red); paid → neutral; else IN N DAYS
function dueTag(e, d) {
  const n = diffDays(today(), d), paid = isPaid(e, d);
  if (!paid && n < 0) return `<span class="when hot">${-n} DAY${n === -1 ? '' : 'S'} LATE</span>`;
  return `<span class="when ${paid ? 'done' : whenClass(d)}">${whenLabel(d)}</span>`;
}
// Mark-paid toggle for one deadline (autopay dates already passed show as auto-paid)
function payBtn(e, d, compact = false) {
  const iso = toISO(d), marked = isMarkedPaid(e, d);
  if (!marked && isPaid(e, d)) return `<span class="pay-btn on auto${compact ? ' compact' : ''}" title="Paid automatically (autopay)">${ic('check')}<span>Auto-paid</span></span>`;
  const label = compact ? '' : `<span>${marked ? 'Paid' : 'Mark paid'}</span>`;
  return `<button class="pay-btn${marked ? ' on' : ''}${compact ? ' compact' : ''}" data-act="pay" data-id="${e.id}" data-date="${iso}" aria-pressed="${marked}"
    title="${marked ? `Paid for ${esc(fmtLong(d))} — click to undo` : `Mark ${esc(fmtLong(d))} as paid`}">${ic('check')}${label}</button>`;
}

function upRow({ e, d }) {
  return `<div class="up-row${isPaid(e, d) ? ' is-paid' : ''}" data-act="edit" data-id="${e.id}">
    <div class="date-block"><div class="m">${monShort(d)}</div><div class="d">${d.getDate()}</div></div>
    <div style="min-width:0"><div class="nm">${esc(e.name)}</div>
      <div class="meta">${catTag(e.category)}${autoTag(e)}${e.account ? `<span class="acct">${esc(e.account)}</span>` : ''}</div></div>
    <div class="amt">${amtHTML(e, d)}</div>
    ${dueTag(e, d)}
    ${payBtn(e, d)}
  </div>`;
}

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

// Drawn at the box's real pixel size (not a scaled viewBox) so it fills the card
// without stretching text; redrawn whenever the box resizes.
let outlookObserver = null;
function drawOutlook() {
  outlookObserver?.disconnect();
  const box = $('#outlookBox');
  if (!box) return;
  let raf = 0, last = '';
  const paint = () => {
    const w = Math.round(box.clientWidth), h = Math.round(box.clientHeight);
    if (!w || !h || `${w}x${h}` === last) return;
    last = `${w}x${h}`;
    box.innerHTML = outlookSVG(w, h);
  };
  outlookObserver = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); });
  outlookObserver.observe(box);
  paint();
}

function outlookSVG(W, H) {
  const t = today(), months = [];
  for (let i = 0; i < 12; i++) {
    const a = new Date(t.getFullYear(), t.getMonth() + i, 1);
    months.push({ a, total: sumOf(upcoming(a, endOfMonth(a))) });
  }
  const max = niceMax((Math.max(...months.map(m => m.total)) * 1.1) / 4) * 4;
  const ticks = [0, 1, 2, 3, 4].map(k => ({ v: (max * k) / 4, label: money((max * k) / 4, true) }));
  const L = Math.max(...ticks.map(k => k.label.length)) * 7 + 12, R = 4, T = 18, B = 24;
  const iw = W - L - R, ih = H - T - B, step = iw / 12;
  const y = v => T + ih - (v / max) * ih;
  let grid = '';
  for (const k of ticks) {
    const yy = y(k.v).toFixed(1);
    grid += `<line class="gridline" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text class="axis" x="${L - 8}" y="${+yy + 4}" text-anchor="end">${esc(k.label)}</text>`;
  }
  let line = `M${L},${y(months[0].total).toFixed(1)}`;
  months.forEach((m, i) => {
    line += ` H${(L + step * (i + 1)).toFixed(1)}`;
    if (i < 11) line += ` V${y(months[i + 1].total).toFixed(1)}`;
  });
  const area = `${line} V${T + ih} H${L} Z`;
  const cols = months.map((m, i) => {
    const x = L + step * i;
    return `<g class="col"><rect class="hl" x="${x}" y="${T}" width="${step}" height="${ih}" fill="transparent"/>
      <text class="bar-val" x="${x + step / 2}" y="${Math.max(T + 10, y(m.total) - 8)}" text-anchor="middle">${esc(money(m.total, true))}</text>
      <text class="axis" x="${x + step / 2}" y="${H - 5}" text-anchor="middle">${monShort(m.a)}</text>
      <title>${esc(m.a.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}: ${esc(money(m.total))}</title></g>`;
  }).join('');
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Deductions per month for the next 12 months">
    ${grid}
    <path d="${area}" fill="var(--tangerine)"/>
    <path d="${line}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="miter"/>
    <line x1="${L}" x2="${W - R}" y1="${T + ih}" y2="${T + ih}" stroke="var(--ink)" stroke-width="2.5"/>
    ${cols}
  </svg>`;
}

function categoryBars(active) {
  const by = {};
  active.forEach(e => { by[e.category] = (by[e.category] || 0) + monthlyEq(e); });
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return '<p class="hint">No active expenses.</p>';
  const max = rows[0][1];
  return `<div class="cat-bars">${rows.map(([c, v]) => `
    <div class="cat-row"><div class="top"><span>${esc(c)}</span><span>${money(v)}</span></div>
    <div class="cat-track"><div class="cat-fill" style="width:${Math.max(3, (v / max) * 100)}%;background:${catColor(c)}"></div></div></div>`).join('')}</div>`;
}

function updateBalance() {
  const out = $('#balOut');
  if (!out) return;
  const raw = state.settings.balance;
  if (raw === '' || raw == null || isNaN(+raw)) {
    out.innerHTML = `<p class="hint">Type your current account balance to see what's left after each upcoming deduction window. It's only stored on this computer.</p>`;
    return;
  }
  const bal = +raw, t = today();
  const windows = [['Next 7 days', addDays(t, 6)], ['Next 14 days', addDays(t, 13)], ['Rest of month', endOfMonth(t)], ['Next 30 days', addDays(t, 29)]];
  out.innerHTML = `<div class="bal-rows">${windows.map(([lbl, end]) => {
    const bills = [...overdueAll(), ...unpaid(upcoming(t, end))], due = sumOf(bills), after = bal - due, est = anyEstimate(bills) ? '~' : '';
    return `<div class="bal-row ${after < 0 ? 'neg' : ''}"><div class="lbl">${lbl}</div><div class="after">${est}${money(after)}</div>
      <div class="out">−${est}${money(due)} going out${est ? ' (incl. estimates)' : ''}</div></div>`;
  }).join('')}</div>`;
}

// ---------------------------------------------------------------- expenses
const hasFilters = () => !!(ui.q.trim() || ui.cat || ui.freq);
function filteredExpenses() {
  const q = ui.q.trim().toLowerCase();
  return state.expenses.filter(e =>
    (!q || [e.name, e.category, e.account, e.notes].some(v => String(v || '').toLowerCase().includes(q))) &&
    (!ui.cat || e.category === ui.cat) && (!ui.freq || e.freq === ui.freq));
}

const PERIODS = {
  this:   { label: 'This month', from: 0, to: 0 },
  next3:  { label: 'This + next 2 months', from: 0, to: 2 },
  next6:  { label: 'This + next 5 months', from: 0, to: 5 },
  around: { label: 'Last 3 + next 3 months', from: -3, to: 3 },
  last3:  { label: 'Last 3 months', from: -2, to: 0 },
  last6:  { label: 'Last 6 months', from: -5, to: 0 },
  last12: { label: 'Last 12 months', from: -11, to: 0 },
};
const STATUSES = { all: 'All bills', unpaid: 'Unpaid only', paid: 'Paid only', overdue: 'Overdue only' };

function viewExpenses() {
  const head = pageHead('Expenses', `${state.expenses.length} recurring item${state.expenses.length === 1 ? '' : 's'}`,
    `${exportBtn}${addBtn}`);
  if (!state.expenses.length) return head + emptyState();

  const cats = [...new Set(state.expenses.map(e => e.category))].sort();
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
  const months = ui.exView === 'months';
  const seg = `<div class="seg" role="tablist" aria-label="Expenses view">
      <button role="tab" aria-selected="${months}" class="${months ? 'on' : ''}" data-act="exview" data-v="months">${ic('calendar')}By month</button>
      <button role="tab" aria-selected="${!months}" class="${months ? '' : 'on'}" data-act="exview" data-v="list">${ic('list')}All expenses</button>
    </div>`;
  const toolbar = `<div class="toolbar">
    <label class="search">${ic('search')}<input id="listSearch" placeholder="FILTER..." value="${esc(ui.q)}" autocomplete="off"></label>
    <select class="select" id="fCat">${opt('', 'All categories', ui.cat)}${cats.map(c => opt(c, c, ui.cat)).join('')}</select>
    <select class="select" id="fFreq">${opt('', 'Any frequency', ui.freq)}${Object.entries(FREQS).map(([k, f]) => opt(k, f.label, ui.freq)).join('')}</select>
    ${months
      ? `<select class="select" id="fStatus">${Object.entries(STATUSES).map(([k, l]) => opt(k, l, ui.status)).join('')}</select>
         <select class="select" id="fPeriod">${Object.entries(PERIODS).map(([k, p]) => opt(k, p.label, ui.period)).join('')}</select>`
      : `<select class="select" id="fSort">${opt('next', 'Sort: next due', ui.sort)}${opt('amount', 'Sort: amount', ui.sort)}${opt('monthly', 'Sort: monthly cost', ui.sort)}${opt('name', 'Sort: name', ui.sort)}</select>`}
  </div>`;
  return head + seg + toolbar + (months ? monthTables() : expenseTable());
}

// ---- "By month": one table per month, one row per bill (deadline)
function billStatus(e, d, lateKeys) {
  if (isPaid(e, d)) return 'paid';
  if (lateKeys.has(`${e.id}|${toISO(d)}`)) return 'overdue';
  return d < today() ? 'unpaid' : 'due';
}
function statusTag(e, d, st) {
  if (st === 'paid') return `<span class="when paid-tag">${isMarkedPaid(e, d) ? 'PAID' : 'AUTO-PAID'}</span>`;
  if (st === 'unpaid') return '<span class="when done">UNPAID</span>';
  return dueTag(e, d);
}

// One bill as a ticket. The outline and its hard shadow are one svg path: rounded top, a notch on each
// side at the tear line, a scalloped foot. Every cut-in arc uses sweep 0 so it bulges into the ticket.
// Sizes are fixed (TK); the sections inside are placed to match (.tk-* in app.css).
const TK = { w: 300, h: 394, tear: 164, tear2: 312 };
const TK_PATH = (() => {
  const { w, h, tear } = TK, r = 13, rc = 10, n = 5, s = 13;
  let p = `M${rc} 0H${w - rc}Q${w} 0 ${w} ${rc}V${tear - r}A${r} ${r} 0 0 0 ${w} ${tear + r}V${h}`;
  for (let i = n - 1; i >= 0; i--) { const cx = w * (i + .5) / n; p += `H${cx + s}A${s} ${s} 0 0 0 ${cx - s} ${h}`; }
  return p + `H0V${tear + r}A${r} ${r} 0 0 0 0 ${tear - r}V${rc}Q0 0 ${rc} 0Z`;
})();
const TK_SHAPE = `<svg class="tk-shape" viewBox="0 0 ${TK.w} ${TK.h}" width="${TK.w}" height="${TK.h}" aria-hidden="true">
  <path class="tk-shadow" d="${TK_PATH}" transform="translate(5 5)"/><path class="tk-body" d="${TK_PATH}"/>
  <line class="tk-perf" x1="22" x2="${TK.w - 22}" y1="${TK.tear}" y2="${TK.tear}"/>
  <line class="tk-perf soft" x1="2" x2="${TK.w - 2}" y1="${TK.tear2}" y2="${TK.tear2}"/></svg>`;
function billTicket(e, d, st) {
  const paid = st === 'paid';
  const note = [FREQS[e.freq].label, e.notes].filter(Boolean).join(' · ');
  return `<article class="ticket st-${st}">
    ${TK_SHAPE}
    <div class="tk-sec tk-head">
      <div class="tk-row">
        <div class="tk-date"><span class="d">${d.getDate()}</span>${esc(d.toLocaleDateString(undefined, { weekday: 'short' }))}</div>
        ${statusTag(e, d, st)}
      </div>
      <div class="tk-name" title="${esc(e.name)}">${esc(e.name)}</div>
      <div class="tk-note" title="${esc(note)}">${esc(note)}</div>
      ${catTag(e.category)}
    </div>
    <div class="tk-sec tk-mid">
      <div><div class="tk-lbl">Paid from</div><div class="tk-val" title="${esc(e.account || '')}">${esc(e.account || '—')}</div></div>
      <div class="r"><div class="tk-lbl">Amount</div><div class="tk-amt">${amtHTML(e, d)}</div></div>
      <div><div class="tk-lbl">Due</div><div class="tk-val">${esc(d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}</div></div>
      <div class="r"><div class="tk-lbl">Repeats</div><div class="tk-val">${esc(FREQS[e.freq].label)}</div></div>
    </div>
    ${paid ? `<div class="tk-stamp" aria-hidden="true">PAID<small>${isMarkedPaid(e, d) ? '' : 'AUTO · '}${esc(monShort(d))} ${d.getDate()}</small></div>` : ''}
    <div class="tk-sec tk-foot">${e.varies ? setAmtBtn(e, d) : ''}${payBtn(e, d)}${histBtn(e)}<button class="icon-btn sm" title="Edit expense" data-act="edit" data-id="${e.id}">${ic('edit')}</button></div>
  </article>`;
}

function monthTables() {
  const p = PERIODS[ui.period] || PERIODS.next3, t = today(), list = filteredExpenses();
  const lateKeys = new Set(overdueAll().map(x => `${x.e.id}|${toISO(x.d)}`));
  const match = st => ui.status === 'all' || (ui.status === 'paid' ? st === 'paid' : ui.status === 'overdue' ? st === 'overdue' : st !== 'paid');
  const word = { all: '', unpaid: 'unpaid ', paid: 'paid ', overdue: 'overdue ' }[ui.status];
  const sum = arr => arr.reduce((s, x) => s + amtFor(x.e, x.d), 0);
  const sumT = arr => `${anyEstimate(arr) ? '~' : ''}${money(sum(arr))}`;
  const all = [];
  const cards = [];
  for (let i = p.from; i <= p.to; i++) {
    const a = new Date(t.getFullYear(), t.getMonth() + i, 1);
    const bills = [];
    for (const e of list) for (const d of occurrencesBetween(e, a, endOfMonth(a))) {
      const st = billStatus(e, d, lateKeys);
      if (match(st)) bills.push({ e, d, st });
    }
    bills.sort((x, y) => x.d - y.d || amtFor(y.e, y.d) - amtFor(x.e, x.d));
    all.push(...bills);
    const total = sum(bills), paid = sum(bills.filter(x => x.st === 'paid'));
    const rows = bills.map(({ e, d, st }) => billTicket(e, d, st)).join('');
    cards.push(`<section class="card month-card${i === 0 ? ' now' : ''}">
      <div class="month-head">
        <h3>${esc(a.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</h3>
        ${i === 0 ? '<span class="pill now-pill">This month</span>' : ''}
        <span class="grow"></span>
        <span class="mstat">${bills.length} bill${bills.length === 1 ? '' : 's'}</span>
        <span class="mstat">Total <b>${sumT(bills)}</b></span>
        <span class="mstat paid">Paid <b>${money(paid)}</b></span>
        <span class="mstat left">Left <b>${sumT(bills.filter(x => x.st !== 'paid'))}</b></span>
      </div>
      ${bills.length
        ? `<div class="tickets">${rows}</div>`
        : `<p class="month-empty">No ${word}bills this month.</p>`}
    </section>`);
  }
  const total = sum(all), paid = sum(all.filter(x => x.st === 'paid'));
  const first = new Date(t.getFullYear(), t.getMonth() + p.from, 1), last = new Date(t.getFullYear(), t.getMonth() + p.to, 1);
  const span = p.from === p.to ? first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : `${first.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })} – ${last.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`;
  return `<div class="bill-summary">
      <div><span>Period</span><b>${esc(span)}</b></div>
      <div><span>${esc(STATUSES[ui.status])}</span><b>${all.length}</b></div>
      <div><span>Total</span><b>${sumT(all)}</b></div>
      <div class="paid"><span>Paid</span><b>${money(paid)}</b></div>
      <div class="left"><span>Left to pay</span><b>${sumT(all.filter(x => x.st !== 'paid'))}</b></div>
    </div>
    <div class="month-list">${cards.join('')}</div>`;
}

// ---- "All expenses": one row per recurring expense
function expenseTable() {
  let rows = filteredExpenses();
  const nd = e => { const d = openDue(e); return d ? d.getTime() : Infinity; };
  const sorters = {
    next: (a, b) => nd(a) - nd(b),
    amount: (a, b) => estimateOf(b) - estimateOf(a),
    monthly: (a, b) => estimateOf(b) * FREQS[b.freq].perMonth - estimateOf(a) * FREQS[a.freq].perMonth,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  rows.sort(sorters[ui.sort]);

  const body = rows.length ? rows.map(e => {
    const d = openDue(e);
    const status = !e.active ? '<span class="when past">PAUSED</span>' : !d ? '<span class="when past">ENDED</span>' : dueTag(e, d);
    return `<tr class="${e.active ? '' : 'paused'}">
      <td><div class="nm">${esc(e.name)}</div>${e.notes || e.account ? `<div class="nt">${esc([e.account, e.notes].filter(Boolean).join(' · '))}</div>` : ''}</td>
      <td>${catTag(e.category)}</td>
      <td class="mono">${e.varies ? `<div class="amt-varies"><span class="est" title="Estimate — the amount varies">~${esc(money(estimateOf(e)))}</span><span class="varies-tag">${ic('trend')}Varies</span></div>` : esc(money(e.amount))}</td>
      <td><div style="font-weight:700;font-size:12.5px">${FREQS[e.freq].label}</div><div style="margin-top:4px">${autoTag(e)}</div></td>
      <td>${d ? `<div class="dt">${esc(fmtLong(d))}</div>` : ''}${status}</td>
      <td class="mono">${e.varies ? '~' : ''}${money(monthlyEq(e))}</td>
      <td><div class="row-actions">
        ${d && e.active ? payBtn(e, d, true) : ''}
        ${histBtn(e)}
        <button class="icon-btn sm" title="Edit" data-act="edit" data-id="${e.id}">${ic('edit')}</button>
        <button class="icon-btn sm" title="${e.active ? 'Pause' : 'Resume'}" data-act="toggle" data-id="${e.id}">${ic(e.active ? 'pause' : 'play')}</button>
        <button class="icon-btn sm" title="Delete" data-act="delete" data-id="${e.id}">${ic('trash')}</button>
      </div></td></tr>`;
  }).join('') : `<tr><td colspan="7"><p class="hint" style="padding:10px 0">No expenses match these filters.</p></td></tr>`;

  const monthlyTotal = rows.reduce((s, e) => s + monthlyEq(e), 0);
  return `<div class="card table-wrap">
    <table class="tbl"><thead><tr><th>Name</th><th>Category</th><th>Amount</th><th>Repeats</th><th>Next deduction</th><th>Per month</th><th style="text-align:right">Actions</th></tr></thead>
    <tbody>${body}</tbody></table>
    <div class="tfoot-sum"><span>Shown: ${rows.length}</span><span>Per month <b>${rows.some(e => e.varies) ? '~' : ''}${money(monthlyTotal)}</b></span><span>Per year <b>${rows.some(e => e.varies) ? '~' : ''}${money(monthlyTotal * 12)}</b></span></div>
  </div>`;
}

// ---------------------------------------------------------------- calendar
function viewCalendar() {
  const m = ui.calMonth, y = m.getFullYear(), mo = m.getMonth();
  const offset = (new Date(y, mo, 1).getDay() + 6) % 7;
  const cellsN = Math.ceil((offset + daysInMonth(y, mo)) / 7) * 7;
  const gStart = new Date(y, mo, 1 - offset), gEnd = addDays(gStart, cellsN - 1);
  const byDay = {};
  upcoming(gStart, gEnd).forEach(x => (byDay[toISO(x.d)] ||= []).push(x));
  const monthTotal = sumText(upcoming(new Date(y, mo, 1), endOfMonth(m)));
  const t = today();

  const dows = [];
  for (let i = 0; i < 7; i++) dows.push(`<div class="cal-dow">${addDays(gStart, i).toLocaleDateString(undefined, { weekday: 'short' })}</div>`);
  const cells = [];
  for (let i = 0; i < cellsN; i++) {
    const d = addDays(gStart, i), items = byDay[toISO(d)] || [];
    const lateSet = new Set(items.filter(x => overdueFor(x.e).some(od => +od === +d)).map(x => x.e.id));
    const chip = ({ e }) => {
      const paid = isPaid(e, d), late = lateSet.has(e.id);
      const state_ = paid ? 'paid' : late ? 'overdue' : d < t ? 'past' : 'due';
      return `<button type="button" class="chip ${paid ? 'is-paid' : ''} ${paid && d < t ? 'past' : ''} ${late ? 'late' : ''}" style="--cat:${catColor(e.category)}"
        data-act="chip" data-id="${e.id}" data-date="${toISO(d)}" title="${esc(e.name)} — ${esc(amtText(e, d))}${isEstimate(e, d) ? ' (estimate)' : ''} · ${state_}">
        <span>${paid ? ic('check') : late ? '! ' : ''}${esc(e.name)}</span><span>${amtHTML(e, d, moneyShort)}</span></button>`;
    };
    cells.push(`<div class="cal-cell ${d.getMonth() !== mo ? 'out' : ''} ${+d === +t ? 'today' : ''}">
      <div class="top"><span class="dn">${d.getDate()}</span>${items.length ? `<span class="dsum">${esc(sumText(items, moneyShort))}</span>` : ''}</div>
      ${items.map(chip).join('')}
    </div>`);
  }
  return pageHead('Calendar', 'Every scheduled deduction', addBtn) + `
    <div class="cal-head">
      <button class="month-btn" data-act="cal-pick" aria-haspopup="dialog" aria-expanded="false" title="Choose month and year">
        <span>${m.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>${ic('down')}</button>
      <button class="btn sm" data-act="cal" data-dir="0">Today</button>
      <span class="grow"></span>
      <span class="pill" style="background:var(--mustard);font-size:12px;padding:6px 10px">Month total: ${esc(monthTotal)}</span>
      <button class="icon-btn" data-act="cal" data-dir="-1" title="Previous month">${ic('left')}</button>
      <button class="icon-btn" data-act="cal" data-dir="1" title="Next month">${ic('right')}</button>
    </div>
    <div class="card cal"><div class="cal-grid">${dows.join('')}${cells.join('')}</div></div>`;
}

// Calendar chip → small menu: mark paid / unpaid, or edit the expense
function chipMenu(el) {
  const e = state.expenses.find(x => x.id === el.dataset.id);
  if (!e) return;
  const iso = el.dataset.date, d = fromISO(iso), marked = isMarkedPaid(e, d), autoPaid = !marked && isPaid(e, d);
  Controls.menu(el, [
    autoPaid
      ? { label: 'Paid automatically (autopay)', icon: ic('zap'), disabled: true }
      : { label: marked ? `Mark ${fmtShort(d)} as unpaid` : `Mark ${fmtShort(d)} as paid`, icon: ic(marked ? 'x' : 'check'), run: () => payOrAsk(e.id, iso) },
    ...(e.varies ? [{ label: isEstimate(e, d) ? `Set the real amount (now ~${money(amtFor(e, d))})` : `Change amount (${money(amtFor(e, d))})`, icon: ic('dollar'), run: () => openAmount(e, iso, 'set') }] : []),
    { label: 'View history', icon: ic('history'), run: () => openHistory(e.id) },
    { label: 'Edit expense', icon: ic('edit'), run: () => openForm(e.id) },
  ]);
}

// ---------------------------------------------------------------- history of one expense
// Every deadline from the start date up to the next one: what it cost, and if / when it was paid.
const histModal = $('#histModal');
let histCtx = null; // { id, all }
const HIST_SHOWN = 24;
const histBtn = e => `<button class="icon-btn sm" title="History — amounts and payments" data-act="history" data-id="${e.id}">${ic('history')}</button>`;

function openHistory(id) {
  histCtx = { id, all: false };
  if (!drawHistory()) return;
  histModal.showModal();
  $('#histBody').scrollTop = 0;
}
function historyDates(e) {
  const t = today(), past = occurrencesBetween({ ...e, active: true }, fromISO(e.start), addDays(t, -1));
  const next = e.active ? nextDue(e, t) : null;
  return { past, next };
}
function drawHistory() {
  const e = histCtx && state.expenses.find(x => x.id === histCtx.id);
  if (!e) { histModal.close(); return false; }
  const t = today(), created = e.created ? fromISO(e.created) : t;
  const { past, next } = historyDates(e);
  const late = new Set(overdueFor(e).map(d => toISO(d)));
  const rowsAll = [...(next ? [next] : []), ...past.slice().reverse()]; // newest first
  const rows = histCtx.all ? rowsAll : rowsAll.slice(0, HIST_SHOWN);

  // ---- summary
  const paidList = past.filter(d => isPaid(e, d));
  const tracked = past.filter(d => d >= created || isPaid(e, d));
  const realAmts = e.varies ? past.filter(d => actualOf(e, d) !== null).map(d => actualOf(e, d)) : past.map(d => amtFor(e, d));
  const totalPaid = paidList.reduce((s, d) => s + amtFor(e, d), 0);
  const avg = realAmts.length ? realAmts.reduce((s, v) => s + v, 0) / realAmts.length : null;
  const lo = realAmts.length ? Math.min(...realAmts) : null, hi = realAmts.length ? Math.max(...realAmts) : null;
  const est = paidList.some(d => isEstimate(e, d)) ? '~' : '';
  const stat = (label, value, sub = '') => `<div class="hist-stat"><div class="l">${label}</div><div class="v">${value}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;
  const summary = `<div class="hist-stats">
    ${stat('Paid', `${paidList.length}<small> of ${tracked.length}</small>`, tracked.length ? `${Math.round(paidList.length / tracked.length * 100)}% of deadlines` : 'nothing due yet')}
    ${stat('Total paid', esc(est + money(totalPaid)), est ? 'some are estimates' : 'all time')}
    ${stat(e.varies ? 'Average bill' : 'Amount', avg === null ? '—' : esc(money(e.varies ? avg : e.amount)), e.varies ? `${realAmts.length} real amount${realAmts.length === 1 ? '' : 's'}` : (e.amountLog?.length ? `changed ${e.amountLog.length}×` : 'never changed'))}
    ${stat(lo !== null && hi === lo ? 'Every time' : 'Lowest – highest', lo === null ? '—' : hi === lo ? esc(money(lo)) : `${esc(moneyShort(lo))}<small> – </small>${esc(moneyShort(hi))}`, lo !== null && hi > lo ? `${esc(money(hi - lo))} apart` : '')}
  </div>`;

  // ---- bar chart of the last 12 deadlines (oldest → newest), when there's something to compare
  const chartDates = [...past.slice(-11), ...(next ? [next] : [])];
  let chart = '';
  if (chartDates.length >= 2) {
    const max = Math.max(...chartDates.map(d => amtFor(e, d))) || 1;
    chart = `<div class="hist-chart" role="img" aria-label="Amounts of the last ${chartDates.length} deadlines">${chartDates.map(d => {
      const a = amtFor(e, d), estd = isEstimate(e, d);
      return `<div class="hb${estd ? ' est' : ''}${+d === +next ? ' next' : ''}" title="${esc(fmtLong(d))} — ${esc(amtText(e, d))}${estd ? ' (estimate)' : ''}">
        <span class="hv">${estd ? '~' : ''}${esc(moneyShort(a))}</span>
        <span class="bar" style="height:${Math.max(3, Math.round(a / max * 84))}px"></span>
        <span class="hm">${esc(monShort(d))}${chartDates.some(x => x !== d && x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear()) ? ' ' + d.getDate() : ''}</span></div>`;
    }).join('')}</div>
    <div class="hist-legend"><span><i class="k"></i>Real amount</span>${e.varies ? '<span><i class="k est"></i>Estimate</span>' : ''}</div>`;
  }

  // ---- one row per deadline
  const body = rows.map((d, i) => {
    const iso = toISO(d), marked = isMarkedPaid(e, d), paid = isPaid(e, d), future = d >= t;
    const prev = rowsAll[rowsAll.indexOf(d) + 1];
    let change = '';
    if (prev && !isEstimate(e, d) && !isEstimate(e, prev)) {
      const diff = round2(amtFor(e, d) - amtFor(e, prev));
      if (diff) change = `<span class="delta ${diff > 0 ? 'up' : 'down'}" title="Compared with ${esc(fmtShort(prev))}">${diff > 0 ? '▲' : '▼'} ${esc(money(Math.abs(diff)))}</span>`;
    }
    let status, when = '';
    if (marked) { status = '<span class="when paid-tag">PAID</span>'; const on = fromISO(paidMap(e)[iso]); when = `on ${esc(fmtLong(on))}${diffDays(d, on) > 0 ? ` <span class="late-by">${diffDays(d, on)} day${diffDays(d, on) === 1 ? '' : 's'} late</span>` : ''}`; }
    else if (paid) { status = '<span class="when paid-tag">AUTO-PAID</span>'; when = 'on the due date'; }
    else if (future) { status = dueTag(e, d); when = 'next deadline'; }
    else if (late.has(iso)) { status = dueTag(e, d); when = 'not marked paid'; }
    else if (d < created) { status = '<span class="when done">NOT TRACKED</span>'; when = 'before you added it'; }
    else { status = '<span class="when done">UNPAID</span>'; when = 'not marked paid'; }
    return `<tr class="${paid ? 'is-paid' : ''}${future ? ' is-next' : ''}">
      <td class="mono">${esc(fmtLong(d))}</td>
      <td class="mono">${amtHTML(e, d)}${change}</td>
      <td>${status}<div class="nt">${when}</div></td>
      <td><div class="row-actions">${e.varies ? setAmtBtn(e, d) : ''}${paid && !marked ? '' : payBtn(e, d, true)}</div></td></tr>`;
  }).join('');
  const more = rowsAll.length > rows.length
    ? `<button class="btn sm hist-more" data-act="hist-all">Show all ${rowsAll.length} deadlines</button>` : '';

  $('#histTitle').textContent = `${e.name} — history`;
  $('#histBody').innerHTML = `
    <div class="hist-meta">${catTag(e.category)}<span class="pill">${esc(FREQS[e.freq].label)}</span>${e.varies ? `<span class="varies-tag">${ic('trend')}Varies</span>` : ''}${e.account ? autoTag(e).replace(/<\/span>$/, `<i class="sep">|</i><span class="acct">${esc(e.account)}</span></span>`) : autoTag(e)}</div>
    ${rowsAll.length ? summary + chart + `<div class="table-wrap hist-table"><table class="tbl hist"><thead><tr><th>Deadline</th><th>Amount</th><th>Paid</th><th style="text-align:right">Actions</th></tr></thead><tbody>${body}</tbody></table></div>${more}`
      : `<p class="hint">No deadlines yet — the first one is on ${esc(fmtLong(fromISO(e.start)))}.</p>`}`;
  return true;
}
$('#histEdit').addEventListener('click', () => { if (histCtx) openForm(histCtx.id); });

// ---------------------------------------------------------------- lists (categories / accounts)
const LIST_KIND = {
  cat: { key: 'categories', field: 'category', one: 'category', title: 'Categories', sub: 'Group your expenses — each gets a colour' },
  acct: { key: 'accounts', field: 'account', one: 'account', title: 'Paid from', sub: 'Accounts or cards money comes out of' },
};
const usageOf = (kind, name) => state.expenses.filter(e => e[LIST_KIND[kind].field] === name).length;

function viewLists() {
  const card = kind => {
    const k = LIST_KIND[kind], items = state.lists[k.key];
    const rows = items.map((it, i) => {
      const n = usageOf(kind, it.name);
      return `<div class="li-row">
        ${kind === 'cat' ? `<span class="swatch" style="background:${it.color}"></span>` : `<span class="swatch acct">${ic('wallet')}</span>`}
        <button class="li-name" data-act="li-edit" data-kind="${kind}" data-id="${it.id}" title="Edit">${esc(it.name)}</button>
        <span class="li-count${n ? '' : ' zero'}">${n} expense${n === 1 ? '' : 's'}</span>
        <div class="row-actions">
          <button class="icon-btn sm" title="Move up" data-act="li-move" data-dir="-1" data-kind="${kind}" data-id="${it.id}" ${i === 0 ? 'disabled' : ''}>${ic('up')}</button>
          <button class="icon-btn sm" title="Move down" data-act="li-move" data-dir="1" data-kind="${kind}" data-id="${it.id}" ${i === items.length - 1 ? 'disabled' : ''}>${ic('down')}</button>
          <button class="icon-btn sm" title="Edit" data-act="li-edit" data-kind="${kind}" data-id="${it.id}">${ic('edit')}</button>
          <button class="icon-btn sm" title="${kind === 'cat' && items.length === 1 ? 'You need at least one category' : 'Delete'}" data-act="li-del" data-kind="${kind}" data-id="${it.id}" ${kind === 'cat' && items.length === 1 ? 'disabled' : ''}>${ic('trash')}</button>
        </div></div>`;
    }).join('');
    return `<div class="card">
      <div class="card-head"><div><h3>${k.title}</h3><div class="sub">${k.sub}</div></div>
        <button class="btn sm dark" data-act="li-add" data-kind="${kind}">${ic('plus')}Add</button></div>
      ${rows ? `<div class="li-list">${rows}</div>` : `<p class="hint">Nothing here yet. Add the accounts or cards you pay from — e.g. "Checking" or "Visa ••4021".</p>`}
    </div>`;
  };
  return pageHead('Lists', 'Your categories & payment accounts') + `<div class="set-grid">${card('cat')}${card('acct')}</div>
    <p class="hint" style="margin-top:24px">These are the choices in the expense form's Category and Paid from dropdowns. Renaming one updates every expense that uses it.</p>`;
}

// add / edit / delete dialog
const itemModal = $('#itemModal'), itemForm = $('#itemForm');
let itemCtx = null; // { kind, mode: 'add'|'edit'|'delete', item, onDone }

function openItem(kind, mode, item = null, onDone = null) {
  const k = LIST_KIND[kind];
  itemCtx = { kind, mode, item, onDone, color: item?.color || PALETTE[state.lists.categories.length % PALETTE.length] };
  const del = mode === 'delete', used = item ? usageOf(kind, item.name) : 0;
  $('#itemTitle').textContent = del ? `Delete ${k.one}` : mode === 'edit' ? `Edit ${k.one}` : `New ${k.one}`;
  $('#itemError').hidden = true;
  $('#itemNameField').hidden = del;
  $('#itemColorField').hidden = del || kind !== 'cat';
  $('#itemDelMsg').hidden = !del;
  $('#itemMoveField').hidden = !(del && used);
  $('#itemGo').innerHTML = del ? `${ic('trash')}Delete` : `${ic('check')}Save`;
  $('#itemGo').className = `btn ${del ? 'danger' : 'dark'}`;
  itemForm.elements.name.value = item?.name ?? '';
  itemForm.elements.name.placeholder = kind === 'cat' ? 'e.g. Entertainment' : 'e.g. Savings account, Mastercard ••1234';
  $('#swatches').innerHTML = PALETTE.map(c => `<button type="button" class="sw${c === itemCtx.color ? ' on' : ''}" data-color="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === itemCtx.color}"></button>`).join('');
  if (del) {
    $('#itemDelMsg').innerHTML = used
      ? `<b>${esc(item.name)}</b> is used by ${used} expense${used === 1 ? '' : 's'}. Choose where to move ${used === 1 ? 'it' : 'them'}, then delete.`
      : `Delete <b>${esc(item.name)}</b>? No expenses use it.`;
    const others = state.lists[k.key].filter(x => x.id !== item.id).map(x => `<option value="${esc(x.name)}">${esc(x.name)}</option>`).join('');
    itemForm.elements.move.innerHTML = (kind === 'acct' ? '<option value="">— None —</option>' : '') + others;
    $('#itemMoveLabel').textContent = `Move ${used === 1 ? 'its expense' : `its ${used} expenses`} to`;
  }
  Controls.refresh(itemForm);
  itemModal.showModal();
  if (!del) itemForm.elements.name.focus();
}

$('#swatches').addEventListener('click', ev => {
  const b = ev.target.closest('.sw'); if (!b) return;
  itemCtx.color = b.dataset.color;
  $$('.sw', $('#swatches')).forEach(s => { s.classList.toggle('on', s === b); s.setAttribute('aria-pressed', s === b); });
});

itemForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const { kind, mode, item, onDone } = itemCtx, k = LIST_KIND[kind], list = state.lists[k.key];
  const err = m => { const p = $('#itemError'); p.textContent = m; p.hidden = false; };
  if (mode === 'delete') {
    const to = itemForm.elements.move.value;
    state.expenses.forEach(e => { if (e[k.field] === item.name) e[k.field] = to; });
    state.lists[k.key] = list.filter(x => x.id !== item.id);
    save(); itemModal.close(); render();
    return toast(`Deleted ${item.name}`);
  }
  const name = itemForm.elements.name.value.trim();
  if (!name) return err('Give it a name.');
  if (list.some(x => x.id !== item?.id && x.name.toLowerCase() === name.toLowerCase())) return err(`There's already a ${k.one} called "${name}".`);
  if (mode === 'edit') {
    const old = item.name;
    if (old !== name) state.expenses.forEach(e => { if (e[k.field] === old) e[k.field] = name; });
    Object.assign(item, { name }, kind === 'cat' ? { color: itemCtx.color } : {});
  } else {
    list.push(kind === 'cat' ? { id: uid(), name, color: itemCtx.color } : { id: uid(), name });
  }
  save(); itemModal.close();
  render();
  onDone?.(name);
  toast(mode === 'edit' ? 'Saved' : `Added ${name}`);
});

function moveItem(kind, id, dir) {
  const list = state.lists[LIST_KIND[kind].key], i = list.findIndex(x => x.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  save(); render();
  $(`[data-act=li-move][data-id="${id}"][data-dir="${dir}"]`)?.focus();
}

// ---------------------------------------------------------------- notes
// Free-form lists of one-off costs. They never touch the calendar, totals or exports.
const COL_W = { text: '', amount: '128px', date: '160px', check: '92px' };
const noteById = id => state.notes.find(n => n.id === id);
const noteCheckIdx = n => n.cols.findIndex(c => c.type === 'check');

function viewNotes() {
  const head = pageHead('Notes', 'Lists that stay off the calendar', `<button class="btn dark" data-act="note-new">${ic('plus')}New note</button>`);
  if (!state.notes.length) return head + `<div class="card empty">
      ${TOCK_WRITE}
      <h2>No notes yet</h2>
      <p>Jot down one-off costs — groceries, a trip budget, a wishlist, money a friend owes you. Notes don't show up in your calendar, totals or exports.</p>
      <button class="btn dark" data-act="note-new">${ic('plus')}New note</button>
    </div>`;
  return head + `<div class="notes-grid">${state.notes.map(noteCard).join('')}</div>`;
}

function noteCell(n, r, i, k) {
  const c = n.cols[i], v = r.cells[i], at = `data-n="${n.id}" data-r="${r.id}" data-c="${i}"`, lbl = esc(`${c.name}, row ${k + 1}`);
  if (c.type === 'check') return `<button type="button" class="nchk" role="checkbox" aria-checked="${v === '1'}" aria-label="${lbl}" data-act="note-check" ${at}>${ic('check')}</button>`;
  if (c.type === 'date') return `<input type="hidden" class="nc" ${at} value="${esc(v)}" data-datepicker data-clearable data-placeholder="—">`;
  if (c.type === 'amount') return `<input class="nc amt" ${at} value="${esc(v)}" inputmode="decimal" placeholder="0.00" maxlength="20" aria-label="${lbl}" autocomplete="off">`;
  return `<input class="nc" ${at} value="${esc(v)}" maxlength="200" aria-label="${lbl}" autocomplete="off"${i === 0 ? ' placeholder="Add item…"' : ''}>`;
}

function noteFoot(n) {
  if (!n.cols.some(c => c.type === 'amount' || c.type === 'check')) return '';
  const ci = noteCheckIdx(n), done = ci < 0 ? 0 : n.rows.filter(r => r.cells[ci] === '1').length;
  let labelled = false;
  const cells = n.cols.map((c, i) => {
    if (c.type === 'amount') {
      const all = n.rows.reduce((s, r) => s + (parseAmt(r.cells[i]) ?? 0), 0);
      const left = ci < 0 ? null : n.rows.reduce((s, r) => s + (r.cells[ci] === '1' ? 0 : parseAmt(r.cells[i]) ?? 0), 0);
      return `<td class="r"><b>${money(all)}</b>${left === null ? '' : `<small>${money(left)} unticked</small>`}</td>`;
    }
    if (c.type === 'check') return `<td class="c"><b>${done}/${n.rows.length}</b></td>`;
    if (!labelled) { labelled = true; return '<td class="lbl">Total</td>'; }
    return '<td></td>';
  });
  return `<tfoot><tr>${cells.join('')}<td></td></tr></tfoot>`;
}

function noteCard(n) {
  const ci = noteCheckIdx(n);
  const body = n.rows.map((r, k) => `<tr data-r="${r.id}"${ci >= 0 && r.cells[ci] === '1' ? ' class="done"' : ''}>
      ${n.cols.map((c, i) => `<td class="t-${c.type}">${noteCell(n, r, i, k)}</td>`).join('')}
      <td class="nx"><button class="icon-btn xs" data-act="note-row-del" data-n="${n.id}" data-r="${r.id}" title="Delete row" aria-label="Delete row ${k + 1}">${ic('x')}</button></td>
    </tr>`).join('');
  return `<section class="card note c${n.cols.length}" data-note="${n.id}">
    <div class="note-head" style="background:${n.color}">
      <input class="note-title" data-n="${n.id}" value="${esc(n.title)}" placeholder="Untitled note" maxlength="60" aria-label="Note title" autocomplete="off">
      <span class="note-count">${n.rows.length} row${n.rows.length === 1 ? '' : 's'}</span>
      <button class="icon-btn sm" data-act="note-menu" data-n="${n.id}" title="Note options" aria-label="Note options">${ic('more')}</button>
    </div>
    <div class="note-body"><table class="note-table">
      <colgroup>${n.cols.map(c => `<col${COL_W[c.type] ? ` style="width:${COL_W[c.type]}"` : ''}>`).join('')}<col style="width:42px"></colgroup>
      <thead><tr>${n.cols.map(c => `<th class="t-${c.type}">${esc(c.name)}</th>`).join('')}<th><span class="sr">Delete</span></th></tr></thead>
      <tbody>${body || `<tr class="none"><td colspan="${n.cols.length + 1}">No rows yet.</td></tr>`}</tbody>
      ${noteFoot(n)}
    </table></div>
    <button class="note-add" data-act="note-row-add" data-n="${n.id}">${ic('plus')}Add row</button>
  </section>`;
}

// refresh a note's totals and row count without re-rendering (keeps focus while typing)
function refreshNote(n) {
  const card = $(`.note[data-note="${n.id}"]`); if (!card) return;
  card.querySelector('tfoot')?.remove();
  card.querySelector('.note-table').insertAdjacentHTML('beforeend', noteFoot(n));
  card.querySelector('.note-count').textContent = `${n.rows.length} row${n.rows.length === 1 ? '' : 's'}`;
}

function addNoteRow(n, focusCol = 0) {
  const r = { id: uid(), cells: n.cols.map(() => '') };
  n.rows.push(r); save(); render();
  focusNoteCell(n.id, r.id, focusCol);
}
function focusNoteCell(nid, rid, col) {
  const el = $(`[data-n="${nid}"][data-r="${rid}"][data-c="${col}"]`);
  (el?._dd || el)?.focus();
}
function deleteNoteRow(n, rid) {
  const i = n.rows.findIndex(r => r.id === rid); if (i < 0) return;
  const [row] = n.rows.splice(i, 1);
  save(); render();
  toast('Row deleted', false, () => { n.rows.splice(i, 0, row); save(); render(); });
}

function noteMenu(el) {
  const n = noteById(el.dataset.n); if (!n) return;
  const ci = noteCheckIdx(n), ticked = ci < 0 ? 0 : n.rows.filter(r => r.cells[ci] === '1').length;
  const items = [{ label: 'Edit title, colour & columns', icon: ic('columns'), run: () => openNote(n.id) }];
  if (ci >= 0) items.push({ label: ticked ? `Remove ${ticked} ticked row${ticked === 1 ? '' : 's'}` : 'No ticked rows', icon: ic('eraser'), disabled: !ticked, run: () => {
    const before = n.rows.slice();
    n.rows = n.rows.filter(r => r.cells[ci] !== '1'); save(); render();
    toast(`Removed ${ticked} ticked row${ticked === 1 ? '' : 's'}`, false, () => { n.rows = before; save(); render(); });
  } });
  items.push({ label: 'Duplicate note', icon: ic('note'), run: () => {
    const i = state.notes.indexOf(n);
    state.notes.splice(i + 1, 0, { ...structuredClone(n), id: uid(), title: `${n.title || 'Untitled note'} (copy)`, rows: n.rows.map(r => ({ id: uid(), cells: [...r.cells] })) });
    save(); render(); toast('Note duplicated');
  } });
  items.push({ label: 'Delete note', icon: ic('trash'), run: () => {
    const i = state.notes.indexOf(n);
    state.notes.splice(i, 1); save(); render();
    toast(`Deleted ${n.title || 'note'}`, false, () => { state.notes.splice(i, 0, n); save(); render(); });
  } });
  Controls.menu(el, items);
}

// --- new / edit note dialog
const noteModal = $('#noteModal'), noteForm = $('#noteForm');
const NOTE_PRESETS = [
  { label: 'Simple list', cols: [['Item', 'text'], ['Amount', 'amount']] },
  { label: 'Shopping list', cols: [['Item', 'text'], ['Price', 'amount'], ['Bought', 'check']] },
  { label: 'Planned costs', cols: [['Item', 'text'], ['Amount', 'amount'], ['Date', 'date'], ['Done', 'check']] },
  { label: 'Split costs', cols: [['Item', 'text'], ['Who paid', 'text'], ['Amount', 'amount']] },
];
let noteCtx = null; // { id, color, count, cols, oldCount }

function openNote(id = null) {
  const n = id ? noteById(id) : null;
  noteCtx = n
    ? { id, color: n.color, count: n.cols.length, oldCount: n.cols.length, cols: n.cols.map(c => ({ ...c })) }
    : { id: null, color: PALETTE[state.notes.length % PALETTE.length], count: 2, oldCount: 0, cols: NOTE_PRESETS[0].cols.map(([name, type]) => ({ name, type })) };
  $('#noteModalTitle').textContent = n ? 'Edit note' : 'New note';
  $('#noteError').hidden = true;
  $('#notePresetField').hidden = !!n;
  $('#notePresets').innerHTML = NOTE_PRESETS.map((p, i) => `<button type="button" class="preset${i === 0 ? ' on' : ''}" data-p="${i}" aria-pressed="${i === 0}">
      <b>${esc(p.label)}</b><small>${p.cols.map(c => esc(c[0])).join(' · ')}</small></button>`).join('');
  noteForm.elements.title.value = n?.title ?? '';
  $('#noteSwatches').innerHTML = PALETTE.map(c => `<button type="button" class="sw${c === noteCtx.color ? ' on' : ''}" data-color="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === noteCtx.color}"></button>`).join('');
  drawNoteCols();
  noteModal.showModal();
  noteForm.elements.title.focus();
}
function syncNoteCols() {
  $$('#noteCols .col-row').forEach((row, i) => {
    noteCtx.cols[i] = { name: row.querySelector('input').value, type: row.querySelector('select').value };
  });
}
function drawNoteCols() {
  while (noteCtx.cols.length < noteCtx.count) noteCtx.cols.push({ name: '', type: 'text' });
  $('#noteCount').innerHTML = [2, 3, 4].map(k => `<button type="button" role="radio" aria-checked="${k === noteCtx.count}" class="${k === noteCtx.count ? 'on' : ''}" data-count="${k}">${k} columns</button>`).join('');
  $('#noteCols').innerHTML = noteCtx.cols.slice(0, noteCtx.count).map((c, i) => `<div class="col-row">
      <span class="col-n">${i + 1}</span>
      <input value="${esc(c.name)}" maxlength="24" placeholder="Column ${i + 1}" aria-label="Column ${i + 1} name" autocomplete="off">
      <select aria-label="Column ${i + 1} type">${Object.entries(NOTE_TYPES).map(([k, l]) => `<option value="${k}"${k === c.type ? ' selected' : ''}>${l}</option>`).join('')}</select>
    </div>`).join('');
  Controls.enhance($('#noteCols'));
  const loses = noteCtx.oldCount > noteCtx.count;
  $('#noteColsHint').textContent = loses
    ? `Removing column${noteCtx.oldCount - noteCtx.count > 1 ? 's' : ''} ${noteCtx.cols.slice(noteCtx.count, noteCtx.oldCount).map(c => `"${c.name || 'untitled'}"`).join(', ')} deletes what's in ${noteCtx.oldCount - noteCtx.count > 1 ? 'them' : 'it'}.`
    : 'Amount columns get a total. Checkbox columns let you tick items off.';
  $('#noteColsHint').classList.toggle('warn-text', loses);
}
$('#noteCount').addEventListener('click', ev => {
  const b = ev.target.closest('[data-count]'); if (!b) return;
  syncNoteCols(); noteCtx.count = +b.dataset.count; drawNoteCols();
  $(`#noteCount [data-count="${noteCtx.count}"]`).focus();
});
$('#notePresets').addEventListener('click', ev => {
  const b = ev.target.closest('.preset'); if (!b) return;
  const p = NOTE_PRESETS[+b.dataset.p];
  noteCtx.cols = p.cols.map(([name, type]) => ({ name, type })); noteCtx.count = p.cols.length;
  $$('#notePresets .preset').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  if (!noteForm.elements.title.value.trim()) noteForm.elements.title.value = p.label;
  drawNoteCols();
});
$('#noteSwatches').addEventListener('click', ev => {
  const b = ev.target.closest('.sw'); if (!b) return;
  noteCtx.color = b.dataset.color;
  $$('.sw', $('#noteSwatches')).forEach(s => { s.classList.toggle('on', s === b); s.setAttribute('aria-pressed', s === b); });
});
noteForm.addEventListener('submit', ev => {
  ev.preventDefault();
  syncNoteCols();
  const cols = noteCtx.cols.slice(0, noteCtx.count).map((c, i) => ({ name: c.name.trim().slice(0, 24) || `Column ${i + 1}`, type: c.type }));
  const title = noteForm.elements.title.value.trim().slice(0, 60);
  if (noteCtx.id) {
    const n = noteById(noteCtx.id);
    const convert = (from, to, v) => from === to ? v : (from === 'check' || to === 'check') ? '' : cleanCell(to, v);
    n.rows.forEach(r => { r.cells = cols.map((c, i) => i < n.cols.length ? convert(n.cols[i].type, c.type, r.cells[i]) : ''); });
    Object.assign(n, { title, color: noteCtx.color, cols });
  } else {
    state.notes.unshift({ id: uid(), title, color: noteCtx.color, cols, rows: [0, 1, 2].map(() => ({ id: uid(), cells: cols.map(() => '') })) });
  }
  const isNew = !noteCtx.id;
  save(); noteModal.close();
  if (ui.view !== 'notes') ui.view = 'notes';
  render();
  if (isNew) { const n = state.notes[0]; focusNoteCell(n.id, n.rows[0].id, 0); }
  toast(isNew ? 'Note created' : 'Note saved');
});

// inline editing
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.classList.contains('note-title')) { const n = noteById(t.dataset.n); if (n) { n.title = t.value.slice(0, 60); save(); } return; }
  if (!t.classList.contains('nc')) return;
  const n = noteById(t.dataset.n), r = n?.rows.find(x => x.id === t.dataset.r);
  if (!r) return;
  const type = n.cols[+t.dataset.c].type;
  if (type === 'amount') t.setAttribute('aria-invalid', t.value.trim() !== '' && parseAmt(t.value) === null);
  r.cells[+t.dataset.c] = cleanCell(type, t.value);
  save();
  if (type === 'amount') refreshNote(n);
});
// date cells (custom picker fires change on its hidden input)
document.addEventListener('change', ev => {
  const t = ev.target;
  if (!t.classList.contains('nc') || t.type !== 'hidden') return;
  const n = noteById(t.dataset.n), r = n?.rows.find(x => x.id === t.dataset.r);
  if (r) { r.cells[+t.dataset.c] = cleanCell('date', t.value); save(); }
});
// tidy amounts when leaving the cell: "12" → "12.00"
document.addEventListener('focusout', ev => {
  const t = ev.target;
  if (!t.classList?.contains('amt')) return;
  const v = parseAmt(t.value);
  if (v !== null && t.value !== v.toFixed(2)) { t.value = v.toFixed(2); t.dispatchEvent(new Event('input', { bubbles: true })); }
});
// Enter moves down a row (adding one at the end), like a spreadsheet
document.addEventListener('keydown', ev => {
  const t = ev.target;
  if (ev.key !== 'Enter' || !t.classList?.contains('nc') || ev.isComposing) return;
  ev.preventDefault();
  const n = noteById(t.dataset.n), i = n.rows.findIndex(r => r.id === t.dataset.r), col = +t.dataset.c;
  if (i < n.rows.length - 1) focusNoteCell(n.id, n.rows[i + 1].id, col);
  else addNoteRow(n, col);
});

// ---------------------------------------------------------------- settings
function viewSettings() {
  const cur = state.settings.currency;
  const list = CURRENCIES.includes(cur) ? CURRENCIES : [cur, ...CURRENCIES];
  return pageHead('Settings', 'Preferences & your data') + `
  <div class="set-grid">
    <div class="card">
      <div class="card-head"><h3>Preferences</h3></div>
      <div class="set-row"><div><div class="lbl">Dark mode</div><div class="hint">Easier on the eyes at night.</div></div>
        <div class="switch-wrap"><span>${state.settings.theme === 'dark' ? 'ON' : 'OFF'}</span>
          <button class="switch" role="switch" aria-checked="${state.settings.theme === 'dark'}" aria-label="Dark mode" data-act="theme"></button></div></div>
      <div class="set-row"><div><div class="lbl">Currency</div><div class="hint">How amounts are shown.</div></div>
        <select class="select" id="sCurrency">${list.map(c => `<option ${c === cur ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="set-row"><div><div class="lbl">"Due soon" window</div><div class="hint">Days ahead the bell and yellow tags warn you.</div></div>
        <input class="select" id="sSoon" type="number" min="1" max="60" value="${state.settings.soonDays}"></div>
      ${updateRow()}
    </div>
    <div class="card">
      <div class="card-head"><h3>Your data</h3></div>
      <div class="set-row"><div><div class="lbl">Export report</div><div class="hint">Excel spreadsheet or PDF report of your expenses and upcoming deductions.</div></div>
        <button class="btn" data-act="export-report">${ic('download')}Excel / PDF</button></div>
      <div class="set-row"><div><div class="lbl">Back up</div><div class="hint">Save everything to a .json file you can keep or move to another PC.</div></div>
        <button class="btn" data-act="export">${ic('download')}Export</button></div>
      <div class="set-row"><div><div class="lbl">Restore</div><div class="hint">Load a backup file. Replaces what's here now.</div></div>
        <button class="btn" data-act="import">${ic('upload')}Import</button></div>
      <div class="set-row"><div><div class="lbl">Sample data</div><div class="hint">Add a set of example bills to try things out.</div></div>
        <button class="btn" data-act="sample">${ic('sparkle')}Load</button></div>
      <div class="set-row"><div><div class="lbl">Erase everything</div><div class="hint">Deletes all expenses from this computer. Export first if unsure.</div></div>
        <button class="btn danger" data-act="wipe">${ic('trash')}Erase</button></div>
    </div>
  </div>
  <p class="hint" style="margin-top:24px">Data is stored locally inside the RECUR app window on this computer — nothing is sent anywhere.${Updater.repo ? ' RECUR only asks GitHub for the newest version number.' : ''}</p>`;
}

// ---------------------------------------------------------------- bell + sidebar
function renderBell() {
  const t = today(), list = [...overdueAll(), ...unpaid(upcoming(t, addDays(t, state.settings.soonDays)))];
  const c = $('#bellCount');
  c.hidden = !list.length; c.textContent = list.length > 99 ? '99+' : list.length;
  $('#bellPop').innerHTML = `<h4>Unpaid · next ${state.settings.soonDays} days</h4>` + (list.length
    ? list.map(({ e, d }) => `<div class="pop-row"><div class="grow"><div class="nm">${esc(e.name)}</div><div class="sub">${esc(fmtLong(d))} · ${esc(amtText(e, d))}</div>
        <div style="margin-top:4px">${dueTag(e, d)}</div></div>${payBtn(e, d, true)}</div>`).join('')
    : '<div class="empty-mini">Nothing left to pay. Relax.</div>');
}
function renderNextUp() {
  const t = today(), n = unpaid(upcoming(t, addDays(t, 400)))[0];
  // the whole card is a button: opens that expense's history (or the add form when there's nothing yet)
  $('#nextUp').innerHTML = n
    ? `<button type="button" class="nu-open" data-act="history" data-id="${esc(n.e.id)}" title="View ${esc(n.e.name)} history"><div class="k">Next up · ${whenLabel(n.d)}</div><div class="n">${esc(n.e.name)}</div><div class="d">${esc(amtText(n.e, n.d))} · ${fmtShort(n.d)}</div></button>`
    : `<button type="button" class="nu-open" data-act="add" title="Add an expense"><div class="k">Next up</div><div class="n">Nothing yet</div><div class="d">Add an expense</div></button>`;
}

// ---------------------------------------------------------------- modal
const modal = $('#modal'), form = $('#expForm');
let editingId = null;

function openForm(id = null) {
  editingId = id;
  const e = id ? state.expenses.find(x => x.id === id) : null;
  $('#modalTitle').textContent = e ? 'Edit expense' : 'Add expense';
  $('#delBtn').hidden = !e;
  $('#formHist').hidden = !e || histModal.open; // already showing it underneath
  $('#formError').hidden = true;
  form.elements.name.value = e?.name ?? '';
  form.amount.value = e?.amount ?? '';
  form.freq.value = e?.freq ?? 'monthly';
  form.start.value = e?.start ?? toISO(today());
  form.end.value = e?.end ?? '';
  const cats = state.lists.categories;
  fillListSelect('cat', e?.category ?? (cats.find(c => c.name === 'Other') || cats[0]).name);
  fillListSelect('acct', e?.account ?? '');
  form.autopay.checked = e ? !!e.autopay : true;
  form.varies.checked = !!e?.varies;
  form.autoEst.checked = e?.varies ? !!e.autoEst : true; // on by default when first switching to varying
  syncVaries();
  form.notes.value = e?.notes ?? '';
  dupOk = false;
  syncDupHint();
  Controls.refresh(form);
  modal.showModal();
  form.elements.name.focus();
}

// Category / Paid from dropdowns, fed by the Lists page, plus a "+ New…" shortcut
const NEW = '__new__';
function fillListSelect(kind, value) {
  const sel = kind === 'cat' ? form.category : form.account, k = LIST_KIND[kind];
  const names = state.lists[k.key].map(x => x.name);
  if (value && !names.includes(value)) names.push(value);
  sel.innerHTML = (kind === 'acct' ? '<option value="">— None —</option>' : '')
    + names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')
    + `<option value="${NEW}">+ New ${k.one}…</option>`;
  sel.value = value;
  sel.dataset.prev = value;
  Controls.refresh(form);
}
for (const [kind, sel] of [['cat', form.category], ['acct', form.account]]) {
  sel.addEventListener('change', () => {
    if (sel.value !== NEW) { sel.dataset.prev = sel.value; return; }
    fillListSelect(kind, sel.dataset.prev); // put the old choice back until the new one is saved
    openItem(kind, 'add', null, name => fillListSelect(kind, name));
  });
}

form.addEventListener('submit', ev => {
  ev.preventDefault();
  const err = msg => { const p = $('#formError'); p.textContent = msg; p.hidden = false; };
  const name = form.elements.name.value.trim(), amount = parseFloat(form.amount.value);
  if (!name) return err('Give it a name.');
  if (!(amount > 0)) return err(form.varies.checked ? 'Enter a typical amount (your best guess) greater than 0.' : 'Enter an amount greater than 0.');
  if (!form.start.value) return err('Pick a deduction date.');
  if (form.end.value && form.end.value < form.start.value) return err('End date is before the deduction date.');
  // when editing, only ask if the name was changed (an existing duplicate you kept on purpose stays quiet)
  const renamed = !editingId || normName(state.expenses.find(x => x.id === editingId).name) !== normName(name);
  const dup = renamed && sameName(name)[0];
  if (dup && !dupOk) return askDuplicate(dup, !editingId);
  dupOk = false;
  const data = {
    name, amount: Math.round(amount * 100) / 100, freq: form.freq.value, start: form.start.value, end: form.end.value || '',
    category: form.category.value || 'Other', account: form.account.value, autopay: form.autopay.checked, notes: form.notes.value.trim(),
    varies: form.varies.checked, autoEst: form.autoEst.checked,
  };
  if (editingId) {
    const e = state.expenses.find(x => x.id === editingId);
    // keep the old amount for deadlines already past, unless nothing has come due yet
    if (e.amount !== data.amount && occurrencesBetween({ ...e, active: true }, fromISO(e.start), addDays(today(), -1)).length) {
      const log = Array.isArray(e.amountLog) ? e.amountLog : (e.amountLog = []), t = toISO(today());
      if (!log.some(x => x.to === t)) log.push({ to: t, amount: e.amount });
      log.sort((a, b) => (a.to < b.to ? -1 : 1));
    }
    Object.assign(e, data);
  }
  else state.expenses.push({ id: uid(), active: true, created: toISO(today()), ...data });
  save(); modal.close(); render();
  toast(editingId ? 'Saved changes' : `Added ${name}`);
});
// ---- name: suggest what's already listed, and warn about a duplicate name
const normName = s => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
const sameName = name => state.expenses.filter(x => x.id !== editingId && normName(x.name) === normName(name));
const expMeta = x => [amtText(x, nextDue(x) || today()), FREQS[x.freq].label.toLowerCase(), x.category, x.active ? '' : 'paused'].filter(Boolean).join(' · ');
Controls.suggest(form.elements.name, {
  title: 'Already listed',
  find: q => {
    const n = normName(q);
    return state.expenses.filter(x => x.id !== editingId && normName(x.name).includes(n))
      .sort((a, b) => (normName(b.name) === n) - (normName(a.name) === n) || normName(b.name).startsWith(n) - normName(a.name).startsWith(n) || a.name.localeCompare(b.name))
      .slice(0, 6).map(x => ({ label: x.name, meta: expMeta(x), tag: normName(x.name) === n ? 'Same name' : '', id: x.id }));
  },
  pick: it => { form.elements.name.value = it.label; syncDupHint(); },
});
function syncDupHint() {
  const dup = sameName(form.elements.name.value)[0], h = $('#dupHint');
  h.hidden = !dup;
  if (dup) h.innerHTML = `${ic('alert')}<span><b>${esc(dup.name)}</b> is already listed (${esc(expMeta(dup))}). <button type="button" class="link-btn" data-dup-open="${dup.id}">Edit that one instead</button></span>`;
}
form.elements.name.addEventListener('input', syncDupHint);
// switch the form over to the existing expense
function openExisting(id) { modal.close(); dupModal.close(); openForm(id); }
$('#dupHint').addEventListener('click', ev => { const b = ev.target.closest('[data-dup-open]'); if (b) openExisting(b.dataset.dupOpen); });

const dupModal = $('#dupModal');
let dupOk = false; // the user said "add anyway" for this save
function askDuplicate(dup, adding) {
  $('#dupMsg').innerHTML = `You already have an expense called <b>${esc(dup.name)}</b> — ${esc(expMeta(dup))}${nextDue(dup) ? `, next on ${esc(fmtLong(nextDue(dup)))}` : ''}.<br><br>${adding ? 'Add another one with the same name anyway?' : 'Save this one with the same name anyway?'}`;
  $('#dupGo').innerHTML = `${ic('check')}${adding ? 'Add anyway' : 'Save anyway'}`;
  $('#dupOpen').dataset.id = dup.id;
  dupModal.showModal();
  $('#dupOpen').focus();
}
$('#dupGo').addEventListener('click', () => { dupModal.close(); dupOk = true; form.requestSubmit(); });
$('#dupOpen').addEventListener('click', ev => openExisting(ev.currentTarget.dataset.id));

$('#formHist').addEventListener('click', () => { const id = editingId; modal.close(); openHistory(id); });
$('#delBtn').addEventListener('click', () => { if (editingId && removeExpense(editingId)) modal.close(); });
// Tock peeks over the top edge of each modal, waves, then idles (layout: .tock-peek in app.css).
// The svg's bottom edge is the modal's top edge and clips what's below it, so he rises from behind the modal.
// All motion is SMIL (<animate>/<animateTransform>) so it's redrawn as vectors every frame: CSS-animated svg
// parts get flattened to bitmaps by Chromium and look blurry/jagged. Timeline: entrance 0-1.6s (rises,
// hesitates with just his eyes over the edge, pops up with a little overshoot), then a 7s loop from 1.6s
// (waves both arms with a grin, arms tuck away, glances at the form, blinks) and a slow bob. His head
// stays upright (no rotation). Head centre (100,128); the arms' shoulders are at (136,132) and (64,132).
const SPL = n => Array(n).fill('.42 0 .58 1').join(';');
const LOOP = 'begin="1.6s" dur="7s" repeatCount="indefinite"';
const TOCK_PEEK = `<svg class="tock-peek" viewBox="-12 20 224 130" width="269" height="156" aria-hidden="true">
  <g transform="translate(0 130)">
    <animateTransform attributeName="transform" type="translate" dur="1.6s" fill="freeze" calcMode="spline"
      values="0 130;0 130;0 16;0 12;0 -6;0 0" keyTimes="0;.1;.46;.64;.86;1" keySplines="${SPL(5)}"/>
    <g>
      <animateTransform attributeName="transform" type="translate" begin="1.6s" dur="5.2s" repeatCount="indefinite" calcMode="spline"
        values="0 0;0 -2.5;0 0" keyTimes="0;.5;1" keySplines="${SPL(2)}"/>
      <g>
        <!-- two waving arms, mirror images: drawn before the head; at rest they're swung down behind the modal -->
        ${[1, -1].map(s => { const x = v => 100 + s * (v - 100), r = v => s * v, sh = `${x(136)} 132`; return `
        <g transform="rotate(${r(200)} ${sh})">
          <animateTransform attributeName="transform" type="rotate" ${LOOP} calcMode="spline"
            values="${[200, 0, -14, 10, -14, 10, -4, 200, 200].map(a => `${r(a)} ${sh}`).join(';')}"
            keyTimes="0;.06;.09;.12;.15;.18;.21;.28;1" keySplines="${SPL(8)}"/>
          <g fill="none" stroke-linecap="round">${LIMB(`M${x(136)} 132 C${x(152)} 134 ${x(164)} 128 ${x(170)} 116`)}</g>
          <circle cx="${x(172)}" cy="109" r="7.5" fill="#F8F5EF" stroke="#1D1D1B" stroke-width="3"/>        </g>`; }).join('')}
        <g>
          <g transform="translate(100 128) scale(.55) translate(-150 -150)">
            <g transform="translate(104 78) rotate(-32)"><path d="M-26 14 Q-26 -20 0 -20 Q26 -20 26 14 Z" fill="#EAC119" stroke="#1D1D1B" stroke-width="6" stroke-linejoin="round"/><rect x="-30" y="11" width="60" height="8" rx="4" fill="#EAC119" stroke="#1D1D1B" stroke-width="6"/></g>
            <g transform="translate(196 78) rotate(32)"><path d="M-26 14 Q-26 -20 0 -20 Q26 -20 26 14 Z" fill="#EAC119" stroke="#1D1D1B" stroke-width="6" stroke-linejoin="round"/><rect x="-30" y="11" width="60" height="8" rx="4" fill="#EAC119" stroke="#1D1D1B" stroke-width="6"/></g>
            <circle cx="158" cy="158" r="74" fill="#1D1D1B"/>
            <circle cx="150" cy="150" r="74" fill="#ED773C" stroke="#1D1D1B" stroke-width="7"/>
            <circle cx="150" cy="152" r="54" fill="#F8F5EF" stroke="#1D1D1B" stroke-width="6"/>
            <g stroke="#1D1D1B" stroke-width="6" stroke-linecap="round"><path d="M150 104v8M150 192v8M102 152h8M190 152h8"/></g>
            <ellipse cx="121" cy="166" rx="8" ry="5" fill="#EAA7C7"/><ellipse cx="179" cy="166" rx="8" ry="5" fill="#EAA7C7"/>
            <!-- face 1: eyes open, small smile; glances at the form and blinks -->
            <g opacity="1"><animate attributeName="opacity" ${LOOP} values="1;1;0;0;1;1" keyTimes="0;.04;.06;.25;.27;1"/>
              <g><animateTransform attributeName="transform" type="translate" ${LOOP} calcMode="spline"
                  values="0 0;0 0;-6 5;-6 5;0 0;0 0" keyTimes="0;.36;.40;.52;.56;1" keySplines="${SPL(5)}"/>
                <g transform="translate(150 148)"><g><animateTransform attributeName="transform" type="scale" ${LOOP}
                    values="1 1;1 1;1 .1;1 1;1 1" keyTimes="0;.62;.64;.66;1"/>
                  <g transform="translate(-150 -148)"><ellipse cx="134" cy="148" rx="7" ry="9.5" fill="#1D1D1B"/><ellipse cx="166" cy="148" rx="7" ry="9.5" fill="#1D1D1B"/>
                    <circle cx="136.5" cy="144.5" r="2.6" fill="#F8F5EF"/><circle cx="168.5" cy="144.5" r="2.6" fill="#F8F5EF"/></g></g></g></g>
              <path d="M138 167 Q150 178 162 167" fill="none" stroke="#1D1D1B" stroke-width="6" stroke-linecap="round"/></g>
            <!-- face 2: closed happy eyes, big grin, while waving -->
            <g opacity="0"><animate attributeName="opacity" ${LOOP} values="0;0;1;1;0;0" keyTimes="0;.04;.06;.25;.27;1"/>
              <g stroke="#1D1D1B" stroke-width="6" stroke-linecap="round" fill="none"><path d="M126 152 Q134 142 142 152"/><path d="M158 152 Q166 142 174 152"/></g>
              <path d="M134 162 Q150 192 166 162 Z" fill="#1D1D1B" stroke="#1D1D1B" stroke-width="3" stroke-linejoin="round"/>
              <path d="M142 174 Q150 168 158 174 Q150 184 142 174Z" fill="#EAA7C7"/></g>
          </g>
        </g>
      </g>
    </g>
  </g>
</svg>`;
// each time a modal opens: restart Tock's timeline, and hide him if there isn't room above the modal
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
function tockOnOpen(d) {
  const s = d.querySelector('.tock-peek');
  if (!s || !d.open) return;
  // the bounce-in starts scaled down, so measure the top edge at full size (it scales about its centre)
  const r = d.getBoundingClientRect();
  d.classList.toggle('tock-off', r.top + r.height / 2 - d.offsetHeight / 2 < 104);
  if (reduceMotion.matches) { s.pauseAnimations(); s.setCurrentTime(1.6 + 3.5); }   // still: settled, arm tucked
  else { s.unpauseAnimations(); s.setCurrentTime(0); }
}
// Bounce in / out (keyframes in app.css). close() first plays .closing, then really closes; until then
// .open reads false, so the rest of the app treats it as closed straight away. Escape goes through the
// same path. Reopening mid-close finishes the close at once.
const MODAL_OUT_MS = 200;
const dlg = HTMLDialogElement.prototype;
const realClose = dlg.close, realShowModal = dlg.showModal;
const realOpen = Object.getOwnPropertyDescriptor(dlg, 'open').get;
function finishClose(d, v) { clearTimeout(d._outT); d.classList.remove('closing'); if (realOpen.call(d)) realClose.call(d, v); }
$$('dialog.modal').forEach(d => {
  Object.defineProperty(d, 'open', { configurable: true, get() { return realOpen.call(this) && !this.classList.contains('closing'); } });
  d.close = function (v) {
    if (!this.open) return;
    if (reduceMotion.matches) return finishClose(this, v);
    this.classList.add('closing');
    this._outV = v;
    this._outT = setTimeout(() => finishClose(this, v), MODAL_OUT_MS + 80);   // fallback if animationend never comes
  };
  d.addEventListener('animationend', ev => { if (ev.target === d && ev.animationName === 'modal-bounce-out') finishClose(d, d._outV); });
  d.showModal = function () { if (this.classList.contains('closing')) finishClose(this); return realShowModal.call(this); };
  d.addEventListener('cancel', ev => { ev.preventDefault(); d.close(); });
  d.addEventListener('close', () => { clearTimeout(d._outT); d.classList.remove('closing'); });
  if (d.id !== 'dupModal') {   // dupModal clips sideways (long names), so no Tock there
    d.insertAdjacentHTML('beforeend', TOCK_PEEK);
    // showModal() sets the open attribute; this runs right after it, before the next paint
    new MutationObserver(() => tockOnOpen(d)).observe(d, { attributes: true, attributeFilter: ['open'] });
  }
  d.addEventListener('close', () => Controls.close());
  // Close on the backdrop only when the press both started and ended there: pressing inside
  // the modal (e.g. selecting text) and releasing outside fires a click on the dialog too.
  let downOut = false, upOut = false;
  d.addEventListener('pointerdown', ev => { downOut = ev.target === d; });
  d.addEventListener('pointerup', ev => { upOut = ev.target === d; });
  d.addEventListener('click', ev => {
    if (ev.target.closest('[data-close]')) return d.close();
    if (ev.target === d && downOut && upOut) d.close();
    downOut = upOut = false;
  });
});

// "Amount changes each time": relabel the amount as an estimate and show the extra option
function syncVaries() {
  const on = form.varies.checked;
  $('#variesMore').hidden = !on;
  $('#f-amount-label').innerHTML = on ? 'Typical amount <em>your estimate</em>' : 'Amount';
}
form.varies.addEventListener('change', syncVaries);

// ---------------------------------------------------------------- real amount of one bill
const amtModal = $('#amtModal'), amtForm = $('#amtForm');
let amtCtx = null; // { e, iso, mode: 'pay' | 'set' }

const setAmtBtn = (e, d) => `<button class="icon-btn sm${isEstimate(e, d) ? ' est-btn' : ''}" data-act="set-amt" data-id="${e.id}" data-date="${toISO(d)}"
  title="${isEstimate(e, d) ? 'Set the real amount for this bill' : `Change this bill's amount (${esc(money(amtFor(e, d)))})`}" aria-label="Set amount for ${esc(fmtLong(d))}">${ic('dollar')}</button>`;

function openAmount(e, iso, mode) {
  const d = fromISO(iso), real = actualOf(e, d), est = estimateOf(e);
  amtCtx = { e, iso, mode };
  $('#amtTitle').textContent = mode === 'pay' ? 'How much was it?' : 'Set bill amount';
  $('#amtMsg').innerHTML = `<b>${esc(e.name)}</b> · ${esc(fmtLong(d))}`;
  $('#amtHint').textContent = `Estimate: ${money(est)}${e.autoEst && Object.keys(actualMap(e)).length ? ' (average of your last real amounts)' : ''}. Press Enter to ${real === null ? 'use it' : 'keep this amount'}.`;
  $('#amtError').hidden = true;
  amtForm.amount.value = (real ?? est).toFixed(2);
  $('#amtGo').innerHTML = mode === 'pay' ? `${ic('check')}Save &amp; mark paid` : `${ic('check')}Save amount`;
  $('#amtClear').hidden = mode === 'pay' || real === null;
  amtModal.showModal();
  amtForm.amount.focus(); amtForm.amount.select();
}
amtForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const v = parseFloat(amtForm.amount.value);
  if (!(v >= 0) || amtForm.amount.value.trim() === '') { $('#amtError').textContent = 'Enter the amount (0 or more).'; $('#amtError').hidden = false; return; }
  const { e, iso, mode } = amtCtx, m = actualMap(e), before = m[iso], wasPaid = !!paidMap(e)[iso];
  m[iso] = round2(v);
  if (mode === 'pay') paidMap(e)[iso] = toISO(today());
  save(); amtModal.close(); render();
  toast(mode === 'pay' ? `${e.name} · ${fmtShort(fromISO(iso))} paid · ${money(m[iso])}` : `${e.name} · ${fmtShort(fromISO(iso))} set to ${money(m[iso])}`, false, () => {
    if (before === undefined) delete m[iso]; else m[iso] = before;
    if (mode === 'pay' && !wasPaid) delete paidMap(e)[iso];
    save(); render();
  });
});
$('#amtClear').addEventListener('click', () => {
  const { e, iso } = amtCtx, m = actualMap(e), before = m[iso];
  delete m[iso];
  save(); amtModal.close(); render();
  toast(`${e.name} · ${fmtShort(fromISO(iso))} back to estimate`, false, () => { m[iso] = before; save(); render(); });
});
// marking a varying bill paid asks for the real amount first; un-marking just un-marks
function payOrAsk(id, iso) {
  const e = state.expenses.find(x => x.id === id);
  if (e?.varies && !paidMap(e)[iso]) openAmount(e, iso, 'pay');
  else togglePaid(id, iso);
}

function removeExpense(id) {
  const e = state.expenses.find(x => x.id === id);
  if (!e || !confirm(`Delete "${e.name}"? This can't be undone.`)) return false;
  state.expenses = state.expenses.filter(x => x.id !== id);
  save(); render(); toast(`Deleted ${e.name}`);
  return true;
}

// ---------------------------------------------------------------- export (Excel / PDF)
const exportModal = $('#exportModal'), exportForm = $('#exportForm');
const exportFmt = () => exportForm.querySelector('input[name=fmt]:checked').value;

function exportList() {
  const scope = exportForm.elements.scope.value;
  if (scope === 'active') return state.expenses.filter(e => e.active && !isEnded(e));
  if (scope === 'filtered') return filteredExpenses();
  return state.expenses;
}
function updateExportHint() {
  const list = exportList(), months = +exportForm.elements.months.value;
  const n = Exporter.countSchedule(list, months);
  const what = `<b>${list.length}</b> expense${list.length === 1 ? '' : 's'} and <b>${n}</b> upcoming deduction${n === 1 ? '' : 's'}.`;
  $('#exportHint').innerHTML = !list.length ? 'No expenses match — pick a different option.'
    : exportFmt() === 'xlsx'
      ? `${what} Saves an .xlsx file to your Downloads folder. It opens in Excel, Google Sheets or LibreOffice.`
      : `${what} A print window opens — set the printer to <b>Save as PDF</b>, then click Save.`;
  $('#exportGo').disabled = !list.length;
}
function openExport() {
  if (!state.expenses.length) return toast('Add an expense first', true);
  const s = exportForm.elements.scope, active = state.expenses.filter(e => e.active && !isEnded(e)).length;
  s.options[0].text = `All expenses (${state.expenses.length})`;
  s.options[1].text = `Active only (${active})`;
  s.options[2].text = hasFilters() ? `Matching list filters (${filteredExpenses().length})` : 'Matching list filters (none set)';
  s.options[2].disabled = !hasFilters();
  if (s.value === 'filtered' && !hasFilters()) s.value = 'all';
  if (ui.view === 'expenses' && hasFilters()) s.value = 'filtered';
  Controls.refresh(exportForm);
  updateExportHint();
  exportModal.showModal();
  exportForm.querySelector('input[name=fmt]:checked').focus();
}
exportForm.addEventListener('change', updateExportHint);
exportForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const list = exportList(), months = +exportForm.elements.months.value;
  if (!list.length) return;
  exportModal.close();
  if (exportFmt() === 'xlsx') { Exporter.xlsx(list, months); toast('Excel file saved to Downloads'); }
  else Exporter.pdf(list, months);
});

// ---------------------------------------------------------------- data in/out
function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'RECUR', version: 1, exported: new Date().toISOString(), ...state }, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `recur-backup-${toISO(today())}.json` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Backup saved to Downloads');
}
$('#importFile').addEventListener('change', async ev => {
  const file = ev.target.files[0]; ev.target.value = '';
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.expenses)) throw new Error('no expenses list');
    const iso = /^\d{4}-\d{2}-\d{2}$/;
    const clean = d.expenses.filter(e => e && e.name && +e.amount > 0 && FREQS[e.freq] && iso.test(e.start)).map(e => ({
      id: String(e.id || uid()), name: String(e.name).slice(0, 60), amount: +e.amount, freq: e.freq, start: e.start,
      end: iso.test(e.end || '') ? e.end : '', category: String(e.category || 'Other'), account: String(e.account || ''),
      autopay: !!e.autopay, notes: String(e.notes || ''), active: e.active !== false, created: e.created || toISO(today()),
      varies: !!e.varies, autoEst: !!e.autoEst,
      amountLog: (Array.isArray(e.amountLog) ? e.amountLog : []).filter(x => x && iso.test(x.to) && +x.amount > 0).map(x => ({ to: x.to, amount: round2(+x.amount) })).sort((a, b) => (a.to < b.to ? -1 : 1)),
      actual: Object.fromEntries(Object.entries(e.actual && typeof e.actual === 'object' ? e.actual : {}).filter(([k, v]) => iso.test(k) && +v >= 0).map(([k, v]) => [k, round2(+v)])),
      paid: Object.fromEntries(Object.entries(e.paid && typeof e.paid === 'object' ? e.paid : {}).filter(([k]) => iso.test(k)).map(([k, v]) => [k, String(v)])),
    }));
    const nNotes = Array.isArray(d.notes) ? ` and ${d.notes.length} note(s)` : '';
    if (!confirm(`Replace your current ${state.expenses.length} expense(s)${nNotes ? ` and ${state.notes.length} note(s)` : ''} with ${clean.length}${nNotes} from this backup?`)) return;
    state.expenses = clean;
    if (d.settings) state.settings = Object.assign(state.settings, d.settings);
    if (d.lists) state.lists = cleanLists(d.lists);
    if (Array.isArray(d.notes)) state.notes = cleanNotes(d.notes);
    save(); applyTheme(); render(); toast(`Imported ${clean.length} expenses`);
  } catch { toast("That file isn't a RECUR backup", true); }
});

function loadSample() {
  const t = today(), y = t.getFullYear(), m = t.getMonth(), on = day => toISO(new Date(y, m, Math.min(day, daysInMonth(y, m))));
  const s = (name, amount, freq, start, category, autopay = true, account = 'Checking') =>
    ({ id: uid(), name, amount, freq, start, category, autopay, account, notes: '', end: '', active: true, created: toISO(t) });
  state.expenses.push(
    s('Rent', 1450, 'monthly', on(1), 'Housing', false),
    s('Electricity', 92.4, 'monthly', on(15), 'Utilities'),
    s('Water', 38, 'monthly', on(20), 'Utilities'),
    s('Internet', 69.99, 'monthly', on(9), 'Phone & Internet'),
    s('Phone plan', 45, 'monthly', on(23), 'Phone & Internet', true, 'Visa ••4021'),
    s('Streaming service', 15.49, 'monthly', on(12), 'Subscriptions', true, 'Visa ••4021'),
    s('Music app', 11.99, 'monthly', on(4), 'Subscriptions', true, 'Visa ••4021'),
    s('Cloud storage', 2.99, 'monthly', on(27), 'Subscriptions', true, 'Visa ••4021'),
    s('Gym membership', 40, 'monthly', on(5), 'Health'),
    s('Car insurance', 612, 'semiannual', toISO(addDays(t, 40)), 'Insurance'),
    s('Car loan', 329, 'monthly', on(18), 'Loans & Credit'),
    s('Online shopping membership', 139, 'yearly', toISO(addDays(t, 75)), 'Subscriptions', true, 'Visa ••4021'),
    s('Savings transfer', 200, 'biweekly', toISO(addDays(t, 3)), 'Savings'),
  );
  save(); render(); toast('Sample data loaded');
}

// ---------------------------------------------------------------- toasts
function toast(msg, warn = false, undo = null) {
  const el = document.createElement('div');
  el.className = `toast ${warn ? 'warn' : ''}`;
  el.append(msg);
  if (undo) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'toast-undo', textContent: 'Undo' });
    b.addEventListener('click', () => { el.remove(); undo(); });
    el.append(b);
  }
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), undo ? 5000 : 2600);
}

// ---------------------------------------------------------------- events
function go(view) { ui.view = view; render(); $('#view').scrollTop = 0; $('#bellPop').hidden = true; }

document.addEventListener('click', ev => {
  const nav = ev.target.closest('.nav-item');
  if (nav) return go(nav.dataset.view);
  if (!ev.target.closest('.bell-wrap')) $('#bellPop').hidden = true;
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const { act, id } = el.dataset;
  if (act === 'add') openForm();
  else if (act === 'edit') openForm(id);
  else if (act === 'delete') removeExpense(id);
  else if (act === 'pay') payOrAsk(id, el.dataset.date);
  else if (act === 'set-amt') { const e = state.expenses.find(x => x.id === id); if (e) openAmount(e, el.dataset.date, 'set'); }
  else if (act === 'chip') chipMenu(el);
  else if (act === 'history') openHistory(id);
  else if (act === 'hist-all') { histCtx.all = true; drawHistory(); }
  else if (act === 'toggle') {
    const e = state.expenses.find(x => x.id === id); e.active = !e.active; save(); render();
    toast(`${e.name} ${e.active ? 'resumed' : 'paused'}`);
  }
  else if (act === 'go') go(el.dataset.view);
  else if (act === 'exview') { ui.exView = el.dataset.v; render(); }
  else if (act === 'cal') {
    const dir = +el.dataset.dir, m = ui.calMonth;
    ui.calMonth = dir === 0 ? new Date(today().getFullYear(), today().getMonth(), 1) : new Date(m.getFullYear(), m.getMonth() + dir, 1);
    render();
  }
  else if (act === 'cal-pick') Controls.monthPicker(el, ui.calMonth, d => { ui.calMonth = d; render(); });
  else if (act === 'export') exportData();
  else if (act === 'export-report') openExport();
  else if (act === 'li-add') openItem(el.dataset.kind, 'add');
  else if (act === 'li-edit' || act === 'li-del') {
    const kind = el.dataset.kind, item = state.lists[LIST_KIND[kind].key].find(x => x.id === id);
    if (item) openItem(kind, act === 'li-edit' ? 'edit' : 'delete', item);
  }
  else if (act === 'li-move') moveItem(el.dataset.kind, id, +el.dataset.dir);
  else if (act === 'note-new') openNote();
  else if (act === 'note-menu') noteMenu(el);
  else if (act === 'note-row-add') { const n = noteById(el.dataset.n); if (n) addNoteRow(n); }
  else if (act === 'note-row-del') { const n = noteById(el.dataset.n); if (n) deleteNoteRow(n, el.dataset.r); }
  else if (act === 'note-check') {
    const n = noteById(el.dataset.n), r = n?.rows.find(x => x.id === el.dataset.r), c = +el.dataset.c;
    if (!r) return;
    r.cells[c] = r.cells[c] === '1' ? '' : '1'; save();
    el.setAttribute('aria-checked', r.cells[c] === '1');
    if (c === noteCheckIdx(n)) el.closest('tr').classList.toggle('done', r.cells[c] === '1');
    refreshNote(n);
  }
  else if (act === 'theme') {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    save(); applyTheme(); render();
    $('[data-act=theme]')?.focus();
  }
  else if (act === 'upd-later') { Updater.hide(); render(); }
  else if (act === 'upd-check') Updater.check(true, () => { if (ui.view === 'settings') render(); });
  else if (act === 'import') $('#importFile').click();
  else if (act === 'sample') loadSample();
  else if (act === 'wipe') {
    if (confirm('Erase ALL expenses from this computer? This cannot be undone.')) { state.expenses = []; save(); render(); toast('All data erased'); }
  }
});

$('#bellBtn').addEventListener('click', () => { const p = $('#bellPop'); p.hidden = !p.hidden; });

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'balInput') { state.settings.balance = t.value; save(); updateBalance(); }
  else if (t.id === 'listSearch') { ui.q = t.value; rerenderKeepFocus('listSearch'); }
  else if (t.id === 'globalSearch') { ui.q = t.value; if (ui.view !== 'expenses') ui.view = 'expenses'; rerenderKeepFocus('globalSearch'); }
  else if (t.id === 'sSoon') { const v = Math.min(60, Math.max(1, parseInt(t.value) || 7)); state.settings.soonDays = v; save(); renderBell(); }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'fCat') { ui.cat = t.value; render(); }
  else if (t.id === 'fFreq') { ui.freq = t.value; render(); }
  else if (t.id === 'fSort') { ui.sort = t.value; render(); }
  else if (t.id === 'fStatus') { ui.status = t.value; render(); }
  else if (t.id === 'fPeriod') { ui.period = t.value; render(); }
  else if (t.id === 'sCurrency') { state.settings.currency = t.value; save(); render(); toast(`Currency set to ${t.value}`); }
});
function rerenderKeepFocus(id) {
  const el = document.getElementById(id), pos = el.selectionStart;
  render();
  const again = document.getElementById(id);
  if (id === 'globalSearch') again.value = ui.q;
  again.focus(); again.setSelectionRange(pos, pos);
}

document.addEventListener('keydown', ev => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (modal.open || exportModal.open || noteModal.open || itemModal.open || amtModal.open || histModal.open || dupModal.open || typing || Controls.isOpen()) return;
  if (ev.key === 'n' || ev.key === 'N') { ev.preventDefault(); openForm(); }
  else if (ev.key === '/') { ev.preventDefault(); $('#globalSearch').focus(); }
});

// ---------------------------------------------------------------- boot
$('#f-freq').innerHTML = Object.entries(FREQS).map(([k, f]) => `<option value="${k}">${f.label}</option>`).join('');
hydrateIcons();
Controls.enhance(form);
Controls.enhance(exportForm);
Controls.enhance(itemForm);
render();
// look for a newer RECUR on GitHub; re-render only when the banner or the Settings row would change
const updCheck = () => Updater.check(false, () => { if (Updater.available() || ui.view === 'settings') render(); });
updCheck();
setInterval(updCheck, 3600e3);
{
  const t = today(), soon = upcoming(t, addDays(t, 2));
  if (soon.length) setTimeout(() => toast(`${soon.length} deduction${soon.length > 1 ? 's' : ''} due within 3 days`, true), 400);
}
// re-render when the date rolls over while the app stays open
let lastDay = toISO(today());
setInterval(() => { const d = toISO(today()); if (d !== lastDay) { lastDay = d; if (!modal.open) render(); } }, 60000);
