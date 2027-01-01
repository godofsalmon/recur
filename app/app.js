'use strict';
/* RECUR — recurring expense tracker. All data lives in this window's localStorage. */

// ---------------------------------------------------------------- helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// ids go into the page as they are, so one from a file is only kept when it looks like an id
const cleanId = v => (/^[\w-]{1,60}$/.test(v ?? '') ? String(v) : uid());
// money typed into a field, to the cent (NaN when it's blank)
const readAmt = el => round2(parseFloat(el.value));
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const isHex = c => /^#[0-9a-f]{6}$/i.test(c);
// err = errorIn('#someError'); err('Pick the date.') shows the message in that form
const errorIn = sel => msg => { const p = $(sel); p.textContent = msg; p.hidden = false; };
const billById = id => state.expenses.find(x => x.id === id);

const ICONS = {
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
  // drawn a little above the middle: a triangle's weight is at its base, so dead center looks low
  alert: '<path d="M12 7.7v4M12 15.7h.01"/><path d="M10.3 2.6 1.8 16.7a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.6a2 2 0 0 0-3.4 0z"/>',
  bang: '<path d="M12 5v9M12 19h.01"/>',
  trend: '<path d="m22 7-8.5 8.5-5-5L2 17M16 7h6v6"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  note: '<path d="M4 3h16v12l-6 6H4z"/><path d="M14 21v-6h6M8 8h8M8 12h5"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
  grip: '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/>',
  columns: '<rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M15 3v18"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.2a1 1 0 0 0 1 .8h9.8a1 1 0 0 0 1-.8L21 7H6"/>',
  card: '<rect x="2" y="5" width="20" height="14"/><path d="M2 10h20M6 15h4"/>',
  cash: '<rect x="2" y="6" width="20" height="12"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  eraser: '<path d="m7 21-4-4 10-10 8 8-6 6zM21 21H7M9 11l6 6"/>',
};
const ic = name => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const hydrateIcons = (root = document) => $$('i[data-ic]', root).forEach(el => { el.outerHTML = ic(el.dataset.ic); });

// ---------------------------------------------------------------- dates
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// a real calendar date written as YYYY-MM-DD (not 2026-02-31)
const isISO = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(fromISO(s)) === s;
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
// e.pauses: [{ from, to }] — deadlines from `from` up to the day before `to` were skipped ('' = still
// paused). Deadlines before a pause keep counting, and so does one you marked paid anyway.
const inPause = (e, iso) => e.pauses.some(p => iso >= p.from && (!p.to || iso < p.to));
// e.schedLog: [{ to, start, freq }] sorted by `to` — the date and repeat it had for deadlines before `to`.
// Written by changeSchedule(), so moving a bill or changing how often it repeats doesn't rewrite its past.
const schedules = e => [...(e.schedLog || []), { start: e.start, freq: e.freq, to: '' }];
const firstDay = e => fromISO(schedules(e).map(s => s.start).sort()[0]);
const halfPeriod = freq => { const f = FREQS[freq]; return (f.days || f.months * 30) / 2; };
function occurrencesBetween(e, a, b) {
  if (!e.active && !e.pauses?.length) return [];
  const out = [], end = e.end ? fromISO(e.end) : null;
  let since = a;
  for (const s of schedules(e)) {
    const until = s.to ? fromISO(s.to) : null;
    let n = firstIndexOnOrAfter(s, since);
    for (let i = 0; i < 600; i++, n++) {
      const d = occ(s, n);
      if (d > b || (end && d > end) || (until && d >= until)) break;
      if (e.pauses?.length && inPause(e, toISO(d)) && !isMarkedPaid(e, d)) continue;
      out.push(d);
    }
    if (until > since) since = until;
  }
  return out;
}
// Call before giving a bill a new start date or repeat. A deadline that only moved a little (less than half a
// period, or within its month) stays one deadline: when it's paid the new date isn't due again, when it isn't it
// moves to the new date.
function changeSchedule(e, start, freq) {
  const t = today(), dues = occurrencesBetween({ ...e, active: true }, firstDay(e), addDays(t, 400));
  const past = dues.filter(d => d < t || isMarkedPaid(e, d)), made = fromISO(e.created);
  if (!past.some(d => d >= made || isMarkedPaid(e, d))) return; // nothing tracked yet: just correct it
  const near = Math.min(halfPeriod(e.freq), halfPeriod(freq)), span = Math.max(31, Math.ceil(near)), monthly = FREQS[e.freq].months && FREQS[freq].months;
  const newDate = d => {
    const l = occurrencesBetween({ start, freq, end: e.end, active: true }, addDays(d, -span), addDays(d, span)), close = l.filter(x => Math.abs(diffDays(x, d)) < near);
    return close.find(x => x >= d) || (monthly && l.find(x => toISO(x).slice(0, 7) === toISO(d).slice(0, 7))) || close[0];
  };
  const open = past.at(-1), last = past.filter(d => isPaid(e, d)).at(-1), afterLast = last ? addDays(last, 1) : null;
  let to = afterLast > t ? afterLast : t;
  const moved = newDate(open);
  if (isPaid(e, open)) { if (moved >= to) to = addDays(moved, 1); }
  else if (moved) { to = moved < open ? moved : open; if (afterLast > to) to = afterLast; }
  const iso = toISO(to);
  e.schedLog = [...(e.schedLog || []).map(s => (s.to > iso ? { ...s, to: iso } : s)), { to: iso, start: e.start, freq: e.freq }]
    .filter((s, i, l) => !i || s.to > l[i - 1].to);
  // a real amount already entered for an unpaid deadline goes with it to the new date
  for (const d of dues) {
    const k = toISO(d), v = actualMap(e)[k], x = d >= to && v !== undefined && newDate(d);
    if (x && +x !== +d) { delete e.actual[k]; e.actual[toISO(x)] = v; }
  }
}
function nextDue(e, from = today()) {
  if (!e.active) return null;
  const since = e.schedLog?.length ? fromISO(e.schedLog.at(-1).to) : from;
  const d = occ(e, firstIndexOnOrAfter(e, since > from ? since : from));
  return e.end && d > fromISO(e.end) ? null : d;
}
const isEnded = e => e.end && fromISO(e.end) < today();

// ---------------------------------------------------------------- amounts
// Fixed bills use e.amount. Bills whose amount changes (e.varies, e.g. water, electricity)
// treat e.amount as the estimate and keep the real amount per deadline in e.actual
// (ISO date → number), entered when paying or as soon as the bill arrives.
const round2 = n => Math.round(n * 100) / 100 + 0; // + 0 turns -0 into 0, so it never shows as "-₱0.00"
const actualMap = e => (e.actual && typeof e.actual === 'object' && !Array.isArray(e.actual) ? e.actual : (e.actual = {}));
const actualOf = (e, d) => (e.varies ? actualMap(e)[toISO(d)] ?? null : null);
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
// With "update the estimate" on, the estimate is the average of the last 3 real amounts
function estimateOf(e, d) {
  if (!e.varies || !e.autoEst) return baseAmount(e, d);
  const last = Object.entries(actualMap(e)).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 3).map(([, v]) => v);
  return last.length ? round2(last.reduce((s, v) => s + v, 0) / last.length) : baseAmount(e, d);
}
// e.kept: { ISO: amount } — bills already paid ahead of time when the price was changed: they keep what you paid
const keptOf = (e, d) => (isMarkedPaid(e, d) ? e.kept?.[toISO(d)] ?? null : null);
const amtFor = (e, d) => actualOf(e, d) ?? keptOf(e, d) ?? estimateOf(e, d);
const isEstimate = (e, d) => !!e.varies && actualOf(e, d) === null && keptOf(e, d) === null;
// "~$92.40" for estimates, "$104.10" for real amounts
const amtText = (e, d, fmt = money) => `${isEstimate(e, d) ? '~' : ''}${fmt(amtFor(e, d))}`;
// an estimate you can click to set the real amount of the bill due on `d`
const estBtn = (e, d, text) => `<button type="button" class="est" data-act="set-amt" data-id="${e.id}" data-date="${toISO(d)}" title="Estimate. Click to set the real amount for ${esc(fmtShort(d))}">${esc(text)}</button>`;
const amtHTML = (e, d) => (isEstimate(e, d) ? estBtn(e, d, amtText(e, d)) : esc(amtText(e, d)));
const monthlyEq = e => (e.active && !isEnded(e) ? estimateOf(e) * FREQS[e.freq].perMonth : 0);

function upcoming(a, b) {
  const out = [];
  for (const e of state.expenses) for (const d of occurrencesBetween(e, a, b)) out.push({ e, d });
  return out.sort((x, y) => x.d - y.d || amtFor(y.e, y.d) - amtFor(x.e, x.d));
}
const sumOf = list => round2(list.reduce((s, x) => s + amtFor(x.e, x.d), 0));
// Everything that went (or will go) out on bills in a span: the bills you have, plus what deleted ones
// (state.gone) had already cost. For the monthly totals, so deleting a bill doesn't rewrite the past.
const billsInSpan = (a, b) => [...upcoming(a, b), ...state.gone.flatMap(e => occurrencesBetween(e, a, b).filter(d => isPaid(e, d)).map(d => ({ e, d })))];
const anyEstimate = list => list.some(x => isEstimate(x.e, x.d));
// total of a list of bills; starts with ~ when any of them is still an estimate
const sumText = (list, fmt = money) => `${anyEstimate(list) ? '~' : ''}${fmt(sumOf(list))}`;

// ---------------------------------------------------------------- paid tracking
// e.paid maps a deadline (ISO date) → the day it was marked paid.
// Autopay deadlines count as paid once the date has passed; manual ones only when marked.
const paidMap = e => (e.paid && typeof e.paid === 'object' && !Array.isArray(e.paid) ? e.paid : (e.paid = {}));
const isMarkedPaid = (e, d) => !!paidMap(e)[toISO(d)];
// e.autoFrom: autopay was switched on that day, so earlier deadlines still have to be marked by hand
const isPaid = (e, d) => isMarkedPaid(e, d) || (!!e.autopay && d < today() && (!e.autoFrom || toISO(d) >= e.autoFrom));
const unpaid = list => list.filter(x => !isPaid(x.e, x.d));
// Manual deadlines that have passed without being marked paid (only since the expense was
// added — older dates were before you started tracking it — and at most 90 days back).
function overdueFor(e) {
  if (!e.active) return [];
  const t = today(), created = e.created ? fromISO(e.created) : t;
  const from = new Date(Math.max(created, addDays(t, -90)));
  return occurrencesBetween(e, from, addDays(t, -1)).filter(d => !isPaid(e, d));
}
const overdueAll = () => state.expenses.flatMap(e => overdueFor(e).map(d => ({ e, d }))).sort((x, y) => x.d - y.d);
// The deadline that needs attention next: the oldest overdue one, else the next unpaid one.
function openDue(e) {
  if (!e.active) return null;
  const od = overdueFor(e)[0];
  if (od) return od;
  const t = today();
  for (const d of occurrencesBetween(e, t, addDays(t, 800))) if (!isPaid(e, d)) return d;
  return null;
}
function togglePaid(id, iso) {
  const e = billById(id);
  if (!e) return;
  const m = paidMap(e), d = fromISO(iso), before = m[iso], was = !!before, kept = e.kept?.[iso];
  if (was) { delete m[iso]; if (kept !== undefined) delete e.kept[iso]; } else m[iso] = toISO(today());
  save(); render();
  toast(was ? `${e.name} · ${fmtShort(d)} marked unpaid` : `${e.name} · ${fmtShort(d)} marked paid`, false, () => { if (was) { m[iso] = before; if (kept !== undefined) e.kept[iso] = kept; } else delete m[iso]; save(); render(); });
}

// pause or resume a bill: deadlines while it's paused are skipped for good, not owed later
function togglePause(id) {
  const e = [...state.expenses, ...state.plans].find(x => x.id === id); if (!e) return;
  const t = toISO(today());
  e.pauses ||= [];
  if (e.active) e.pauses.push({ from: t, to: '' });
  else e.pauses = e.pauses.map(p => (p.to ? p : { ...p, to: t })).filter(p => p.from < p.to);
  e.active = !e.active;
  save(); render();
  toast(`${e.name} ${e.active ? 'resumed' : 'paused'}`);
}

// ---------------------------------------------------------------- state
const KEY = 'recur.data.v1';
const DAILY = 'recur.data.daily';     // { date, data }: a copy of the saved data, made once a day, in case it gets damaged
const DAMAGED = 'recur.data.damaged'; // saved data that couldn't be read, kept so it can be saved to a file (Settings)
let lastRaw = null;  // what this window last read or saved, to notice another RECUR window saving
let loadMsg = '';    // shown once at startup when something was wrong with the saved data
let badBills = 0;    // bills cleanBills() had to leave out
let planAdded = [];  // earnings syncPlans() just added by itself, to mention them once
const SOON = 3;        // "due within 3 days": Needs Attention, the message at launch and the reminders
const DEFAULT_CATS = ['Housing', 'Utilities', 'Subscriptions', 'Insurance', 'Loans & Credit', 'Phone & Internet', 'Transport', 'Health', 'Savings', 'Other'];
// Colours for categories, cards, accounts and notes.
// All carry muted-black text at 5:1 or better.
const PALETTE = ['#FFC93C', '#FF7A5C', '#A47BFF', '#A9D7FF', '#FF8FA3', '#CDB4FF', '#FFB08A', '#FF7AC0', '#62C08D', '#CFCFCF', '#5BA8FF'];
// Colours from the two earlier palettes, in the same order, so saved ones move to the closest new colour (custom colours stay)
const OLD_PALETTES = [['#EAC119', '#ED773C', '#808BC5', '#9ED6DF', '#E68E8B', '#B7BDE2', '#F4B48E', '#EAA7C7', '#93C4B8', '#CFC5B3'],
  ['#FFE45E', '#FF8C82', '#4FD1C5', '#A78BFA', '#FFB86B', '#7CB7FF', '#9BE38B', '#F9A8D4', '#B5E8F7', '#D6D3CB']];
const BRIGHT_GREEN = '#2DD27A'; // the green before 1.5.0
const migrateColor = c => { if (String(c).toUpperCase() === BRIGHT_GREEN) return PALETTE[8]; for (const p of OLD_PALETTES) { const i = p.indexOf(String(c).toUpperCase()); if (i >= 0) return PALETTE[i]; } return c; };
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
  const c = isHex(color) ? color.toUpperCase() : '#CFC5B3';
  if (tagCache[c]) return tagCache[c];
  let out = contrast(c, INK) >= 4.5 ? { bg: c, fg: INK } : contrast(c, '#FFFFFF') >= 4.5 ? { bg: c, fg: '#FFFFFF' } : null;
  for (let t = 0.1; !out; t += 0.1) { const b = mixHex(c, '#FFFFFF', Math.min(t, 1)); if (contrast(b, INK) >= 4.5) out = { bg: b, fg: INK }; }
  return (tagCache[c] = out);
}

// Categories and "paid from" accounts are user-managed lists. Expenses store the
// name; syncLists() adds any name an expense uses that the list doesn't have yet.
function cleanLists(l) {
  const ok = x => x && typeof x.name === 'string' && x.name.trim();
  return {
    categories: (Array.isArray(l?.categories) ? l.categories : []).filter(ok)
      .map(c => ({ id: cleanId(c.id), name: c.name.trim().slice(0, 40), color: isHex(c.color) ? migrateColor(c.color) : defaultColor(c.name) })),
    accounts: (Array.isArray(l?.accounts) ? l.accounts : []).filter(ok)
      .map(a => ({ id: cleanId(a.id), name: a.name.trim().slice(0, 40), main: !!a.main, checks: cleanChecks(a.checks) })),
  };
}
function syncLists(s = state) {
  const cats = s.lists.categories, accts = s.lists.accounts;
  // a credit card is a "paid from" choice by itself (see acctOptions), so an account with its name and no balance is that card
  const cardFor = n => (s.cards || []).find(c => typeof c?.name === 'string' && c.name.trim().toLowerCase() === String(n).trim().toLowerCase());
  for (let i = accts.length - 1; i >= 0; i--) {
    const c = !accts[i].checks?.length && cardFor(accts[i].name);
    if (!c) continue;
    for (const e of [...s.expenses, ...(s.spend || []), ...(s.earn || []), ...(s.plans || []), ...(s.pays || [])]) if (e.account === accts[i].name) e.account = c.name;
    accts.splice(i, 1);
  }
  for (const e of [...s.expenses, ...(s.spend || []), ...(s.earn || []), ...(s.plans || []), ...(s.cards || []).flatMap(c => c?.payments || [])]) {
    if (e.category && !cats.some(c => c.name === e.category)) cats.push({ id: uid(), name: e.category, color: defaultColor(e.category) });
    if (e.account && !accts.some(a => a.name === e.account) && !cardFor(e.account)) accts.push({ id: uid(), name: e.account });
  }
  if (!cats.length) cats.push({ id: uid(), name: 'Other', color: defaultColor('Other') });
}

// Saved data or a backup → a complete state with every part checked. Unreadable bills are counted in badBills.
function normalize(d) {
  badBills = 0; planAdded = [];
  const s = {
    expenses: cleanBills(d.expenses), settings: cleanSettings(d.settings),
    lists: d.lists ? cleanLists(d.lists)
      : { categories: DEFAULT_CATS.map(name => ({ id: uid(), name, color: defaultColor(name) })), accounts: [] },
    notes: cleanNotes(d.notes), cards: cleanCards(d.cards), spend: cleanSpend(d.spend), earn: cleanEarn(d.earn),
    pays: cleanPays(d.pays), moves: cleanMoves(d.moves), gone: cleanBills(d.gone), plans: cleanPlans(d.plans),
  };
  // bills paused before 1.3.0 have no pause date: use the day after the last payment
  for (const e of s.expenses) {
    if (e.active || e.pauses.some(p => !p.to)) continue;
    const done = [...Object.keys(e.paid), ...s.pays.filter(p => p.bill === e.id).map(p => p.iso)].sort().pop();
    e.pauses.push({ from: done ? toISO(addDays(fromISO(done), 1)) : e.start, to: '' });
  }
  syncPlans(s);
  syncLists(s);
  syncPays(s);
  return s;
}
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const parseObj = raw => { try { const d = JSON.parse(raw); return isObj(d) ? d : null; } catch { return null; } };
function loadState() {
  const raw = lastRaw = localStorage.getItem(KEY);
  loadMsg = '';
  if (raw === null) return normalize({});
  const keep = () => { try { localStorage.setItem(DAMAGED, raw); } catch { /* full */ } };
  const d = parseObj(raw);
  if (d) {
    const s = normalize(d);
    if (badBills) { keep(); loadMsg = `${count(badBills, 'damaged bill')} couldn't be read and ${badBills === 1 ? 'was' : 'were'} left out. Settings has a copy of the damaged data.`; }
    return s;
  }
  keep();
  const daily = parseObj(localStorage.getItem(DAILY)), old = parseObj(daily?.data);
  loadMsg = old ? `Your saved data was damaged. RECUR put back its own copy from ${isISO(daily.date) ? fmtShort(fromISO(daily.date)) : 'earlier'}. Check your latest entries.`
    : "Your saved data was damaged and couldn't be read. If you have a backup, import it in Settings.";
  return normalize(old || {});
}
function cleanSettings(x) {
  const o = isObj(x) ? x : {}, n = parseInt(o.soonDays);
  return {
    currency: /^[A-Z]{3}$/.test(o.currency) ? o.currency : 'PHP', soonDays: Math.min(60, Math.max(1, n || 7)),
    balance: o.balance === '' || o.balance == null || !isFinite(+o.balance) ? '' : String(o.balance),
    theme: o.theme === 'dark' ? 'dark' : 'light', balAcct: String(o.balAcct || ''), notify: !!o.notify, notifyBills: !!o.notifyBills, notifyEarn: !!o.notifyEarn, remindNever: !!o.remindNever,
  };
}
function cleanBills(arr) {
  if (!Array.isArray(arr)) return [];
  const num = v => v !== '' && v !== null && typeof v !== 'boolean' && isFinite(+v) && +v >= 0;
  const map = (o, ok, val) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k, v]) => isISO(k) && ok(v)).map(([k, v]) => [k, val(k, v)]));
  const good = arr.filter(e => isObj(e) && String(e.name ?? '').trim() && num(e.amount) && Object.hasOwn(FREQS, e.freq) && isISO(e.start));
  badBills += arr.length - good.length;
  return good.map(e => ({
    id: cleanId(e.id), name: String(e.name).slice(0, 60), amount: round2(+e.amount), freq: e.freq, start: e.start, end: isISO(e.end) ? e.end : '',
    category: String(e.category || 'Other').slice(0, 40), account: String(e.account || '').slice(0, 40), autopay: !!e.autopay, autoFrom: e.autopay && isISO(e.autoFrom) ? e.autoFrom : '',
    notes: String(e.notes || ''), active: e.active !== false, created: isISO(e.created) ? e.created : toISO(today()),
    varies: !!e.varies, autoEst: !!e.autoEst,
    amountLog: (Array.isArray(e.amountLog) ? e.amountLog : []).filter(x => x && isISO(x.to) && num(x.amount)).map(x => ({ to: x.to, amount: round2(+x.amount) })).sort((a, b) => (a.to < b.to ? -1 : 1)),
    actual: map(e.actual, num, (k, v) => round2(+v)), kept: map(e.kept, num, (k, v) => round2(+v)),
    paid: map(e.paid, v => !!v, (k, v) => (isISO(v) ? v : k)),
    schedLog: (Array.isArray(e.schedLog) ? e.schedLog : []).filter(x => x && isISO(x.to) && isISO(x.start) && Object.hasOwn(FREQS, x.freq)).map(x => ({ to: x.to, start: x.start, freq: x.freq })).sort((a, b) => (a.to < b.to ? -1 : 1)),
    pauses: (Array.isArray(e.pauses) ? e.pauses : []).filter(p => p && isISO(p.from) && (isISO(p.to) || (!p.to && e.active === false))).map(p => ({ from: p.from, to: p.to || '' })),
  }));
}

// Notes: free-form lists (not scheduled). Each has 2–4 typed columns; cells are stored as strings.
const NOTE_TYPES = { text: 'Text', amount: 'Amount', date: 'Date', check: 'Checkbox' };
// "1,234.50", "$12" → number; blank or junk → null
const parseAmt = v => { const s = String(v ?? '').replace(/[^\d.\-]/g, ''); const n = parseFloat(s); return s && isFinite(n) ? n : null; };
function cleanCell(type, v) {
  v = v == null ? '' : String(v);
  if (type === 'check') return v === '1' || v === 'true' ? '1' : '';
  if (type === 'date') return isISO(v) ? v : '';
  if (type === 'amount') return parseAmt(v) === null ? '' : v.trim().slice(0, 20);
  return v.slice(0, 200);
}
function cleanNotes(arr) {
  return (Array.isArray(arr) ? arr : []).filter(n => n && typeof n === 'object').map(n => {
    const cols = (Array.isArray(n.cols) ? n.cols : []).slice(0, 4)
      .map((c, i) => ({ name: String(c?.name || `Column ${i + 1}`).slice(0, 24), type: NOTE_TYPES[c?.type] ? c.type : 'text' }));
    while (cols.length < 2) cols.push({ name: cols.length ? 'Amount' : 'Item', type: cols.length ? 'amount' : 'text' });
    const rows = (Array.isArray(n.rows) ? n.rows : []).filter(r => r && Array.isArray(r.cells))
      .map(r => ({ id: cleanId(r.id), cells: cols.map((c, i) => cleanCell(c.type, r.cells[i])) }));
    return { id: cleanId(n.id), title: String(n.title || '').slice(0, 60), color: isHex(n.color) ? migrateColor(n.color) : PALETTE[0], cols, rows };
  });
}
// Credit cards: what's owed, the limit, a monthly due day and every payment made.
// Logging a payment lowers the balance; "Update balance" sets it (new purchases, interest).
function cleanCards(arr) {
  const num = v => (v !== '' && v !== null && isFinite(+v) ? round2(+v) : 0);
  return (Array.isArray(arr) ? arr : []).filter(c => c && typeof c.name === 'string' && c.name.trim()).map(c => ({
    id: cleanId(c.id), name: c.name.trim().slice(0, 40), color: isHex(c.color) ? migrateColor(c.color) : PALETTE[2],
    limit: Math.max(0, num(c.limit)), balance: num(c.balance), dueDay: Math.min(31, Math.max(1, parseInt(c.dueDay) || 1)),
    minPay: Math.max(0, num(c.minPay)), notes: String(c.notes || '').slice(0, 300), created: isISO(c.created) ? c.created : toISO(today()),
    // min: the monthly payment planned when it was made (see ccStatus)
    payments: (Array.isArray(c.payments) ? c.payments : []).filter(p => p && isISO(p.date) && round2(+p.amount) > 0)
      .map(p => ({ id: cleanId(p.id), date: p.date, amount: round2(+p.amount), note: String(p.note || '').slice(0, 80), account: String(p.account || '').slice(0, 40), ...(p.min === undefined ? {} : { min: num(p.min) }) })),
    // changes to what's owed that the user typed in: amount is + when it went up, - when it went down
    updates: (Array.isArray(c.updates) ? c.updates : []).filter(x => x && isISO(x.date) && isFinite(+x.amount))
      .map(x => ({ id: cleanId(x.id), date: x.date, amount: num(x.amount), was: num(x.was), balance: num(x.balance), note: String(x.note || '').slice(0, 80) })),
  }));
}
// Spending: one-off purchases { id, date, item, amount, category, account, note }
function cleanSpend(arr) {
  return (Array.isArray(arr) ? arr : []).filter(s => s && isISO(s.date) && round2(+s.amount) > 0 && String(s.item || '').trim()).map(s => ({
    id: cleanId(s.id), date: s.date, item: String(s.item).trim().slice(0, 60), amount: round2(+s.amount),
    category: String(s.category || 'Other').slice(0, 40), account: String(s.account || '').slice(0, 40), note: String(s.note || '').slice(0, 120),
  }));
}
// Repeating earnings (a salary): the same shape as a bill, so they share its schedule, pause and autopay rules.
// `name` is where the money comes from and `type` is used instead of a category. `paid` holds the paydays that are
// done: received (there's an entry in state.earn with plan + due) or skipped.
const cleanPlans = arr => (Array.isArray(arr) ? arr : []).flatMap(x => cleanBills([x]).map(e => ({ ...e, category: '', varies: false, type: String(x.type || 'Other').slice(0, 20) })));
function logPlan(s, p, iso, date, amount, auto) {
  const x = { id: uid(), date, source: p.name, amount: round2(amount), type: p.type, account: p.account, note: '', plan: p.id, due: iso, auto };
  s.earn.push(x); paidMap(p)[iso] = date;
  return x;
}
// automatic ones are added once their payday has passed, the same way autopay bills count as paid
function syncPlans(s = state) {
  for (const p of s.plans) {
    if (!p.autopay) continue;
    const from = fromISO(p.autoFrom > p.created ? p.autoFrom : p.created);
    for (const d of occurrencesBetween(p, from, addDays(today(), -1))) if (!isMarkedPaid(p, d)) planAdded.push(logPlan(s, p, toISO(d), toISO(d), p.amount, true));
  }
}
// Earnings: money coming in { id, date, source, amount, type, account, note } (see viewEarnings)
function cleanEarn(arr) {
  return (Array.isArray(arr) ? arr : []).filter(x => x && isISO(x.date) && round2(+x.amount) > 0 && String(x.source || '').trim()).map(x => ({
    id: cleanId(x.id), date: x.date, source: String(x.source).trim().slice(0, 60), amount: round2(+x.amount),
    type: String(x.type || 'Other').slice(0, 20), account: String(x.account || '').slice(0, 40), note: String(x.note || '').slice(0, 120),
    ...(x.plan && isISO(x.due) ? { plan: cleanId(x.plan), due: x.due, auto: !!x.auto } : {}),
  }));
}
// Account balances. An account in state.lists.accounts gets a balance once it has `checks`: the real
// balance the user typed in, on a date { id, date, at, balance, eod, seen, note }. The first is the
// starting balance, the later ones come from "Update balance". The balance now = the last check
// plus/minus everything after it (see ledger()), so it's never stored and edits/undo just work.
//  eod  — the check is for the end of a past day, so everything dated that day is already in it
//  seen — for a check made today: keys of today's entries that were already logged (already in it)
function cleanChecks(arr) {
  return (Array.isArray(arr) ? arr : []).filter(c => c && isISO(c.date) && c.balance !== null && isFinite(+c.balance)).map(c => ({
    id: cleanId(c.id), date: c.date, at: +c.at || 0, balance: round2(+c.balance), eod: !!c.eod,
    seen: (Array.isArray(c.seen) ? c.seen : []).map(String), note: String(c.note || '').slice(0, 120),
  }));
}
// state.pays: each paid bill as money that left an account { key, bill, iso, date, name, amount, account, auto, est }.
// Kept as records so that pausing, deleting or moving a bill later doesn't put the money back.
// A bill with no account gets one too (account ''), so picking an account later doesn't charge it for the past.
function cleanPays(arr) {
  return (Array.isArray(arr) ? arr : []).filter(p => p && p.key && isISO(p.date) && isISO(p.iso) && +p.amount >= 0).map(p => ({
    key: String(p.key), bill: String(p.bill || ''), iso: p.iso, date: p.date, name: String(p.name || '').slice(0, 80), amount: round2(+p.amount),
    account: String(p.account || '').slice(0, 40), auto: !!p.auto, est: !!p.est, card: !!p.card,
  }));
}
function cleanMoves(arr) {
  return (Array.isArray(arr) ? arr : []).filter(m => m && isISO(m.date) && round2(+m.amount) > 0).map(m => ({
    id: cleanId(m.id), date: m.date, from: String(m.from || '').slice(0, 40), to: String(m.to || '').slice(0, 40), amount: round2(+m.amount), note: String(m.note || '').slice(0, 120),
  }));
}
function syncPays(s = state) {
  const dates = s.lists.accounts.flatMap(a => (a.checks || []).map(c => c.date)).sort();
  if (!dates.length) return;
  const from = dates[0], yesterday = addDays(today(), -1);
  for (const e of s.expenses) {
    const marks = paidMap(e), near = Math.min(...schedules(e).map(s => halfPeriod(s.freq))); // moving the bill's date a little must not charge it twice
    s.pays = s.pays.filter(p => p.bill !== e.id || p.auto || marks[p.iso]); // un-marked → the money is back
    const mine = s.pays.filter(p => p.bill === e.id), charged = d => mine.some(p => p.auto && Math.abs(diffDays(fromISO(p.iso), d)) < near);
    const post = (iso, date, auto) => {
      const d = fromISO(iso), p = { key: `b${e.id}|${iso}`, bill: e.id, iso, date, name: e.name, amount: round2(amtFor(e, d)), account: e.account, auto, est: isEstimate(e, d), card: false };
      s.pays.push(p); mine.push(p);
    };
    for (const [iso, on] of Object.entries(marks)) {
      const day = isISO(on) ? on : iso, had = mine.find(p => p.iso === iso);
      if (had) had.auto = false;
      else if (day >= from && !charged(fromISO(iso))) post(iso, day, false);
    }
    if (e.autopay) {
      for (const d of occurrencesBetween(e, fromISO(e.autoFrom > from ? e.autoFrom : from), yesterday)) {
        const iso = toISO(d);
        if (!marks[iso] && !mine.some(p => p.iso === iso) && !charged(d)) post(iso, iso, true);
      }
    }
    for (const p of mine) {
      const d = fromISO(p.iso), est = isEstimate(e, d);
      p.name = e.name;
      if (!(p.est && est)) { p.amount = round2(amtFor(e, d)); p.est = est; } // an estimate stays put until the real amount is known
    }
  }
}
let state = loadState();
let saveWarn = null;   // the "couldn't save" message on screen
let wholeUndo = null;  // an Undo that puts everything back (import, erase, sample data): gone once something else is saved
function save() {
  syncPlans(); syncLists(); syncPays();
  wholeUndo?.remove(); wholeUndo = null;
  const raw = JSON.stringify(state);
  const put = () => { try { localStorage.setItem(KEY, raw); lastRaw = raw; return true; } catch { return false; } };
  if (put()) return;
  try { localStorage.removeItem(DAILY); } catch { /* ignore */ } // make room, then try once more
  if (!put() && !saveWarn?.isConnected) saveWarn = toast("Couldn't save your last change: storage is full. Export a backup in Settings now.", true, null, 15000);
}
// Another RECUR window saved something: use that, so this one can't overwrite it with older data.
function adopt() {
  const raw = localStorage.getItem(KEY), d = raw !== lastRaw && parseObj(raw);
  if (!d) return;
  lastRaw = raw; state = normalize(d);
  $$('.toast-undo').forEach(b => b.parentElement.remove()); // they belong to the old data
  applyTheme(); render();
}
window.addEventListener('storage', ev => { if (ev.key === KEY || ev.key === null) adopt(); });
window.addEventListener('focus', adopt);
document.addEventListener('visibilitychange', () => { if (!document.hidden) adopt(); });
const hasData = () => [state.expenses, state.gone, state.spend, state.earn, state.plans, state.cards, state.notes, state.moves].some(l => l.length) || state.lists.accounts.some(hasBal);
function keepDaily() {
  const t = toISO(today());
  if (!lastRaw || !hasData() || parseObj(localStorage.getItem(DAILY))?.date === t) return;
  try { localStorage.setItem(DAILY, JSON.stringify({ date: t, data: lastRaw })); } catch { /* full: skip it */ }
}
// swap in a whole new state (import, erase), with an Undo
function replaceAll(next, msg) {
  const prev = state, use = s => { state = s; $$('.toast-undo').forEach(b => b.parentElement.remove()); save(); applyTheme(); render(); };
  use(next);
  wholeUndo = toast(msg, false, () => use(prev), 15000);
}
const applyTheme = () => { document.documentElement.dataset.theme = state.settings.theme === 'dark' ? 'dark' : 'light'; };
applyTheme();

const ui = { view: 'overview', calMonth: new Date(today().getFullYear(), today().getMonth(), 1), q: '', cat: '', freq: '', sort: 'next', type: '', exView: 'months', catView: 'bills', trend: 'chart', upLater: false, bell: 'all', status: 'all', period: 'next3' };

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
const autoTag = e => (e.autopay ? `<span class="auto">${ic('zap')}Auto</span>` : '<span class="manual">MANUAL</span>');

// ---------------------------------------------------------------- render shell

let headTock = null; // the Tock on a page's banner, so a redraw doesn't start him over
function render() {
  $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === ui.view));
  $('#topDate').innerHTML = topDate(today());
  const view = $('#view');
  Controls.close();
  view.innerHTML = updateStrip() + ({ overview: viewOverview, expenses: viewExpenses, spending: viewSpending, earnings: viewEarnings, accounts: viewAccounts, cards: viewCards, notes: viewNotes, lists: viewLists, settings: viewSettings })[ui.view]();
  $$('.tock-write', view).forEach(svg => Tock.play(svg, 'write'));
  const stage = $('.bh-stage > div svg', view), wave = $('.bh-wave', view), act = stage?.dataset.tock;
  headTock = stage ? Tock.play(stage, act, null, headTock?.act === act ? headTock : null) : null;
  if (wave) Tock.play(wave, 'wave', null, { start: headTock.start });
  Controls.enhance(view);
  renderBell();
  renderNextUp();
  if (histModal.open) drawHistory();
  if (ccHistModal.open) drawCardHistory();
  if (acHistModal.open) drawAcctHist();
  if (ui.view === 'overview') { updateBalance(); drawOutlook(); }
  else { outlookObserver?.disconnect(); }
}

// today in the top bar: a tear-off calendar page, then the weekday over the month and year
const topDate = d => `<span class="td-page"><span>${monShort(d)}</span><b>${d.getDate()}</b></span>
  <span class="td-txt">${esc(d.toLocaleDateString(undefined, { weekday: 'long' }))}<small>${esc(d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</small></span>`;
// banner: what Tock does on a stage between the title and the buttons ('dizzy' on Bills, 'rejoice' on Earnings, 'chase' on Expenses, 'inspect' on the Overview)
function pageHead(title, tag, actions = '', banner = '', tour = false) {
  return `<div class="page-head${banner ? ` banner ${banner}` : ''}"><div>${tour ? `<div class="h-tour"><h1>${title}</h1><button class="tour-btn" data-act="tour" title="Take a tour" aria-label="Take a tour of this page">?</button></div>` : `<h1>${title}</h1>`}${tag ? `<span class="tagline">${tag}</span>` : ''}</div>${banner ? `<div class="bh-stage"><div><svg viewBox="-1 -2 2 436" data-tock="${banner}" aria-hidden="true"></svg></div>${banner === 'inspect' ? '<svg class="bh-wave" viewBox="-800 0 3200 152" aria-hidden="true"></svg>' : ''}</div>` : ''}<div class="head-actions">${actions}</div></div>`;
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
    Download it and run the setup; your bills are kept.</span>${updLink()}<button class="btn sm" data-act="upd-later">Later</button></div>`;
}
function updateRow() {
  const s = Updater.status;
  const hint = !Updater.repo ? 'Update checks are off in this copy.'
    : Updater.available() ? `RECUR ${esc(Updater.info.version)} is available. Download it and run the setup; your data is kept.`
    : s === 'checking' ? 'Checking…' : s === 'error' ? "Couldn't reach GitHub. Check your internet connection." : s === 'latest' ? "You're on the latest version." : 'RECUR checks for a new version when it opens.';
  const act = Updater.available() ? updLink('') : Updater.repo ? `<button class="btn" data-act="upd-check" ${s === 'checking' ? 'disabled' : ''}>${ic('clock')}Check now</button>` : '';
  return `<div class="set-row"><div><div class="lbl">Version ${esc(Updater.current)}</div><div class="hint">${hint}</div></div><div class="head-actions">${act}</div></div>`;
}

const addBtn = `<button class="btn dark" data-act="add">${ic('plus')}Add bill</button>`;
const exportBtn = `<button class="btn" data-act="export-report">${ic('download')}Export</button>`;

// Tock writing with a big pencil, on empty pages (drawn by tock.js; render() starts him)
const TOCK_WRITE = '<svg class="tock-write" viewBox="-175 20 310 385" role="img" aria-label="Tock the clock writing with a pencil"></svg>';

// a page with nothing on it yet: what it's for, and the button to start. The buttons at the top stay away until then.
const emptyPage = (title, text, btns) => `<div class="card empty">${TOCK_WRITE}<h2>${title}</h2><p>${text}</p><div class="acts">${btns}</div></div>`;

// the Overview of a brand-new RECUR
const FIRST_STEPS = [
  { act: 'ac-add', icon: 'wallet', color: 'mustard', title: 'Add a Wallet', text: 'Where you keep your money, and how much is in it now.', btn: 'Add wallet' },
  { act: 'add', icon: 'tag', color: 'lavender', title: 'Add Your Bills', text: 'Anything you pay again and again, like rent or internet.', btn: 'Add bill' },
  { act: 'er-add', icon: 'cash', color: 'tea', title: 'Add Your Earnings', text: 'Your salary and any other money coming in.', btn: 'Add earning' },
];
const welcome = () => `<div class="card empty">${TOCK_WRITE}
  <h2>Welcome to RECUR</h2><p>Three things to get you started. Do them in any order.</p>
  <div class="steps">${FIRST_STEPS.map((x, i) => `<div class="step"><span class="tile ${x.color}">${ic(x.icon)}</span><h3>${x.title}</h3><p>${x.text}</p>
    <button class="btn${i ? '' : ' dark'}" data-act="${x.act}">${ic('plus')}${x.btn}</button></div>`).join('')}</div>
  <div class="sample">Just looking around? <button data-act="sample">Load sample data</button></div></div>`;

// ---------------------------------------------------------------- overview
// how many characters a value has, for app.css to size it so a big amount still fits
const fit = v => { const text = String(v).replace(/<[^>]*>/g, ''); return { text, n: text.replace(/&#?\w+;/g, 'x').length }; };
function stat({ label, value, sub = '', badge = '', icon, cls = '' }) {
  const { text, n } = fit(value);
  return `<div class="card stat ${cls}">
    <div class="stat-top"><span class="icon-box">${ic(icon)}</span>${badge ? `<span class="badge">${badge}</span>` : ''}</div>
    <div class="stat-label">${label}</div>
    <div class="stat-value" style="--n:${n}" title="${text}">${value}${sub ? `<small>${sub}</small>` : ''}</div>
  </div>`;
}

// Two columns of cards, each as tall as its content; a narrow window has one column, in the order set in app.css (.ov).
function viewOverview() {
  const any = [state.expenses, state.gone, state.spend, state.earn, state.plans, state.cards, balAccts()].some(l => l.length);
  const head = pageHead('Overview', '', state.expenses.length ? exportBtn : '', any ? 'inspect' : '', any);
  if (!any) return head + welcome();
  const late = overdueAll();
  return `${head}<div class="ov">
    <div class="ov-col">${monthCard()}${upcomingCard(late)}${trendCard()}</div>
    <div class="ov-col">${attentionCard(late)}
      <div class="card ov-bal">
        <div class="card-head"><div><h3>Balance Check</h3><div class="sub">What's left after bills and cards</div></div></div>
        ${balPick()}
        <div id="balOut"></div>
      </div>
      ${categoryCard()}
    </div>
  </div>`;
}

// This month at a glance: everything coming in (still expected included) against every bill in the month and what's
// logged as spent. With nothing on the Earnings page it's only what goes out.
function monthCard() {
  const t = today(), a = new Date(t.getFullYear(), t.getMonth(), 1), end = endOfMonth(t), k = toISO(a).slice(0, 7);
  const billList = billsInSpan(a, end), bills = sumOf(billList), est = anyEstimate(billList) ? '~' : '';
  const toPay = unpaid(upcoming(a, end)); // the same ones as "Left" on the Bills page
  const exp = spendSum(state.spend.filter(s => spendKey(s) === k)), out = round2(bills + exp);
  const due = comingIn(k, a, end), earned = round2(gotIn(k) + due), left = round2(earned - out);
  const withEarn = state.earn.length + state.plans.length > 0, short = withEarn && left < 0;
  const month = t.toLocaleDateString('en-US', { month: 'long' });
  const part = (sw, label, value, note) => `<div><div class="k">${sw ? `<i class="sw ${sw}"></i>` : ''}${label}</div><div class="v">${value}</div><div class="n">${note}</div></div>`;
  const seg = (sw, v) => (v > 0 ? `<i class="sw ${sw}" style="flex:${v}"></i>` : '');
  const bar = seg('b', bills) + seg('x', exp) + (withEarn ? seg('e', left) : '');
  const note = !withEarn ? "Every bill this month and what you've spent so far" : short ? 'More is going out than coming in' : "After every bill this month and what you've spent so far";
  return `<div class="card ov-month">
    <div class="k">${!withEarn ? 'Going out in' : short ? 'Short in' : 'Left over in'} ${month}<span class="tip"><button type="button" class="tip-btn" aria-label="What this counts" aria-describedby="monthTip">?</button><span class="tip-box" role="tooltip" id="monthTip">${note}</span></span></div>
    <div class="big${short ? ' neg-amt' : ''}">${est}${esc(money(withEarn ? Math.abs(left) : out))}</div>
    ${bar ? `<div class="mo-bar" aria-hidden="true">${bar}</div>` : ''}
    <div class="mo-parts">
      ${withEarn ? part('', 'Earned', esc(money(earned)), due ? `${esc(money(due))} still expected` : 'logged so far') : ''}
      ${part('b', 'Bills', est + esc(money(bills)), toPay.length ? `${esc(sumText(toPay))} still to pay` : bills ? 'all paid' : 'none this month')}
      ${part('x', 'Expenses', esc(money(exp)), 'logged so far')}
      ${withEarn ? part(short ? '' : 'e', short ? 'Short by' : 'Left over', est + esc(money(Math.abs(left))), short || !earned ? 'earned minus going out' : `${Math.round((left / earned) * 100)}% of earnings`) : ''}
    </div>
  </div>`;
}

// What to act on now: overdue bills, bills due within 3 days, and card payments that are late or due soon
function attentionCard(late) {
  const t = today(), soon = unpaid(upcoming(t, addDays(t, SOON)));
  const names = list => [...new Set(list.map(x => esc(x.e.name)))].join(', ');
  const row = (bad, icon, title, sub, amt, view) => `<button type="button" class="at-row${bad ? ' bad' : ''}" data-act="go" data-view="${view}">
      <span class="at-ic">${ic(icon)}</span><span class="at-txt">${title}<small>${sub}</small></span><b>${esc(amt)}</b></button>`;
  const rows = [
    late.length ? row(true, 'alert', `${count(late.length, 'bill')} overdue`, names(late), sumText(late), 'expenses') : '',
    soon.length ? row(false, 'clock', `${count(soon.length, 'bill')} due within ${SOON} days`, names(soon), sumText(soon), 'calendar') : '',
    ...ccAlerts(SOON).map(({ c, s }) => row(!!s.late, 'card', esc(c.name), s.late ? `Card payment was due ${esc(fmtShort(s.late))}` : `Card payment due ${esc(fmtShort(s.next))}`,
      money(Math.min(c.balance, s.left || c.balance)), 'cards')),
  ].join('');
  return rows ? `<div class="card ov-at"><div class="card-head"><h3>Needs Attention</h3></div>${rows}</div>` : '';
}

// Upcoming bills: overdue and the next 7 days; the rest of the 30 days opens with a click
function upcomingCard(late) {
  // past deadlines you marked paid today stay in the list (so rows don't jump under the cursor)
  const t = today(), tISO = toISO(t);
  const justPaid = state.expenses.flatMap(e => Object.entries(paidMap(e))
    .filter(([k, v]) => v === tISO && k < tISO && e.active).map(([k]) => ({ e, d: fromISO(k) })));
  const past = [...late, ...justPaid].sort((x, y) => x.d - y.d), next = upcoming(t, addDays(t, 30)), weekEnd = addDays(t, 6);
  const week = next.filter(x => x.d <= weekEnd), later = next.filter(x => x.d > weekEnd);
  const group = (label, list, cls = '', sum = unpaid(list)) => (list.length ? `<div class="up-group ${cls}"><span>${label}</span><b>${esc(sumText(sum))}</b></div>
      <div class="up-list">${list.map(upRow).join('')}</div>` : '');
  return `<div class="card ov-up">
    <div class="card-head"><div><h3>Upcoming Bills</h3><div class="sub">Next 30 days · ${esc(sumText(unpaid([...past, ...next])))} still to pay</div></div>
      <button class="btn sm" data-act="go" data-view="calendar">${ic('calendar')}Calendar</button></div>
    ${late.length ? group('Overdue', past, 'bad') : group('Paid today', past, '', past)}
    ${week.length ? group('Next 7 days', week) : `<p class="hint">Nothing is due in the next ${later.length ? 7 : 30} days.</p>`}
    ${ui.upLater ? group('Later', later) : ''}
    ${later.length ? `<button type="button" class="up-more" data-act="up-later" aria-expanded="${ui.upLater}"><span>${ui.upLater ? 'Hide later bills' : `Later · ${count(later.length, 'bill')}`}</span>
      <span>${ui.upLater ? '' : esc(sumText(unpaid(later)))}${ic(ui.upLater ? 'up' : 'down')}</span></button>` : ''}
  </div>`;
}

// Month by month: the money in vs out chart, or the same months as a table
function trendCard() {
  const table = ui.trend === 'table', withEarn = state.earn.length + state.plans.length > 0;
  const btn = (v, label, on) => `<button role="tab" aria-selected="${on}" class="${on ? 'on' : ''}" data-act="trend" data-v="${v}">${label}</button>`;
  const sub = table ? `${withEarn ? 'Earned vs bills + expenses' : 'Bills + expenses'}, last ${TALLY_MONTHS} months`
    : `Last 6 months and the next 6 · later months show planned bills${state.plans.length ? ' and repeating earnings' : ' only'}`;
  return `<div class="card chart ov-trend">
    <div class="card-head"><div><h3>Month by Month</h3><div class="sub">${sub}</div></div>
      <div class="seg" role="tablist" aria-label="Month by month view">${btn('chart', 'Chart', !table)}${btn('table', 'Table', table)}</div></div>
    ${table ? tallyTable(withEarn) : `<div class="chart-legend"><span><i class="sw b"></i>Bills</span><span><i class="sw x"></i>Expenses</span><span><i class="sw e"></i>Earned</span></div>
    <div class="chart-box" id="outlookBox"></div>`}
  </div>`;
}

// The table: every bill scheduled in the month + everything logged on the Expenses page, for this month
// and the 5 before it. Months with nothing at all are skipped.
const TALLY_MONTHS = 6;
// an amount that may be below zero: "Short ₱50" instead of a minus, which is hard to read next to the ~ of an estimate
const orShort = (v, est) => (v < 0 ? `Short ${est}${esc(money(-v))}` : `${est}${esc(money(v))}`);
function tallyTable(withEarn) {
  const t = today(), thisK = toISO(t).slice(0, 7), rows = [];
  for (let i = 0; i < TALLY_MONTHS; i++) {
    const a = new Date(t.getFullYear(), t.getMonth() - i, 1), k = toISO(a).slice(0, 7);
    const billList = billsInSpan(a, endOfMonth(a));
    const bills = sumOf(billList), exp = spendSum(state.spend.filter(s => spendKey(s) === k));
    const due = i ? 0 : comingIn(k, a, endOfMonth(a)); // this month counts what's still coming, like its bills
    const earned = round2(gotIn(k) + due);
    if (bills || exp || earned) rows.push({ a, k, bills, exp, earned, due, est: anyEstimate(billList) ? '~' : '', total: round2(bills + exp), left: round2(earned - bills - exp) });
  }
  if (!rows.length) return `<p class="hint">Nothing in the last ${TALLY_MONTHS} months yet.</p>`;
  const sum = f => round2(rows.reduce((s, r) => s + r[f], 0));
  // reads left to right: earned, what went out, what's left. Without anything on the Earnings page it's only what went out.
  const row = (r, label, cls = '') => `<tr${cls}><td>${label}</td>
      ${withEarn ? `<td class="num">${esc(money(r.earned))}${r.due ? `<div class="nt">${esc(money(r.due))} still expected</div>` : ''}</td>` : ''}
      <td class="num part">${r.est}${esc(money(r.bills))}</td><td class="num part">${esc(money(r.exp))}</td>
      <td class="num${withEarn ? '' : ' key'}">${r.est}${esc(money(r.total))}</td>
      ${withEarn ? `<td class="num key${r.left < 0 ? ' neg-amt' : ''}">${orShort(r.left, r.est)}</td>` : ''}</tr>`;
  const body = rows.map(r => {
    const now = r.k === thisK;
    return row(r, `<span class="nm">${esc(r.a.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }))}</span>${now ? '<div class="nt">This month</div>' : ''}`, now ? ' class="is-now"' : '');
  }).join('');
  const est = rows.some(r => r.est) ? '~' : '', of = f => ({ est, bills: f('bills'), exp: f('exp'), total: f('total'), earned: f('earned'), left: f('left') });
  return `<div class="table-wrap"><table class="tbl tally-tbl"><thead><tr><th>Month</th>${withEarn ? '<th class="num">Earned</th>' : ''}
      <th class="num"><i class="sw b"></i>Bills</th><th class="num"><i class="sw x"></i>Expenses</th><th class="num">Total out</th>${withEarn ? '<th class="num">Left over</th>' : ''}</tr></thead>
      <tbody>${body}</tbody>
      <tfoot>${row(of(sum), 'Total')}${withEarn ? '' : row(of(f => round2(sum(f) / rows.length)), 'Average / month')}</tfoot></table></div>`;
}
// Time tag for a deadline: overdue → "N DAYS LATE" (red); paid → neutral; else IN N DAYS
// Due labels are plain coloured words everywhere, so only real buttons look like buttons
function dueTag(e, d) {
  const n = diffDays(today(), d), paid = isPaid(e, d);
  if (!paid && n < 0) return `<span class="due-txt hot">${-n} DAY${n === -1 ? '' : 'S'} LATE</span>`;
  return `<span class="due-txt ${paid ? 'done' : whenClass(d)}">${whenLabel(d)}</span>`;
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
  // the whole row can be clicked; the name is a real button so the keyboard gets there too
  return `<div class="up-row${isPaid(e, d) ? ' is-paid' : ''}" data-act="edit" data-id="${e.id}">
    <div class="date-block"><div class="m">${monShort(d)}</div><div class="d">${d.getDate()}</div></div>
    <div style="min-width:0"><button type="button" class="nm" data-act="edit" data-id="${e.id}" title="Edit ${esc(e.name)}">${esc(e.name)}</button>
      <div class="meta">${catTag(e.category)}${autoTag(e)}${e.account ? `<span class="acct">${esc(e.account)}</span>` : ''}</div></div>
    <div class="amt-due"><div class="amt">${amtHTML(e, d)}</div>${dueTag(e, d)}</div>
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
  const months = outlookMonths();
  let raf = 0, last = '';
  const paint = () => {
    const w = Math.round(box.clientWidth), h = Math.round(box.clientHeight);
    if (!w || !h || `${w}x${h}` === last) return;
    last = `${w}x${h}`;
    box.innerHTML = outlookSVG(months, w, h) + '<div class="out-tip" hidden></div>';
  };
  outlookObserver = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); });
  outlookObserver.observe(box);
  paint();
  // hover card: one at a time, beside the hovered month (flips left near the right edge)
  let cur = null;
  const hide = () => { cur?.classList.remove('on'); cur = null; const tip = box.querySelector('.out-tip'); if (tip) tip.hidden = true; };
  box.addEventListener('pointerover', ev => {
    const g = ev.target.closest('.col'), tip = box.querySelector('.out-tip');
    if (!g || g === cur || !tip) return;
    cur?.classList.remove('on'); cur = g; g.classList.add('on');
    tip.innerHTML = outTip(months[+g.dataset.i]);
    tip.hidden = false;
    const x0 = +g.dataset.x0, x1 = +g.dataset.x1, tw = tip.offsetWidth;
    tip.style.left = `${x1 + 8 + tw <= box.clientWidth ? x1 + 8 : Math.max(0, x0 - tw - 8)}px`;
  });
  box.addEventListener('pointerleave', hide);
}
function outTip(m) {
  const sw = c => `<i class="sw ${c}"></i>`;
  const row = (c, label, v) => `<div class="ot-row"><span>${sw(c)}${label}</span><b>${esc(money(v))}</b></div>`;
  const head = `<div class="ot-head"><span>${monShort(m.a)} ${m.a.getFullYear()}</span>${m.now ? '<span class="ot-tag now">This month</span>' : m.future ? '<span class="ot-tag plan">Planned</span>' : ''}</div>`;
  if (m.future && !m.exp && !m.earned && !m.due) return `${head}<div class="ot-body">${row('b', 'Bills due', m.bills)}<p class="ot-note">Expenses and earnings show up once you log them.</p></div>`;
  const left = round2(m.earned + m.due - m.out);
  return `${head}<div class="ot-body">${row('b', 'Bills', m.bills)}${row('x', 'Expenses', m.exp)}
    <div class="ot-row ot-total"><span>Total out</span><span>${esc(money(m.out))}</span></div>${m.earned || !m.due ? row('e', 'Earned', m.earned) : ''}${m.due ? row('e ex', m.future ? 'Expected' : 'Still expected', m.due) : ''}</div>
    <div class="ot-foot${left < 0 ? ' short' : ''}"><span>${left < 0 ? 'Short by' : 'Left over'}</span><span>${left < 0 ? '−' : '+'}${esc(money(Math.abs(left)))}</span></div>`;
}

// Money in vs out: per month, a stacked "out" bar (bills + expenses) beside an "earned" bar.
// The last 6 months up to this one, then the next 6 — those only have what's scheduled, drawn faded.
const OUT_PAST = 5, OUT_NEXT = 6;
function outlookMonths() {
  const t = today(), thisK = toISO(t).slice(0, 7), months = [];
  for (let i = -OUT_PAST; i <= OUT_NEXT; i++) {
    const a = new Date(t.getFullYear(), t.getMonth() + i, 1), k = toISO(a).slice(0, 7);
    const bills = sumOf(billsInSpan(a, endOfMonth(a)));
    const exp = spendSum(state.spend.filter(s => spendKey(s) === k)), earned = gotIn(k);
    months.push({ a, bills, exp, earned, due: i < 0 ? 0 : comingIn(k, a, endOfMonth(a)), out: round2(bills + exp), now: k === thisK, future: i > 0 });
  }
  return months;
}
function outlookSVG(months, W, H) {
  const n = months.length;
  const max = niceMax((Math.max(1, ...months.map(m => Math.max(m.out, m.earned + m.due))) * 1.1) / 4) * 4;
  const ticks = [0, 1, 2, 3, 4].map(k => ({ v: (max * k) / 4, label: money((max * k) / 4, true) }));
  const L = Math.max(...ticks.map(k => k.label.length)) * 7 + 12, R = 4, T = 18, B = 24;
  const iw = W - L - R, ih = H - T - B, step = iw / n;
  const y = v => T + ih - (v / max) * ih, hgt = v => (v / max) * ih;
  const bw = Math.max(4, Math.min(26, step * 0.32)), gap = Math.min(4, step * 0.06);
  let grid = '';
  for (const k of ticks) {
    const yy = y(k.v).toFixed(1);
    grid += `<line class="gridline" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text class="axis" x="${L - 8}" y="${+yy + 4}" text-anchor="end">${esc(k.label)}</text>`;
  }
  const bar = (x, v, cls, on = 0) => (v > 0 ? `<rect class="${cls}" x="${x.toFixed(1)}" y="${y(on + v).toFixed(1)}" width="${bw.toFixed(1)}" height="${hgt(v).toFixed(1)}"/>` : '');
  const cols = months.map((m, i) => {
    const cx = L + step * i + step / 2, xo = cx - gap / 2 - bw, xe = cx + gap / 2;
    // out bar: bills at the bottom, expenses stacked on top
    const outBar = bar(xo, m.bills, 'ob-b') + bar(xo, m.exp, 'ob-x', m.bills);
    // hovering a column shows outTip() beside it (see drawOutlook)
    return `<g class="col${m.future ? ' future' : ''}${m.now ? ' now' : ''}" data-i="${i}" data-x0="${(L + step * i).toFixed(1)}" data-x1="${(L + step * (i + 1)).toFixed(1)}">
      <rect class="hl" x="${L + step * i}" y="${T}" width="${step}" height="${ih}" fill="transparent"/>
      ${outBar}${bar(xe, m.earned, 'eb')}${bar(xe, m.due, 'eb ex', m.earned)}
      <text class="axis${m.now ? ' now' : ''}" x="${cx}" y="${H - 5}" text-anchor="middle">${monShort(m.a)}</text></g>`;
  }).join('');
  const nowI = months.findIndex(m => m.now);
  const split = `<line class="now-line" x1="${(L + step * (nowI + 1)).toFixed(1)}" x2="${(L + step * (nowI + 1)).toFixed(1)}" y1="${T}" y2="${T + ih}"/>`;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Money out (bills and expenses) beside money earned, per month">
    ${grid}${split}
    ${cols}
    <line x1="${L}" x2="${W - R}" y1="${T + ih}" y2="${T + ih}" stroke="var(--ink)" shape-rendering="crispEdges"/>
  </svg>`;
}
// By category card (Overview): toggles between bills (monthly equivalent) and this month's expenses.
function categoryCard() {
  const exp = ui.catView === 'expenses', active = state.expenses.filter(e => e.active && !isEnded(e));
  const btn = (v, label, icon, on) => `<button role="tab" aria-selected="${on}" class="${on ? 'on' : ''}" data-act="catview" data-v="${v}">${ic(icon)}${label}</button>`;
  const monthName = today().toLocaleDateString('en-US', { month: 'long' });
  return `<div class="card cat-card">
      <div class="card-head"><div><h3>By Category</h3><div class="sub">${exp ? `Expenses logged in ${monthName}` : 'Bills · monthly equivalent'}</div></div></div>
      <div class="seg cat-seg" role="tablist" aria-label="Category view">${btn('bills', 'Bills', 'tag', !exp)}${btn('expenses', 'Expenses', 'cart', exp)}</div>
      ${exp || !active.length ? '' : `<div class="cat-total"><span>${count(active.length, 'active bill')}</span><span><b>${active.some(e => e.varies) ? '~' : ''}${esc(money(active.reduce((s, e) => s + monthlyEq(e), 0)))}</b> <small>/ month</small></span></div>`}
      ${exp ? spendCategoryBars() : categoryBars(active)}
    </div>`;
}
function spendCategoryBars() {
  const k = toISO(today()).slice(0, 7), by = {};
  state.spend.filter(s => spendKey(s) === k).forEach(s => { by[s.category] = (by[s.category] || 0) + s.amount; });
  return catBarRows(by, `<p class="hint">No expenses logged this month yet.</p>
    <button class="btn sm" data-act="sp-add">${ic('plus')}Add expense</button>`);
}
function categoryBars(active) {
  const by = {};
  active.forEach(e => { by[e.category] = (by[e.category] || 0) + monthlyEq(e); });
  return catBarRows(by, '<p class="hint">No active bills.</p>');
}
function catBarRows(by, empty) {
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return empty;
  const max = rows[0][1];
  return `<div class="cat-bars">${rows.map(([c, v]) => `
    <div class="cat-row"><div class="top"><span>${esc(c)}</span><span>${money(v)}</span></div>
    <div class="cat-track"><div class="cat-fill" style="width:${Math.max(3, (v / max) * 100)}%;background:${catColor(c)}"></div></div></div>`).join('')}</div>`;
}

// Balance check (Overview): uses the balances from the Accounts page, one account or all of them.
// With no account balances set up it falls back to a number typed in by hand.
const balAccts = () => state.lists.accounts.filter(hasBal);
function balPick() {
  const list = balAccts();
  if (!list.length) return `<label class="bal-input"><span>BALANCE</span><input id="balInput" type="number" step="0.01" placeholder="Enter current balance" value="${esc(state.settings.balance)}"></label>`;
  const cur = list.find(a => a.id === state.settings.balAcct), one = list.length === 1;
  return `<div class="bal-pick">
    <select class="select" id="balAcct" aria-label="Wallet to check">${one ? '' : `<option value="">All wallets</option>`}${list.map(a => `<option value="${a.id}" ${one || a === cur ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>`;
}
// Payments one account has to cover: { account, amt, est, card }. "All" also takes those with no account picked, but not
// ones on a credit card or another account that has no balance here: that money doesn't come out of these accounts.
const duesFor = (list, accts, all) => list.filter(x => accts.some(a => a.name === x.account) || (all && !x.account));
const dueSum = list => round2(list.reduce((s, x) => s + x.amt, 0));
// Credit card payments from now to `end`: the monthly payment, or everything owed when none is set. They come out of
// the account the card was last paid from, else the default account (the same guess as the Log payment form).
function cardDues(end) {
  const out = [];
  for (const c of state.cards) {
    const s = ccStatus(c), account = ccLast(c)?.account || mainAcct()?.name || '';
    let left = c.balance, d = s.next;
    const take = want => { const amt = Math.min(left, want || left); out.push({ account, amt, est: !want, card: true }); left = round2(left - amt); };
    const nextMonth = () => { d = ccDueIn(c, d.getFullYear(), d.getMonth() + 1); };
    if (s.clear) continue;
    if (s.late) take(s.left);
    else if (s.paid) nextMonth();
    else if (d <= end) { take(s.left); nextMonth(); }
    for (; d <= end && left > 0; nextMonth()) take(c.minPay);
  }
  return out;
}
function updateBalance() {
  const out = $('#balOut');
  if (!out) return;
  const list = balAccts(), t = today();
  const dueBy = end => [...[...overdueAll(), ...unpaid(upcoming(t, end))].map(({ e, d }) => ({ account: e.account, amt: amtFor(e, d), est: isEstimate(e, d) })), ...cardDues(end)];
  let bal, est = false, pick = null, all = false;
  if (list.length) {
    const cur = list.length === 1 ? list[0] : list.find(a => a.id === state.settings.balAcct);
    all = !cur || list.length === 1; // a single account also covers the bills with none picked
    pick = cur ? [cur] : list;
    const books = pick.map(a => ledger(a));
    bal = round2(books.reduce((s, b) => s + b.bal, 0)); est = books.some(b => b.est);
  } else {
    const raw = state.settings.balance;
    if (raw === '' || raw == null || isNaN(+raw)) {
      out.innerHTML = `<p class="hint">Type your current balance to see what's left after each upcoming deduction window. Or <button class="link-btn" data-act="go" data-view="accounts">set up your wallets</button> and RECUR keeps it up to date for you.</p>`;
      return;
    }
    bal = +raw;
  }
  const windows = [['Next 7 days', addDays(t, 6)], ['Next 14 days', addDays(t, 13)], ['Rest of month', endOfMonth(t)], ['Next 30 days', addDays(t, 29)]];
  const rows = windows.map(([lbl, end]) => {
    const dues = pick ? duesFor(dueBy(end), pick, all) : dueBy(end), due = dueSum(dues), after = round2(bal - due), q = dues.some(x => x.est) ? '~' : '';
    const incl = [dues.some(x => x.card) && 'cards', q && 'estimates'].filter(Boolean).join(', ');
    return `<div class="bal-row ${after < 0 ? 'neg' : ''}"><div class="lbl">${lbl}</div><div class="after">${orShort(after, q || est ? '~' : '')}</div>
      <div class="out">${q}${esc(money(due))} going out${incl ? ` (incl. ${incl})` : ''}</div></div>`;
  }).join('');
  // enough in total can still leave one account short: say which, and offer to move money
  const short = list.length > 1 ? list.map(a => ({ a, left: round2(ledger(a).bal - dueSum(duesFor(dueBy(addDays(t, 29)), [a], false))) })).filter(x => x.left < 0 && pick.includes(x.a)) : [];
  out.innerHTML = `${pick ? `<div class="bal-now"><span class="lbl">Balance now</span><b>${est ? '~' : ''}${esc(money(bal))}</b></div>` : ''}<div class="bal-rows">${rows}</div>
    ${short.map(({ a, left }) => `<div class="bal-short"><span class="grow"><b>${esc(a.name)}</b> is <b>${esc(money(-left))}</b> short for what's due from it in the next 30 days.</span><button class="btn sm" data-act="mv-add" data-id="${a.id}">Transfer</button></div>`).join('')}`;
}

// ---------------------------------------------------------------- expenses
// the search box above a page's list; pages share it, and going to another page clears it
const searchBox = hint => `<label class="search">${ic('search')}<input id="listSearch" placeholder="${hint}" value="${esc(ui.q)}" autocomplete="off"></label>`;
const matchesSearch = (...texts) => { const q = ui.q.trim().toLowerCase(); return !q || texts.some(v => String(v || '').toLowerCase().includes(q)); };
// Expenses and Earnings: the box, the category filter, and what they found across every month
const logFiltered = () => !!(ui.q.trim() || ui.type);
const logSearch = (hint, found, names) => `<div class="toolbar">${searchBox(hint)}
    <select class="select" id="fType" aria-label="Filter by category"><option value="">All categories</option>${names.map(c => `<option ${c === ui.type ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    ${!logFiltered() ? '' : `<span class="hint" role="status">${found.length ? `${count(found.length, 'result')} · Total <b>${esc(money(spendSum(found)))}</b>` : ui.type ? `Nothing found. Try another word or all categories.` : 'Nothing found. Try another word.'}</span>`}</div>`;
// the choices: only what's been used, in the list's order. A picked one that's gone resets the filter.
function usedTypes(order, used) {
  const has = new Set(used), names = [...new Set([...order, ...has])].filter(c => has.has(c));
  if (!names.includes(ui.type)) ui.type = '';
  return names;
}
const hasFilters = () => !!(ui.q.trim() || ui.cat || ui.freq);
function filteredExpenses() {
  return state.expenses.filter(e =>
    matchesSearch(e.name, e.category, e.account, e.notes) &&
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
  const head = pageHead('Bills', count(state.expenses.length, 'recurring item'),
    state.expenses.length ? exportBtn + addBtn : '', state.expenses.length ? 'dizzy' : '', state.expenses.length > 0);
  if (!state.expenses.length) return head + emptyPage('No Bills Yet', 'Add anything you pay again and again, like rent or subscriptions. RECUR works out every due date for you.', addBtn);

  const cats = [...new Set(state.expenses.map(e => e.category))].sort();
  if (!cats.includes(ui.cat)) ui.cat = ''; // renamed or deleted since it was picked
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
  const months = ui.exView === 'months';
  const tab = (v, icon, label) => `<button role="tab" aria-selected="${ui.exView === v}" class="${ui.exView === v ? 'on' : ''}" data-act="exview" data-v="${v}">${ic(icon)}${label}</button>`;
  const seg = `<div class="seg" role="tablist" aria-label="Bills view">${tab('months', 'columns', 'By Month')}${tab('calendar', 'calendar', 'Calendar')}${tab('list', 'list', 'All Bills')}</div>`;
  if (ui.exView === 'calendar') return head + seg + billCalendar();
  const toolbar = `<div class="toolbar">
    ${searchBox('Search bills')}
    <select class="select" id="fCat">${opt('', 'All categories', ui.cat)}${cats.map(c => opt(c, c, ui.cat)).join('')}</select>
    <select class="select" id="fFreq">${opt('', 'Any frequency', ui.freq)}${Object.entries(FREQS).map(([k, f]) => opt(k, f.label, ui.freq)).join('')}</select>
    ${months
      ? `<select class="select" id="fStatus">${Object.entries(STATUSES).map(([k, l]) => opt(k, l, ui.status)).join('')}</select>
         <select class="select" id="fPeriod">${Object.entries(PERIODS).map(([k, p]) => opt(k, p.label, ui.period)).join('')}</select>`
      : `<select class="select" id="fSort" data-prefix="Sort: ">${opt('next', 'Next due', ui.sort)}${opt('amount', 'Amount', ui.sort)}${opt('monthly', 'Monthly cost', ui.sort)}${opt('name', 'Name', ui.sort)}</select>`}
  </div>`;
  return head + seg + toolbar + (months ? monthTables() : expenseTable());
}

// ---- "By Month": one table per month, one row per bill (deadline)
function billStatus(e, d, lateKeys) {
  if (isPaid(e, d)) return 'paid';
  if (lateKeys.has(`${e.id}|${toISO(d)}`)) return 'overdue';
  return d < today() ? 'unpaid' : 'due';
}
function statusTag(e, d, st) {
  if (st === 'paid') return ''; // the seal says it
  if (st === 'unpaid') return '<span class="due-txt">UNPAID</span>';
  return dueTag(e, d);
}

// One bill as a receipt. The paper and the lip under it are one svg path: rounded top, a notch at each end of the
// tear line and a zigzag foot. TK_HEAD is the part above the tear line, tinted with the category colour. Sizes are fixed (TK);
// the sections inside are placed to match (.tk-* in app.css).
const TK = { w: 300, h: 394, tear: 164 };
const [TK_PATH, TK_HEAD] = (() => {
  const { w, h, tear } = TK, r = 20, nr = 9, n = 10, depth = 12, tw = w / n, k = .22;
  // zigzag foot, right to left, with slightly rounded points
  const pts = [[w, h - depth]];
  for (let i = 0; i < n; i++) pts.push([w - tw * (i + .5), h], [w - tw * (i + 1), h - depth]);
  const mix = (a, b, t) => `${(a[0] + (b[0] - a[0]) * t).toFixed(1)} ${(a[1] + (b[1] - a[1]) * t).toFixed(1)}`;
  let foot = `V${h - depth}`;
  for (let i = 1; i < pts.length - 1; i++) foot += `L${mix(pts[i], pts[i - 1], k)}Q${pts[i].join(' ')} ${mix(pts[i], pts[i + 1], k)}`;
  foot += `L0 ${h - depth}`;
  const top = `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${tear - nr}`, close = `V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  return [`${top}A${nr} ${nr} 0 0 0 ${w} ${tear + nr}${foot}V${tear + nr}A${nr} ${nr} 0 0 0 0 ${tear - nr}${close}`,
    `${top}A${nr} ${nr} 0 0 0 ${w - nr} ${tear}H${nr}A${nr} ${nr} 0 0 0 0 ${tear - nr}${close}`];
})();
const TK_SHAPE = `<svg class="tk-shape" viewBox="0 0 ${TK.w} ${TK.h}" width="${TK.w}" height="${TK.h}" aria-hidden="true">
  <path class="tk-shadow" d="${TK_PATH}" transform="translate(0 5)"/><path class="tk-body" d="${TK_PATH}"/><path class="tk-tint" d="${TK_HEAD}"/>
  <line class="tk-perf" x1="18" x2="${TK.w - 16}" y1="${TK.tear}" y2="${TK.tear}"/></svg>`;
// The "Paid" seal on a paid receipt: a wavy-edged circle with a check mark, or a lightning bolt if autopay paid it
const paidSeal = (() => {
  const waves = 16, pt = (r, k) => [Math.cos, Math.sin].map(f => (r * f(k * Math.PI / waves)).toFixed(2)).join(' ');
  let edge = `M${pt(34.5, 0)}`;
  for (let k = 1; k < waves * 2; k += 2) edge += `Q${pt(41.4, k)} ${pt(34.5, k + 1)}`;
  return auto => `<svg class="tk-seal${auto ? ' by-autopay' : ''}" viewBox="-38 -38 76 76" width="76" height="76" ${auto ? 'role="img"><title>Paid automatically (autopay)</title>' : 'aria-hidden="true">'}<path class="edge" d="${edge}Z"/>
    ${auto ? `<g class="tick" transform="translate(-10.5 -25) scale(.875)">${ICONS.zap}</g>` : '<path class="tick" d="M-7.5 -10.5l5 5 10-10"/>'}<text x=".4" y="16">PAID</text></svg>`;
})();
function billTicket(e, d, st) {
  const paid = st === 'paid', auto = paid && !isMarkedPaid(e, d);
  return `<article class="ticket st-${st}" style="--cat:${catColor(e.category)}">
    ${TK_SHAPE}
    <div class="tk-sec tk-head">
      <div class="tk-row">
        <div class="tk-date"><span class="d">${d.getDate()}</span>${esc(d.toLocaleDateString(undefined, { weekday: 'short' }))}</div>
        ${statusTag(e, d, st)}
      </div>
      <div class="tk-name" title="${esc(e.name)}">${esc(e.name)}</div>
      ${catTag(e.category)}
      <div class="tk-from"><span class="tk-lbl">Paid from</span><span class="tk-val" title="${esc(e.account || '')}">${esc(e.account || '—')}</span></div>
    </div>
    <div class="tk-sec tk-mid">
      <div><div class="tk-lbl">Amount</div><div class="tk-amt" style="--n:${amtText(e, d).length}">${amtHTML(e, d)}</div></div>
      <div class="r"><div class="tk-lbl">Repeats</div><div class="tk-val">${esc(FREQS[e.freq].label)}</div></div>
      <div class="tk-notes"><div class="tk-lbl">Notes</div><div class="tk-txt" title="${esc(e.notes || '')}">${esc(e.notes || '—')}</div></div>
    </div>
    ${paid ? paidSeal(auto) : ''}
    <div class="tk-sec tk-foot">${e.varies ? setAmtBtn(e, d) : ''}${auto ? '' : payBtn(e, d)}${histBtn(e)}<button class="icon-btn sm" title="Edit bill" data-act="edit" data-id="${e.id}">${ic('edit')}</button></div>
  </article>`;
}

function monthTables() {
  const p = PERIODS[ui.period] || PERIODS.next3, t = today(), list = filteredExpenses();
  const lateKeys = new Set(overdueAll().map(x => `${x.e.id}|${toISO(x.d)}`));
  const match = st => ui.status === 'all' || (ui.status === 'paid' ? st === 'paid' : ui.status === 'overdue' ? st === 'overdue' : st !== 'paid');
  const word = { all: '', unpaid: 'unpaid ', paid: 'paid ', overdue: 'overdue ' }[ui.status];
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
    const paid = sumOf(bills.filter(x => x.st === 'paid'));
    const rows = bills.map(({ e, d, st }) => billTicket(e, d, st)).join('');
    cards.push(`<section class="card month-card${i === 0 ? ' now' : ''}">
      <div class="month-head">
        <h3>${esc(a.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</h3>
        ${i === 0 ? '<span class="pill now-pill">This month</span>' : ''}
        <span class="grow"></span>
        <span class="mstat">Bill${bills.length === 1 ? '' : 's'} <b>${bills.length}</b></span>
        <span class="mstat">Total <b>${sumText(bills)}</b></span>
        <span class="mstat paid">Paid <b>${money(paid)}</b></span>
        <span class="mstat left">Left <b>${sumText(bills.filter(x => x.st !== 'paid'))}</b></span>
      </div>
      ${bills.length
        ? `<div class="tickets">${rows}</div>`
        : `<p class="month-empty">No ${word}bills this month.</p>`}
    </section>`);
  }
  const paid = sumOf(all.filter(x => x.st === 'paid'));
  const first = new Date(t.getFullYear(), t.getMonth() + p.from, 1), last = new Date(t.getFullYear(), t.getMonth() + p.to, 1);
  const span = p.from === p.to ? first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : `${first.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })} – ${last.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`;
  const cell = v => `<b style="--n:${v.length}">${v}</b>`;
  // a search finds bills that aren't on screen here (paused, or due in another month): say so
  const inList = new Set(all.map(x => x.e)), missed = ui.q.trim() ? list.filter(e => !inList.has(e)).length : 0;
  const more = missed ? `<div class="alert-strip soft">${ic('search')}<span class="grow">${count(missed, 'more matching bill')} not shown: paused, or not due in these months.</span><button class="btn sm" data-act="exview" data-v="list">Show in All Bills</button></div>` : '';
  return `${more}<div class="bill-summary">
      <div><span>Period</span><b>${esc(span)}</b></div>
      <div><span>${esc(STATUSES[ui.status])}</span><b>${all.length}</b></div>
      <div><span>Total</span>${cell(sumText(all))}</div>
      <div class="paid"><span>Paid</span>${cell(money(paid))}</div>
      <div class="left"><span>Left to pay</span>${cell(sumText(all.filter(x => x.st !== 'paid')))}</div>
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
    const status = !e.active ? '<span class="due-txt">PAUSED</span>' : !d ? '<span class="due-txt">ENDED</span>' : dueTag(e, d);
    return `<tr class="${e.active ? '' : 'paused'}">
      <td><div class="nm">${esc(e.name)}</div>${e.notes || e.account ? `<div class="nt" title="${esc([e.account, e.notes].filter(Boolean).join(' · '))}">${esc([e.account, e.notes].filter(Boolean).join(' · '))}</div>` : ''}</td>
      <td>${catTag(e.category)}</td>
      <td class="mono">${e.varies ? `<div class="amt-varies">${d && e.active ? estBtn(e, d, `~${money(estimateOf(e))}`) : `~${esc(money(estimateOf(e)))}`}<span class="varies-tag">${ic('trend')}Varies</span></div>` : esc(money(e.amount))}</td>
      <td><div style="font-weight:700;font-size:12.5px">${FREQS[e.freq].label}</div><div style="margin-top:4px">${autoTag(e)}</div></td>
      <td>${d ? `<div class="dt">${esc(fmtLong(d))}</div>` : ''}${status}</td>
      <td class="mono">${e.varies ? '~' : ''}${money(monthlyEq(e))}</td>
      <td><div class="row-actions">
        ${d && e.active ? payBtn(e, d, true) : ''}
        ${histBtn(e)}
        <button class="icon-btn sm" title="Edit" data-act="edit" data-id="${e.id}">${ic('edit')}</button>
        <button class="icon-btn sm" title="${e.active ? 'Pause' : 'Resume'} or delete" aria-haspopup="menu" aria-expanded="false" data-act="bill-menu" data-id="${e.id}">${ic('more')}</button>
      </div></td></tr>`;
  }).join('') : `<tr><td colspan="7"><p class="hint" style="padding:12px 0">No bills match these filters.</p></td></tr>`;

  // every amount up here is per month, so weekly and yearly bills add up; paused and ended ones count as 0
  const perMonth = rows.map(e => ({ category: e.category, amount: monthlyEq(e) })).filter(x => x.amount), monthlyTotal = perMonth.reduce((s, x) => s + x.amount, 0), est = rows.some(e => e.varies) ? '~' : '';
  return `<section class="card month-card spend-month">
    <div class="month-head"><h3>All Bills</h3><span class="grow"></span>
      <span class="mstat">Items <b>${rows.length}</b></span>
      <span class="mstat paid">Per month <b>${est}${esc(money(monthlyTotal))}</b></span></div>
    <div class="spend-cats">${topPills(perMonth, x => x.category, catColor)}</div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Category</th><th>Amount</th><th>Repeats</th><th>Next deduction</th><th>Per month</th><th style="text-align:right">Actions</th></tr></thead>
    <tbody>${body}</tbody></table></div>
    <div class="tfoot-sum"><span>${count(rows.length, 'item')}</span><span>Per month <b>${est}${money(monthlyTotal)}</b></span><span>Per year <b>${est}${money(monthlyTotal * 12)}</b></span></div>
  </section>`;
}

function billMenu(el) {
  const e = billById(el.dataset.id); if (!e) return;
  Controls.menu(el, [
    { label: e.active ? 'Pause' : 'Resume', icon: ic(e.active ? 'pause' : 'play'), run: () => togglePause(e.id) },
    { label: 'Delete', icon: ic('trash'), danger: true, run: () => askDelete(e.id) },
  ]);
}

// ---------------------------------------------------------------- calendar (a tab on the Bills page)
function billCalendar() {
  const m = ui.calMonth, y = m.getFullYear(), mo = m.getMonth();
  const offset = (new Date(y, mo, 1).getDay() + 6) % 7;
  const cellsN = Math.ceil((offset + daysInMonth(y, mo)) / 7) * 7;
  const gStart = new Date(y, mo, 1 - offset), gEnd = addDays(gStart, cellsN - 1);
  const byDay = {};
  upcoming(gStart, gEnd).forEach(x => (byDay[toISO(x.d)] ||= []).push(x));
  const all = upcoming(new Date(y, mo, 1), endOfMonth(m)), paidOnes = all.filter(x => isPaid(x.e, x.d)), unpaidOnes = all.filter(x => !isPaid(x.e, x.d));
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
      return `<button type="button" class="chip${paid ? ' is-paid' : late ? ' late' : ''}" style="--cat:${catColor(e.category)}"
        data-act="chip" data-id="${e.id}" data-date="${toISO(d)}" title="${esc(e.name)} — ${esc(amtText(e, d))}${isEstimate(e, d) ? ' (estimate)' : ''} · ${state_}">
        <span class="chip-txt"><b>${esc(e.name)}</b><small>${esc(amtText(e, d, moneyShort))}${late ? ' · Late' : ''}</small></span>${paid ? `<i class="chip-mark">${ic('check')}</i>` : late ? `<i class="chip-mark">${ic('bang')}</i>` : ''}</button>`;
    };
    cells.push(`<div class="cal-cell ${d.getMonth() !== mo ? 'out' : d < t ? 'gone' : ''} ${+d === +t ? 'today' : ''}">
      <div class="top"><span class="dn">${d.getDate()}</span>${items.length > 1 ? `<span class="dsum">${esc(sumText(items, moneyShort))}</span>` : ''}
        <button type="button" class="icon-btn cal-add" tabindex="-1" data-act="add" data-date="${toISO(d)}" title="Add a bill on ${esc(fmtShort(d))}">${ic('plus')}</button></div>
      ${items.map(chip).join('')}
    </div>`);
  }
  return `
    <div class="cal-head">
      <button class="month-btn" data-act="cal-pick" aria-haspopup="dialog" aria-expanded="false" title="Choose month and year">
        <span>${m.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>${ic('down')}</button>
      <button class="icon-btn" data-act="cal" data-dir="-1" title="Previous month">${ic('left')}</button>
      <button class="icon-btn" data-act="cal" data-dir="1" title="Next month">${ic('right')}</button>
      <button class="btn sm" data-act="cal" data-dir="0">Today</button>
      <span class="grow"></span>
      <span class="cal-sums"><span class="mstat">Total <b>${esc(sumText(all))}</b></span>
      <span class="mstat paid">Paid <b>${esc(sumText(paidOnes))}</b></span>
      <span class="mstat left">Left <b>${esc(sumText(unpaidOnes))}</b></span></span>
    </div>
    <div class="card cal"><div class="cal-grid">${dows.join('')}${cells.join('')}</div></div>`;
}

// Calendar chip → small menu: mark paid / unpaid, or edit the expense
function chipMenu(el) {
  const e = billById(el.dataset.id);
  if (!e) return;
  const iso = el.dataset.date, d = fromISO(iso), marked = isMarkedPaid(e, d), autoPaid = !marked && isPaid(e, d);
  Controls.menu(el, [
    autoPaid
      ? { label: 'Paid automatically (autopay)', icon: ic('zap'), disabled: true }
      : { label: marked ? `Mark ${fmtShort(d)} as unpaid` : `Mark ${fmtShort(d)} as paid`, icon: ic(marked ? 'x' : 'check'), run: () => payOrAsk(e.id, iso) },
    ...(e.varies ? [{ label: isEstimate(e, d) ? `Set the real amount (now ~${money(amtFor(e, d))})` : `Change amount (${money(amtFor(e, d))})`, icon: ic('dollar'), run: () => openAmount(e, iso, 'set') }] : []),
    { label: 'View history', icon: ic('history'), run: () => openHistory(e.id) },
    { label: 'Edit bill', icon: ic('edit'), run: () => openForm(e.id) },
  ]);
}

// ---------------------------------------------------------------- history of one expense
// Every deadline from the start date up to the next one: what it cost, and if / when it was paid.
const histModal = $('#histModal');
let histCtx = null; // { id, all }
const HIST_SHOWN = 24;
const histBtn = e => `<button class="icon-btn sm" title="History — amounts and payments" data-act="history" data-id="${e.id}">${ic('history')}</button>`;

// title of a history pop-up: whose history it is, with its icon in its own colour
function histHead(h2, name, icon, color) {
  const { bg, fg } = tagColors(color), tile = h2.closest('.hist-ttl').querySelector('.hist-ic');
  h2.textContent = h2.title = name;
  tile.innerHTML = ic(icon); tile.style.background = bg; tile.style.color = fg;
}
function openHistory(id) {
  histCtx = { id, all: false };
  if (!drawHistory()) return;
  histModal.showModal();
  $('#histBody').scrollTop = 0;
}
function historyDates(e) {
  const t = today(), past = occurrencesBetween({ ...e, active: true }, firstDay(e), addDays(t, -1));
  const ahead = occurrencesBetween({ ...e, active: true }, t, addDays(t, 400)).filter(d => isMarkedPaid(e, d)); // paid before they were due
  const next = e.active ? nextDue(e, t) : null;
  return { past, ahead, next };
}
function drawHistory() {
  const e = histCtx && billById(histCtx.id);
  if (!e) { histModal.close(); return false; }
  const t = today(), created = e.created ? fromISO(e.created) : t;
  const { past, ahead, next } = historyDates(e), done = [...past, ...ahead];
  const coming = next && !ahead.some(d => +d === +next) ? [...ahead, next].sort((x, y) => x - y) : ahead;
  const late = new Set(overdueFor(e).map(d => toISO(d)));
  const rowsAll = [...past, ...coming].reverse(); // newest first
  const rows = histCtx.all ? rowsAll : rowsAll.slice(0, HIST_SHOWN);

  // ---- summary
  const paidList = done.filter(d => isPaid(e, d));
  const tracked = done.filter(d => d >= created || isPaid(e, d));
  const realAmts = e.varies ? done.filter(d => actualOf(e, d) !== null).map(d => actualOf(e, d)) : done.map(d => amtFor(e, d));
  const totalPaid = paidList.reduce((s, d) => s + amtFor(e, d), 0);
  const avg = realAmts.length ? realAmts.reduce((s, v) => s + v, 0) / realAmts.length : null;
  const lo = realAmts.length ? Math.min(...realAmts) : null, hi = realAmts.length ? Math.max(...realAmts) : null;
  const est = paidList.some(d => isEstimate(e, d)) ? '~' : '';
  const stat = (label, value, sub = '') => `<div class="hist-stat"><div class="l">${label}</div><div class="v">${value}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;
  const summary = `<div class="hist-stats">
    ${stat('Paid', `${paidList.length}<small> of ${tracked.length}</small>`, tracked.length ? `${Math.round(paidList.length / tracked.length * 100)}% of deadlines` : 'nothing due yet')}
    ${stat('Total paid', esc(est + money(totalPaid)), est ? 'some are estimates' : 'all time')}
    ${stat(e.varies ? 'Average bill' : 'Amount', e.varies && avg === null ? '—' : esc(money(e.varies ? avg : e.amount)), e.varies ? count(realAmts.length, 'real amount') : (e.amountLog?.length ? `changed ${e.amountLog.length}×` : 'never changed'))}
    ${stat(lo !== null && hi === lo ? 'Every time' : 'Lowest – highest', lo === null ? '—' : hi === lo ? esc(money(lo)) : `${esc(moneyShort(lo))}<small> – </small>${esc(moneyShort(hi))}`, lo !== null && hi > lo ? `${esc(money(hi - lo))} apart` : '')}
  </div>`;

  // ---- bar chart of the last 12 deadlines (oldest → newest), when there's something to compare
  const chartDates = [...past, ...coming].slice(-12);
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
    if (marked) { status = '<span class="due-txt paid">PAID</span>'; const on = fromISO(paidMap(e)[iso]); when = `on ${esc(fmtLong(on))}${diffDays(d, on) > 0 ? ` <span class="late-by">${count(diffDays(d, on), 'day')} late</span>` : ''}`; }
    else if (paid) { status = '<span class="due-txt paid">AUTO-PAID</span>'; when = 'on the due date'; }
    else if (future) { status = dueTag(e, d); when = 'next deadline'; }
    else if (late.has(iso)) { status = dueTag(e, d); when = 'not marked paid'; }
    else if (d < created) { status = '<span class="due-txt">NOT TRACKED</span>'; when = 'before you added it'; }
    else { status = '<span class="due-txt">UNPAID</span>'; when = 'not marked paid'; }
    return `<tr class="${paid ? 'is-paid' : ''}${future ? ' is-next' : ''}">
      <td class="mono">${esc(fmtLong(d))}</td>
      <td class="mono">${amtHTML(e, d)}${change}</td>
      <td>${status}<div class="nt">${when}</div></td>
      <td><div class="row-actions">${e.varies ? setAmtBtn(e, d) : ''}${paid && !marked ? '' : payBtn(e, d, true)}</div></td></tr>`;
  }).join('');
  const more = rowsAll.length > rows.length
    ? `<button class="btn sm hist-more" data-act="hist-all">Show all ${rowsAll.length} deadlines</button>` : '';

  histHead($('#histTitle'), e.name, 'tag', catColor(e.category));
  $('#histBody').innerHTML = `
    <div class="hist-meta">${catTag(e.category)}<span class="pill">${esc(FREQS[e.freq].label)}</span>${e.varies ? `<span class="varies-tag">${ic('trend')}Varies</span>` : ''}${e.account ? autoTag(e).replace(/<\/span>$/, `<i class="sep">|</i><span class="acct">${esc(e.account)}</span></span>`) : autoTag(e)}</div>
    ${rowsAll.length ? summary + chart + `<div class="table-wrap hist-table"><table class="tbl hist"><thead><tr><th>Deadline</th><th>Amount</th><th>Paid</th><th style="text-align:right">Actions</th></tr></thead><tbody>${body}</tbody></table></div>${more}`
      : `<p class="hint">No deadlines yet — the first one is on ${esc(fmtLong(fromISO(e.start)))}.</p>`}`;
  return true;
}
$('#histEdit').addEventListener('click', () => { if (histCtx) openForm(histCtx.id); });

// ---------------------------------------------------------------- lists (categories / accounts)
const LIST_KIND = {
  cat: { key: 'categories', field: 'category', one: 'category', title: 'Categories', sub: 'Group your bills — each gets a colour' },
  acct: { key: 'accounts', field: 'account', one: 'wallet', title: 'Paid from', sub: 'Wallets or cards money comes out of' },
};
// <option>s for a Paid from / Paid into menu: accounts (the ones with a balance first), then credit cards
function acctOptions(sel = '', cards = true) {
  const opt = n => `<option value="${esc(n)}" ${n === sel ? 'selected' : ''}>${esc(n)}</option>`;
  const own = [...balAccts(), ...state.lists.accounts.filter(a => !hasBal(a))].map(a => a.name), cc = cards ? state.cards.map(c => c.name) : [];
  if (sel && !own.includes(sel) && !cc.includes(sel)) own.push(sel);
  return '<option value="">— None —</option>' + (own.length && cc.length
    ? `<optgroup label="Wallets">${own.map(opt).join('')}</optgroup><optgroup label="Credit Cards">${cc.map(opt).join('')}</optgroup>` : [...own, ...cc].map(opt).join(''));
}
const usageOf = (kind, name) => [...state.expenses, ...state.spend, ...state.earn, ...state.plans, ...state.cards.flatMap(c => c.payments)].filter(e => e[LIST_KIND[kind].field] === name).length;

// ---- lists you put in order by dragging a row by its grip (or with the arrow keys on it): note columns and categories
const gripBtn = name => `<button type="button" class="grip" title="Drag to move" aria-label="Move ${esc(name)}: drag, or press the up and down arrow keys">${ic('grip')}</button>`;
const reorder = (list, from, to) => { const l = list.slice(); l.splice(to, 0, ...l.splice(from, 1)); return l; };
// root: listens here, so the rows can be redrawn. boxSel: what holds the rows.
// start(box) before a move, over(from, to) each time the row passes another, done(from, to, box) when it lands (from === to: put back)
function dragSort(root, boxSel, { start, over, done }) {
  const pick = ev => { const grip = ev.target.closest('.grip'), box = grip?.closest(boxSel), rows = box && [...box.children]; return box ? { grip, box, rows, from: rows.findIndex(r => r.contains(grip)) } : null; };
  root.addEventListener('pointerdown', ev => {
    const p = !ev.button && pick(ev); if (!p) return;
    const { grip, box, rows, from } = p, row = rows[from];
    ev.preventDefault(); grip.focus(); start?.(box);
    const tops = rows.map(r => r.offsetTop), hs = rows.map(r => r.offsetHeight), h = hs[from], last = rows.length - 1;
    const step = rows[1] ? h + tops[1] - tops[0] - hs[0] : h; // how far the others slide aside: the row and the gap
    let scroller = box.parentElement; while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const y0 = ev.clientY, scroll0 = scroller?.scrollTop ?? 0;
    let to = from, y = y0, frame = 0;
    const place = () => {
      box.style.setProperty('--slot', `${to > from ? tops[to] + hs[to] - h : tops[to]}px`);
      rows.forEach((r, i) => { if (r !== row) r.style.transform = i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; });
      over?.(from, to);
    };
    const follow = () => {
      const dy = Math.max(tops[0] - tops[from], Math.min(tops[last] + hs[last] - h - tops[from], y - y0 + (scroller?.scrollTop ?? 0) - scroll0)), top = tops[from] + dy;
      row.style.transform = `translateY(${dy}px)`;
      const mid = i => tops[i] + hs[i] / 2, down = rows.findLastIndex((r, i) => i > from && top + h >= mid(i)), up = rows.findIndex((r, i) => i < from && top <= mid(i));
      const at = down > 0 ? down : up >= 0 ? up : from;
      if (at !== to) { to = at; place(); }
    };
    const tick = () => { // near the top or bottom edge of the page: scroll it, for lists longer than the window
      if (!grip.isConnected) return end(from); // the page was redrawn underneath
      const r = scroller?.getBoundingClientRect(), by = !r || y === y0 ? 0 : y < r.top + 60 ? -8 : y > r.bottom - 40 ? 8 : 0;
      if (by) { scroller.scrollTop += by; follow(); }
      frame = requestAnimationFrame(tick);
    };
    const move = e => { y = e.clientY; follow(); };
    const end = at => {
      cancelAnimationFrame(frame);
      grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', drop); grip.removeEventListener('lostpointercapture', cancel);
      document.removeEventListener('keydown', onEsc, true);
      box.classList.remove('sorting'); row.classList.remove('lifted'); rows.forEach(r => { r.style.transform = ''; });
      done(from, at, box);
    };
    const drop = () => end(to), cancel = () => end(from);
    const onEsc = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); } };
    grip.setPointerCapture(ev.pointerId);
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', drop); grip.addEventListener('lostpointercapture', cancel);
    document.addEventListener('keydown', onEsc, true);
    box.style.setProperty('--slot-h', `${h}px`);
    box.classList.add('sorting'); row.classList.add('lifted'); place(); tick();
  });
  root.addEventListener('keydown', ev => {
    const dir = { ArrowUp: -1, ArrowDown: 1 }[ev.key], p = dir && pick(ev); if (!p) return;
    ev.preventDefault();
    if (p.rows[p.from + dir]) { start?.(p.box); done(p.from, p.from + dir, p.box); }
  });
}
// Categories, and wallets without a balance on the Wallets page
dragSort($('#view'), '.li-list', {
  done(from, to, box) {
    const { kind } = box.dataset, k = LIST_KIND[kind].key, own = x => kind === 'cat' || !hasBal(x), next = reorder(state.lists[k].filter(own), from, to), { id } = next[to];
    if (from !== to) {
      state.lists[k] = state.lists[k].map(x => (own(x) ? next.shift() : x)); // wallets with a balance keep their places
      save();
    }
    render();
    $(`.li-row[data-id="${id}"] .grip`)?.focus();
  },
});
// one row of a managed list (the Categories page, and accounts without a balance on the Accounts page)
function listRow(kind, it, n, extra = '') {
  const uses = usageOf(kind, it.name), only = kind === 'cat' && n === 1;
  return `<div class="li-row" data-id="${it.id}">${n > 1 ? gripBtn(it.name) : ''}
    ${kind === 'cat' ? `<span class="swatch" style="background:${it.color}"></span>` : `<span class="swatch acct">${ic('wallet')}</span>`}
    <button class="li-name" data-act="${kind === 'cat' ? 'li-edit' : 'ac-edit'}" data-kind="${kind}" data-id="${it.id}" title="Edit">${esc(it.name)}</button>
    <span class="li-count${uses ? '' : ' zero'}" title="Bills, expenses and earnings">${count(uses, 'use')}</span>
    <div class="row-actions">${extra}
      <button class="icon-btn sm" title="Edit" data-act="${kind === 'cat' ? 'li-edit' : 'ac-edit'}" data-kind="${kind}" data-id="${it.id}">${ic('edit')}</button>
      <button class="icon-btn sm del" title="${only ? 'You need at least one category' : 'Delete'}" data-act="li-del" data-kind="${kind}" data-id="${it.id}" ${only ? 'disabled' : ''}>${ic('trash')}</button>
    </div></div>`;
}
function viewLists() {
  const cats = state.lists.categories;
  return pageHead('Categories', 'How your bills and expenses are grouped', `<button class="btn dark" data-act="li-add" data-kind="cat">${ic('plus')}Add category</button>`) + `
    <div class="card cat-list"><div class="li-list" data-kind="cat">${cats.map(c => listRow('cat', c, cats.length)).join('')}</div></div>
    <p class="hint" style="margin-top:24px">These are the choices in the Category menus. Renaming one updates every bill and expense that uses it.</p>`;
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
      ? `<b>${esc(item.name)}</b> is used by ${count(used, 'bill')} or expense${used === 1 ? '' : 's'}. Choose where to move ${used === 1 ? 'it' : 'them'}, then delete.`
      : `Delete <b>${esc(item.name)}</b>? Nothing uses it.`;
    if (kind === 'acct' && hasBal(item)) $('#itemDelMsg').innerHTML += ' <b>Its balance and update history are deleted too.</b> If you move its entries to another wallet with a balance, they count there.';
    const mv = itemForm.elements.move;
    if (kind === 'acct') { mv.innerHTML = acctOptions(''); [...mv.options].find(o => o.value === item.name)?.remove(); }
    else mv.innerHTML = state.lists.categories.filter(x => x.id !== item.id).map(x => `<option value="${esc(x.name)}">${esc(x.name)}</option>`).join('');
    $('#itemMoveLabel').textContent = `Move ${used === 1 ? 'what uses it' : `all ${used} that use it`} to`;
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
  const { kind, mode, onDone } = itemCtx, k = LIST_KIND[kind], list = state.lists[k.key];
  const item = itemCtx.item && list.find(x => x.id === itemCtx.item.id);
  if (mode !== 'add' && !item) return itemModal.close(); // deleted in another window
  const err = errorIn('#itemError');
  if (mode === 'delete') {
    const to = itemForm.elements.move.value;
    nameUsers().forEach(e => { if (e[k.field] === item.name) e[k.field] = to; });
    if (kind === 'acct') renameMoves(item.name, to);
    state.lists[k.key] = list.filter(x => x.id !== item.id);
    save(); itemModal.close(); render();
    return toast(`Deleted ${item.name}`);
  }
  const name = itemForm.elements.name.value.trim();
  if (!name) return err('Give it a name.');
  if (list.some(x => x.id !== item?.id && x.name.toLowerCase() === name.toLowerCase())) return err(`There's already a ${k.one} called "${name}".`);
  if (kind === 'acct' && isCardName(name)) return err('That is one of your credit cards. It is already in the Paid from menu.');
  if (mode === 'edit') {
    const old = item.name;
    if (old !== name) nameUsers().forEach(e => { if (e[k.field] === old) e[k.field] = name; });
    if (old !== name && kind === 'acct') renameMoves(old, name);
    if (kind === 'cat') { if (ui.cat === old) ui.cat = name; if (spendUi.cat === old) spendUi.cat = name; } // the filter follows the new name
    Object.assign(item, { name }, kind === 'cat' ? { color: itemCtx.color } : {});
  } else {
    list.push(kind === 'cat' ? { id: uid(), name, color: itemCtx.color } : { id: uid(), name });
  }
  save(); itemModal.close();
  render();
  onDone?.(name);
  toast(mode === 'edit' ? 'Saved' : `Added ${name}`);
});

function moveWallet(id, dir) {
  const list = state.lists.accounts, i = list.findIndex(x => x.id === id);
  let j = i + dir; // wallets with and without a balance are shown apart, so step over the other kind
  while (list[i] && list[j] && hasBal(list[j]) !== hasBal(list[i])) j += dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  save(); render();
}

// ---------------------------------------------------------------- spending
// One-off purchases, added in a pop-up and shown as one table per month (newest first).
// They use the same Category and Paid-from lists as expenses, but never touch bills, totals or the calendar.
const spendKey = s => s.date.slice(0, 7); // YYYY-MM
const spendSum = list => round2(list.reduce((s, x) => s + x.amount, 0));
const SPEND_SHOWN = 6; // months shown before "Show older"
const spendUi = { cat: '', acct: '', all: false };

// ---- parts the Expenses and Earnings pages share
const monthKey = d => toISO(d).slice(0, 7);
const newestFirst = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
// the line under "Last month": green when the change is good news (spending less, earning more), red when it isn't
function vsLastMonth(thisT, lastT, moreIsGood) {
  if (!lastT && !thisT) return '';
  const diff = round2(thisT - lastT), more = diff > 0;
  if (!diff) return 'Same as this month';
  return `<span class="vs ${more === moreIsGood ? 'good' : 'bad'}"><i>${more ? '▲' : '▼'}</i> <b>${esc(money(Math.abs(diff)))} ${more ? 'more' : 'less'}</b></span> <span>this month</span>`;
}
// the four biggest groups of a month, as coloured tags
function topPills(rows, groupOf, colorOf) {
  const by = {};
  rows.forEach(x => { by[groupOf(x)] = (by[groupOf(x)] || 0) + x.amount; });
  return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4)
    .map(([c, v]) => `<span class="cat-tag spend-cat" style="--cat:${colorOf(c)}" title="${esc(c)}: ${esc(money(v))}">${esc(c)} <b>${esc(moneyShort(v))}</b></span>`).join('');
}
const olderBtn = (n, act) => (n > 0 ? `<div style="text-align:center"><button class="btn sm" data-act="${act}">Show ${count(n, 'older month')}</button></div>` : '');
// their pop-up: Delete and Cancel when editing, "Save and add another" when adding
function logModal(d, word, editing) {
  $('h2', d).textContent = `${editing ? 'Edit' : 'Add'} ${word}`;
  $('.btn.danger', d).hidden = $('.modal-foot [data-close]', d).hidden = !editing;
  $('.log-again', d).hidden = editing;
  $('.log-done', d).textContent = '';
  $('.form-error', d).hidden = true;
}
// "Save and add another": say what was saved and clear the pop-up; the date, category and wallet stay
function nextLog(d, first, what) {
  const f = $('form', d).elements;
  first.value = f.amount.value = f.note.value = '';
  $('.form-error', d).hidden = true;
  $('.log-done', d).textContent = `Saved ${what}`;
  first.focus();
}
function viewSpending() {  const t = today(), tISO = toISO(t);
  const add = `<button class="btn dark" data-act="sp-add">${ic('plus')}Add expense</button>`;
  const head = pageHead('Expenses', 'Things you bought, month by month', state.spend.length ? add : '', state.spend.length ? 'chase' : '', state.spend.length > 0);
  const all = state.spend;
  if (!all.length) return head + emptyPage('No Expenses Yet', 'Log the one-time things you buy, like groceries or gas. Each month gets its own total.', add);

  // ---- this month vs last month
  const thisK = monthKey(t), lastK = monthKey(new Date(t.getFullYear(), t.getMonth() - 1, 1));
  const inMonth = all.filter(s => spendKey(s) === thisK), thisM = inMonth.filter(s => s.date <= tISO), lastM = all.filter(s => spendKey(s) === lastK);
  const thisT = spendSum(thisM), lastT = spendSum(lastM), later = round2(spendSum(inMonth) - thisT); // dated after today: not spent yet
  const byCat = {}; thisM.forEach(s => { byCat[s.category] = (byCat[s.category] || 0) + s.amount; });
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  const stats = `<div class="grid stats">
    ${stat({ label: 'Spent this month', value: esc(money(thisT)), sub: later ? `${esc(money(later))} more dated later` : '', icon: 'cart', cls: 'yellow', badge: count(thisM.length, 'item') })}
    ${stat({ label: 'Last month', value: esc(money(lastT)), sub: vsLastMonth(thisT, lastT, false), icon: 'calendar', badge: count(lastM.length, 'item') })}
    ${stat({ label: 'Per day this month', value: esc(money(thisT / t.getDate())), sub: `over ${count(t.getDate(), 'day')}`, icon: 'trend' })}
    ${stat({ label: 'Top category', value: top ? esc(top[0]) : '—', sub: top ? `${esc(money(top[1]))} this month` : 'Nothing this month', icon: 'tag' })}
  </div>`;

  // ---- one table per month, newest first
  const cats = usedTypes(state.lists.categories.map(c => c.name), all.map(s => s.category));
  const found = all.filter(s => (!ui.type || s.category === ui.type) && matchesSearch(s.item, s.category, s.account, s.note));
  const months = [...new Set(found.map(spendKey))].sort().reverse();
  const shown = spendUi.all || logFiltered() ? months : months.slice(0, SPEND_SHOWN);
  const tables = shown.map(k => {
    // newest first; .reverse() first so items on the same day show the last one logged on top
    const rows = found.filter(s => spendKey(s) === k).reverse().sort(newestFirst);
    const total = spendSum(rows), [y, m] = k.split('-').map(Number), first = new Date(y, m - 1, 1);
    const catPills = topPills(rows, s => s.category, catColor);
    return `<section class="card month-card spend-month${k === thisK ? ' now' : ''}">
      <div class="month-head">
        <h3>${esc(first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</h3>
        ${k === thisK ? '<span class="pill now-pill">This month</span>' : ''}
        <span class="grow"></span>
        <span class="mstat">Items <b>${rows.length}</b></span>
        <span class="mstat paid">Total <b>${esc(money(total))}</b></span>
      </div>
      <div class="spend-cats">${catPills}</div>
      <div class="table-wrap"><table class="tbl spend-tbl"><thead><tr><th>Date</th><th>Item</th><th>Category</th><th>Paid from</th><th style="text-align:right">Amount</th><th style="text-align:right">Actions</th></tr></thead>
      <tbody>${rows.map(s => `<tr${s.date === tISO ? ' class="is-today"' : ''}>
        <td class="mono">${esc(fromISO(s.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}</td>
        <td><div class="nm">${esc(s.item)}</div>${s.note ? `<div class="nt" title="${esc(s.note)}">${esc(s.note)}</div>` : ''}</td>
        <td>${catTag(s.category)}</td>
        <td class="acct-cell">${s.account ? esc(s.account) : '<span class="muted">—</span>'}</td>
        <td class="mono" style="text-align:right">${esc(money(s.amount))}</td>
        <td><div class="row-actions">
          <button class="icon-btn sm" title="Edit" data-act="sp-edit" data-id="${s.id}">${ic('edit')}</button>
          <button class="icon-btn sm del" title="Delete" data-act="sp-del" data-id="${s.id}">${ic('trash')}</button></div></td></tr>`).join('')}</tbody></table></div>
      <div class="tfoot-sum"><span>${count(rows.length, 'item')}</span><span>Average <b>${esc(money(total / rows.length))}</b></span><span>Total <b>${esc(money(total))}</b></span></div>
    </section>`;
  }).join('');
  const more = olderBtn(months.length - shown.length, 'sp-all');
  return head + stats + logSearch('Search expenses', found, cats) + `<div class="month-list">${tables}${more}</div>`;
}

function deleteSpend(id) {
  const i = state.spend.findIndex(x => x.id === id); if (i < 0) return;
  const [s] = state.spend.splice(i, 1);
  save(); render();
  toast(`Deleted ${s.item}`, false, () => { state.spend.splice(i, 0, s); save(); render(); });
}

// ---- add / edit one purchase
const spendModal = $('#spendModal'), spendForm = $('#spendForm');
let spendEditing = null; // null = adding a new one
function openSpend(id = null) {
  const s = id ? state.spend.find(x => x.id === id) : null; if (id && !s) return;
  spendEditing = id;
  const f = spendForm.elements, cats = state.lists.categories.map(c => c.name);
  // a new one starts with the category and wallet picked last time
  let cat = s?.category ?? spendUi.cat, acct = s?.account ?? spendUi.acct;
  if (s && !cats.includes(cat)) cats.push(cat);
  if (!cats.includes(cat)) cat = cats.includes('Other') ? 'Other' : cats[0];
  if (!s && ![...state.lists.accounts, ...state.cards].some(a => a.name === acct)) acct = '';
  logModal(spendModal, 'expense', !!s);
  f.category.innerHTML = cats.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('');
  f.account.innerHTML = acctOptions(acct);
  f.namedItem('item').value = s?.item ?? ''; f.amount.value = s?.amount ?? ''; f.date.value = s?.date ?? toISO(today()); f.note.value = s?.note ?? '';
  Controls.refresh(spendForm);
  spendModal.showModal();
  f.namedItem('item').focus();
}
function saveSpend(again = false) {
  if (!spendModal.open) return; // already closing: Enter was pressed twice
  const s = spendEditing && state.spend.find(x => x.id === spendEditing), f = spendForm.elements, name = f.namedItem('item');
  const err = errorIn('#spendError');
  if (spendEditing && !s) return spendModal.close(); // deleted in another window
  const item = name.value.trim(), amount = readAmt(f.amount);
  if (!item) { err('Type what you bought.'); return name.focus(); }
  if (!(amount > 0)) { err('Enter how much it cost.'); return f.amount.focus(); }
  if (!f.date.value) return err('Pick the date.');
  const data = { item, amount: round2(amount), date: f.date.value, category: f.category.value, account: f.account.value, note: f.note.value.trim() };
  if (s) {
    Object.assign(s, data);
    save(); spendModal.close(); render(); return toast('Saved');
  }
  const x = { id: uid(), ...data };
  state.spend.push(x);
  ui.q = ui.type = ''; // so the new one shows
  Object.assign(spendUi, { cat: x.category, acct: x.account });
  save(); render();
  if (again) return nextLog(spendModal, name, `${item} · ${money(x.amount)}`);
  spendModal.close();
  toast(`Logged ${item} · ${money(x.amount)}`, false, () => { state.spend = state.spend.filter(y => y !== x); save(); render(); });
}
spendForm.addEventListener('submit', ev => { ev.preventDefault(); saveSpend(); });
$('#spendAgain').addEventListener('click', () => saveSpend(true));
$('#spendDel').addEventListener('click', () => { const id = spendEditing; spendModal.close(); deleteSpend(id); });
// Money coming in { id, date, source, amount, type, account, note }, one table per month like Expenses.
// `type` is one of EARN_TYPES; `source` is free text (suggested from earlier entries); `account` = paid into.
const EARN_TYPES = { Salary: '#62C08D', Freelance: '#A47BFF', 'Side job': '#FF7AC0', Bonus: '#FFC93C', Interest: '#5BA8FF', Refund: '#CFCFCF', Gift: '#FF7A5C', Other: '#B5B5B5' };
const earnColor = t => EARN_TYPES[t] || EARN_TYPES.Other;
const earnTag = t => `<span class="cat-tag" style="--cat:${earnColor(t)}">${esc(t)}</span>`;
const EARN_SHOWN = 6;
const earnUi = { type: 'Salary', acct: null, all: false };
const earnInMonth = k => state.earn.filter(x => x.date.slice(0, 7) === k);
// what has come in so far in month k (a to b), and what's still coming: later repeating paydays, and one-time earnings dated after today
const gotIn = k => spendSum(earnInMonth(k).filter(x => x.date <= toISO(today())));
const comingIn = (k, a, b) => round2(sumOf(expected(a, b)) + spendSum(earnInMonth(k).filter(x => x.date > toISO(today()))));
const earnSources = () => [...new Set([...state.earn].reverse().map(x => x.source))].slice(0, 30);

function viewEarnings() {
  const t = today(), tISO = toISO(t);
  const add = `<button class="btn dark" data-act="er-add">${ic('plus')}Add earning</button>`;
  const any = state.earn.length + state.plans.length > 0;
  const head = pageHead('Earnings', 'Money you earned, month by month', any ? add : '', any ? 'rejoice' : '', any);
  const all = state.earn, plans = planCard();
  if (!any) return head + emptyPage('No Earnings Yet', 'Log the money that comes in. If you get a regular salary, add it once and RECUR keeps track of every payday.', add);

  // ---- this month vs last month, and what's left after bills and expenses
  const thisK = monthKey(t), lastK = monthKey(new Date(t.getFullYear(), t.getMonth() - 1, 1));
  const thisM = earnInMonth(thisK).filter(x => x.date <= tISO), lastM = earnInMonth(lastK);
  const thisT = spendSum(thisM), lastT = spendSum(lastM);
  const first = new Date(t.getFullYear(), t.getMonth(), 1), billList = billsInSpan(first, endOfMonth(t));
  const out = round2(sumOf(billList) + spendSum(state.spend.filter(s => spendKey(s) === thisK))), due = comingIn(thisK, first, endOfMonth(t)), left = round2(thisT + due - out);
  const est = anyEstimate(billList) ? '~' : '';
  const stats = `<div class="grid stats">
    ${stat({ label: 'Earned this month', value: esc(money(thisT)), sub: due ? `${esc(money(due))} still expected` : '', icon: 'cash', cls: 'yellow', badge: count(thisM.length, 'item') })}
    ${stat({ label: 'Last month', value: esc(money(lastT)), sub: vsLastMonth(thisT, lastT, true), icon: 'calendar', badge: count(lastM.length, 'item') })}
    ${stat({ label: 'Going out this month', value: `${est}${esc(money(out))}`, sub: 'Bills + expenses', icon: 'cart' })}
    ${stat({ label: 'Left over this month', value: `<span class="${left < 0 ? 'neg-amt' : ''}">${est}${esc(money(left))}</span>`, sub: due ? "Counts what's still expected" : left < 0 ? 'More out than in so far' : 'Earned minus going out', icon: 'wallet' })}
  </div>`;

  // ---- one table per month, newest first
  const types = usedTypes(Object.keys(EARN_TYPES), all.map(x => x.type));
  const found = all.filter(x => (!ui.type || x.type === ui.type) && matchesSearch(x.source, x.type, x.account, x.note));
  const months = [...new Set(found.map(spendKey))].sort().reverse();
  const shown = earnUi.all || logFiltered() ? months : months.slice(0, EARN_SHOWN);
  const tables = shown.map(k => {
    const rows = found.filter(x => spendKey(x) === k).reverse().sort(newestFirst);
    const total = spendSum(rows.filter(x => x.date <= tISO)), later = round2(spendSum(rows) - total), [y, m] = k.split('-').map(Number), mFirst = new Date(y, m - 1, 1);
    const pills = topPills(rows, x => x.type, earnColor);
    return `<section class="card month-card spend-month${k === thisK ? ' now' : ''}">
      <div class="month-head">
        <h3>${esc(mFirst.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</h3>
        ${k === thisK ? '<span class="pill now-pill">This month</span>' : ''}
        <span class="grow"></span>
        <span class="mstat">Items <b>${rows.length}</b></span>
        ${later ? `<span class="mstat">Still expected <b>${esc(money(later))}</b></span>` : ''}
        <span class="mstat paid">Earned <b>${esc(money(total))}</b></span>
      </div>
      <div class="spend-cats">${pills}</div>
      <div class="table-wrap"><table class="tbl spend-tbl"><thead><tr><th>Date</th><th>Where from</th><th>Category</th><th>Paid into</th><th style="text-align:right">Amount</th><th style="text-align:right">Actions</th></tr></thead>
      <tbody>${rows.map(x => `<tr${x.date === tISO ? ' class="is-today"' : ''}>
        <td class="mono">${esc(fromISO(x.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}</td>
        <td><div class="nm">${esc(x.source)}</div>${x.note ? `<div class="nt" title="${esc(x.note)}">${esc(x.note)}</div>` : ''}</td>
        <td>${earnTag(x.type)}${x.auto ? ` <span class="auto" title="Added automatically">${ic('zap')}Auto</span>` : ''}</td>
        <td class="acct-cell">${x.account ? esc(x.account) : '<span class="muted">—</span>'}</td>
        <td class="mono" style="text-align:right">+${esc(money(x.amount))}</td>
        <td><div class="row-actions">
          <button class="icon-btn sm" title="Edit" data-act="er-edit" data-id="${x.id}">${ic('edit')}</button>
          <button class="icon-btn sm del" title="Delete" data-act="er-del" data-id="${x.id}">${ic('trash')}</button></div></td></tr>`).join('')}</tbody></table></div>
      <div class="tfoot-sum"><span>${count(rows.length, 'item')}</span>${later ? `<span>Still expected <b>${esc(money(later))}</b></span>` : ''}<span>Total earned <b>${esc(money(total))}</b></span></div>
    </section>`;
  }).join('');
  const more = olderBtn(months.length - shown.length, 'er-all');
  return head + stats + plans + (all.length ? logSearch('Search earnings', found, types) : '') + `<div class="month-list">${tables}${more}</div>`;
}

// ---- repeating earnings: automatic (added by itself) or manual (marked received), like autopay and manual bills
const planById = id => state.plans.find(p => p.id === id);
// paydays in a span that aren't received yet. Ones from before it was added don't count.
const expected = (a, b) => state.plans.flatMap(e => occurrencesBetween(e, new Date(Math.max(a, fromISO(e.created))), b).filter(d => !isMarkedPaid(e, d)).map(d => ({ e, d })));
// manual ones to act on: payday is today or has passed
const plansWaiting = () => state.plans.filter(p => !p.autopay || p.autoFrom).flatMap(e => [...overdueFor(e), ...(e.autopay ? [] : occurrencesBetween(e, today(), today()).filter(d => !isPaid(e, d)))].map(d => ({ e, d }))).sort((x, y) => x.d - y.d);
const gotBtn = (p, d, compact = false) => `<button class="pay-btn${compact ? ' compact' : ''}" data-act="pl-got" data-id="${p.id}" data-date="${toISO(d)}" title="Mark ${esc(p.name)} for ${esc(fmtLong(d))} as received" aria-label="Mark ${esc(p.name)} received">${ic('check')}${compact ? '' : '<span>Mark received</span>'}</button>`;

function planCard() {
  if (!state.plans.length) return '';
  const rows = state.plans.map(p => ({ p, d: openDue(p) })).sort((x, y) => (x.d || 9e15) - (y.d || 9e15));
  const perMonth = round2(state.plans.reduce((s, p) => s + monthlyEq(p), 0));
  return `<section class="card plan-card"><div class="card-head"><div><h3>Repeating Earnings</h3><div class="sub">About ${esc(money(perMonth))} a month</div></div></div>
    <div class="up-list">${rows.map(({ p, d }) => {
      const more = overdueFor(p).length - 1;
      return `<div class="up-row${d ? '' : ' is-off'}" data-act="pl-edit" data-id="${p.id}">
        <div class="date-block"><div class="m">${d ? monShort(d) : '—'}</div><div class="d">${d ? d.getDate() : '—'}</div></div>
        <div style="min-width:0"><button type="button" class="nm" data-act="pl-edit" data-id="${p.id}" title="Edit ${esc(p.name)}">${esc(p.name)}</button>
          <div class="meta">${earnTag(p.type)}${autoTag(p)}<span class="acct">${esc(FREQS[p.freq].label)}${p.account ? ` · ${esc(p.account)}` : ''}${more > 0 ? ` · ${more} more waiting` : ''}</span></div></div>
        <div class="amt-due"><div class="amt">+${esc(money(p.amount))}</div>
          ${d ? dueTag(p, d) : `<span class="due-txt">${p.active ? 'ENDED' : 'PAUSED'}</span>`}</div>
        <div class="row-actions">${d ? gotBtn(p, d) : ''}<button class="icon-btn sm" title="Edit, skip, pause or delete" aria-haspopup="menu" data-act="pl-menu" data-id="${p.id}">${ic('more')}</button></div>
      </div>`; }).join('')}</div></section>`;
}
function planMenu(el) {
  const p = planById(el.dataset.id); if (!p) return;
  const d = openDue(p);
  Controls.menu(el, [
    { label: 'Edit', icon: ic('edit'), run: () => openPlan(p.id) },
    { label: d ? `Skip ${fmtShort(d)}` : 'Skip', icon: ic('right'), disabled: !d, run: () => skipPlan(p.id, toISO(d)) },
    { label: p.active ? 'Pause' : 'Resume', icon: ic(p.active ? 'pause' : 'play'), run: () => togglePause(p.id) },
    { label: 'Delete', icon: ic('trash'), danger: true, run: () => deletePlan(p.id) },
  ]);
}
// a payday with no pay: it's done, without an entry
function skipPlan(id, iso) {
  const p = planById(id); if (!p) return;
  paidMap(p)[iso] = iso;
  save(); render();
  toast(`${p.name} · ${fmtShort(fromISO(iso))} skipped`, false, () => { delete paidMap(p)[iso]; save(); render(); });
}
function deletePlan(id) {
  const i = state.plans.findIndex(p => p.id === id); if (i < 0) return;
  const [p] = state.plans.splice(i, 1);
  save(); render();
  toast(`${p.name} won't repeat anymore. What you already earned stays.`, false, () => { state.plans.splice(i, 0, p); save(); render(); });
}

// ---- add / edit a repeating earning: the second form in the earning pop-up
const planForm = $('#planForm');
let planEditing = null;
function openPlan(id) {
  const p = planById(id); if (!p) return;
  fillPlan(p);
  showEarnForm(true, false);
  earnModal.showModal();
  planForm.elements.source.focus();
}
function fillPlan(p = null) {
  const f = planForm.elements, type = p?.type ?? earnUi.type;
  planEditing = p?.id ?? null;
  $('#planTitle').textContent = p ? 'Edit repeating earning' : 'Add earning';
  $('#planDel').hidden = !p; $('#planError').hidden = true;
  f.freq.innerHTML = Object.entries(FREQS).map(([k, x]) => `<option value="${k}">${x.label}</option>`).join('');
  f.type.innerHTML = Object.keys(EARN_TYPES).map(k => `<option ${k === type ? 'selected' : ''}>${esc(k)}</option>`).join('');
  f.account.innerHTML = acctOptions(p?.account ?? mainAcct()?.name ?? '', false);
  f.source.value = p?.name ?? ''; f.amount.value = p?.amount ?? ''; f.freq.value = p?.freq ?? 'monthly';
  f.start.value = p?.start ?? toISO(today()); f.end.value = p?.end ?? '';
  f.auto.checked = p ? p.autopay : true;
  Controls.refresh(planForm);
}
planForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = planForm.elements, err = errorIn('#planError');
  const p = planEditing && planById(planEditing), name = f.source.value.trim(), amount = readAmt(f.amount);
  if (planEditing && !p) return earnModal.close(); // deleted in another window
  if (!name) return err('Type where the money comes from.');
  if (!(amount > 0)) return err('Enter how much you get each time.');
  if (!f.start.value) return err('Pick a payday.');
  if (f.end.value && f.end.value < f.start.value) return err('End date is before the payday.');
  const data = { name, amount, freq: f.freq.value, start: f.start.value, end: f.end.value || '', type: f.type.value, account: f.account.value, autopay: f.auto.checked };
  if (p) {
    // automatic only covers the time it's on: a payday still waiting stays waiting
    if (!data.autopay) p.autoFrom = '';
    else if (!p.autopay) p.autoFrom = toISO(today());
    if (p.start !== data.start || p.freq !== data.freq) changeSchedule(p, data.start, data.freq);
    Object.assign(p, data);
  } else state.plans.push({ id: uid(), active: true, created: toISO(today()), category: '', notes: '', pauses: [], paid: {}, autoFrom: '', ...data });
  save(); earnModal.close(); render();
  toast(p ? 'Saved changes' : `Added ${name}`);
});
$('#planDel').addEventListener('click', () => { const id = planEditing; earnModal.close(); deletePlan(id); });

// ---- mark one payday received: how much, which day, and whether the account's balance already has it
const gotModal = $('#gotModal'), gotForm = $('#gotForm');
let gotCtx = null; // { id, iso }
const gotCheck = p => { const a = state.lists.accounts.find(x => x.name === p.account && hasBal(x)); return a ? { a, last: sortedChecks(a).pop() } : null; };
function openGot(id, iso) {
  const p = planById(id); if (!p || isMarkedPaid(p, fromISO(iso))) return;
  gotCtx = { id, iso };
  const t = toISO(today());
  $('#gotMsg').innerHTML = `<b>${esc(p.name)}</b> · ${esc(fmtLong(fromISO(iso)))}`;
  $('#gotError').hidden = true;
  gotForm.amount.value = p.amount.toFixed(2);
  gotForm.date.value = iso < t ? iso : t;
  syncGot(true);
  Controls.refresh(gotForm);
  gotModal.showModal();
  gotForm.amount.focus(); gotForm.amount.select();
}
function syncGot(reset) {
  const p = gotCtx && planById(gotCtx.id); if (!p) return;
  const c = gotCheck(p), t = toISO(today()), on = gotForm.date.value || t, same = !!c && !c.last.eod && on === c.last.date;
  $('#gotSeenField').hidden = !same;
  if (reset) gotForm.seen.checked = same && on < t;
  if (!c) { $('#gotHint').textContent = ''; return; }
  const set = `${money(c.last.balance)} you set for ${c.a.name} on ${fmtShort(fromISO(c.last.date))}`;
  $('#gotSeenText').textContent = `It was already in when I set ${c.a.name} to ${money(c.last.balance)} that day`;
  $('#gotHint').textContent = on < c.last.date || (c.last.eod && on === c.last.date) || (same && gotForm.seen.checked) ? `Already in the ${set}, so it won't be added again.` : `Added to ${c.a.name}.`;
}
gotForm.addEventListener('change', ev => syncGot(ev.target.name === 'date'));
gotForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const { id, iso } = gotCtx, p = planById(id), v = readAmt(gotForm.amount), on = gotForm.date.value, err = errorIn('#gotError');
  if (!p || isMarkedPaid(p, fromISO(iso))) return gotModal.close();
  if (!(v > 0)) return err('Enter how much you got.');
  if (!isISO(on)) return err('Pick the day you got it.');
  if (on > toISO(today())) return err("The date can't be in the future.");
  const seen = !$('#gotSeenField').hidden && gotForm.seen.checked ? gotCheck(p).last : null;
  const x = logPlan(state, p, iso, on, v, false);
  if (seen) seen.seen.push(`e${x.id}`);
  save(); gotModal.close(); render();
  toast(`${p.name} received · ${money(x.amount)}`, false, () => {
    state.earn = state.earn.filter(y => y !== x); delete paidMap(p)[iso];
    if (seen) seen.seen = seen.seen.filter(k => k !== `e${x.id}`);
    save(); render();
  });
});
function tellPlans() {
  const l = planAdded; planAdded = [];
  if (l.length) toast(l.length === 1 ? `${l[0].source} added to Earnings · ${money(l[0].amount)}` : `${l.length} repeating earnings added · ${money(spendSum(l))}`, false, null, 6000);
}

function deleteEarn(id) {
  const i = state.earn.findIndex(x => x.id === id); if (i < 0) return;
  const [x] = state.earn.splice(i, 1);
  // a manual payday goes back to waiting, like un-marking a bill; an automatic one is skipped, or it would come right back
  const p = x.plan && planById(x.plan), back = p && !p.autopay && paidMap(p)[x.due];
  if (back) delete paidMap(p)[x.due];
  save(); render();
  toast(`Deleted ${x.source}${back ? `. ${fmtShort(fromISO(x.due))} is waiting again` : ''}`, false, () => { state.earn.splice(i, 0, x); if (back) paidMap(p)[x.due] = back; save(); render(); });
}

// ---- add / edit one earning
const earnModal = $('#earnModal'), earnForm = $('#earnForm');
let earnEditing = null; // null = adding a new one
// Type: one time (earnForm) or repeating (planForm). Only when adding; switching keeps what both forms ask for.
const EARN_KINDS = [['One time', 'A gift, refund or side job', 'cash', 'tea'], ['Repeating', 'A salary or regular income', 'repeat', 'sky']];
[earnForm, planForm].forEach((form, mine) => {
  $('.presets', form).innerHTML = EARN_KINDS.map(([label, about, icon, color], i) => `<button type="button" class="preset${i === mine ? ' on' : ''}" aria-pressed="${i === mine}">
      <span class="preset-ic" style="background:var(--${color})">${ic(icon)}</span><span><b>${label}</b><small>${about}</small></span></button>`).join('');
  const other = mine ? earnForm : planForm;
  $('.preset:not(.on)', form).addEventListener('click', () => {
    for (const k of ['source', 'amount', 'type', 'account']) other.elements[k].value = form.elements[k].value;
    $('.form-error', other).hidden = true;
    Controls.refresh(other);
    showEarnForm(!mine, true);
    $('.preset.on', other).focus();
    tockRoom(earnModal); // the two aren't the same height
  });
});
function showEarnForm(repeating, adding) {
  earnForm.hidden = repeating; planForm.hidden = !repeating;
  $$('.earn-kind', earnModal).forEach(x => { x.hidden = !adding; });
}
function openEarn(id = null) {
  const x = id ? state.earn.find(y => y.id === id) : null; if (id && !x) return;
  earnEditing = id;
  const f = earnForm.elements, type = x?.type ?? earnUi.type;
  // a new one starts with the type and wallet picked last time (null = nothing picked yet: the main wallet)
  if (earnUi.acct && !state.lists.accounts.some(a => a.name === earnUi.acct)) earnUi.acct = null;
  logModal(earnModal, 'earning', !!x);
  f.type.innerHTML = Object.keys(EARN_TYPES).map(k => `<option ${k === type ? 'selected' : ''}>${esc(k)}</option>`).join('');
  f.account.innerHTML = acctOptions(x?.account ?? earnUi.acct ?? mainAcct()?.name ?? '', false);
  fillSources();
  f.source.value = x?.source ?? ''; f.amount.value = x?.amount ?? ''; f.date.value = x?.date ?? toISO(today()); f.note.value = x?.note ?? '';
  Controls.refresh(earnForm);
  if (!x) fillPlan(); // ready in case they switch to Repeating
  showEarnForm(false, !x);
  earnModal.showModal();
  f.source.focus();
}
const fillSources = () => { $('#e-srcs').innerHTML = earnSources().map(s => `<option value="${esc(s)}">`).join(''); };
function saveEarn(again = false) {
  if (!earnModal.open) return; // already closing: Enter was pressed twice
  const x = earnEditing && state.earn.find(y => y.id === earnEditing), f = earnForm.elements;
  const err = errorIn('#earnError');
  if (earnEditing && !x) return earnModal.close(); // deleted in another window
  const source = f.source.value.trim(), amount = readAmt(f.amount);
  if (!source) { err('Type where the money came from.'); return f.source.focus(); }
  if (!(amount > 0)) { err('Enter how much you earned.'); return f.amount.focus(); }
  if (!f.date.value) return err('Pick the date.');
  const data = { source, amount: round2(amount), date: f.date.value, type: f.type.value, account: f.account.value, note: f.note.value.trim() };
  if (x) {
    Object.assign(x, data);
    save(); earnModal.close(); render(); return toast('Saved');
  }
  const e = { id: uid(), ...data };
  state.earn.push(e);
  ui.q = ui.type = '';
  Object.assign(earnUi, { type: e.type, acct: e.account });
  save(); render();
  if (again) { fillSources(); return nextLog(earnModal, f.source, `${source} · ${money(e.amount)}`); }
  earnModal.close();
  toast(`Added ${source} · ${money(e.amount)}${e.account ? ` to ${e.account}` : ''}`, false, () => { state.earn = state.earn.filter(y => y !== e); save(); render(); });
}
earnForm.addEventListener('submit', ev => { ev.preventDefault(); saveEarn(); });
$('#earnAgain').addEventListener('click', () => saveEarn(true));
$('#earnDel').addEventListener('click', () => { const id = earnEditing; earnModal.close(); deleteEarn(id); });
// Accounts with a balance: earnings go in; expenses, paid bills and card payments come out.
// "Update balance" records the real figure from the bank. See cleanChecks() for how it's stored.
const hasBal = a => !!a.checks?.length;
const isCardName = n => state.cards.some(c => c.name.toLowerCase() === n.trim().toLowerCase());
const acctById = id => state.lists.accounts.find(a => a.id === id);
const mainAcct = () => state.lists.accounts.find(a => a.main && hasBal(a));
const sortedChecks = a => [...a.checks].sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : x.at - y.at));
// everything that holds an account name, for renaming / deleting one
const nameUsers = () => [...state.expenses, ...state.spend, ...state.earn, ...state.plans, ...state.cards.flatMap(c => c.payments), ...state.pays];
const renameMoves = (old, to) => state.moves.forEach(m => { if (m.from === old) m.from = to; if (m.to === old) m.to = to; });
const plusMoney = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${money(Math.abs(n))}`;

// all money in and out of one account up to a day (never the future)
function acctEntries(a, upto = toISO(today())) {
  const out = [], add = (key, date, label, kind, amount, est = false, move = null) => { if (date <= upto && amount) out.push({ key, date, label, kind, amount, est, move }); };
  state.earn.forEach(x => x.account === a.name && add(`e${x.id}`, x.date, x.source, 'Earning', x.amount));
  state.spend.forEach(x => x.account === a.name && add(`s${x.id}`, x.date, x.item, 'Expense', -x.amount));
  state.pays.forEach(p => p.account === a.name && add(p.key, p.date, p.name, p.card ? 'Card payment' : 'Bill', -p.amount, p.est));
  state.cards.forEach(c => c.payments.forEach(p => p.account === a.name && add(`c${p.id}`, p.date, c.name, 'Card payment', -p.amount)));
  state.moves.forEach(m => {
    if (m.from === m.to) return;
    const kind = m.note ? `Transfer · ${m.note}` : 'Transfer';
    if (m.from === a.name) add(`t${m.id}`, m.date, `To ${m.to || 'a deleted wallet'}`, kind, -m.amount, false, m.id);
    if (m.to === a.name) add(`t${m.id}`, m.date, `From ${m.from || 'a deleted wallet'}`, kind, m.amount, false, m.id);
  });
  return out;
}
// the account's history, oldest first, with the balance after each line
function ledger(a, upto = toISO(today())) {
  const checks = sortedChecks(a), rows = [], items = acctEntries(a, upto);
  const after = (x, c) => x.date > c.date || (x.date === c.date && !c.eod && !c.seen.includes(x.key));
  for (const x of items) { x.slot = checks.length - 1; while (x.slot >= 0 && !after(x, checks[x.slot])) x.slot--; }
  let bal = 0, est = false;
  checks.forEach((c, i) => {
    rows.push({ check: c, date: c.date, was: i ? bal : null, amount: i ? round2(c.balance - bal) : null, bal: c.balance });
    bal = c.balance; est = false;
    items.filter(x => x.slot === i).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)).forEach(x => {
      bal = round2(bal + x.amount); est ||= x.est;
      rows.push({ ...x, bal });
    });
  });
  return { rows, bal, est };
}

function viewAccounts() {
  const add = `<button class="btn dark" data-act="ac-add">${ic('plus')}Add wallet</button>`;
  const list = balAccts();
  const head = pageHead('Wallets', "What's in each wallet", (list.length > 1 ? `<button class="btn" data-act="mv-add">${ic('repeat')}Transfer</button>` : '') + (list.length ? add : ''), '', list.length > 0);
  const others = state.lists.accounts.filter(a => !hasBal(a));
  const setup = others.length ? `<div class="card ac-others"><div class="card-head"><div><h3>No Balance Set</h3><div class="sub">You can pay from these, but RECUR doesn't track what's in them</div></div></div>
    <div class="li-list" data-kind="acct">${others.map(a => listRow('acct', a, others.length, `
      <button class="btn sm" data-act="ac-add" data-id="${a.id}">${ic('plus')}Set balance</button>`)).join('')}</div></div>` : '';
  if (!list.length) return head + `${emptyPage('No Wallets Yet', 'Add a bank account, e-wallet or cash. The balance follows what you log as money comes in and goes out.', add)}${setup ? `<div style="margin-top:24px">${setup}</div>` : ''}`;

  const k = toISO(today()).slice(0, 7), books = list.map(a => ({ a, ...ledger(a) }));
  const moved = (rows, sign, moves = true) => round2(rows.filter(r => !r.check && (moves || !r.move) && r.date.slice(0, 7) === k && r.amount * sign > 0).reduce((s, r) => s + r.amount, 0));
  const total = round2(books.reduce((s, b) => s + b.bal, 0)), est = books.some(b => b.est) ? '~' : '';
  const inM = books.reduce((s, b) => s + moved(b.rows, 1, false), 0), outM = books.reduce((s, b) => s + moved(b.rows, -1, false), 0); // moving money isn't in or out
  const noE = earnInMonth(k).filter(x => !x.account).length, noS = state.spend.filter(s => spendKey(s) === k && !s.account).length;
  const noB = state.expenses.filter(e => e.active && !isEnded(e) && !e.account).length, no = noE + noS + noB;
  const parts = [[noE, 'earning'], [noS, 'expense'], [noB, 'bill']].filter(([n]) => n).map(([n, w]) => count(n, w));
  const stats = `<div class="grid stats">
    ${stat({ label: 'Total balance', value: `<span class="${total < 0 ? 'neg-amt' : ''}">${est}${esc(money(total))}</span>`, icon: 'wallet', cls: 'yellow', badge: count(list.length, 'wallet') })}
    ${stat({ label: 'In this month', value: esc(plusMoney(inM)), sub: 'Counted in your balances', icon: 'cash' })}
    ${stat({ label: 'Out this month', value: esc(plusMoney(outM)), sub: 'Bills, expenses, cards', icon: 'cart' })}
    ${stat({ label: 'No wallet picked', value: String(no), sub: no ? parts.join(', ') :'Everything is counted', icon: 'alert' })}
  </div>`;
  const tiles = books.map(({ a, rows, bal, est }) => {
    const checks = rows.filter(r => r.check), last = checks[checks.length - 1];
    const what = checks.length === 1 ? 'first set' : last.amount ? plusMoney(last.amount) : 'matched';
    return `<article class="card cc">
      <div class="cc-face" style="--cat:${tagColors(defaultColor(a.name)).bg}">
        <div class="cc-top"><span class="cc-name" title="${esc(a.name)}">${esc(a.name)}</span>${a.main ? '<span class="ac-main">Default</span>' : ''}</div>
        <div class="cc-lbl">Balance</div>
        <div class="cc-owed" style="--n:${money(bal).length + 1}">${est ? '~' : ''}${esc(money(bal))}</div>
      </div>
      <div class="cc-body"><div class="cc-rows ac-rows">
        <div class="cc-row"><span class="tk-lbl">In this month</span><span class="v">${esc(plusMoney(moved(rows, 1)))}</span></div>
        <div class="cc-row"><span class="tk-lbl">Out this month</span><span class="v">${esc(plusMoney(moved(rows, -1)))}</span></div>
        <div class="cc-row"><span class="tk-lbl">Last updated</span><span class="v">${esc(fmtShort(fromISO(last.date)))} · ${esc(what)}</span></div>
      </div></div>
      <div class="cc-foot">
        <button class="btn sm dark" data-act="ac-bal" data-id="${a.id}">${ic('dollar')}Update balance</button>
        <span class="grow"></span>
        <button class="icon-btn sm" title="Wallet history" data-act="ac-hist" data-id="${a.id}">${ic('history')}</button>
        <button class="icon-btn sm" title="Edit, move or delete" aria-haspopup="menu" data-act="ac-menu" data-id="${a.id}">${ic('more')}</button>
      </div></article>`;
  }).join('');
  return head + stats + `<div class="cc-grid">${tiles}</div>${setup ? `<div style="margin-top:24px">${setup}</div>` : ''}`;
}

function acctMenu(el) {
  const a = acctById(el.dataset.id); if (!a) return;
  const list = balAccts(), i = list.indexOf(a);
  Controls.menu(el, [
    { label: 'Edit wallet', icon: ic('edit'), run: () => openAcct(a.id, true) },
    { label: 'Move earlier', icon: ic('up'), disabled: i === 0, run: () => moveWallet(a.id, -1) },
    { label: 'Move later', icon: ic('down'), disabled: i === list.length - 1, run: () => moveWallet(a.id, 1) },
    { label: 'Delete wallet', icon: ic('trash'), danger: true, run: () => openItem('acct', 'delete', a) },
  ]);
}

// a balance the user typed in, for a day (see cleanChecks)
function addCheck(a, balance, date, note = '') {
  const t = toISO(today()), c = { id: uid(), date, at: Date.now(), balance: round2(balance), eod: date < t, seen: [], note };
  // bills ticked today count as already in it too, also when this is the first balance and they have no record yet
  if (!c.eod) c.seen = [...new Set([...acctEntries(a).filter(x => x.date === t).map(x => x.key),
    ...state.expenses.filter(e => e.account === a.name).flatMap(e => Object.entries(paidMap(e)).filter(([, on]) => on === t).map(([iso]) => payKey(e, iso)))])];
  (a.checks ||= []).push(c);
  return c;
}
const payKey = (e, iso) => `b${e.id}|${iso}`; // the key syncPays() gives a paid bill's record
const setMain = (a, on) => state.lists.accounts.forEach(x => { if (x === a) x.main = on; else if (on) x.main = false; });

// ---- add / edit an account
const acModal = $('#acModal'), acForm = $('#acForm');
let acEditing = null;
function openAcct(id = null, edit = false) {
  const a = id ? acctById(id) : null, f = acForm.elements;
  acEditing = edit && a ? a.id : null;
  $('#acTitle').textContent = edit ? 'Edit wallet' : 'Add wallet';
  $('#acStart').hidden = edit; $('#acStop').hidden = !edit || !hasBal(a); $('#acMain').hidden = edit && !hasBal(a); $('#acError').hidden = true;
  f.name.value = a?.name ?? ''; f.balance.value = ''; f.date.value = toISO(today());
  f.main.checked = edit ? !!a.main : !mainAcct();
  Controls.refresh(acForm);
  acModal.showModal();
  (a && !edit ? f.balance : f.name).focus();
}
acForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = acForm.elements, err = errorIn('#acError');
  const name = f.name.value.trim(), list = state.lists.accounts, same = list.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (!name) return err('Give the wallet a name.');
  if (acEditing) {
    const a = acctById(acEditing);
    if (!a) return acModal.close();
    if (same && same !== a) return err(`There's already a wallet called "${same.name}".`);
    if (isCardName(name)) return err('You already have a credit card with that name.');
    if (a.name !== name) { nameUsers().forEach(x => { if (x.account === a.name) x.account = name; }); renameMoves(a.name, name); a.name = name; }
    if (hasBal(a)) setMain(a, f.main.checked);
    save(); acModal.close(); render();
    return toast('Saved');
  }
  if (same && hasBal(same)) return err(`${same.name} already has a balance. Use Update balance on its card.`);
  if (isCardName(name)) return err('That is one of your credit cards. Update what you owe on the Credit Cards page.');
  const v = parseFloat(f.balance.value);
  if (!isFinite(v)) return err("Enter what's in the wallet.");
  if (!f.date.value) return err('Pick the date.');
  if (f.date.value > toISO(today())) return err("The date can't be in the future.");
  const a = same || { id: uid(), name };
  if (!same) list.push(a);
  addCheck(a, v, f.date.value);
  setMain(a, f.main.checked);
  save(); acModal.close(); render();
  toast(`${a.name} · ${money(ledger(a).bal)}`);
});
$('#acStop').addEventListener('click', () => {
  const a = acctById(acEditing); if (!a) return;
  const { checks, main } = a;
  delete a.checks; a.main = false;
  save(); acModal.close(); if (acHistModal.open) acHistModal.close(); render();
  toast(`${a.name} no longer has a balance`, false, () => { a.checks = checks; a.main = main; save(); render(); });
});

// ---- update the balance to what the bank says
const abModal = $('#abModal'), abForm = $('#abForm');
let abId = null;
function openAcctBal(id) {
  const a = acctById(id); if (!a || !hasBal(a)) return;
  abId = id;
  const f = abForm.elements;
  f.balance.value = ''; f.date.value = toISO(today()); f.note.value = '';
  $('#abError').hidden = true;
  syncAbDiff();
  Controls.refresh(abForm);
  abModal.showModal();
  f.balance.focus();
}
function syncAbDiff() {
  const a = acctById(abId), f = abForm.elements; if (!a) return;
  const t = toISO(today()), date = f.date.value || t, { bal, est } = ledger(a, date), v = parseFloat(f.balance.value), diff = round2(v - bal);
  $('#abMsg').innerHTML = `<b>${esc(a.name)}</b> · RECUR has ${est ? '~' : ''}${esc(money(bal))}${date < t ? ` for ${esc(fmtShort(fromISO(date)))}` : ''}`;
  $('#abDiff').textContent = !isFinite(v) ? 'Copy the balance from your bank app.'
    : !diff ? 'It matches. RECUR logs that you checked.'
    : `${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than RECUR has. It's logged as a ${plusMoney(diff)} change.`;
  // autopay due today only comes off tomorrow: say so, in case the bank already took it
  const due = date === t ? upcoming(today(), today()).filter(x => x.e.autopay && x.e.account === a.name && !isPaid(x.e, x.d)) : [];
  $('#abAuto').hidden = !due.length;
  $('#abAuto').textContent = due.length ? `Autopay due today (${due.map(x => `${x.e.name} ${amtText(x.e, x.d)}`).join(', ')}) comes off tomorrow. If your bank already took it, mark it paid on the Bills page before you save this.` : '';
  const pay = date === t ? expected(today(), today()).filter(x => x.e.autopay && x.e.account === a.name) : [];
  if (pay.length) {
    $('#abAuto').hidden = false;
    $('#abAuto').textContent += `${due.length ? ' ' : ''}Automatic earnings due today (${pay.map(x => `${x.e.name} ${money(x.e.amount)}`).join(', ')}) are added tomorrow. If the money is already in, mark it received on the Earnings page before you save this.`;
  }
}
abForm.addEventListener('input', syncAbDiff);
abForm.addEventListener('change', syncAbDiff);
abForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const a = acctById(abId), f = abForm.elements, v = parseFloat(f.balance.value), err = errorIn('#abError');
  if (!a || !hasBal(a)) return abModal.close();
  if (!isFinite(v)) return err('Enter the balance your bank shows.');
  if (!f.date.value) return err('Pick the date.');
  if (f.date.value > toISO(today())) return err("The date can't be in the future.");
  const last = sortedChecks(a).pop();
  if (f.date.value < last.date) return err(`You already set this balance on ${fmtShort(fromISO(last.date))}. Pick that day or later.`);
  const diff = round2(v - ledger(a, f.date.value).bal), c = addCheck(a, v, f.date.value, f.note.value.trim());
  save(); abModal.close(); render();
  toast(`${a.name} · ${diff ? `${plusMoney(diff)} change logged` : 'balance matches'}`, false, () => { a.checks = a.checks.filter(x => x !== c); save(); render(); });
});

// ---- transfers: money moved between two of your accounts { id, date, from, to, amount, note } in state.moves.
// Never earning or spending: they only show in the two accounts' balances and histories.
const mvModal = $('#mvModal'), mvForm = $('#mvForm');
function openMove(toId = null) {
  const list = balAccts();
  if (list.length < 2) return toast('Add a second wallet first', true);
  const f = mvForm.elements, to = toId && acctById(toId), bals = list.map(a => ({ a, ...ledger(a) }));
  const richest = bals.filter(b => b.a !== to).sort((x, y) => y.bal - x.bal)[0].a;
  const from = to ? richest : (mainAcct() || list[0]), dest = to || list.find(a => a !== from);
  const opts = pick => bals.map(({ a, bal, est }) => `<option value="${a.id}" ${a === pick ? 'selected' : ''}>${esc(a.name)} · ${est ? '~' : ''}${esc(money(bal))}</option>`).join('');
  f.from.innerHTML = opts(from); f.to.innerHTML = opts(dest);
  f.amount.value = ''; f.date.value = toISO(today()); f.note.value = '';
  $('#mvError').hidden = true;
  syncMove();
  Controls.refresh(mvForm);
  mvModal.showModal();
  f.amount.focus();
}
function syncMove() {
  const f = mvForm.elements, a = acctById(f.from.value), v = parseFloat(f.amount.value);
  if (!a) return;
  const left = round2(ledger(a).bal - (v > 0 ? v : 0));
  $('#mvHint').textContent = !(v > 0) ? "This doesn't count as earning or spending." : left < 0 ? `${a.name} would be ${money(-left)} short.` : `Leaves ${money(left)} in ${a.name}.`;
}
mvForm.addEventListener('input', syncMove);
mvForm.addEventListener('change', syncMove);
mvForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = mvForm.elements, err = errorIn('#mvError');
  const from = acctById(f.from.value), to = acctById(f.to.value), v = readAmt(f.amount);
  if (!from || !to) return mvModal.close();
  if (from === to) return err('Pick two different wallets.');
  if (!(v > 0)) return err('Enter how much you moved.');
  if (!f.date.value) return err('Pick the date.');
  if (f.date.value > toISO(today())) return err("The date can't be in the future.");
  const m = { id: uid(), date: f.date.value, from: from.name, to: to.name, amount: round2(v), note: f.note.value.trim() };
  state.moves.push(m);
  save(); mvModal.close(); render();
  toast(`Moved ${money(m.amount)} to ${to.name}`, false, () => { state.moves = state.moves.filter(x => x !== m); save(); render(); });
});
function deleteMove(id) {
  const i = state.moves.findIndex(m => m.id === id); if (i < 0) return;
  const [m] = state.moves.splice(i, 1);
  save(); render();
  toast(`Transfer of ${money(m.amount)} deleted`, false, () => { state.moves.splice(i, 0, m); save(); render(); });
}

// ---- everything that changed one account's balance
const acHistModal = $('#acHistModal');
let acHist = null; // { id, all }
const AC_HIST_SHOWN = 60;
function openAcctHist(id) { acHist = { id, all: false }; if (drawAcctHist()) { acHistModal.showModal(); $('#acHistBody').scrollTop = 0; } }
function drawAcctHist() {
  const a = acHist && acctById(acHist.id);
  if (!a || !hasBal(a)) { acHistModal.close(); return false; }
  const { rows, bal, est } = ledger(a), all = rows.slice().reverse(), list = acHist.all ? all : all.slice(0, AC_HIST_SHOWN);
  const inn = rows.filter(r => !r.check && r.amount > 0), out = rows.filter(r => !r.check && r.amount < 0), ups = rows.filter(r => r.check && r.was !== null);
  const sum = l => round2(l.reduce((s, r) => s + r.amount, 0));
  const st = (l, v, sub) => `<div class="hist-stat"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${sub}</div></div>`;
  histHead($('#acHistTitle'), a.name, 'wallet', defaultColor(a.name));
  $('#acHistBody').innerHTML = `<div class="hist-stats">
      ${st('Balance now', `${est ? '~' : ''}${esc(money(bal))}`, `since ${esc(fmtShort(fromISO(rows[0].date)))}`)}
      ${st('Money in', esc(plusMoney(sum(inn))), `${inn.length} entr${inn.length === 1 ? 'y' : 'ies'}`)}
      ${st('Money out', esc(plusMoney(sum(out))), `${out.length} entr${out.length === 1 ? 'y' : 'ies'}`)}
      ${st('Your updates', esc(plusMoney(sum(ups))), count(ups.length, 'update'))}
    </div>
    <div class="table-wrap hist-table"><table class="tbl hist ac-hist"><thead><tr><th>Date</th><th>What</th><th style="text-align:right">Change</th><th style="text-align:right">Balance</th><th></th></tr></thead><tbody>${list.map(r => `<tr${r.check ? ' class="is-next"' : ''}>
      <td class="mono">${esc(fmtLong(fromISO(r.date)))}</td>
      <td><b>${r.check ? (r.was === null ? 'Starting balance' : r.amount ? 'Balance updated' : 'Balance checked') : esc(r.label)}</b>
        <div class="nt">${r.check ? esc([r.was === null ? '' : r.amount ? `${money(r.was)} → ${money(r.bal)}` : 'It matched', r.check.note].filter(Boolean).join(' · ')) : esc(r.kind)}</div></td>
      <td class="mono" style="text-align:right">${r.amount === null ? '—' : `${r.est ? '~' : ''}${esc(plusMoney(r.amount))}`}</td>
      <td class="mono" style="text-align:right">${esc(money(r.bal))}</td>
      <td><div class="row-actions">${r.check && a.checks.length > 1 ? `<button class="icon-btn sm del" title="Remove this update" data-act="ac-check-del" data-id="${a.id}" data-c="${r.check.id}">${ic('trash')}</button>` : r.move ? `<button class="icon-btn sm del" title="Delete this transfer (from both wallets)" data-act="mv-del" data-id="${r.move}">${ic('trash')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>
    ${all.length > list.length ? `<button class="btn sm hist-more" data-act="ac-hist-all">Show all ${all.length}</button>` : ''}`;
  return true;
}
function deleteCheck(id, cid) {
  const a = acctById(id), i = a?.checks?.findIndex(c => c.id === cid) ?? -1;
  if (i < 0 || a.checks.length < 2) return;
  const [c] = a.checks.splice(i, 1);
  save(); render();
  toast('Update removed', false, () => { a.checks.splice(i, 0, c); save(); render(); });
}
$('#acHistEdit').addEventListener('click', () => openAcct(acHist.id, true));
$('#acHistBal').addEventListener('click', () => openAcctBal(acHist.id));

// ---------------------------------------------------------------- credit cards
const cardById = id => state.cards.find(c => c.id === id);
// the card's due date in month m of year y (day 31 → that month's last day)
const ccDueIn = (c, y, m) => { const f = new Date(y, m, 1); return new Date(f.getFullYear(), f.getMonth(), Math.min(c.dueDay, daysInMonth(f.getFullYear(), f.getMonth()))); };
const ccPrevDue = (c, d) => ccDueIn(c, d.getFullYear(), d.getMonth() - 1);
function ccNextDue(c, from = today()) {
  const d = ccDueIn(c, from.getFullYear(), from.getMonth());
  return d < from ? ccDueIn(c, from.getFullYear(), from.getMonth() + 1) : d;
}
const ccPaysIn = (c, a, b) => c.payments.filter(p => { const d = fromISO(p.date); return d > a && (!b || d <= b); }); // (a, b]
// Where the card stands this month:
//  clear — nothing owed, so nothing to remind about
//  late  — the last due date passed and wasn't covered (only counts due dates after the card was added)
//  paid  — something was paid for the coming due date. Any amount counts, even less than the monthly payment: that's
//          only what you plan to pay, and the card is on time once its minimum is paid
//  part  — paid so far for the coming due date, left — what's still to pay (0 once paid)
// A payment counts for the due date it comes before. When a due date was missed, the next payment counts for it, and
// what it pays above that month's plan goes to the coming one.
function ccStatus(c) {
  const t = today(), next = ccNextDue(c, t), prev = ccPrevDue(c, next), clear = c.balance <= 0;
  const rest = ccPaysIn(c, prev).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let carry = 0;
  if (prev >= fromISO(c.created) && !ccPaysIn(c, ccPrevDue(c, prev), prev).length) {
    const p = rest.shift();
    if (!p) return { next, late: prev, paid: false, clear, part: 0, left: c.minPay };
    if (p.min > 0) carry = Math.max(0, round2(p.amount - p.min));
  }
  const paid = rest.length > 0 || (c.minPay > 0 && carry >= c.minPay);
  return { next, late: null, paid, clear, part: round2(carry + spendSum(rest)), left: paid ? 0 : Math.max(0, round2(c.minPay - carry)) };
}
// cards that need paying soon (or are late): for the bell, Overview, toasts and reminders
function ccAlerts(days = state.settings.soonDays) {
  const t = today();
  return state.cards.map(c => ({ c, s: ccStatus(c) }))
    .filter(({ s }) => !s.clear && (s.late || (!s.paid && diffDays(t, s.next) <= days)))
    .sort((a, b) => (a.s.late || a.s.next) - (b.s.late || b.s.next));
}
function ccTag(s) {
  if (s.clear) return `<span class="due-txt">NOTHING OWED</span>`;
  if (s.late) { const n = diffDays(s.late, today()); return `<span class="due-txt hot">${n} DAY${n === 1 ? '' : 'S'} LATE</span>`; }
  if (s.paid) return `<span class="due-txt paid">PAID</span>`;
  return `<span class="due-txt ${whenClass(s.next)}">${whenLabel(s.next)}</span>`;
}
// set what's owed by hand and log the difference; returns the log entry, or null when nothing changed
function setOwed(c, balance, note = '') {
  const was = c.balance, amount = round2(balance - was);
  c.balance = round2(balance);
  if (!amount) return null;
  const x = { id: uid(), date: toISO(today()), amount, was, balance: c.balance, note };
  (c.updates ||= []).push(x);
  return x;
}
// Take a logged payment or change back out of what's owed; `amount` is what it did to the balance. When you typed in
// the real figure after it, that figure still stands, so only the change logged with it is corrected.
// Returns a function that puts it back.
function takeBack(c, x, amount) {
  const madeAt = y => y.id.slice(0, 8), later = (c.updates || []).find(u => u !== x && madeAt(u) > madeAt(x));
  const shift = k => {
    if (later) { later.was = round2(later.was - k); later.amount = round2(later.amount + k); }
    else c.balance = round2(c.balance - k);
  };
  shift(amount);
  return () => shift(-amount);
}
const byNewest = (a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.id.slice(0, 8) < b.id.slice(0, 8) ? 1 : -1); // ids start with the time they were made
const ccUsed = c => (c.limit > 0 ? Math.max(0, c.balance) / c.limit : 0);
const ccLevel = u => (u >= .9 ? 'hot' : u >= .3 ? 'warm' : '');
const ccLast = c => c.payments.reduce((a, p) => (!a || p.date > a.date ? p : a), null);
const ccPaidSince = (c, from) => c.payments.filter(p => fromISO(p.date) >= from).reduce((s, p) => s + p.amount, 0);
const ccOwedText = n => (n < 0 ? `${money(-n)} credit` : money(n));

function viewCards() {
  const add = `<button class="btn dark" data-act="cc-add">${ic('plus')}Add card</button>`;
  const head = pageHead('Credit Cards', 'What you owe, your limits &amp; payments', state.cards.length ? add : '', '', state.cards.length > 0);
  if (!state.cards.length) return head + emptyPage('No Credit Cards Yet', 'Keep track of what you owe, how much of your limit is used, and when your next payment is due.', add);

  const t = today(), cards = state.cards;
  const owed = cards.reduce((s, c) => s + Math.max(0, c.balance), 0), limit = cards.reduce((s, c) => s + c.limit, 0);
  const monthStart = new Date(t.getFullYear(), t.getMonth(), 1);
  const paidMonth = cards.reduce((s, c) => s + ccPaidSince(c, monthStart), 0);
  const nPaidMonth = cards.reduce((s, c) => s + c.payments.filter(p => fromISO(p.date) >= monthStart).length, 0);
  const due = cards.map(c => ({ c, s: ccStatus(c) })).filter(x => !x.s.clear && !x.s.paid).sort((a, b) => (a.s.late || a.s.next) - (b.s.late || b.s.next))[0];
  const used = limit > 0 ? owed / limit : 0;

  const alerts = ccAlerts();
  const lateN = alerts.filter(a => a.s.late).length;
  const strip = alerts.length ? `<div class="alert-strip${lateN ? '' : ' soft'}">${ic(lateN ? 'alert' : 'clock')}<span class="grow">${lateN
      ? `${lateN} card payment${lateN > 1 ? 's are' : ' is'} late. Pay ${lateN > 1 ? 'them' : 'it'}, then tap <b>Log payment</b>.`
      : `${alerts.length} card payment${alerts.length > 1 ? 's' : ''} due in the next ${state.settings.soonDays} days.`}</span></div>` : '';

  const stats = `<div class="grid stats">
    ${stat({ label: 'Total owed', value: esc(money(owed)), icon: 'card', cls: 'yellow', badge: count(cards.length, 'card') })}
    ${stat({ label: 'Available credit', value: esc(money(Math.max(0, limit - owed))), sub: `of ${esc(money(limit))} total limit`, icon: 'wallet', badge: limit > 0 ? `${Math.round(used * 100)}% used` : '' })}
    ${stat({ label: 'Paid this month', value: esc(money(paidMonth)), icon: 'check', badge: count(nPaidMonth, 'payment') })}
    ${stat({ label: 'Next payment', value: due ? fmtShort(due.s.late || due.s.next) : '—', sub: due ? `${esc(due.c.name)}${due.c.minPay ? ` · ${esc(money(due.c.minPay))}` : ''}` : 'Nothing due', icon: 'clock', badge: due ? (due.s.late ? 'LATE' : whenLabel(due.s.next)) : '' })}
  </div>`;
  return head + strip + stats + `<div class="cc-grid">${cards.map(ccTile).join('')}</div>`;
}

function ccTile(c) {
  const s = ccStatus(c), u = ccUsed(c), pct = Math.round(u * 100), last = ccLast(c), upd = (c.updates || []).slice().sort(byNewest)[0];
  const over = c.limit > 0 && c.balance > c.limit;
  return `<article class="card cc${s.late ? ' is-late' : ''}">
    <div class="cc-face" style="--cat:${tagColors(c.color).bg}">
      <div class="cc-top"><span class="cc-name" title="${esc(c.name)}">${esc(c.name)}</span><span class="cc-chip" aria-hidden="true"></span></div>
      <div class="cc-lbl">${c.balance < 0 ? 'In credit' : 'Owed'}</div>
      <div class="cc-owed" style="--n:${money(Math.abs(c.balance)).length}">${esc(money(Math.abs(c.balance)))}</div>
      <div class="cc-sub">${c.limit > 0 ? `of ${esc(money(c.limit))} limit` : 'No limit set'}</div>
    </div>
    <div class="cc-body">
      ${c.limit > 0 ? `<div class="cc-meter ${over ? 'hot' : ccLevel(u)}" role="img" aria-label="${pct}% of the limit used"><span style="width:${Math.min(100, pct)}%"></span></div>
      <div class="cc-meter-row"><span>${over ? `${esc(money(c.balance - c.limit))} over limit` : `${pct}% used`}</span><span>${esc(money(Math.max(0, c.limit - c.balance)))} available</span></div>` : ''}
      <div class="cc-rows">
        <div class="cc-row"><span class="tk-lbl">Payment due</span><span class="v">${esc(fmtShort(s.late || s.next))}</span>${ccTag(s)}</div>
        <div class="cc-row"><span class="tk-lbl">Monthly payment</span><span class="v wrap">${c.minPay ? esc(money(c.minPay)) : '—'}${s.part > 0 && s.part < c.minPay ? ` · ${esc(money(s.part))} paid` : ''}</span></div>
        <div class="cc-row"><span class="tk-lbl">Last paid</span><span class="v">${last ? `${esc(money(last.amount))} · ${esc(fmtShort(fromISO(last.date)))}` : '—'}</span></div>
        ${upd ? `<div class="cc-row"><span class="tk-lbl">Last update</span><span class="v"><span class="delta-in ${upd.amount > 0 ? 'up' : 'down'}">${esc(plusMoney(upd.amount))}</span> · ${esc(fmtShort(fromISO(upd.date)))}</span></div>` : ''}
      </div>
      ${c.notes ? `<div class="cc-notes" title="${esc(c.notes)}">${esc(c.notes)}</div>` : ''}
    </div>
    <div class="cc-foot">
      <button class="btn sm dark" data-act="cc-pay" data-id="${c.id}">${ic('check')}Log payment</button>
      <span class="grow"></span>
      <button class="icon-btn sm" title="Update what you owe (new purchases, interest)" data-act="cc-bal" data-id="${c.id}">${ic('dollar')}</button>
      <button class="icon-btn sm" title="Card history" data-act="cc-hist" data-id="${c.id}">${ic('history')}</button>
      <button class="icon-btn sm" title="Edit card" data-act="cc-edit" data-id="${c.id}">${ic('edit')}</button>
    </div>
  </article>`;
}

// ---- add / edit a card
const ccModal = $('#ccModal'), ccForm = $('#ccForm');
let ccEditing = null, ccColor = PALETTE[2];
function drawCcSwatches() {
  $('#ccSwatches').innerHTML = PALETTE.map(c => `<button type="button" class="sw${c === ccColor ? ' on' : ''}" data-color="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === ccColor}"></button>`).join('');
}
function openCard(id = null) {
  const c = id ? cardById(id) : null;
  ccEditing = c?.id ?? null;
  ccColor = c?.color ?? PALETTE[(2 + state.cards.length) % PALETTE.length];
  $('#ccTitle').textContent = c ? 'Edit credit card' : 'Add credit card';
  $('#ccDel').hidden = !c;
  $('#ccError').hidden = true;
  const f = ccForm.elements;
  f.name.value = c?.name ?? ''; f.limit.value = c ? c.limit : ''; f.balance.value = c ? c.balance : '';
  f.dueDay.value = c?.dueDay ?? ''; f.minPay.value = c?.minPay || ''; f.notes.value = c?.notes ?? '';
  drawCcSwatches();
  ccModal.showModal();
  f.name.focus();
}
$('#ccSwatches').addEventListener('click', ev => {
  const b = ev.target.closest('.sw'); if (!b) return;
  ccColor = b.dataset.color; drawCcSwatches();
  $(`.sw[data-color="${ccColor}"]`, $('#ccSwatches')).focus();
});
ccForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ccForm.elements, err = errorIn('#ccError');
  const name = f.name.value.trim(), limit = parseFloat(f.limit.value), balance = f.balance.value.trim() === '' ? 0 : readAmt(f.balance); // below 0: the card owes you
  const dueDay = parseInt(f.dueDay.value), minPay = f.minPay.value.trim() === '' ? 0 : parseFloat(f.minPay.value);
  if (!name) return err('Give the card a name.');
  if (state.cards.some(c => c.id !== ccEditing && c.name.toLowerCase() === name.toLowerCase())) return err(`There's already a card called "${name}".`);
  const twin = state.lists.accounts.find(a => a.name.toLowerCase() === name.toLowerCase());
  if (twin && (hasBal(twin) || ccEditing)) return err(`There's already a wallet called "${twin.name}" on the Wallets page.`);
  if (!(limit >= 0) || f.limit.value.trim() === '') return err('Enter the credit limit (0 if it has none).');
  if (!isFinite(balance)) return err('Enter what you owe now.');
  if (!(dueDay >= 1 && dueDay <= 31)) return err('Enter the payment due day: a number from 1 to 31.');
  if (!(minPay >= 0)) return err('The monthly payment must be 0 or more.');
  const data = { name, limit: round2(limit), balance: round2(balance), dueDay, minPay: round2(minPay), notes: f.notes.value.trim(), color: ccColor };
  const c = ccEditing && cardById(ccEditing);
  // bills and expenses paid with it follow its name
  const old = c?.name;
  if (old && old !== name) nameUsers().forEach(x => { if (x.account === old) x.account = name; });
  let moved = null;
  if (c) { moved = setOwed(c, data.balance, 'Edited card'); Object.assign(c, data); }
  else state.cards.push({ id: uid(), ...data, created: toISO(today()), payments: [], updates: [] });
  save(); ccModal.close(); render();
  toast(moved ? `Saved · ${plusMoney(moved.amount)} owed, logged` : c ? 'Saved' : `Added ${name}`);
});
$('#ccDel').addEventListener('click', () => {
  const c = cardById(ccEditing); if (!c) return;
  const i = state.cards.indexOf(c);
  state.cards.splice(i, 1);
  // the payments still left your account, so keep them there as records
  const kept = c.payments.filter(p => p.account).map(p => ({ key: `c${p.id}`, bill: '', iso: p.date, date: p.date, name: c.name, amount: p.amount, account: p.account, auto: true, est: false, card: true }));
  state.pays.push(...kept);
  save(); ccModal.close(); if (ccHistModal.open) ccHistModal.close(); render();
  toast(`Deleted ${c.name}`, false, () => { state.cards.splice(i, 0, c); state.pays = state.pays.filter(p => !kept.includes(p)); save(); render(); });
});

// ---- log a payment / update the balance
const ccPayModal = $('#ccPayModal'), ccPayForm = $('#ccPayForm');
let ccPayCtx = null; // { id, mode: 'pay' | 'bal' }
function openCardPay(id, mode) {
  const c = cardById(id); if (!c) return;
  ccPayCtx = { id, mode };
  const pay = mode === 'pay', f = ccPayForm.elements;
  $('#ccPayTitle').textContent = pay ? 'Log a payment' : 'Update what you owe';
  $('#ccPayMsg').innerHTML = `<b>${esc(c.name)}</b> · owed now ${esc(ccOwedText(c.balance))}`;
  $('#ccPayAmtLabel').textContent = pay ? 'Amount paid' : 'Owed right now';
  $('#ccPayDateField').hidden = $('#ccPayAcctField').hidden = !pay;
  f.note.placeholder = pay ? 'e.g. paid early' : 'e.g. new purchases, interest';
  $('#ccPayError').hidden = true;
  const quick = pay ? [c.minPay > 0 && c.minPay < c.balance ? ['Monthly', c.minPay] : null, c.balance > 0 ? ['Full balance', c.balance] : null].filter(Boolean) : [];
  $('#ccQuick').innerHTML = quick.map(([l, v]) => `<button type="button" class="btn sm" data-v="${v}">${l} · ${esc(money(v))}</button>`).join('');
  $('#ccQuick').hidden = !quick.length;
  const want = ccStatus(c).left || c.minPay; // less than the plan when an earlier payment already covers some of it
  f.amount.value = pay ? (c.minPay > 0 ? Math.min(want, Math.max(c.balance, 0)) || want : '') : c.balance;
  f.date.value = toISO(today()); f.note.value = '';
  const from = ccLast(c)?.account || mainAcct()?.name || '';
  f.account.innerHTML = acctOptions(from, false);
  $('#ccPayGo').innerHTML = `${ic('check')}${pay ? 'Save payment' : 'Save'}`;
  syncCcPay();
  Controls.refresh(ccPayForm);
  ccPayModal.showModal();
  f.amount.focus(); f.amount.select();
}
function syncCcPay() {
  const c = cardById(ccPayCtx?.id); if (!c) return;
  const v = readAmt(ccPayForm.elements.amount), diff = round2(v - c.balance);
  $('#ccPayHint').textContent = ccPayCtx.mode === 'pay' ? 'This comes off what you owe. Any amount counts as paying this month.'
    : !isFinite(v) || !diff ? 'Check your card app or statement. Use this after new purchases or interest; payments you log lower it on their own.'
    : `${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than before. It's logged as a ${plusMoney(diff)} change.`;
}
ccPayForm.addEventListener('input', syncCcPay);
$('#ccQuick').addEventListener('click', ev => {
  const b = ev.target.closest('[data-v]'); if (!b) return;
  ccPayForm.elements.amount.value = b.dataset.v; ccPayForm.elements.amount.focus();
});
ccPayForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const c = cardById(ccPayCtx.id), f = ccPayForm.elements, v = readAmt(f.amount);
  const err = errorIn('#ccPayError');
  if (!c) return ccPayModal.close();
  if (ccPayCtx.mode === 'bal') {
    if (!isFinite(v)) return err('Enter what you owe. Use a minus if the card owes you.');
    const x = setOwed(c, v, f.note.value.trim());
    save(); ccPayModal.close(); render();
    if (!x) return toast(`${c.name} · no change`);
    return toast(`${c.name} · ${plusMoney(x.amount)} logged`, false, () => { c.updates = c.updates.filter(y => y !== x); takeBack(c, x, x.amount); save(); render(); });
  }
  if (!(v > 0)) return err('Enter the amount you paid.');
  if (!f.date.value) return err('Pick the date you paid.');
  if (fromISO(f.date.value) > today()) return err("The payment date can't be in the future.");
  const p = { id: uid(), date: f.date.value, amount: v, note: f.note.value.trim(), account: f.account.value, min: c.minPay };
  c.payments.push(p);
  c.balance = round2(c.balance - p.amount);
  save(); ccPayModal.close(); render();
  toast(`${c.name} · paid ${money(p.amount)}`, false, () => { c.payments = c.payments.filter(x => x !== p); takeBack(c, p, -p.amount); save(); render(); });
});

// ---- every payment on one card
const ccHistModal = $('#ccHistModal');
let ccHistId = null;
function openCardHistory(id) { ccHistId = id; if (drawCardHistory()) { ccHistModal.showModal(); $('#ccHistBody').scrollTop = 0; } }
function drawCardHistory() {
  const c = cardById(ccHistId);
  if (!c) { ccHistModal.close(); return false; }
  const t = today(), list = c.payments.slice().sort(byNewest), ups = c.updates || [];
  const log = [...list.map(p => ({ ...p, pay: true, amount: -p.amount })), ...ups].sort(byNewest);
  const total = list.reduce((s, p) => s + p.amount, 0), year = ccPaidSince(c, new Date(t.getFullYear(), 0, 1));
  const avg = list.length ? total / list.length : null, s = ccStatus(c);
  const st = (l, v, sub = '') => `<div class="hist-stat"><div class="l">${l}</div><div class="v">${v}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;
  histHead($('#ccHistTitle'), c.name, 'card', c.color);
  $('#ccHistBody').innerHTML = `
    <div class="hist-meta"><span class="pill">Due every ${esc(ordinal(c.dueDay))}</span>${ccTag(s)}<span class="cc-hist-owed">Owed <b>${esc(ccOwedText(c.balance))}</b>${c.limit > 0 ? ` of ${esc(money(c.limit))}` : ''}</span></div>
    <div class="hist-stats">
      ${st('Payments', String(list.length), list.length ? `since ${esc(fmtShort(fromISO(list[list.length - 1].date)))}` : 'none yet')}
      ${st('Total paid', esc(money(total)), 'all time')}
      ${st(`Paid in ${t.getFullYear()}`, esc(money(year)))}
      ${st('Average payment', avg === null ? '—' : esc(money(avg)))}
    </div>
    ${log.length ? `<div class="table-wrap hist-table"><table class="tbl hist"><thead><tr><th>Date</th><th>What</th><th style="text-align:right">Owed</th><th style="text-align:right">Actions</th></tr></thead><tbody>${log.map(x => `<tr>
      <td class="mono">${esc(fmtLong(fromISO(x.date)))}</td>
      <td><b>${x.pay ? 'Payment' : x.amount > 0 ? 'Balance went up' : 'Balance went down'}</b>
        <div class="nt">${esc((x.pay ? [x.account && `from ${x.account}`, x.note] : [`${money(x.was)} → ${money(x.balance)}`, x.note]).filter(Boolean).join(' · '))}</div></td>
      <td class="mono" style="text-align:right"><span class="delta-in ${x.amount > 0 ? 'up' : 'down'}">${esc(plusMoney(x.amount))}</span></td>
      <td><div class="row-actions">${x.pay ? `<button class="icon-btn sm del" title="Delete this payment" data-act="cc-pay-del" data-id="${c.id}" data-p="${x.id}">${ic('trash')}</button>`
        : `<button class="icon-btn sm del" title="Remove this change" data-act="cc-upd-del" data-id="${c.id}" data-p="${x.id}">${ic('trash')}</button>`}</div></td></tr>`).join('')}</tbody></table></div>`
      : `<p class="hint">Nothing logged yet. Payments, and changes you make to what you owe, show up here.</p>`}`;
  return true;
}
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function deleteCardPayment(id, pid) {
  const c = cardById(id), p = c?.payments.find(x => x.id === pid);
  if (!p) return;
  const i = c.payments.indexOf(p);
  c.payments.splice(i, 1);
  const putBack = takeBack(c, p, -p.amount);
  save(); render();
  toast(`Payment of ${money(p.amount)} deleted`, false, () => { c.payments.splice(i, 0, p); putBack(); save(); render(); });
}
function deleteCardUpdate(id, xid) {
  const c = cardById(id), i = (c?.updates || []).findIndex(x => x.id === xid);
  if (i < 0) return;
  const [x] = c.updates.splice(i, 1);
  const gone = x.amount, putBack = takeBack(c, x, x.amount);
  save(); render();
  toast(`${plusMoney(gone)} change removed`, false, () => { c.updates.splice(i, 0, x); putBack(); save(); render(); });
}
$('#ccHistEdit').addEventListener('click', () => openCard(ccHistId));
$('#ccHistPay').addEventListener('click', () => openCardPay(ccHistId, 'pay'));

// ---- reminders (pop-ups Edge shows on screen): at most once a day for each thing that needs attention.
// They only appear while RECUR is open; the bell shows the same things.
// Edge doesn't remember an "Allow" for pages opened from a file, so the installer saves it (installer\Reminders.cs).
const NOTIFY_KEY = 'recur.notified';
const REMINDERS = { notify: ['Credit Cards', 'Due within 3 days or late.', 'Credit card'], notifyBills: ['Bills', 'Due within 3 days or late.', 'Bill'], notifyEarn: ['Earnings', 'On payday.', 'Earnings'] };
const canNotify = () => 'Notification' in window && Notification.permission === 'granted';
const notifyOn = kind => !!state.settings[kind] && canNotify();
const inDays = d => { const n = diffDays(today(), d); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; };
// everything to remind about now: { key, d, title, body, view }, oldest first
function remindersDue() {
  const t = today(), out = [];
  if (notifyOn('notify')) for (const { c, s } of ccAlerts(SOON)) out.push({ key: c.id, d: s.late || s.next, view: 'cards',
    title: s.late ? `${c.name} payment is late` : `${c.name} payment due ${inDays(s.next)}`,
    body: `${s.late ? `It was due ${fmtShort(s.late)}.` : `Due ${fmtShort(s.next)}.`}${c.minPay ? ` Planned payment ${money(c.minPay)}.` : ''} Owed ${money(Math.max(0, c.balance))}.` });
  // several missed dates of one bill or earning are one reminder
  const missed = list => [...Map.groupBy(list, x => x.e.id).values()].map(l => ({ ...l[0], more: l.length > 1 ? ` ${l.length - 1} more waiting.` : '' }));
  if (notifyOn('notifyBills')) {
    for (const { e, d, more } of missed(overdueAll())) out.push({ key: `${e.id}|late`, d, view: 'expenses', title: `${e.name} is late`, body: `${amtText(e, d)} was due ${fmtShort(d)}.${more}` });
    for (const { e, d } of unpaid(upcoming(t, addDays(t, SOON)))) out.push({ key: `${e.id}|${toISO(d)}`, d, view: 'expenses',
      title: `${e.name} ${e.autopay ? 'will be deducted' : 'is due'} ${inDays(d)}`, body: `${amtText(e, d)}${e.account ? ` from ${e.account}` : ''}, ${fmtShort(d)}.` });
  }
  if (notifyOn('notifyEarn')) {
    for (const { e, d, more } of missed(plansWaiting())) out.push({ key: `${e.id}|got`, d, view: 'earnings',
      title: `${e.name}: payday ${d < t ? `was ${fmtShort(d)}` : 'is today'}`, body: `+${money(e.amount)}. Mark it received when it arrives.${more}` });
    for (const { e, d } of expected(t, t).filter(x => x.e.autopay)) out.push({ key: `${e.id}|auto`, d, view: 'earnings', auto: true,
      title: `${e.name}: payday is today`, body: `+${money(e.amount)}. RECUR adds it for you tomorrow.` });
  }
  return out.sort((a, b) => a.d - b.d);
}
function sendReminders() {
  const day = toISO(today()), seen = {};
  try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(NOTIFY_KEY)) || {})) if (v === day) seen[k] = v; } catch { /* reset */ }
  const list = remindersDue().filter(x => !seen[x.key]), n = list.length;
  if (!n) return;
  // several at once are one pop-up with a short list
  const one = n === 1 ? list[0] : { key: 'list', view: 'overview', title: list.every(x => x.auto) ? `${n} paydays today` : `${n} things need you`,
    body: list.slice(0, 4).map(x => x.title).join(' · ') + (n > 4 ? ` · and ${n - 4} more` : '') };
  try {
    const note = new Notification(one.title, { body: one.body, icon: 'icon.png', tag: `recur-${one.key}` });
    note.onclick = () => { window.focus(); go(one.view); note.close(); };
    for (const x of list) seen[x.key] = day;
    localStorage.setItem(NOTIFY_KEY, JSON.stringify(seen));
  } catch { /* blocked or full */ }
}
// asks Edge if it has to, and says so when it can't be allowed
async function allowNotify() {
  if (!('Notification' in window)) { toast("This window can't show reminders", true); return false; }
  if (!canNotify() && location.protocol !== 'file:') await Notification.requestPermission();
  if (!canNotify()) { toast('Edge is blocking reminders. Run the RECUR installer again to allow them.', true, null, 6000); return false; }
  return true;
}
async function toggleNotify(kind) {
  if (notifyOn(kind)) { state.settings[kind] = false; save(); render(); return; }
  if (!await allowNotify()) return render();
  state.settings[kind] = true; save(); render();
  toast(`${REMINDERS[kind][2]} reminders on`);
  sendReminders();
}
// one row per kind of reminder; control(kind) is what goes at its right end
const remindRows = control => Object.entries(REMINDERS).map(([k, [name, hint]]) => `<div class="rm-row"><div><div class="lbl">${name}</div><div class="hint">${hint}</div></div>
          <div class="switch-wrap">${control(k)}</div></div>`).join('');
const remindSwitch = (k, on, attrs) => `<button type="button" class="switch" role="switch" aria-checked="${on}" aria-label="${REMINDERS[k][2]} reminders" ${attrs} data-kind="${k}"></button>`;
const reminderRow = () => `<div class="set-row reminders"><div class="lbl">Reminders</div><div class="hint">Pop-ups on your screen while RECUR is open or minimized.</div>
        <div class="rm-list">${remindRows(k => `<span>${notifyOn(k) ? 'ON' : 'OFF'}</span>${remindSwitch(k, notifyOn(k), 'data-act="notify"')}`)}</div></div>`;

// On launch: every reminder is off and there's something to be reminded about, so ask (until "Don't ask me again")
const remindDlg = $('#remindModal');
function askReminders() {
  const { expenses, cards, plans, settings } = state;
  if (settings.remindNever || Object.keys(REMINDERS).some(notifyOn) || !(expenses.length + cards.length + plans.length)) return;
  const blocked = !('Notification' in window) || Notification.permission === 'denied' || (location.protocol === 'file:' && !canNotify());
  $('#remindMsg').textContent = blocked ? 'Edge is blocking them on this computer. To get reminders about bills, card payments and paydays, run the RECUR installer again. Your data stays.'
    : 'Did you forget to turn them on? Pick what RECUR should remind you about.';
  $('#remindPick').hidden = $('#remindGo').hidden = blocked;
  $('#remindLater').textContent = blocked ? 'Close' : 'Not now';
  $('#remindList').innerHTML = remindRows(k => remindSwitch(k, true, ''));
  $('#remindNever').checked = $('#remindGo').disabled = false;
  remindDlg.showModal();
  remindDlg.focus();
}
$('#remindList').addEventListener('click', ev => {
  const b = ev.target.closest('.switch'); if (!b) return;
  b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true');
  $('#remindGo').disabled = !$('#remindList [aria-checked="true"]');
});
$('#remindGo').addEventListener('click', async () => {
  const kinds = $$('#remindList [aria-checked="true"]').map(b => b.dataset.kind);
  remindDlg.close();
  if (!await allowNotify()) return;
  for (const k of kinds) state.settings[k] = true;
  save(); render();
  toast('Reminders on. You can change them in Settings.');
  sendReminders();
});
$('#remindNever').addEventListener('change', ev => { state.settings.remindNever = ev.target.checked; save(); }); // at once, in case RECUR is closed right after
// ---------------------------------------------------------------- notes
// Free-form lists of one-off costs. They never touch the calendar, totals or exports.
const COL_W = { text: '', amount: '128px', date: '160px', check: '92px' };
const noteById = id => state.notes.find(n => n.id === id);
const noteCheckIdx = n => n.cols.findIndex(c => c.type === 'check');

function viewNotes() {
  const add = `<button class="btn dark" data-act="note-new">${ic('plus')}New note</button>`;
  const head = pageHead('Notes', 'Lists that stay off the calendar', state.notes.length ? add : '', '', state.notes.length > 0);
  if (!state.notes.length) return head + emptyPage('No Notes Yet', "For lists that aren't bills, like shopping or a trip budget. Notes never change your totals.", add);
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
      <span class="note-count">${count(n.rows.length, 'row')}</span>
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
  card.querySelector('.note-count').textContent = count(n.rows.length, 'row');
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
  if (ci >= 0) items.push({ label: ticked ? `Remove ${count(ticked, 'ticked row')}` : 'No ticked rows', icon: ic('eraser'), disabled: !ticked, run: () => {
    const before = n.rows.slice();
    n.rows = n.rows.filter(r => r.cells[ci] !== '1'); save(); render();
    toast(`Removed ${count(ticked, 'ticked row')}`, false, () => { n.rows = before; save(); render(); });
  } });
  items.push({ label: 'Duplicate note', icon: ic('note'), run: () => {
    const i = state.notes.indexOf(n);
    state.notes.splice(i + 1, 0, { ...structuredClone(n), id: uid(), title: `${n.title || 'Untitled note'} (copy)`, rows: n.rows.map(r => ({ id: uid(), cells: [...r.cells] })) });
    save(); render(); toast('Note duplicated');
  } });
  items.push({ label: 'Delete note', icon: ic('trash'), danger: true, run: () => {
    const i = state.notes.indexOf(n);
    state.notes.splice(i, 1); save(); render();
    toast(`Deleted ${n.title || 'note'}`, false, () => { state.notes.splice(i, 0, n); save(); render(); });
  } });
  Controls.menu(el, items);
}

// --- new / edit note dialog
const noteModal = $('#noteModal'), noteForm = $('#noteForm');
const NOTE_PRESETS = [
  { label: 'Simple List', about: 'Items and amounts', icon: 'list', color: 0, cols: [['Item', 'text'], ['Amount', 'amount']] },
  { label: 'Shopping List', about: 'Items, prices, tick box', icon: 'cart', color: 7, cols: [['Item', 'text'], ['Price', 'amount'], ['Bought', 'check']] },
  { label: 'Planned Costs', about: 'Costs, dates, tick box', icon: 'calendar', color: 3, cols: [['Item', 'text'], ['Amount', 'amount'], ['Date', 'date'], ['Done', 'check']] },
  { label: 'Split Costs', about: 'Items, who paid, amount', icon: 'wallet', color: 8, cols: [['Item', 'text'], ['Who paid', 'text'], ['Amount', 'amount']] },
];
const NOTE_MIN = 2, NOTE_MAX = 4;
let noteCtx = null; // { id, color, cols: [{ name, type, src }], open }; src = which saved column it was, so its cells stay with it

function openNote(id = null) {
  const n = id ? noteById(id) : null;
  noteCtx = n
    ? { id, color: n.color, cols: n.cols.map((c, src) => ({ ...c, src })), open: false }
    : { id: null, color: PALETTE[state.notes.length % PALETTE.length], cols: NOTE_PRESETS[0].cols.map(([name, type]) => ({ name, type })), open: false };
  $('#noteModalTitle').textContent = n ? 'Edit note' : 'New note';
  $('#noteError').hidden = true;
  $('#notePresetField').hidden = !!n;
  $('#notePresets').innerHTML = NOTE_PRESETS.map((p, i) => `<button type="button" class="preset${i === 0 ? ' on' : ''}" data-p="${i}" aria-pressed="${i === 0}">
      <span class="preset-ic" style="background:${PALETTE[p.color]}">${ic(p.icon)}</span><span><b>${esc(p.label)}</b><small>${esc(p.about)}</small></span></button>`).join('');
  noteForm.elements.title.value = n?.title ?? '';
  $('#noteSwatches').innerHTML = PALETTE.map(c => `<button type="button" class="sw${c === noteCtx.color ? ' on' : ''}" data-color="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === noteCtx.color}"></button>`).join('');
  drawNoteCols();
  noteModal.showModal();
  noteForm.elements.title.focus();
}
const colName = (c, i) => c.name.trim() || `Column ${i + 1}`;
function syncNoteCols() {
  $$('#noteCols .col-row').forEach((row, i) => {
    noteCtx.cols[i].name = row.querySelector('input').value; noteCtx.cols[i].type = row.querySelector('select').value;
  });
}
// the small picture of the note, the line that names its columns, and a warning when saving would delete something
function drawNotePreview() {
  const { cols, color, id } = noteCtx, W = { text: '1.6fr', amount: '1fr', date: '1fr', check: '.7fr' };
  $('#notePrevHead').style.background = color;
  $('#noteColsSum').textContent = cols.map(colName).join(', ');
  const ghost = c => `<span class="t-${c.type}"><i></i></span>`, totals = cols.some(c => c.type === 'amount'), lbl = cols.findIndex(c => c.type !== 'amount');
  const grid = $('#notePrevGrid');
  grid.style.gridTemplateColumns = cols.map(c => `minmax(0, ${W[c.type]})`).join(' ');
  grid.innerHTML = cols.map((c, i) => `<b class="t-${c.type}">${esc(colName(c, i))}</b>`).join('') + cols.map(ghost).join('').repeat(2)
    + (totals ? cols.map((c, i) => `<b class="t-${c.type}">${c.type === 'amount' ? esc(money(0)) : i === lbl ? 'Total' : ''}</b>`).join('') : '');
  const n = id && noteById(id);
  const lost = n ? n.cols.filter((c, i) => !cols.some(x => x.src === i) && n.rows.some(r => r.cells[i])) : [];
  $('#noteColsWarn').hidden = !lost.length;
  $('#noteColsWarn').textContent = lost.length ? `Saving deletes what's in ${lost.map(c => `"${c.name}"`).join(' and ')}.` : '';
}
function drawNoteCols() {
  const { cols, open } = noteCtx;
  $('#noteColsBtn').setAttribute('aria-expanded', open);
  $('#noteColsAct').innerHTML = `${open ? 'Done' : 'Change'}${ic(open ? 'up' : 'down')}`;
  $('#noteColsEdit').hidden = !open;
  $('#noteCols').innerHTML = cols.map((c, i) => `<div class="col-row">
      ${gripBtn(colName(c, i))}
      <input value="${esc(c.name)}" maxlength="24" placeholder="Column ${i + 1}" aria-label="Column ${i + 1} name" autocomplete="off">
      <select aria-label="Column ${i + 1} type">${Object.entries(NOTE_TYPES).map(([k, l]) => `<option value="${k}"${k === c.type ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <button type="button" class="icon-btn del" data-col-del="${i}" title="Remove column" aria-label="Remove ${esc(colName(c, i))}"${cols.length <= NOTE_MIN ? ' disabled' : ''}>${ic('trash')}</button>
    </div>`).join('');
  $('#noteColAdd').disabled = cols.length >= NOTE_MAX;
  Controls.enhance($('#noteCols'));
  drawNotePreview();
  if (noteModal.open) tockRoom(noteModal);
}
$('#noteCols').addEventListener('input', () => { syncNoteCols(); drawNotePreview(); });
$('#noteCols').addEventListener('change', () => { syncNoteCols(); drawNotePreview(); });
$('#noteCols').addEventListener('click', ev => {
  const b = ev.target.closest('[data-col-del]'); if (!b) return;
  syncNoteCols(); noteCtx.cols.splice(+b.dataset.colDel, 1); drawNoteCols();
  $('#noteColAdd').focus();
});
// drag a column to change the order. The note preview follows along.
let colsBefore = null;
const putCol = (from, to) => { noteCtx.cols = reorder(colsBefore, from, to); };
dragSort($('#noteCols'), '#noteCols', {
  start() { syncNoteCols(); colsBefore = noteCtx.cols; },
  over(from, to) { putCol(from, to); drawNotePreview(); },
  done(from, to) { putCol(from, to); drawNoteCols(); $$('#noteCols .grip')[to]?.focus(); },
});
$('#noteColAdd').addEventListener('click', () => {
  syncNoteCols(); noteCtx.cols.push({ name: '', type: 'text' }); drawNoteCols();
  $('#noteCols .col-row:last-child input').focus();
});
$('#noteColsBtn').addEventListener('click', () => {
  syncNoteCols(); noteCtx.open = !noteCtx.open; drawNoteCols();
  if (noteCtx.open) $('#noteColsEdit').scrollIntoView({ block: 'nearest' });
});
$('#notePresets').addEventListener('click', ev => {
  const b = ev.target.closest('.preset'); if (!b) return;
  const p = NOTE_PRESETS[+b.dataset.p], title = noteForm.elements.title;
  noteCtx.cols = p.cols.map(([name, type]) => ({ name, type }));
  $$('#notePresets .preset').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  if (!title.value.trim() || NOTE_PRESETS.some(x => x.label === title.value)) title.value = p.label; // never over a title you typed
  drawNoteCols();
});
$('#noteSwatches').addEventListener('click', ev => {
  const b = ev.target.closest('.sw'); if (!b) return;
  noteCtx.color = b.dataset.color;
  $$('.sw', $('#noteSwatches')).forEach(s => { s.classList.toggle('on', s === b); s.setAttribute('aria-pressed', s === b); });
  drawNotePreview();
});
noteForm.addEventListener('submit', ev => {
  ev.preventDefault();
  syncNoteCols();
  const cols = noteCtx.cols.map((c, i) => ({ name: colName(c, i).slice(0, 24), type: c.type }));
  const title = noteForm.elements.title.value.trim().slice(0, 60);
  if (noteCtx.id) {
    const n = noteById(noteCtx.id);
    const convert = (from, to, v) => from === to ? v : (from === 'check' || to === 'check') ? '' : cleanCell(to, v);
    n.rows.forEach(r => { r.cells = noteCtx.cols.map(c => c.src === undefined ? '' : convert(n.cols[c.src].type, c.type, r.cells[c.src])); });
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
      <div class="set-row"><div><div class="lbl">"Due soon" window</div><div class="hint">Days ahead the bell and yellow due labels warn you.</div></div>
        <input class="select" id="sSoon" aria-label="Due soon window, in days" type="number" min="1" max="60" value="${state.settings.soonDays}"></div>
      ${reminderRow()}
      ${updateRow()}
    </div>
    <div class="card">
      <div class="card-head"><h3>Your Data</h3></div>
      <div class="set-row"><div><div class="lbl">Export report</div><div class="hint">Excel spreadsheet or PDF report of your bills and upcoming deductions.</div></div>
        <button class="btn" data-act="export-report">${ic('download')}Excel / PDF</button></div>
      <div class="set-row"><div><div class="lbl">Back up</div><div class="hint">Save everything to a .json file you can keep or move to another PC.</div></div>
        <button class="btn" data-act="export">${ic('download')}Export</button></div>
      <div class="set-row"><div><div class="lbl">Restore</div><div class="hint">Load a backup file. Replaces everything here now.</div></div>
        <button class="btn" data-act="import">${ic('upload')}Import</button></div>
      ${localStorage.getItem(DAMAGED) !== null ? `<div class="set-row"><div><div class="lbl">Damaged data</div><div class="hint">RECUR couldn't read some of your saved data. Save the original to a file, so nothing in it is lost.</div></div>
        <button class="btn" data-act="save-damaged">${ic('download')}Save file</button></div>` : ''}
      <div class="set-row"><div><div class="lbl">Sample data</div><div class="hint">Add a set of example bills to try things out.</div></div>
        <button class="btn" data-act="sample">${ic('sparkle')}Load</button></div>
      <div class="set-row"><div><div class="lbl">Erase everything</div><div class="hint">Deletes all your bills, expenses, earnings, wallets, credit cards, notes and categories from this computer. Export first if unsure.</div></div>
        <button class="btn danger" data-act="wipe">${ic('trash')}Erase</button></div>
    </div>
  </div>
  <p class="hint" style="margin-top:24px">Data is stored locally inside the RECUR app window on this computer — nothing is sent anywhere.${Updater.repo ? ' RECUR only asks GitHub for the newest version number.' : ''}</p>`;
}

// ---------------------------------------------------------------- bell + sidebar
function renderBell() {
  const t = today(), list = [...overdueAll(), ...unpaid(upcoming(t, addDays(t, state.settings.soonDays)))], cards = ccAlerts(), pays = plansWaiting();
  // earnings: ones to mark received, then paydays still to come. Only the first kind counts in the number, as the rest need nothing yet
  const isWaiting = new Set(pays.map(x => `${x.e.id}|${toISO(x.d)}`));
  const coming = expected(t, addDays(t, state.settings.soonDays)).filter(x => !isWaiting.has(`${x.e.id}|${toISO(x.d)}`)).sort((x, y) => x.d - y.d);
  const c = $('#bellCount'), owed = list.length + cards.length, n = owed + pays.length;
  const cap = k => (k > 99 ? '99+' : k);
  c.hidden = !n; c.textContent = cap(n);
  const earnRow = ({ e, d }, waiting) => `<div class="pop-row"><div class="grow"><div class="nm">${esc(e.name)}</div><div class="sub">${esc(fmtLong(d))} · <span class="delta-in down">+${esc(money(e.amount))}</span></div>
        <div class="pop-tags">${waiting && d < t ? dueTag(e, d, 'due-txt') : `<span class="due-txt${waiting ? ' warm' : ''}">${whenLabel(d)}</span>`}${e.autopay ? autoTag(e) : ''}</div></div>${waiting ? gotBtn(e, d, true) : ''}</div>`;
  const next = `next ${state.settings.soonDays} days`, show = ui.bell;
  const bills = `<h4>Unpaid · ${next}</h4>` + (owed
    ? cards.map(({ c, s }) => `<div class="pop-row"><div class="grow"><div class="nm">${esc(c.name)}</div>
        <div class="sub">${esc(fmtLong(s.late || s.next))}${c.minPay ? ` · ${esc(money(c.minPay))}` : ''} · owed ${esc(money(Math.max(0, c.balance)))}</div>
        <div class="pop-tags">${ccTag(s)}<span class="pop-kind">${ic('card')}Credit card</span></div></div><button class="pay-btn compact" data-act="cc-pay" data-id="${c.id}" title="Log a payment for ${esc(c.name)}">${ic('check')}</button></div>`).join('')
      + list.map(({ e, d }) => `<div class="pop-row"><div class="grow"><div class="nm">${esc(e.name)}</div><div class="sub">${esc(fmtLong(d))} · ${amtHTML(e, d)}</div>
        <div class="pop-tags">${dueTag(e, d)}</div></div>${payBtn(e, d, true)}</div>`).join('')
    : '<div class="empty-mini">Nothing left to pay. Relax.</div>');
  const earnRows = pays.map(x => earnRow(x, true)).join('') + coming.map(x => earnRow(x, false)).join('');
  const earnings = earnRows || show === 'earnings' ? `<h4>Coming in · ${next}</h4>${earnRows || `<div class="empty-mini">No repeating earnings in the ${next}.</div>`}` : '';
  const tab = (v, label, k = 0) => `<button type="button" class="${v === show ? 'on' : ''}" aria-pressed="${v === show}" data-act="bell-show" data-v="${v}">${label}${k ? `<span class="tab-n">${cap(k)}</span>` : ''}</button>`; // the two numbers add up to the bell's
  $('#bellPop').innerHTML = `<div class="pop-filter"><div class="seg cat-seg" role="group" aria-label="Show">${tab('all', 'All')}${tab('bills', 'Bills', owed)}${tab('earnings', 'Earnings', pays.length)}</div></div>`
    + (show === 'earnings' ? '' : bills) + (show === 'bills' ? '' : earnings);
}
function renderNextUp() {
  const t = today(), n = unpaid(upcoming(t, addDays(t, 400)))[0];
  // the whole card is a button: opens that expense's history (or the add form when there's nothing yet)
  $('#nextUp').innerHTML = n
    ? `<button type="button" class="nu-open" data-act="history" data-id="${esc(n.e.id)}" title="View ${esc(n.e.name)} history"><div class="k">Next up · <span>${whenLabel(n.d)}</span></div><div class="n">${esc(n.e.name)}</div><div class="d">${esc(amtText(n.e, n.d))} · ${fmtShort(n.d)}</div></button>`
    : `<button type="button" class="nu-open" data-act="add" title="Add a bill"><div class="k">Next up</div><div class="n">Nothing yet</div><div class="d">Add a bill</div></button>`;
}

// ---------------------------------------------------------------- modal
const modal = $('#modal'), form = $('#expForm');
let editingId = null;

function openForm(id = null, start = '') {
  editingId = id;
  const e = id ? billById(id) : null;
  $('#modalTitle').textContent = e ? 'Edit bill' : 'Add bill';
  $('#delBtn').hidden = !e;
  $('#formHist').hidden = !e || histModal.open; // already showing it underneath
  $('#formError').hidden = true;
  form.elements.name.value = e?.name ?? '';
  form.amount.value = e?.amount ?? '';
  form.freq.value = e?.freq ?? 'monthly';
  form.start.value = e?.start ?? (start || toISO(today()));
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

// Category / Paid from dropdowns (Categories, Accounts and Credit cards pages), plus a "+ New…" shortcut
const NEW = '__new__';
function fillListSelect(kind, value) {
  const sel = kind === 'cat' ? form.category : form.account, k = LIST_KIND[kind];
  const names = state.lists[k.key].map(x => x.name);
  if (value && !names.includes(value)) names.push(value);
  sel.innerHTML = (kind === 'acct' ? acctOptions(value) : names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join(''))
    + `<option value="${NEW}">+ New ${k.one}…</option>`;
  sel.value = value;
  sel.dataset.prev = value;
  if (kind === 'acct') syncMovePays();
  Controls.refresh(form);
}
// Another account picked for a bill that was already paid: was that a correction (move those payments too) or a switch?
function syncMovePays() {
  const e = billById(editingId), to = form.account.value;
  const n = e && to !== e.account && to !== NEW ? state.pays.filter(p => p.bill === e.id && p.account === e.account).length : 0;
  $('#movePays').hidden = !n;
  if (!n) return;
  $('#movePaysText').textContent = `Also move the ${n === 1 ? 'payment' : `${n} payments`} already made${e.account ? ` from ${e.account}` : ''} to ${to || 'no wallet'}`;
  form.movePays.checked = !e.account || n === 1; // one payment is most likely a correction
}
for (const [kind, sel] of [['cat', form.category], ['acct', form.account]]) {
  sel.addEventListener('change', () => {
    if (sel.value !== NEW) { sel.dataset.prev = sel.value; if (kind === 'acct') syncMovePays(); return; }
    fillListSelect(kind, sel.dataset.prev); // put the old choice back until the new one is saved
    openItem(kind, 'add', null, name => fillListSelect(kind, name));
  });
}

form.addEventListener('submit', ev => {
  ev.preventDefault();
  const err = errorIn('#formError');
  const name = form.elements.name.value.trim(), amount = readAmt(form.amount);
  if (editingId && !state.expenses.some(x => x.id === editingId)) return modal.close(); // deleted in another window
  if (!name) return err('Give it a name.');
  if (!(amount > 0)) return err(form.varies.checked ? 'Enter a typical amount (your best guess) greater than 0.' : 'Enter an amount greater than 0.');
  if (!form.start.value) return err('Pick a deduction date.');
  if (form.end.value && form.end.value < form.start.value) return err('End date is before the deduction date.');
  // when editing, only ask if the name was changed (an existing duplicate you kept on purpose stays quiet)
  const renamed = !editingId || normName(billById(editingId).name) !== normName(name);
  const dup = renamed && sameName(name)[0];
  if (dup && !dupOk) return askDuplicate(dup, !editingId);
  dupOk = false;
  const data = {
    name, amount, freq: form.freq.value, start: form.start.value, end: form.end.value || '',
    category: form.category.value || 'Other', account: form.account.value, autopay: form.autopay.checked, notes: form.notes.value.trim(),
    varies: form.varies.checked, autoEst: form.autoEst.checked,
  };
  if (editingId) {
    const e = billById(editingId);
    // one paid ahead of time keeps what you paid (on the day a bill is added, a new amount is a correction)
    if (e.amount !== data.amount && e.created !== toISO(today())) {
      for (const iso of Object.keys(paidMap(e))) {
        const d = fromISO(iso);
        if (d >= today() && actualOf(e, d) === null && keptOf(e, d) === null) (e.kept ||= {})[iso] = amtFor(e, d);
      }
    }
    // keep the old amount for deadlines already past, unless nothing has come due yet
    if (e.amount !== data.amount && occurrencesBetween({ ...e, active: true }, firstDay(e), addDays(today(), -1)).length) {
      const log = Array.isArray(e.amountLog) ? e.amountLog : (e.amountLog = []), t = toISO(today());
      if (!log.some(x => x.to === t)) log.push({ to: t, amount: e.amount });
      log.sort((a, b) => (a.to < b.to ? -1 : 1));
    }
    // autopay only covers the time it was on: what it paid stays paid, and what was overdue stays overdue
    if (e.autopay && !data.autopay) {
      for (const d of occurrencesBetween(e, firstDay(e), addDays(today(), -1))) if (!isMarkedPaid(e, d) && isPaid(e, d)) paidMap(e)[toISO(d)] = toISO(d);
      e.autoFrom = '';
    } else if (!e.autopay && data.autopay) e.autoFrom = toISO(today());
    if (e.start !== data.start || e.freq !== data.freq) changeSchedule(e, data.start, data.freq);
    if (!$('#movePays').hidden && form.movePays.checked) state.pays.forEach(p => { if (p.bill === e.id && p.account === e.account) p.account = data.account; });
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
  $('#dupMsg').innerHTML = `You already have a bill called <b>${esc(dup.name)}</b> — ${esc(expMeta(dup))}${nextDue(dup) ? `, next on ${esc(fmtLong(nextDue(dup)))}` : ''}.<br><br>${adding ? 'Add another one with the same name anyway?' : 'Save this one with the same name anyway?'}`;
  $('#dupGo').innerHTML = `${ic('check')}${adding ? 'Add anyway' : 'Save anyway'}`;
  $('#dupOpen').dataset.id = dup.id;
  dupModal.showModal();
  $('#dupOpen').focus();
}
$('#dupGo').addEventListener('click', () => { dupModal.close(); dupOk = true; form.requestSubmit(); });
$('#dupOpen').addEventListener('click', ev => openExisting(ev.currentTarget.dataset.id));

$('#formHist').addEventListener('click', () => { const id = editingId; modal.close(); openHistory(id); });
$('#delBtn').addEventListener('click', () => { if (editingId) askDelete(editingId); });
// Tock peeks over the top edge of each modal, waves, then idles (drawn by tock.js; layout: .tock-peek in app.css).
// The svg's bottom edge is the modal's top edge and clips what's below it, so he rises from behind the modal.
const TOCK_PEEK = '<svg class="tock-peek" viewBox="-150 -240 300 240" width="144" height="115" aria-hidden="true"></svg>';
Tock.play($('.tock'), 'sit', $('.next-wrap'));
// each time a modal opens: start Tock from the beginning, and hide him if there isn't room above the modal
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- guided tour
// The ? beside the page title lights up one section at a time and says what it's for.
const TOURS = {
  overview: [
    ['.ov-month', 'Your Month at a Glance', "What you've earned and what's going out this month. The big number is what's left over, or how much you're short."],
    ['.ov-at', 'Needs Attention', 'Check here first. It lists anything overdue or due soon.'],
    ['.ov-up', 'Upcoming Bills', "What's due in the next 30 days. Click Mark paid once you've paid a bill."],
    ['.ov-bal', 'Balance Check', "Shows if your money covers what's coming up. Check one wallet, or all of them together."],
    ['.ov-trend', 'Month by Month', 'Compare your bills, expenses and earnings. Later months show what you already have planned.'],
  ],
  expenses: [ // the Bills page
    ['.head-actions .btn.dark', 'Add a Bill', 'Anything you pay again and again, like rent or internet. If the amount is different each time, tick Amount changes each time.'],
    ['.seg', 'Three Ways to Look', 'By Month shows receipts, Calendar shows dates, and All Bills is one simple list.'],
    ['.bill-summary', "What's Left to Pay", "The total for these months, what you've paid, and what's still left."],
    ['.ticket:not(.st-paid)', 'One Receipt per Bill', "Click Mark paid once you've paid it. The buttons beside it let you check past payments or edit the bill."],
    ['.ticket:not(.st-paid) .icon-btn[data-act="set-amt"]', 'Set the Real Amount', "For bills that change each time, like electricity. The amount is a guess (~) until you click here and enter the real one."],
  ],
  spending: [ // the Expenses page
    ['.head-actions .btn.dark', 'Add an Expense', 'For one-time buys, like groceries or gas. Things that repeat go on the Bills page.'],
    ['.stats', 'Your Spending at a Glance', "What you've spent this month, and how it compares with last month."],
    ['.toolbar', 'Find an Expense', 'Search by name, or pick a category to see only those.'],
    ['.spend-month', 'Month by Month', 'Everything you bought, grouped by month. Use the pencil to edit and the trash to delete.'],
  ],
  earnings: [
    ['.head-actions .btn.dark', 'Add What You Earn', 'Pick One time for money you got once, or Repeating for a regular salary.'],
    ['.stats', 'Your Earnings at a Glance', "What you've earned, what's going out, and what's left over this month."],
    ['.plan-card', 'Repeating Earnings', "Your regular pay and when it's coming next. RECUR adds the ones marked Auto for you. For the rest, click Mark received."],
    ['.spend-month', 'Month by Month', 'Everything you earned, grouped by month. Use the pencil to edit and the trash to delete.'],
  ],
  notes: [
    ['.head-actions .btn.dark', 'Make a Note', 'For lists that are not bills, like shopping or planned costs. Notes never change your totals.'],
    ['.note', 'Fill It In', 'Click any box to type. It saves by itself, and amounts add up at the bottom.'],
  ],
  accounts: [ // the Wallets page
    ['.head-actions .btn.dark', 'Add a Wallet', 'A bank account, e-wallet or cash, and how much is in it.'],
    ['.stats', 'All Your Money', 'The total across your wallets, and what came in and went out this month.'],
    ['.card.cc', 'Keep It Up to Date', 'If this ever differs from your real balance, click Update balance. RECUR logs the change.'],
  ],
  cards: [
    ['.head-actions .btn.dark', 'Add a Card', 'Its limit, what you owe on it, and when payment is due.'],
    ['.stats', 'What You Owe', 'The total on all your cards, how much credit is left, and your next payment.'],
    ['.card.cc', 'Each Card', "See how much of the limit is used and when to pay. Click Log payment once you've paid."],
  ],
};
const tourEl = sel => $(sel, $('#view'));
const tourDlg = $('#tour');
let tourCtx = null; // { steps: the sections on the page now, i, frame }

function openTour() {
  const steps = (TOURS[ui.view] || []).filter(([sel]) => tourEl(sel)); // only what's on the page now
  if (!steps.length) return;
  cancelAnimationFrame(tourCtx?.frame);
  tourCtx = { steps, i: 0, frame: 0 };
  tourDlg.showModal();
  tourStep(0);
  tourFollow();
}
const TOUR_EDGE = 24, TOUR_GAP = 20; // from the window's edge, and from the section
// the side with room for the box, if there is one
const tourBeside = r => { const w = $('.tour-box').offsetWidth + TOUR_GAP + TOUR_EDGE; return r.right + w <= innerWidth ? 'right' : r.left >= w ? 'left' : ''; };
function tourStep(i) {
  const { steps } = tourCtx; if (i < 0) return;
  if (i >= steps.length) return tourDlg.close();
  tourCtx.i = i;
  const [sel, title, text] = steps[i], view = $('#view'), r = tourEl(sel).getBoundingClientRect();
  $('#tourN').textContent = `${i + 1} of ${steps.length}`;
  $('#tourTitle').textContent = title;
  $('#tourText').textContent = text;
  $('#tourBack').hidden = i === 0;
  $('#tourSkip').hidden = i === steps.length - 1;
  $('#tourNext').textContent = i === steps.length - 1 ? 'Done' : 'Next';
  $('#tourNext').focus();
  // bring the whole section into view if it isn't yet, with room for the box when that goes under it
  const top = $('.topbar').getBoundingClientRect().bottom + TOUR_EDGE, room = innerHeight - top;
  const need = r.height + TOUR_EDGE + (tourBeside(r) ? 0 : $('.tour-box').offsetHeight + TOUR_GAP);
  const goal = r.top < top || r.top + need > innerHeight ? view.scrollTop + r.top - top - Math.max(0, room - need) / 2 : view.scrollTop;
  const to = Math.max(0, Math.min(goal, view.scrollHeight - view.clientHeight)), end = r.top + view.scrollTop - to; // where the section ends up
  // near the end of a page it can't scroll far enough for the box to fit under the section: then the box goes above it
  tourCtx.above = !tourBeside(r) && end + need > innerHeight + 1 && end + r.height + TOUR_EDGE <= innerHeight && end >= $('.tour-box').offsetHeight + TOUR_GAP + TOUR_EDGE;
  if (goal !== view.scrollTop) view.scrollTo({ top: to, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}
// keeps the light and the box on the section while the page scrolls, the window changes size or the page redraws
function tourFollow() {
  if (!tourCtx) return;
  const el = tourEl(tourCtx.steps[tourCtx.i][0]);
  if (!el) return tourDlg.close();
  const r = el.getBoundingClientRect(), spot = $('.tour-spot'), box = $('.tour-box'), arrow = $('.tour-arrow');
  const w = box.offsetWidth, h = box.offsetHeight, side = tourBeside(r), above = !side && tourCtx.above && r.top >= h + TOUR_GAP + TOUR_EDGE;
  // with the box under it, a tall section is lit only as far down as leaves room for the box
  const bottom = Math.min(r.bottom, innerHeight - TOUR_EDGE - (side || above ? 0 : h + TOUR_GAP));
  Object.assign(spot.style, { left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${Math.max(0, bottom - r.top) + 8}px` });
  const x = side === 'right' ? r.right + TOUR_GAP : side ? r.left - TOUR_GAP - w : r.left + (r.width - w) / 2, y = side ? r.top + Math.min(16, r.height / 2 - 36) : above ? r.top - TOUR_GAP - h : bottom + TOUR_GAP; // a small button: arrow at its middle
  const left = Math.max(TOUR_EDGE, Math.min(x, innerWidth - w - TOUR_EDGE));
  box.style.left = `${left}px`;
  box.style.top = `${Math.max(TOUR_EDGE, Math.min(y, innerHeight - h - TOUR_EDGE))}px`;
  arrow.className = `tour-arrow ${side || (above ? 'above' : 'below')}`;
  arrow.style.left = side ? '' : `${Math.max(20, Math.min(r.left + r.width / 2 - left - 8, w - 36))}px`; // under the section, even when the box had to shift
  tourCtx.frame = requestAnimationFrame(tourFollow);
}
$('#tourNext').addEventListener('click', () => tourStep(tourCtx.i + 1));
$('#tourBack').addEventListener('click', () => tourStep(tourCtx.i - 1));
$('#tourSkip').addEventListener('click', () => tourDlg.close());
tourDlg.addEventListener('keydown', ev => {
  const dir = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!dir || !tourCtx) return;
  ev.preventDefault(); tourStep(Math.min(tourCtx.i + dir, tourCtx.steps.length - 1)); // only Done ends it
});
tourDlg.addEventListener('close', () => {
  if (tourDlg.open) return; // already opened again
  cancelAnimationFrame(tourCtx?.frame); tourCtx = null;
  $('#view').scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  $('.tour-btn')?.focus({ preventScroll: true });
});
function tockRoom(d) {
  // the bounce-in starts scaled down, so measure the top edge at full size (it scales about its centre)
  const r = d.getBoundingClientRect();
  d.classList.toggle('tock-off', r.top + r.height / 2 - d.offsetHeight / 2 < 116);
}
function tockOnOpen(d) {
  const s = d.querySelector('.tock-peek');
  if (!s || !d.open) return;
  tockRoom(d);
  Tock.play(s, 'peek');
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
let amtCtx = null; // { id, iso, mode: 'pay' | 'set', when: ask which day it was paid }
const amtBill = () => billById(amtCtx?.id);

const setAmtBtn = (e, d) => `<button class="icon-btn sm${isEstimate(e, d) ? ' est-btn' : ''}" data-act="set-amt" data-id="${e.id}" data-date="${toISO(d)}"
  title="${isEstimate(e, d) ? 'Set the real amount for this bill' : `Change this bill's amount (${esc(money(amtFor(e, d)))})`}" aria-label="Set amount for ${esc(fmtLong(d))}">${ic('dollar')}</button>`;

function openAmount(e, iso, mode) {
  const d = fromISO(iso), real = actualOf(e, d), est = estimateOf(e), when = mode === 'pay' && d < today();
  amtCtx = { id: e.id, iso, mode, when };
  $('#amtTitle').textContent = !e.varies ? 'When did you pay it?' : mode === 'pay' ? 'How much was it?' : 'Set bill amount';
  $('#amtField').hidden = !e.varies; $('#amtDateField').hidden = !when;
  amtForm.date.value = toISO(today());
  syncAmtDate(true);
  $('#amtMsg').innerHTML = `<b>${esc(e.name)}</b> · ${esc(fmtLong(d))}`;
  $('#amtHint').textContent = `Estimate: ${money(est)}${e.autoEst && Object.keys(actualMap(e)).length ? ' (average of your last real amounts)' : ''}. Press Enter to ${real === null ? 'use it' : 'keep this amount'}.`;
  $('#amtError').hidden = true;
  amtForm.amount.value = (real ?? est).toFixed(2);
  $('#amtGo').innerHTML = mode === 'pay' ? `${ic('check')}${e.varies ? 'Save &amp; mark paid' : 'Mark paid'}` : `${ic('check')}Save amount`;
  $('#amtClear').hidden = mode === 'pay' || real === null;
  Controls.refresh(amtForm);
  amtModal.showModal();
  if (e.varies) { amtForm.amount.focus(); amtForm.amount.select(); } else $('#amtGo').focus();
}
// Paid a while ago but ticked now: say what that does to the account. On the very day its balance was set
// it could have been before or after, so ask.
function syncAmtDate(reset) {
  const e = amtBill(); if (!e) return;
  const a = state.lists.accounts.find(x => x.name === e.account && hasBal(x)), last = a && sortedChecks(a).pop();
  const on = amtForm.date.value || toISO(today()), same = amtCtx.when && !!last && !last.eod && on === last.date;
  $('#amtSeenField').hidden = !same;
  if (reset) amtForm.seen.checked = same && on < toISO(today());
  $('#amtSeenText').textContent = last ? `It was already out when I set ${a.name} to ${money(last.balance)} that day` : '';
  $('#amtDateHint').textContent = !last ? '' : on < last.date || (last.eod && on === last.date) || (same && amtForm.seen.checked)
    ? `Already in the ${money(last.balance)} you set for ${a.name} on ${fmtShort(fromISO(last.date))}, so it won't come off again.` : `Comes off ${a.name}.`;
}
amtForm.addEventListener('change', ev => syncAmtDate(ev.target.name === 'date'));
amtForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const e = amtBill(), v = readAmt(amtForm.amount), { iso, mode, when } = amtCtx, err = errorIn('#amtError');
  if (!e) return amtModal.close();
  if (e.varies && !(v >= 0)) return err('Enter the amount (0 or more).');
  const on = when ? amtForm.date.value : toISO(today());
  if (!isISO(on)) return err('Pick the day you paid it.');
  if (on > toISO(today())) return err("The date can't be in the future.");
  const m = actualMap(e), before = m[iso], wasPaid = !!paidMap(e)[iso];
  if (e.varies) m[iso] = v;
  let seen = null;
  if (mode === 'pay') {
    paidMap(e)[iso] = on;
    if (!$('#amtSeenField').hidden && amtForm.seen.checked) { seen = sortedChecks(state.lists.accounts.find(a => a.name === e.account)).pop(); seen.seen.push(payKey(e, iso)); }
  }
  save(); amtModal.close(); render();
  const amt = money(amtFor(e, fromISO(iso)));
  toast(mode === 'pay' ? `${e.name} · ${fmtShort(fromISO(iso))} paid · ${amt}` : `${e.name} · ${fmtShort(fromISO(iso))} set to ${amt}`, false, () => {
    if (before === undefined) delete m[iso]; else m[iso] = before;
    if (mode === 'pay' && !wasPaid) delete paidMap(e)[iso];
    if (seen) seen.seen = seen.seen.filter(k => k !== payKey(e, iso));
    save(); render();
  });
});
$('#amtClear').addEventListener('click', () => {
  const e = amtBill(), { iso } = amtCtx;
  if (!e) return amtModal.close();
  const m = actualMap(e), before = m[iso];
  delete m[iso];
  save(); amtModal.close(); render();
  toast(`${e.name} · ${fmtShort(fromISO(iso))} back to estimate`, false, () => { m[iso] = before; save(); render(); });
});
// marking a varying bill paid asks for the real amount first, and a late one asks which day; un-marking just un-marks
function payOrAsk(id, iso) {
  const e = billById(id);
  if (e && !paidMap(e)[iso] && (e.varies || fromISO(iso) < today())) openAmount(e, iso, 'pay');
  else togglePaid(id, iso);
}

// ---- delete a bill. What it already cost can stay: the bill moves to state.gone, which only the monthly totals read.
const delModal = $('#delModal');
let delId = null;
const everPaid = e => occurrencesBetween(e, firstDay(e), addDays(today(), 400)).filter(d => isPaid(e, d));
function askDelete(id) {
  const e = billById(id); if (!e) return;
  delId = id;
  const n = everPaid(e).length;
  $('#delMsg').innerHTML = `Delete <b>${esc(e.name)}</b>? ${n ? `It was paid ${count(n, 'time')}.` : "It hasn't been paid yet."}`;
  $('#delKeepField').hidden = !n;
  $('#delKeep').checked = true;
  delModal.showModal();
  $('#delGo').focus();
}
$('#delGo').addEventListener('click', () => {
  const i = state.expenses.findIndex(x => x.id === delId), e = state.expenses[i];
  delModal.close();
  if (!e) return;
  const keep = $('#delKeep').checked && everPaid(e).length > 0, dropped = $('#delKeep').checked ? [] : state.pays.filter(p => p.bill === e.id);
  const old = { ...e, active: false, pauses: [...(e.pauses || []), ...(e.active ? [{ from: toISO(today()), to: '' }] : [])] };
  state.expenses.splice(i, 1);
  if (keep) state.gone.push(old);
  state.pays = state.pays.filter(p => !dropped.includes(p));
  save(); if (modal.open) modal.close(); render();
  toast(`Deleted ${e.name}`, false, () => { state.expenses.splice(i, 0, e); state.gone = state.gone.filter(x => x !== old); state.pays.push(...dropped); save(); render(); });
});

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
  const what = `<b>${list.length}</b> bill${list.length === 1 ? '' : 's'} and <b>${n}</b> upcoming deduction${n === 1 ? '' : 's'}.`;
  $('#exportHint').innerHTML = !list.length ? 'No bills match — pick a different option.'
    : exportFmt() === 'xlsx'
      ? `${what} Saves an .xlsx file to your Downloads folder. It opens in Excel, Google Sheets or LibreOffice.`
      : `${what} A print window opens — set the printer to <b>Save as PDF</b>, then click Save.`;
  $('#exportGo').disabled = !list.length;
}
function openExport() {
  if (!state.expenses.length) return toast('Add a bill first', true);
  const s = exportForm.elements.scope, active = state.expenses.filter(e => e.active && !isEnded(e)).length;
  s.options[0].text = `All bills (${state.expenses.length})`;
  s.options[1].text = `Active only (${active})`;
  s.options[2].text = hasFilters() ? `Matching list filters (${filteredExpenses().length})` : 'Matching list filters (none set)';
  s.options[2].disabled = !hasFilters();
  if (s.value === 'filtered' && !hasFilters()) s.value = 'all';
  if (ui.view === 'expenses' && ui.exView !== 'calendar' && hasFilters()) s.value = 'filtered';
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
function downloadFile(blob, filename) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'RECUR', version: 1, exported: new Date().toISOString(), ...state }, null, 2)], { type: 'application/json' });
  downloadFile(blob, `recur-backup-${toISO(today())}.json`);
  toast('Backup saved to Downloads');
}
$('#importFile').addEventListener('change', async ev => {
  const file = ev.target.files[0]; ev.target.value = '';
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.expenses)) throw new Error('no expenses list');
    // everything is replaced; a part the backup doesn't have (older versions had fewer) ends up empty
    const next = normalize({ ...d, settings: { ...state.settings, ...(isObj(d.settings) ? d.settings : {}) } }), bad = badBills;
    const skipped = bad ? `${count(bad, 'bill')} in the file couldn't be read` : '';
    if (!confirm(`Replace everything in RECUR with this backup?\n\nHere now: ${contents(state)}\nIn the backup: ${contents(next)}${skipped ? `\n\n${skipped} and will be left out.` : ''}`)) return;
    replaceAll(next, `Backup restored: ${count(next.expenses.length, 'bill')}${skipped ? ` · ${skipped}` : ''}`);
  } catch { toast("That file isn't a RECUR backup", true); }
});
const contents = s => [[s.expenses, 'bill'], [s.spend, 'expense'], [s.earn, 'earning'], ...(s.plans.length ? [[s.plans, 'repeating earning']] : []), [s.lists.accounts, 'wallet'], [s.cards, 'credit card'], [s.notes, 'note']]
  .map(([l, w]) => count(l.length, w)).join(', ');
function saveDamaged() {
  const blob = new Blob([localStorage.getItem(DAMAGED) || ''], { type: 'application/json' });
  downloadFile(blob, `recur-damaged-${toISO(today())}.json`);
  toast('Saved to Downloads');
}

function loadSample() {
  if (hasData() && !confirm("Add example bills, cards, expenses and earnings to what's already here?")) return;
  const prev = structuredClone(state);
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
  // two cards: one due in a couple of days, one already paid this month
  const lastMonth = toISO(new Date(y, m - 1, 1)), soonDay = addDays(t, 2).getDate();
  const card = (name, color, limit, balance, dueDay, minPay, payments) => ({ id: uid(), name, color, limit, balance, dueDay, minPay, notes: '', created: lastMonth,
    payments: payments.map(([daysAgo, amount]) => ({ id: uid(), date: toISO(addDays(t, -daysAgo)), amount, note: '' })) });
  if (!state.cards.some(c => c.name === 'Visa ••4021')) state.cards.push(
    card('Visa ••4021', PALETTE[2], 5000, 1840.5, soonDay, 150, [[33, 150], [63, 200]]),
    card('Mastercard ••7730', PALETTE[1], 3000, 420, Math.max(1, t.getDate() - 1 || 1), 100, [[3, 300], [34, 100]]),
  );
  // a few purchases over the last two months
  if (!state.spend.length) [[0, 'Coffee', 4.5, 'Other', ''], [1, 'Groceries', 86.2, 'Other', 'Checking'], [3, 'Bus pass top-up', 20, 'Transport', 'Checking'],
    [6, 'Running shoes', 119.99, 'Health', 'Visa ••4021'], [9, 'Dinner out', 42.8, 'Other', 'Visa ••4021'], [16, 'Groceries', 74.35, 'Other', 'Checking'],
    [22, 'Phone case', 18, 'Phone & Internet', 'Visa ••4021'], [30, 'Groceries', 91.1, 'Other', 'Checking'], [38, 'Movie tickets', 24, 'Subscriptions', ''],
  ].forEach(([ago, item, amount, category, account]) => state.spend.push({ id: uid(), date: toISO(addDays(t, -ago)), item, amount, category, account, note: '' }));
  // paychecks on the 1st and 15th of this month and last, plus a bit of side income
  if (!state.earn.length) {
    const pay = (mo, day) => toISO(new Date(y, m + mo, day));
    [[pay(-1, 1), 'Paycheck', 1850, 'Salary'], [pay(-1, 15), 'Paycheck', 1850, 'Salary'], [pay(-1, 22), 'Logo design job', 300, 'Freelance'],
      [pay(0, 1), 'Paycheck', 1850, 'Salary'], [pay(0, 15), 'Paycheck', 1850, 'Salary'], [pay(0, 6), 'Savings interest', 4.12, 'Interest']]
      .filter(([d]) => d <= toISO(t))
      .forEach(([date, source, amount, type]) => state.earn.push({ id: uid(), date, source, amount, type, account: 'Checking', note: '' }));
  }
  // and the next ones by themselves
  if (!state.plans.length) for (const day of [1, 15]) state.plans.push({ id: uid(), name: 'Paycheck', amount: 1850, freq: 'monthly', start: toISO(new Date(y, t.getDate() < day ? m : m + 1, day)),
    end: '', type: 'Salary', account: 'Checking', autopay: true, autoFrom: '', active: true, created: toISO(t), category: '', notes: '', pauses: [], paid: {} });
  // a Checking account whose balance starts at the end of last month
  let chk = state.lists.accounts.find(a => a.name === 'Checking');
  if (!chk) state.lists.accounts.push(chk = { id: uid(), name: 'Checking' });
  if (!hasBal(chk)) { addCheck(chk, 2400, toISO(new Date(y, m, 0))); if (!mainAcct()) setMain(chk, true); }
  save(); render();
  wholeUndo = toast('Sample data loaded', false, () => { state = prev; save(); render(); }, 15000);
}

// ---------------------------------------------------------------- toasts
// They go inside the pop-up that's open on top: anything outside it is under its backdrop and can't be clicked (Undo).
// #toasts is a popover, so it shows above the pop-up itself.
const openDialogs = []; // the last one opened is on top
function placeToasts() {
  const box = $('#toasts'), home = openDialogs.findLast(d => d.open) || document.body;
  if (box.parentElement !== home) { for (const t of box.children) t.style.animation = 'none'; home.append(box); }
  if (box.children.length && !box.matches(':popover-open')) box.showPopover();
}
$$('dialog').forEach(d => new MutationObserver(() => {
  const i = openDialogs.indexOf(d);
  if (d.open && i < 0) openDialogs.push(d); else if (!d.open && i >= 0) openDialogs.splice(i, 1);
  placeToasts();
}).observe(d, { attributes: true, attributeFilter: ['open', 'class'] }));
function toast(msg, warn = false, undo = null, ms = undo ? 5000 : 2600) {
  const el = document.createElement('div');
  el.className = `toast ${warn ? 'warn' : ''}`;
  el.append(msg);
  if (undo) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'toast-undo', textContent: 'Undo' });
    b.addEventListener('click', () => { el.remove(); undo(); });
    el.append(b);
  }
  $('#toasts').appendChild(el); placeToasts();
  setTimeout(() => el.remove(), ms);
  return el;
}

// ---------------------------------------------------------------- events
function go(view) {
  ui.q = ui.type = ''; // a search ends when you go somewhere
  if (view === 'calendar') { view = 'expenses'; ui.exView = 'calendar'; } // the calendar is a tab on the Bills page
  ui.view = view; render(); $('#view').scrollTop = 0; showBell(false);
}
function showBell(on) { $('#bellPop').hidden = !on; $('#bellBtn').setAttribute('aria-expanded', on); }

document.addEventListener('click', ev => {
  const nav = ev.target.closest('.nav-item');
  if (nav) return go(nav.dataset.view);
  if (!ev.target.closest('.bell-wrap')) showBell(false);
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const { act, id } = el.dataset;
  if (act === 'add') openForm(null, el.dataset.date);
  else if (act === 'edit') openForm(id);
  else if (act === 'pay') payOrAsk(id, el.dataset.date);
  else if (act === 'set-amt') { const e = billById(id); if (e) openAmount(e, el.dataset.date, 'set'); }
  else if (act === 'chip') chipMenu(el);
  else if (act === 'bill-menu') billMenu(el);
  else if (act === 'history') openHistory(id);
  else if (act === 'hist-all') { histCtx.all = true; drawHistory(); }
  else if (act === 'go') go(el.dataset.view);
  else if (act === 'tour') openTour();
  else if (act === 'sp-add') openSpend();
  else if (act === 'sp-edit') openSpend(id);
  else if (act === 'sp-del') deleteSpend(id);
  else if (act === 'sp-all') { spendUi.all = true; render(); }
  else if (act === 'er-add') openEarn();
  else if (act === 'er-edit') openEarn(id);
  else if (act === 'er-del') deleteEarn(id);
  else if (act === 'er-all') { earnUi.all = true; render(); }
  else if (act === 'pl-edit') openPlan(id);
  else if (act === 'pl-menu') planMenu(el);
  else if (act === 'pl-got') { showBell(false); openGot(id, el.dataset.date); }
  else if (act === 'ac-add') openAcct(id || null);
  else if (act === 'ac-edit') openAcct(id, true);
  else if (act === 'ac-menu') acctMenu(el);
  else if (act === 'ac-bal') openAcctBal(id);
  else if (act === 'ac-hist') openAcctHist(id);
  else if (act === 'ac-hist-all') { acHist.all = true; drawAcctHist(); }
  else if (act === 'ac-check-del') deleteCheck(id, el.dataset.c);
  else if (act === 'mv-add') openMove(id || null);
  else if (act === 'mv-del') deleteMove(id);
  else if (act === 'cc-add') openCard();
  else if (act === 'cc-edit') openCard(id);
  else if (act === 'cc-pay') { showBell(false); openCardPay(id, 'pay'); }
  else if (act === 'cc-bal') openCardPay(id, 'bal');
  else if (act === 'cc-hist') openCardHistory(id);
  else if (act === 'cc-upd-del') deleteCardUpdate(id, el.dataset.p);
  else if (act === 'cc-pay-del') deleteCardPayment(id, el.dataset.p);
  else if (act === 'notify') toggleNotify(el.dataset.kind);
  else if (act === 'exview') { ui.exView = el.dataset.v; render(); }
  else if (act === 'bell-show') { ui.bell = el.dataset.v; renderBell(); $('#bellPop').scrollTop = 0; $(`[data-act=bell-show][data-v=${ui.bell}]`).focus(); }
  else if (act === 'trend') { ui.trend = el.dataset.v; render(); $(`[data-act=trend][data-v=${ui.trend}]`).focus(); }
  else if (act === 'up-later') { ui.upLater = !ui.upLater; render(); $('[data-act=up-later]')?.focus(); }
  else if (act === 'catview') { ui.catView = el.dataset.v; render(); }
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
  else if (act === 'save-damaged') saveDamaged();
  else if (act === 'wipe') {
    if (!confirm(`Erase everything from this computer?\n\nThis deletes ${contents(state)} and your own categories. Only your preferences (theme, currency, reminders) stay.`)) return;
    for (const k of [DAILY, DAMAGED, NOTIFY_KEY]) localStorage.removeItem(k);
    replaceAll(normalize({ settings: { ...state.settings, balance: '', balAcct: '' } }), 'All data erased');
  }
});

$('#bellBtn').addEventListener('click', () => {
  const open = $('#bellPop').hidden;
  if (open) { ui.bell = 'all'; renderBell(); } // always opens on everything, so a filter can't hide a bill later
  showBell(open);
});

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'balInput') { state.settings.balance = t.value; save(); updateBalance(); }
  else if (t.id === 'listSearch') { ui.q = t.value; rerenderKeepFocus('listSearch'); }
  else if (t.id === 'sSoon') { const v = Math.min(60, Math.max(1, parseInt(t.value) || 7)); state.settings.soonDays = v; save(); renderBell(); }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'fCat') { ui.cat = t.value; render(); }
  else if (t.id === 'balAcct') { state.settings.balAcct = t.value; save(); updateBalance(); }
  else if (t.id === 'fFreq') { ui.freq = t.value; render(); }
  else if (t.id === 'fType') { ui.type = t.value; render(); }
  else if (t.id === 'fSort') { ui.sort = t.value; render(); }
  else if (t.id === 'fStatus') { ui.status = t.value; render(); }
  else if (t.id === 'fPeriod') { ui.period = t.value; render(); }
  else if (t.id === 'sCurrency') { state.settings.currency = t.value; save(); render(); toast(`Currency set to ${t.value}`); }
});
function rerenderKeepFocus(id) {
  const el = document.getElementById(id), pos = el.selectionStart;
  render();
  const again = document.getElementById(id);
  again.focus(); again.setSelectionRange(pos, pos);
}

const isTyping = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
document.addEventListener('keydown', ev => {
  if ($$('dialog').some(d => d.open) || Controls.isOpen()) return;
  if (ev.key === 'Escape' && !$('#bellPop').hidden) { showBell(false); $('#bellBtn').focus(); return; }
  if (isTyping() || ev.ctrlKey || ev.altKey || ev.metaKey) return; // Ctrl+N and the like belong to the browser
  if (ev.key === 'n' || ev.key === 'N') { ev.preventDefault(); openForm(); }
  else if (ev.key === '/') { ev.preventDefault(); $('#listSearch')?.focus(); }
});

// ---------------------------------------------------------------- boot
$('#f-freq').innerHTML = Object.entries(FREQS).map(([k, f]) => `<option value="${k}">${f.label}</option>`).join('');
hydrateIcons();
Controls.enhance(form);
Controls.enhance(exportForm);
Controls.enhance(itemForm);
Controls.enhance(ccPayForm);
Controls.enhance(spendForm);
Controls.enhance(earnForm);
Controls.enhance(planForm);
Controls.enhance(gotForm);
Controls.enhance(acForm);
Controls.enhance(abForm);
Controls.enhance(mvForm);
Controls.enhance(amtForm);
// each dialog is announced by its title
$('#appVer').textContent = `v${Updater.current}`;
$$('dialog.modal').forEach(d => { const h = d.querySelector('.modal-head h2'); h.id ||= `${d.id}-title`; d.setAttribute('aria-labelledby', h.id); });
render();
if (loadMsg) { save(); setTimeout(() => toast(loadMsg, true, null, 15000), 200); }
else { if (planAdded.length) save(); keepDaily(); }
tellPlans();
// look for a newer RECUR on GitHub; re-render only when the banner or the Settings row would change
const updCheck = () => Updater.check(false, () => { if ((Updater.available() || ui.view === 'settings') && !isTyping()) render(); });
updCheck();
setInterval(updCheck, 3600e3);
{
  const t = today(), soon = unpaid(upcoming(t, addDays(t, SOON))), cc = ccAlerts(SOON);
  if (soon.length) setTimeout(() => toast(`${soon.length} deduction${soon.length > 1 ? 's' : ''} due within ${SOON} days`, true), 400);
  if (cc.length) setTimeout(() => toast(`${cc.length} credit card payment${cc.length > 1 ? 's' : ''} ${cc.some(x => x.s.late) ? 'late or ' : ''}due within ${SOON} days`, true), 700);
  sendReminders();
  askReminders();
}
// re-render when the date rolls over while the app stays open (and send that day's reminders)
let lastDay = toISO(today()), oldDay = false; // oldDay: the page still shows yesterday (you were busy in it)
setInterval(() => {
  const d = toISO(today());
  if (d !== lastDay) { lastDay = d; oldDay = true; planAdded = []; adopt(); save(); tellPlans(); keepDaily(); sendReminders(); }
  if (oldDay && !isTyping() && !$$('dialog.modal').some(x => x.open)) { oldDay = false; render(); }
}, 60000);
