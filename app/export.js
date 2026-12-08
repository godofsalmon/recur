'use strict';
/* Export to Excel (.xlsx, written by hand — no libraries needed) and a printable
   PDF report (opens the print window; choose "Save as PDF").
   Uses the state, date and money helpers from app.js. */
const Exporter = (() => {
  const round2 = n => Math.round(n * 100) / 100;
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
  function download(blob, filename) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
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
    const side = n => `<${n} style="thin"><color rgb="FF1D1D1B"/></${n}>`;
    const xf = (num, fontId, fillId, border, extra = '') =>
      `<xf numFmtId="${num}" fontId="${fontId}" fillId="${fillId}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${extra}`;
    return `${HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + `<numFmts count="2"><numFmt numFmtId="164" formatCode="${xe(moneyFormat())}"/><numFmt numFmtId="165" formatCode="ddd, mmm d, yyyy"/></numFmts>`
      + `<fonts count="5">${font()}${font('<b/><color rgb="FFF8F5EF"/>')}${font('<b/>')}<font><b/><sz val="16"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF5C574E"/><name val="Calibri"/></font></fonts>`
      + `<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${solid('FF1D1D1B')}${solid('FFEAC119')}</fills>`
      + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${side('left')}${side('right')}${side('top')}${side('bottom')}<diagonal/></border></borders>`
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
      + `<cellXfs count="10">`
      + `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`
      + `${xf(0, 1, 2, 1)}/>`                                                 // 1 header
      + `${xf(164, 0, 0, 0)}/>`                                               // 2 money
      + `${xf(165, 0, 0, 0, ' applyAlignment="1"')}><alignment horizontal="left"/></xf>` // 3 date
      + `${xf(0, 2, 3, 1)}/>`                                                 // 4 total label
      + `${xf(164, 2, 3, 1)}/>`                                               // 5 total money
      + `${xf(0, 3, 0, 0)}/>`                                                 // 6 title
      + `${xf(0, 4, 0, 0)}/>`                                                 // 7 subtitle
      + `${xf(1, 0, 0, 0)}/>`                                                 // 8 integer
      + `${xf(0, 2, 0, 0)}/>`                                                 // 9 section heading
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
      [{ v: 'RECUR — Recurring expenses', s: S.title }],
      [{ v: `Exported ${stamp} · ${sorted.length} expense${sorted.length === 1 ? '' : 's'} · ${state.settings.currency}`, s: S.sub }],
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
    r1.push([{ v: 'TOTAL', s: S.tot }, ...T(5), { v: mTot, f: `SUM(G${f1}:G${l1})`, s: S.totMoney }, { v: round2(sorted.reduce((s, e) => s + round2(monthlyEq(e) * 12), 0)), f: `SUM(H${f1}:H${l1})`, s: S.totMoney }]);

    // Sheet 2 — schedule
    const items = schedule(list, a, b);
    const r2 = [
      [{ v: `Deduction schedule — next ${months} month${months === 1 ? '' : 's'}`, s: S.title }],
      [{ v: `${fmtLong(a)} – ${fmtLong(b)} · ${items.length} deduction${items.length === 1 ? '' : 's'}`, s: S.sub }],
      [],
      ['Date', 'Name', 'Category', 'Amount', 'Running total', 'Paid from', 'Autopay', 'Repeats', 'Status', 'Amount is'].map(v => ({ v, s: S.head })),
    ];
    let run = 0;
    items.forEach(({ e, d }, i) => {
      const amt = round2(amtFor(e, d));
      run = round2(run + amt);
      r2.push([d, e.name, e.category, { v: amt, s: S.money }, { v: run, f: `SUM($D$5:D${5 + i})`, s: S.money }, e.account, e.autopay ? 'Yes' : 'No', FREQS[e.freq].label, isMarkedPaid(e, d) ? 'Paid' : 'Due', isEstimate(e, d) ? 'Estimate' : 'Actual']);
    });
    if (items.length) r2.push([{ v: 'TOTAL', s: S.tot }, ...T(2), { v: run, f: `SUM(D5:D${4 + items.length})`, s: S.totMoney }]);
    else r2.push(['Nothing scheduled in this period.']);

    // Sheet 3 — summary
    const months_ = byMonth(items, a, months), cats = byCategory(list.filter(e => e.active && !isEnded(e)));
    const r3 = [[{ v: 'Summary', s: S.title }], [{ v: `Exported ${stamp}`, s: S.sub }], [], [{ v: 'BY MONTH', s: S.section }],
      ['Month', 'Deductions', 'Total'].map(v => ({ v, s: S.head }))];
    const fm = r3.length + 1;
    months_.forEach(m => r3.push([m.label, m.count, { v: round2(m.total), s: S.money }]));
    const lm = r3.length;
    r3.push([{ v: 'TOTAL', s: S.tot }, { v: items.length, f: `SUM(B${fm}:B${lm})`, s: S.tot }, { v: round2(sumOf(items)), f: `SUM(C${fm}:C${lm})`, s: S.totMoney }]);
    r3.push([], [{ v: 'BY CATEGORY (active expenses)', s: S.section }], ['Category', 'Items', 'Per month', 'Per year'].map(v => ({ v, s: S.head })));
    const fc = r3.length + 1;
    cats.forEach(([c, x]) => r3.push([c, x.items, { v: round2(x.monthly), s: S.money }, { v: round2(x.monthly * 12), s: S.money }]));
    const lc = r3.length;
    if (cats.length) r3.push([{ v: 'TOTAL', s: S.tot }, { v: cats.reduce((s, [, x]) => s + x.items, 0), f: `SUM(B${fc}:B${lc})`, s: S.tot },
      { v: round2(cats.reduce((s, [, x]) => s + x.monthly, 0)), f: `SUM(C${fc}:C${lc})`, s: S.totMoney },
      { v: round2(cats.reduce((s, [, x]) => s + x.monthly * 12, 0)), f: `SUM(D${fc}:D${lc})`, s: S.totMoney }]);

    return workbookBlob([
      { name: 'Expenses', rows: r1, cols: [28, 18, 13, 16, 20, 11, 13, 13, 10, 20, 10, 20, 20, 40, 24], freeze: 4, filter: `A4:O${l1}` },
      { name: 'Schedule', rows: r2, cols: [20, 28, 18, 13, 15, 20, 10, 16, 10, 11], freeze: 4, filter: items.length ? `A4:J${4 + items.length}` : '' },
      { name: 'Summary', rows: r3, cols: [30, 12, 15, 15] },
    ]);
  }

  // ======================================================== PDF (print) report
  function reportHTML(list, months) {
    const t = today(), { a, b } = period(months);
    const sorted = [...list].sort(byNextDue);
    const active = list.filter(e => e.active && !isEnded(e));
    const monthly = active.reduce((s, e) => s + monthlyEq(e), 0);
    const items = schedule(list, a, b);
    const cats = byCategory(active), maxCat = cats[0]?.[1].monthly || 1;
    const tag = c => `<span class="tag" style="${tagStyle(c)}">${esc(c)}</span>`;

    let curMonth = '', sched = '';
    const subtotals = {};
    items.forEach(({ d, e }) => { const k = `${d.getFullYear()}-${d.getMonth()}`; subtotals[k] = (subtotals[k] || 0) + amtFor(e, d); });
    items.forEach(({ e, d }) => {
      const k = `${d.getFullYear()}-${d.getMonth()}`;
      if (k !== curMonth) {
        curMonth = k;
        sched += `<tr class="month"><td colspan="4">${esc(d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</td><td class="num">${esc(money(subtotals[k]))}</td></tr>`;
      }
      sched += `<tr><td class="mono">${esc(d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}</td><td><b>${esc(e.name)}</b>${isMarkedPaid(e, d) ? ' <span class="paid">PAID</span>' : ''}</td><td>${tag(e.category)}</td><td>${esc(e.account || '—')}${e.autopay ? ' <span class="auto">AUTO</span>' : ''}</td><td class="num">${esc(amtText(e, d))}</td></tr>`;
    });

    const expRows = sorted.map(e => {
      const d = nextDue(e);
      return `<tr class="${e.active && !isEnded(e) ? '' : 'off'}"><td><b>${esc(e.name)}</b>${e.notes ? `<div class="note">${esc(e.notes)}</div>` : ''}</td><td>${tag(e.category)}</td>
        <td>${esc(FREQS[e.freq].label)}${e.autopay ? ' <span class="auto">AUTO</span>' : ''}</td><td class="mono">${d ? esc(fmtLong(d)) : esc(statusOf(e))}</td>
        <td class="num">${esc(e.varies ? `~${money(estimateOf(e))}` : money(e.amount))}</td><td class="num">${esc(`${e.varies ? '~' : ''}${money(monthlyEq(e))}`)}</td></tr>`;
    }).join('');

    const stat = (k, v, y) => `<div class="stat${y ? ' y' : ''}"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>RECUR report ${toISO(t)}</title><style>
      @page { size: A4; margin: 13mm 12mm; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      ${fontFaces()}
      body { margin: 0; font-family: "Open Sans", "Segoe UI", Arial, sans-serif; color: #1D1D1B; font-size: 10.5px; }
      .mono, .num { font-family: "JetBrains Mono", Consolas, monospace; }
      header { display: flex; justify-content: space-between; align-items: center; background: #EAC119; border: 2.5px solid #1D1D1B; box-shadow: 4px 4px 0 #1D1D1B; padding: 12px 14px; margin: 0 4px 16px 0; }
      .brand { display: flex; align-items: center; gap: 10px; font-weight: 900; font-size: 20px; letter-spacing: .5px; }
      .logo { width: 30px; height: 32px; display: block; }
      h1 { margin: 2px 0 0; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; }
      .meta { text-align: right; font-family: "JetBrains Mono", Consolas, monospace; font-size: 10px; line-height: 1.5; }
      .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 6px; }
      .stat { border: 2px solid #1D1D1B; box-shadow: 3px 3px 0 #1D1D1B; padding: 8px 10px; }
      .stat.y { background: #EAC119; }
      .stat .k { font-size: 8.5px; font-weight: 900; letter-spacing: .8px; text-transform: uppercase; }
      .stat .v { font-family: "JetBrains Mono", Consolas, monospace; font-weight: 700; font-size: 16px; margin-top: 4px; }
      h2 { font-size: 12.5px; font-weight: 900; text-transform: uppercase; letter-spacing: .3px; border-bottom: 2.5px solid #1D1D1B; padding-bottom: 4px; margin: 20px 0 8px; break-after: avoid; }
      h2 small { font-family: "JetBrains Mono", Consolas, monospace; font-weight: 400; text-transform: none; font-size: 9.5px; color: #5C574E; margin-left: 6px; }
      table { width: 100%; border-collapse: collapse; border: 2px solid #1D1D1B; }
      th { background: #1D1D1B; color: #F8F5EF; text-align: left; font-size: 8.5px; letter-spacing: .8px; text-transform: uppercase; padding: 6px 8px; }
      td { padding: 5px 8px; border-bottom: 1px solid #1D1D1B; vertical-align: top; }
      tr { break-inside: avoid; }
      .num { text-align: right; white-space: nowrap; }
      th.num { font-family: inherit; }
      tfoot { display: table-row-group; } /* totals once at the end, not on every page */
      tfoot td { background: #EAC119; font-weight: 800; border-top: 2px solid #1D1D1B; }
      .tag { display: inline-block; border: 1.2px solid #1D1D1B; padding: 0 5px; font-size: 8.5px; font-weight: 800; text-transform: uppercase; white-space: nowrap; }
      .auto { display: inline-block; background: #1D1D1B; color: #F8F5EF; font-size: 7.5px; font-weight: 900; padding: 0 4px; margin-left: 3px; }
      .paid { display: inline-block; background: #245E55; color: #F8F5EF; border: 1.2px solid #1D1D1B; font-size: 7.5px; font-weight: 900; padding: 0 4px; margin-left: 4px; }
      .note { font-family: "JetBrains Mono", Consolas, monospace; font-size: 9px; color: #5C574E; margin-top: 1px; }
      tr.off td { color: #6E695F; }
      tr.month td { background: #EAE4DA; font-weight: 900; text-transform: uppercase; letter-spacing: .4px; border-top: 2px solid #1D1D1B; }
      .bar { height: 10px; border: 1.5px solid #1D1D1B; background: #E3DCD0; width: 160px; }
      .bar span { display: block; height: 100%; border-right: 1.5px solid #1D1D1B; }
      .empty { font-family: "JetBrains Mono", Consolas, monospace; color: #5C574E; }
      footer { margin-top: 18px; font-family: "JetBrains Mono", Consolas, monospace; font-size: 9px; color: #5C574E; text-align: center; }
    </style></head><body>
      <header><div><div class="brand"><img class="logo" src="${new URL('tock-head.svg', document.baseURI).href}" alt="">RECUR</div><h1>Recurring expenses report</h1></div>
        <div class="meta">Generated ${esc(fmtLong(t))}<br>Schedule: ${esc(fmtLong(a))} – ${esc(fmtLong(b))}<br>Currency: ${esc(state.settings.currency)}</div></header>
      <div class="stats">${stat('Monthly cost', money(monthly), true)}${stat('Yearly cost', money(monthly * 12))}${stat('Active expenses', String(active.length))}${stat(`Due next ${months} mo`, money(sumOf(items)))}</div>

      <h2>Recurring expenses <small>${sorted.length} item${sorted.length === 1 ? '' : 's'}</small></h2>
      <table><thead><tr><th>Name</th><th>Category</th><th>Repeats</th><th>Next deduction</th><th class="num">Amount</th><th class="num">Per month</th></tr></thead>
        <tbody>${expRows}</tbody><tfoot><tr><td colspan="5">Total per month (active)</td><td class="num">${esc(money(monthly))}</td></tr></tfoot></table>

      <h2>By category <small>monthly equivalent</small></h2>
      ${cats.length ? `<table><thead><tr><th>Category</th><th class="num">Items</th><th></th><th class="num">Per month</th><th class="num">Per year</th></tr></thead><tbody>
        ${cats.map(([c, x]) => `<tr><td>${tag(c)}</td><td class="num">${x.items}</td><td><div class="bar"><span style="width:${Math.max(3, (x.monthly / maxCat) * 100)}%;background:${catColor(c)}"></span></div></td><td class="num">${esc(money(x.monthly))}</td><td class="num">${esc(money(x.monthly * 12))}</td></tr>`).join('')}
        </tbody></table>` : '<p class="empty">No active expenses.</p>'}

      <h2>Deduction schedule <small>next ${months} month${months === 1 ? '' : 's'} · ${items.length} deduction${items.length === 1 ? '' : 's'}</small></h2>
      ${items.length ? `<table><thead><tr><th>Date</th><th>Name</th><th>Category</th><th>Paid from</th><th class="num">Amount</th></tr></thead>
        <tbody>${sched}</tbody><tfoot><tr><td colspan="4">Total</td><td class="num">${esc(money(sumOf(items)))}</td></tr></tfoot></table>` : '<p class="empty">Nothing scheduled in this period.</p>'}
      <footer>RECUR · recurring expense tracker${list.some(e => e.varies) ? ' · ~ means an estimate (the amount varies)' : ''}</footer>
    </body></html>`;
  }

  // The app's bundled fonts, with absolute URLs so they load inside the print frame too
  function fontFaces() {
    const url = file => new URL(`fonts/${file}`, document.baseURI).href;
    const face = (fam, w, file) => `@font-face { font-family: "${fam}"; font-weight: ${w}; src: url("${url(file)}") format("woff2"); }`;
    return [face('Open Sans', '300 800', 'OpenSans-latin.woff2'), face('Open Sans', '300 800', 'OpenSans-latin-ext.woff2'),
      face('JetBrains Mono', '100 800', 'JetBrainsMono-latin.woff2'), face('JetBrains Mono', '100 800', 'JetBrainsMono-latin-ext.woff2')].join('\n');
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
    xlsx(list, months) { download(buildXlsx(list, months), `recur-expenses-${toISO(today())}.xlsx`); },
    pdf: printReport,
    reportHTML,
    countSchedule: (list, months) => { const { a, b } = period(months); return schedule(list, a, b).length; },
  };
})();
