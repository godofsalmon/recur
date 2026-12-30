'use strict';
/* Export to Excel (.xlsx, written by hand — no libraries needed) and a printable
   PDF report (opens the print window; choose "Save as PDF").
   Uses the state, date and money helpers from app.js. */
const Exporter = (() => {
  const statusOf = e => (!e.active ? 'Paused' : isEnded(e) ? 'Ended' : 'Active');
  const byNextDue = (a, b) => (nextDue(a)?.getTime() ?? Infinity) - (nextDue(b)?.getTime() ?? Infinity);

  function schedule(list, a, b) {
    const out = [];
    for (const e of list) for (const d of occurrencesBetween(e, a, b)) out.push({ e, d });
    return out.sort((x, y) => x.d - y.d || amtFor(y.e, y.d) - amtFor(x.e, x.d));
  }
  function period(months) {
    const a = today();
    return { a, b: addDays(addMonthsAnchored(a, months), -1) };
  }
  function byCategory(list) {
    const m = {};
    list.forEach(e => {
      const c = (m[e.category] ||= { items: 0, monthly: 0 });
      c.items++; c.monthly += monthlyEq(e);
    });
    return Object.entries(m).sort((x, y) => y[1].monthly - x[1].monthly);
  }
  function byMonth(items, a, months) {
    const rows = [];
    for (let i = 0; i < months; i++) {
      const s = new Date(a.getFullYear(), a.getMonth() + i, 1);
      const inMonth = items.filter(x => x.d.getFullYear() === s.getFullYear() && x.d.getMonth() === s.getMonth());
      rows.push({ label: s.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), count: inMonth.length, total: sumOf(inMonth) });
    }
    // a period that starts mid-month also reaches into one more month
    const last = items[items.length - 1];
    if (last && (last.d.getFullYear() * 12 + last.d.getMonth()) >= a.getFullYear() * 12 + a.getMonth() + months) {
      const s = new Date(a.getFullYear(), a.getMonth() + months, 1);
      const inMonth = items.filter(x => x.d >= s);
      rows.push({ label: s.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), count: inMonth.length, total: sumOf(inMonth) });
    }
    return rows;
  }

  // ======================================================== ZIP (stored, no compression)
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

  function zip(files, type) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
      lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      parts.push(lh, name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch, name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((s, p) => s + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end], { type });
  }

  // ======================================================== XLSX
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const xe = s => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
  const serial = d => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000;
  // style ids → cellXfs below
  const S = { head: 1, money: 2, date: 3, tot: 4, totMoney: 5, title: 6, sub: 7, int: 8, section: 9 };

  function moneyFormat() {
    try {
      const nf = new Intl.NumberFormat(undefined, { style: 'currency', currency: state.settings.currency });
      const parts = nf.formatToParts(1234.5);
      const sym = (parts.find(p => p.type === 'currency')?.value || '').replace(/"/g, '');
      const before = parts.findIndex(p => p.type === 'currency') < parts.findIndex(p => p.type === 'integer');
      const dec = nf.resolvedOptions().maximumFractionDigits;
      const num = '#,##0' + (dec ? '.' + '0'.repeat(dec) : '');
      return before ? `"${sym}"${num}` : `${num} "${sym}"`;
    } catch { return '#,##0.00'; }
  }

  function cell(v, ref) {
    if (v == null || v === '') return '';
    const o = typeof v === 'object' && !(v instanceof Date) ? v : { v };
    let val = o.v, s = o.s || 0;
    if (val instanceof Date) { val = serial(val); s = s || S.date; }
    const sa = s ? ` s="${s}"` : '';
    if (o.f) return `<c r="${ref}"${sa}><f>${xe(o.f)}</f>${typeof val === 'number' ? `<v>${val}</v>` : ''}</c>`;
    if (val == null || val === '') return s ? `<c r="${ref}"${sa}/>` : '';
    if (typeof val === 'number') return `<c r="${ref}"${sa}><v>${val}</v></c>`;
    return `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${xe(val)}</t></is></c>`;
  }

  function sheetXml(sh, first) {
    const rows = sh.rows.map((r, ri) => {
      const cells = (r || []).map((v, ci) => cell(v, col(ci) + (ri + 1))).join('');
      return cells ? `<row r="${ri + 1}">${cells}</row>` : '';
    }).join('');
    const pane = sh.freeze ? `<pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>` : '';
    return `${HEAD}<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"${first ? ' tabSelected="1"' : ''}>${pane}</sheetView></sheetViews>`
      + `<sheetFormatPr defaultRowHeight="15"/><cols>${sh.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
      + `<sheetData>${rows}</sheetData>${sh.filter ? `<autoFilter ref="${sh.filter}"/>` : ''}`
      + `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  }

  function stylesXml() {
    const font = (x = '') => `<font>${x}<sz val="11"/><name val="Calibri"/></font>`;
    const solid = rgb => `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
    const xf = (num, fontId, fillId, extra = '') =>
      `<xf numFmtId="${num}" fontId="${fontId}" fillId="${fillId}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${extra}`;
    return `${HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + `<numFmts count="2"><numFmt numFmtId="164" formatCode="${xe(moneyFormat())}"/><numFmt numFmtId="165" formatCode="ddd, mmm d, yyyy"/></numFmts>`
      + `<fonts count="5">${font()}${font('<b/><color rgb="FFFFFFFF"/>')}${font('<b/>')}<font><b/><sz val="16"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF5F5F5F"/><name val="Calibri"/></font></fonts>`
      + `<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${solid('FF2B2B2B')}${solid('FFFFC93C')}</fills>`
      + `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>`
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
      + `<cellXfs count="10">`
      + `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`
      + `${xf(0, 1, 2)}/>`                                                 // 1 header
      + `${xf(164, 0, 0)}/>`                                               // 2 money
      + `${xf(165, 0, 0, ' applyAlignment="1"')}><alignment horizontal="left"/></xf>` // 3 date
      + `${xf(0, 2, 3)}/>`                                                 // 4 total label
      + `${xf(164, 2, 3)}/>`                                               // 5 total money
      + `${xf(0, 3, 0)}/>`                                                 // 6 title
      + `${xf(0, 4, 0)}/>`                                                 // 7 subtitle
      + `${xf(1, 0, 0)}/>`                                                 // 8 integer
      + `${xf(0, 2, 0)}/>`                                                 // 9 section heading
      + `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }

  function workbookBlob(sheets) {
    const n = sheets.length;
    const abs = r => r.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2');
    const names = sheets.map((s, i) => s.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xe(s.name)}'!${abs(s.filter)}</definedName>` : '').join('');
    const files = [
      { name: '[Content_Types].xml', data: `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
      { name: '_rels/.rels', data: `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `${HEAD}<workbook ${NS}><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${xe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${names ? `<definedNames>${names}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: stylesXml() },
      ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s, i === 0) })),
    ];
    return zip(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  function buildXlsx(list, months) {
    const t = today(), { a, b } = period(months), stamp = fmtLong(t);
    const T = n => Array(n).fill({ s: S.tot });

    // Sheet 1 — expenses
    const sorted = [...list].sort(byNextDue);
    const r1 = [
      [{ v: 'RECUR — Recurring bills', s: S.title }],
      [{ v: `Exported ${stamp} · ${count(sorted.length, 'bill')} · ${state.settings.currency}`, s: S.sub }],
      [],
      ['Name', 'Category', 'Amount', 'Repeats', 'Next deduction', 'Days until', 'Per month', 'Per year', 'Autopay', 'Paid from', 'Status', 'Repeats from', 'End date', 'Notes', 'Amount varies'].map(v => ({ v, s: S.head })),
    ];
    sorted.forEach(e => {
      const d = nextDue(e), m = round2(monthlyEq(e));
      r1.push([e.name, e.category, { v: estimateOf(e), s: S.money }, FREQS[e.freq].label, d || '', d ? { v: diffDays(t, d), s: S.int } : '',
        { v: m, s: S.money }, { v: round2(monthlyEq(e) * 12), s: S.money }, e.autopay ? 'Yes' : 'No', e.account, statusOf(e),
        fromISO(e.start), e.end ? fromISO(e.end) : '', e.notes, e.varies ? 'Yes (amount is an estimate)' : 'No']);
    });
    const f1 = 5, l1 = 4 + sorted.length, mTot = round2(sorted.reduce((s, e) => s + monthlyEq(e), 0));
    r1.push([{ v: 'Total', s: S.tot }, ...T(5), { v: mTot, f: `SUM(G${f1}:G${l1})`, s: S.totMoney }, { v: round2(sorted.reduce((s, e) => s + round2(monthlyEq(e) * 12), 0)), f: `SUM(H${f1}:H${l1})`, s: S.totMoney }]);

    // Sheet 2 — schedule
    const items = schedule(list, a, b);
    const r2 = [
      [{ v: `Deduction schedule — next ${count(months, 'month')}`, s: S.title }],
      [{ v: `${fmtLong(a)} – ${fmtLong(b)} · ${count(items.length, 'deduction')}`, s: S.sub }],
      [],
      ['Date', 'Name', 'Category', 'Amount', 'Running total', 'Paid from', 'Autopay', 'Repeats', 'Status', 'Amount is'].map(v => ({ v, s: S.head })),
    ];
    let run = 0;
    items.forEach(({ e, d }, i) => {
      const amt = round2(amtFor(e, d));
      run = round2(run + amt);
      r2.push([d, e.name, e.category, { v: amt, s: S.money }, { v: run, f: `SUM($D$5:D${5 + i})`, s: S.money }, e.account, e.autopay ? 'Yes' : 'No', FREQS[e.freq].label, isMarkedPaid(e, d) ? 'Paid' : 'Due', isEstimate(e, d) ? 'Estimate' : 'Actual']);
    });
    if (items.length) r2.push([{ v: 'Total', s: S.tot }, ...T(2), { v: run, f: `SUM(D5:D${4 + items.length})`, s: S.totMoney }]);
    else r2.push(['Nothing scheduled in this period.']);

    // Sheet 3 — summary
    const months_ = byMonth(items, a, months), cats = byCategory(list.filter(e => e.active && !isEnded(e)));
    const r3 = [[{ v: 'Summary', s: S.title }], [{ v: `Exported ${stamp}`, s: S.sub }], [], [{ v: 'BY MONTH', s: S.section }],
      ['Month', 'Deductions', 'Total'].map(v => ({ v, s: S.head }))];
    const fm = r3.length + 1;
    months_.forEach(m => r3.push([m.label, m.count, { v: round2(m.total), s: S.money }]));
    const lm = r3.length;
    r3.push([{ v: 'Total', s: S.tot }, { v: items.length, f: `SUM(B${fm}:B${lm})`, s: S.tot }, { v: round2(sumOf(items)), f: `SUM(C${fm}:C${lm})`, s: S.totMoney }]);
    r3.push([], [{ v: 'BY CATEGORY (active bills)', s: S.section }], ['Category', 'Items', 'Per month', 'Per year'].map(v => ({ v, s: S.head })));
    const fc = r3.length + 1;
    cats.forEach(([c, x]) => r3.push([c, x.items, { v: round2(x.monthly), s: S.money }, { v: round2(x.monthly * 12), s: S.money }]));
    const lc = r3.length;
    if (cats.length) r3.push([{ v: 'Total', s: S.tot }, { v: cats.reduce((s, [, x]) => s + x.items, 0), f: `SUM(B${fc}:B${lc})`, s: S.tot },
      { v: round2(cats.reduce((s, [, x]) => s + x.monthly, 0)), f: `SUM(C${fc}:C${lc})`, s: S.totMoney },
      { v: round2(cats.reduce((s, [, x]) => s + x.monthly * 12, 0)), f: `SUM(D${fc}:D${lc})`, s: S.totMoney }]);

    return workbookBlob([
      { name: 'Bills', rows: r1, cols: [28, 18, 13, 16, 20, 11, 13, 13, 10, 20, 10, 20, 20, 40, 24], freeze: 4, filter: `A4:O${l1}` },
      { name: 'Schedule', rows: r2, cols: [20, 28, 18, 13, 15, 20, 10, 16, 10, 11], freeze: 4, filter: items.length ? `A4:J${4 + items.length}` : '' },
      { name: 'Summary', rows: r3, cols: [30, 12, 15, 15] },
    ]);
  }

  // ======================================================== PDF (print) report
  // Money in and out, January to December of this year. Covers everything in RECUR, not just the
  // bills picked for the report. Months still to come only have what's scheduled, so they're lighter.
  function yearMoney() {
    const t = today(), y = t.getFullYear();
    return Array.from({ length: 12 }, (_, i) => {
      const a = new Date(y, i, 1), z = endOfMonth(a), k = toISO(a).slice(0, 7), list = billsInSpan(a, z);
      const bills = sumOf(list), exp = spendSum(state.spend.filter(s => spendKey(s) === k));
      const due = i < t.getMonth() ? 0 : sumOf(expected(a, z)), got = spendSum(earnInMonth(k)), out = round2(bills + exp);
      return { a, bills, exp, out, got, due, inn: round2(got + due), left: round2(got + due - out), est: anyEstimate(list), now: i === t.getMonth(), future: i > t.getMonth() };
    });
  }
  function yearSection() {
    const rows = yearMoney(), y = rows[0].a.getFullYear(), withIn = state.earn.length + state.plans.length > 0;
    if (!rows.some(r => r.out || r.inn)) return '';
    const sum = f => round2(rows.reduce((s, r) => s + r[f], 0)), est = rows.some(r => r.est) ? '~' : '';
    const amt = (v, q = '') => (v ? esc(q + money(v)) : '—');
    const left = (v, q) => `<span class="${v < 0 ? 'neg' : 'pos'}">${q}${v < 0 ? '−' : '+'}${esc(money(Math.abs(v)))}</span>`;
    const max = Math.max(...rows.map(r => Math.max(r.out, r.inn))) || 1, h = v => `height:${(v / max * 100).toFixed(2)}%`;
    const bars = rows.map(r => `<div class="yc${r.future ? ' fut' : ''}"><div class="yb">
        ${withIn ? `<div class="in" style="${h(r.inn)}"><i class="lite" style="flex:${r.due}"></i><i style="flex:${r.got}"></i></div>` : ''}
        <div class="out" style="${h(r.out)}"><i class="x" style="flex:${r.exp}"></i><i class="b" style="flex:${r.bills}"></i></div></div>
      <span${r.now ? ' class="now"' : ''}>${monShort(r.a)}</span></div>`).join('');
    const body = rows.map(r => `<tr class="${r.future ? 'plan' : ''}"><td><b>${esc(r.a.toLocaleDateString(undefined, { month: 'long' }))}</b>${r.now ? ' <span class="note">This month</span>' : r.future ? ' <span class="note">Planned</span>' : ''}</td>
      ${withIn ? `<td class="num">${amt(r.inn)}</td>` : ''}<td class="num">${amt(r.bills, r.est ? '~' : '')}</td><td class="num">${amt(r.exp)}</td><td class="num">${amt(r.out, r.est ? '~' : '')}</td>
      ${withIn ? `<td class="num"><b>${r.inn || r.out ? left(r.left, r.est ? '~' : '') : '—'}</b></td>` : ''}</tr>`).join('');
    return `<section class="year"><h2>${withIn ? 'Money in and out' : 'Money out'}, ${y}<small>All bills${withIn ? ', expenses and earnings' : ' and expenses'}${rows.some(r => r.future) ? ' · months still to come are planned amounts' : ''}</small></h2>
      <div class="ykey">${withIn ? '<span><i class="in"></i>Money in</span>' : ''}<span><i class="b"></i>Bills</span><span><i class="x"></i>Expenses</span></div>
      <div class="ychart">${bars}</div>
      <table><thead><tr><th>Month</th>${withIn ? '<th class="num">Money in</th>' : ''}<th class="num">Bills</th><th class="num">Expenses</th><th class="num">Total out</th>${withIn ? '<th class="num">Left over</th>' : ''}</tr></thead>
        <tbody>${body}</tbody><tfoot><tr><td>${y} total</td>${withIn ? `<td class="num">${esc(money(sum('inn')))}</td>` : ''}<td class="num">${esc(est + money(sum('bills')))}</td><td class="num">${esc(money(sum('exp')))}</td><td class="num">${esc(est + money(sum('out')))}</td>${withIn ? `<td class="num">${left(sum('left'), est)}</td>` : ''}</tr></tfoot></table></section>`;
  }
  // Laid out like a plain statement: thin lines, little ink, months side by side so it stays short
  function reportHTML(list, months) {
    const t = today(), { a, b } = period(months);
    const sorted = [...list].sort(byNextDue);
    const live = e => e.active && !isEnded(e), active = list.filter(live);
    const monthly = active.reduce((s, e) => s + monthlyEq(e), 0), q = active.some(e => e.varies) ? '~' : ''; // ~ = has estimates in it
    const items = schedule(list, a, b);
    const cats = byCategory(active);
    const oneLine = s => (s.length <= 18 ? ' class="nw"' : ''); // short names stay on one line, long ones may wrap
    const dot = c => `<i class="dot" style="background:${catColor(c)}"></i>`;

    const groups = []; // the schedule, month by month
    for (const x of items) {
      const k = `${x.d.getFullYear()}-${x.d.getMonth()}`;
      if (groups.at(-1)?.k !== k) groups.push({ k, d: x.d, items: [] });
      groups.at(-1).items.push(x);
    }

    const billRows = sorted.map(e => {
      const d = nextDue(e);
      return `<tr class="${live(e) ? '' : 'off'}"><td><b>${esc(e.name)}</b>${e.notes ? `<div class="note">${esc(e.notes)}</div>` : ''}</td><td${oneLine(e.category)}>${dot(e.category)}${esc(e.category)}</td>
        <td class="nw">${esc(FREQS[e.freq].label)}</td><td${oneLine(e.account || '')}>${esc(e.account || '—')}</td><td>${e.autopay ? 'Auto' : 'Manual'}</td><td class="nw">${d ? esc(fmtLong(d)) : esc(statusOf(e))}</td>
        <td class="num">${esc(e.varies ? `~${money(estimateOf(e))}` : money(e.amount))}</td><td class="num">${esc(`${e.varies ? '~' : ''}${money(monthlyEq(e))}`)}</td></tr>`;
    }).join('');
    const monthBlocks = groups.map(g => `<div class="m"><div class="mh"><span>${esc(g.d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</span><span>${esc(sumText(g.items))}</span></div>
      ${g.items.map(({ e, d }) => `<div class="li"><span class="d">${d.getDate()}</span><span class="n">${esc(e.name)}</span>${isMarkedPaid(e, d) ? '<span class="ok">✓ Paid</span>' : ''}<span class="a">${esc(amtText(e, d))}</span></div>`).join('')}</div>`).join('');

    const stat = (k, v, hero) => `<div${hero ? ' class="hero"' : ''}><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>RECUR report ${toISO(t)}</title><style>
      @page { size: A4; margin: 12mm; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      ${fontFaces()}
      body { margin: 0; font: 500 10.5px/1.45 "Open Sans", "Segoe UI", Arial, sans-serif; color: #1A1A1A; font-variant-numeric: tabular-nums; }
      b { font-weight: 700; }
      header { display: flex; justify-content: space-between; align-items: center; padding-bottom: 11px; border-bottom: 2px solid #1A1A1A; }
      .brand { display: flex; align-items: center; gap: 10px; }
      .logo { width: 38px; height: 33px; display: block; }
      h1 { margin: 0; font-size: 17px; font-weight: 800; line-height: 1.2; }
      .meta { text-align: right; font-size: 9.5px; color: #5F5F5F; }
      .stats { display: flex; align-items: flex-end; gap: 34px; padding: 13px 0 12px; }
      .k { color: #5F5F5F; font-weight: 600; }
      .v { font-size: 14px; font-weight: 800; white-space: nowrap; }
      .hero { margin-right: auto; }
      .hero .v { font-size: 29px; line-height: 1.15; }
      .split { display: flex; height: 9px; border-radius: 9px; overflow: hidden; gap: 2px; }
      .legend { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px 20px; padding-top: 8px; font-size: 9.5px; }
      .legend div { display: flex; }
      .legend span { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .legend b { margin-left: auto; padding-left: 6px; }
      .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 5px; }
      h2 { font-size: 13px; font-weight: 800; margin: 16px 0 4px; break-after: avoid; }
      h2 small { font-weight: 500; font-size: 10px; color: #5F5F5F; margin-left: 6px; }
      table { width: 100%; border-collapse: collapse; }
      th { text-align: left; font-size: 9.5px; font-weight: 700; color: #5F5F5F; padding: 3px 6px; border-bottom: 1px solid #1A1A1A; white-space: nowrap; }
      td { padding: 3.6px 6px; border-bottom: 1px solid #E6E6E6; overflow-wrap: anywhere; }
      th:first-child, td:first-child { padding-left: 0; }
      th:last-child, td:last-child { padding-right: 0; }
      tr { break-inside: avoid; }
      .num { text-align: right; white-space: nowrap; }
      .nw { white-space: nowrap; }
      tfoot { display: table-row-group; } /* totals once at the end, not on every page */
      tfoot td { font-weight: 800; border-bottom: 0; border-top: 1px solid #1A1A1A; }
      .note { font-size: 9.5px; color: #5F5F5F; }
      tr.off td { color: #6B6B6B; }
      .months { columns: 3; column-gap: 22px; }
      .m { break-inside: avoid; margin-bottom: 12px; }
      .mh { display: flex; justify-content: space-between; font-weight: 800; border-bottom: 1px solid #1A1A1A; padding-bottom: 3px; margin-bottom: 2px; }
      .li { display: flex; gap: 6px; padding: 1.9px 0; font-size: 9.8px; }
      .li .d { flex: none; width: 15px; text-align: right; color: #5F5F5F; }
      .li .n { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .li .ok { flex: none; color: #1F6B45; font-weight: 800; }
      .li .a { flex: none; margin-left: auto; }
      .year { break-inside: avoid; }
      .ykey { display: flex; gap: 14px; font-size: 9.5px; margin-bottom: 6px; }
      .ykey i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 5px; }
      .ychart { display: flex; border-bottom: 1px solid #1A1A1A; margin-bottom: 20px; height: 120px; }
      .yc { flex: 1; position: relative; }
      .yc > span { position: absolute; top: 100%; left: 0; right: 0; padding-top: 3px; text-align: center; font-size: 9px; color: #5F5F5F; }
      .yc > span.now { color: #1A1A1A; font-weight: 800; }
      .yb { height: 100%; display: flex; align-items: flex-end; justify-content: center; gap: 2px; }
      .yb > div { width: 15px; display: flex; flex-direction: column; border-radius: 3px 3px 0 0; overflow: hidden; }
      .yb .in i, .ykey .in { background: #62C08D; }
      .b { background: #A47BFF; } .x { background: #FF7A5C; }
      .yb i.lite, .yc.fut .yb i { opacity: .42; }
      tr.plan td { color: #5F5F5F; }
      .neg { color: #B0353C; } .pos { color: #1F6B45; }
      .empty { color: #5F5F5F; }
      footer { margin-top: 12px; font-size: 9px; color: #5F5F5F; text-align: center; }
    </style></head><body>
      <header><div class="brand"><img class="logo" src="${new URL('tock-head.svg', document.baseURI).href}" alt=""><div><h1>Bills report</h1>RECUR</div></div>
        <div class="meta">Generated ${esc(fmtLong(t))}<br>Schedule: ${esc(fmtLong(a))} – ${esc(fmtLong(b))}<br>Currency: ${esc(state.settings.currency)}</div></header>
      <div class="stats">${stat('Monthly cost', q + money(monthly), true)}${stat('Yearly cost', q + money(monthly * 12))}${stat('Active bills', String(active.length))}${stat(months === 1 ? 'Due next month' : `Due next ${months} months`, sumText(items))}</div>
      ${monthly > 0 ? `<div class="split">${cats.filter(([, x]) => x.monthly > 0).map(([c, x]) => `<i style="flex:${x.monthly / monthly * 100};background:${catColor(c)}"></i>`).join('')}</div>` : ''}
      ${cats.length ? `<div class="legend">${cats.map(([c, x]) => `<div><span>${dot(c)}${esc(c)}</span><b>${esc(money(x.monthly))}</b></div>`).join('')}</div>` : ''}

      <h2>Recurring bills<small>${count(sorted.length, 'bill')}</small></h2>
      <table><thead><tr><th>Name</th><th>Category</th><th>Repeats</th><th>Paid from</th><th>Payment</th><th>Next deduction</th><th class="num">Amount</th><th class="num">Per month</th></tr></thead>
        <tbody>${billRows}</tbody><tfoot><tr><td colspan="7">Total per month (active)</td><td class="num">${esc(q + money(monthly))}</td></tr></tfoot></table>

      <h2>Deduction schedule<small>${count(items.length, 'deduction')}${items.length ? ` · ${esc(sumText(items))}` : ''}</small></h2>
      ${items.length ? `<div class="months">${monthBlocks}</div>` : '<p class="empty">Nothing scheduled in this period.</p>'}
      ${yearSection()}
      <footer>RECUR · recurring expense tracker${list.some(e => e.varies) ? ' · ~ means an estimate (the amount varies)' : ''}</footer>
    </body></html>`;
  }
  // The app's bundled fonts, with absolute URLs so they load inside the print frame too
  function fontFaces() {
    const url = file => new URL(`fonts/${file}`, document.baseURI).href;
    const face = (fam, w, file) => `@font-face { font-family: "${fam}"; font-weight: ${w}; src: url("${url(file)}") format("woff2"); }`;
    return [face('Open Sans', '300 800', 'OpenSans-latin.woff2'), face('Open Sans', '300 800', 'OpenSans-latin-ext.woff2')].join('\n');
  }

  function printReport(list, months) {
    $('#printFrame')?.remove();
    const f = document.createElement('iframe');
    f.id = 'printFrame';
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    f.srcdoc = reportHTML(list, months);
    f.onload = () => {
      const old = document.title;
      document.title = `RECUR report ${toISO(today())}`; // default PDF file name
      const done = () => { document.title = old; };
      f.contentWindow.addEventListener('afterprint', done);
      f.contentWindow.focus();
      // wait for the bundled fonts, or the first print can fall back to system fonts
      f.contentDocument.fonts.ready.then(() => f.contentWindow.print());
      setTimeout(done, 1500);
    };
    document.body.appendChild(f);
  }

  return {
    xlsx(list, months) { downloadFile(buildXlsx(list, months), `recur-bills-${toISO(today())}.xlsx`); },
    pdf: printReport,
    reportHTML,
    countSchedule: (list, months) => { const { a, b } = period(months); return schedule(list, a, b).length; },
  };
})();
