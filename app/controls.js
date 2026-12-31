'use strict';
/* Custom form controls: dropdown (wraps a hidden <select>),
   date picker (wraps a hidden <input data-datepicker>) and a suggestion
   combobox (<input data-combo="datalistId">). The hidden native element keeps
   the value and still fires 'change', so the rest of the app reads it as usual.
   Uses esc and the date helpers (toISO, fromISO, today, addDays, fmtLong) from app.js. */
const Controls = (() => {
  const svg = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const CHEV = svg('<path d="m6 9 6 6 6-6"/>');
  const CAL = svg('<rect x="3" y="4" width="18" height="18"/><path d="M16 2v4M8 2v4M3 10h18"/>');
  const TICK = svg('<path d="M20 6 9 17l-5-5"/>');
  const LEFT = svg('<path d="m15 18-6-6 6-6"/>');
  const RIGHT = svg('<path d="m9 18 6-6-6-6"/>');

  // ---------------------------------------------------------- shared popup
  let open = null; // { pop, anchor, onKey }

  function close() {
    if (!open) return;
    open.pop.remove();
    open.anchor.classList.remove('open');
    open.anchor.setAttribute('aria-expanded', 'false');
    open = null;
  }
  function place() {
    if (!open) return;
    const { pop, anchor } = open, r = anchor.getBoundingClientRect();
    pop.style.minWidth = `${r.width}px`;
    const h = pop.offsetHeight, w = pop.offsetWidth;
    let top = r.bottom + 6;
    if (top + h > innerHeight - 8 && r.top - h - 6 > 8) top = r.top - h - 6;
    pop.style.top = `${Math.max(8, top)}px`;
    // no room to the right: line up with the right edge of the button instead
    const left = r.left + w > innerWidth - 8 ? r.right - w : r.left;
    pop.style.left = `${Math.max(8, Math.min(left, innerWidth - w - 8))}px`;
  }
  function show(anchor, cls, onKey) {
    close();
    const pop = document.createElement('div');
    pop.className = `pop-menu ${cls}`;
    // inside a modal <dialog> the popup must live in the dialog, or it sits under it
    (anchor.closest('dialog') || document.body).appendChild(pop);
    anchor.classList.add('open');
    anchor.setAttribute('aria-expanded', 'true');
    open = { pop, anchor, onKey };
    return pop;
  }

  document.addEventListener('mousedown', e => {
    if (open && !open.pop.contains(e.target) && !open.anchor.contains(e.target)) close();
  }, true);
  document.addEventListener('scroll', e => { if (open && !open.pop.contains(e.target)) close(); }, true);
  addEventListener('resize', close);
  document.addEventListener('keydown', e => {
    if (!open) return;
    if (e.key === 'Escape') { // close the popup only, not the dialog behind it
      e.preventDefault(); e.stopPropagation();
      const a = open.anchor; close(); a.focus();
      return;
    }
    if (e.key === 'Tab') return close();
    open.onKey?.(e);
    // a key the popup used (e.g. Enter to pick) must not also reach the trigger
    // button's own handler, which would reopen the popup straight away
    if (e.defaultPrevented) e.stopPropagation();
  }, true);

  // ---------------------------------------------------------- dropdown
  // data-prefix: a label that stays on the field but not in the list, e.g. "Sort: "
  function selLabel(sel) { return (sel.dataset.prefix || '') + (sel.options[sel.selectedIndex]?.text ?? ''); }

  function enhanceSelect(sel) {
    if (sel._dd) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `dd${sel.classList.contains('select') ? ' compact' : ''}`;
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    if (sel.id) {
      btn.id = `${sel.id}-dd`;
      document.querySelectorAll(`label[for="${sel.id}"]`).forEach(l => { l.htmlFor = btn.id; });
    }
    btn.innerHTML = `<span class="dd-val"></span>${CHEV}`;
    sel.hidden = true; sel.tabIndex = -1;
    sel.after(btn);
    sel._dd = btn;
    syncSelect(sel);

    let active = 0;
    const choose = i => {
      if (sel.options[i]?.disabled) return;
      close(); btn.focus();
      if (i === sel.selectedIndex) return;
      sel.selectedIndex = i; syncSelect(sel);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const paint = pop => {
      pop.querySelectorAll('.dd-opt').forEach((o, i) => o.classList.toggle('active', i === active));
      pop.querySelector('.dd-opt.active')?.scrollIntoView({ block: 'nearest' });
    };
    const openMenu = () => {
      active = Math.max(0, sel.selectedIndex);
      const pop = show(btn, 'dd-menu', e => {
        const n = sel.options.length;
        if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % n; paint(pop); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + n) % n; paint(pop); }
        else if (e.key === 'Home') { e.preventDefault(); active = 0; paint(pop); }
        else if (e.key === 'End') { e.preventDefault(); active = n - 1; paint(pop); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
        else if (e.key.length === 1) { // type-ahead
          const k = e.key.toLowerCase(), opts = [...sel.options];
          const i = opts.findIndex((o, j) => j > active && o.text.toLowerCase().startsWith(k));
          const j = i >= 0 ? i : opts.findIndex(o => o.text.toLowerCase().startsWith(k));
          if (j >= 0) { active = j; paint(pop); }
        }
      });
      pop.setAttribute('role', 'listbox');
      pop.innerHTML = [...sel.options].map((o, i) =>
        `${o.parentElement.tagName === 'OPTGROUP' && !o.previousElementSibling ? `<div class="dd-group" role="presentation">${esc(o.parentElement.label)}</div>` : ''}<div class="dd-opt${i === sel.selectedIndex ? ' selected' : ''}${o.disabled ? ' disabled' : ''}" role="option" data-i="${i}"${o.disabled ? ' aria-disabled="true"' : ''}${o.value === '__new__' ? ' data-new' : ''}>${TICK}<span>${esc(o.text)}</span></div>`).join('');
      pop.addEventListener('mousedown', e => e.preventDefault());
      pop.addEventListener('click', e => { const o = e.target.closest('.dd-opt'); if (o) choose(+o.dataset.i); });
      pop.addEventListener('mousemove', e => { const o = e.target.closest('.dd-opt'); if (o && +o.dataset.i !== active) { active = +o.dataset.i; paint(pop); } });
      place(); paint(pop);
    };
    btn.addEventListener('click', () => (open?.anchor === btn ? close() : openMenu()));
    btn.addEventListener('keydown', e => {
      if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openMenu(); }
    });
  }
  function syncSelect(sel) { if (sel._dd) sel._dd.querySelector('.dd-val').textContent = selLabel(sel); }

  // ---------------------------------------------------------- date picker
  function enhanceDate(input) {
    if (input._dd) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dd date';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    if (input.id) {
      btn.id = `${input.id}-dd`;
      document.querySelectorAll(`label[for="${input.id}"]`).forEach(l => { l.htmlFor = btn.id; });
    }
    btn.innerHTML = `${CAL}<span class="dd-val"></span>${CHEV}`;
    input.after(btn);
    input._dd = btn;
    syncDate(input);

    let view, focus; // first-of-month shown, keyboard-focused day
    const set = iso => {
      close(); btn.focus();
      if (iso === input.value) return;
      input.value = iso; syncDate(input);
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const draw = pop => {
      const m = view.getMonth();
      const start = addDays(view, -((view.getDay() + 6) % 7)); // Monday-first, always 6 rows
      const sel = input.value, t = toISO(today()), f = toISO(focus);
      let days = '';
      for (let i = 0; i < 42; i++) {
        const d = addDays(start, i), iso = toISO(d);
        const cls = ['dp-day', d.getMonth() !== m && 'out', iso === t && 'today', iso === sel && 'selected', iso === f && 'focus'].filter(Boolean).join(' ');
        days += `<button type="button" tabindex="-1" class="${cls}" data-iso="${iso}">${d.getDate()}</button>`;
      }
      const dows = [...Array(7)].map((_, i) => `<span>${addDays(start, i).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>`).join('');
      pop.innerHTML = `
        <div class="dp-head">
          <button type="button" tabindex="-1" class="dp-nav" data-nav="-1" title="Previous month">${LEFT}</button>
          <div class="dp-title">${view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>
          <button type="button" tabindex="-1" class="dp-nav" data-nav="1" title="Next month">${RIGHT}</button>
        </div>
        <div class="dp-dow">${dows}</div>
        <div class="dp-grid">${days}</div>
        <div class="dp-foot">
          <button type="button" tabindex="-1" class="btn sm" data-today>Today</button>
          ${input.dataset.clearable !== undefined ? '<button type="button" tabindex="-1" class="btn sm" data-clear>Clear</button>' : ''}
        </div>`;
    };
    const moveFocus = (pop, d) => {
      focus = d;
      if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) view = new Date(d.getFullYear(), d.getMonth(), 1);
      draw(pop);
    };
    const openPicker = () => {
      focus = input.value ? fromISO(input.value) : today();
      view = new Date(focus.getFullYear(), focus.getMonth(), 1);
      const pop = show(btn, 'dp', e => {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (step) { e.preventDefault(); moveFocus(pop, addDays(focus, step)); }
        else if (e.key === 'PageUp' || e.key === 'PageDown') {
          e.preventDefault();
          const k = e.key === 'PageUp' ? -1 : 1, day = focus.getDate();
          const nm = new Date(focus.getFullYear(), focus.getMonth() + k, 1);
          moveFocus(pop, new Date(nm.getFullYear(), nm.getMonth(), Math.min(day, new Date(nm.getFullYear(), nm.getMonth() + 1, 0).getDate())));
        }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(toISO(focus)); }
      });
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', 'Choose date');
      pop.addEventListener('mousedown', e => e.preventDefault());
      pop.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.iso) set(b.dataset.iso);
        else if (b.dataset.nav) { view = new Date(view.getFullYear(), view.getMonth() + +b.dataset.nav, 1); draw(pop); }
        else if (b.hasAttribute('data-today')) set(toISO(today()));
        else if (b.hasAttribute('data-clear')) set('');
      });
      draw(pop); place();
    };
    btn.addEventListener('click', () => (open?.anchor === btn ? close() : openPicker()));
    btn.addEventListener('keydown', e => {
      if (!open && ['ArrowDown', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openPicker(); }
    });
  }
  function syncDate(input) {
    if (!input._dd) return;
    const v = input._dd.querySelector('.dd-val');
    v.textContent = input.value ? fmtLong(fromISO(input.value)) : (input.dataset.placeholder || 'Pick a date');
    input._dd.classList.toggle('empty', !input.value);
  }

  // ---------------------------------------------------------- combobox (free text + suggestions)
  function enhanceCombo(input) {
    if (input._combo) return;
    input._combo = true;
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-autocomplete', 'list');
    const wrap = document.createElement('div');
    wrap.className = 'combo';
    input.before(wrap); wrap.appendChild(input);
    const tog = document.createElement('button');
    tog.type = 'button'; tog.tabIndex = -1; tog.className = 'combo-tog'; tog.title = 'Show options';
    tog.innerHTML = CHEV;
    wrap.appendChild(tog);

    let active = -1, items = [];
    const source = () => [...(document.getElementById(input.dataset.combo)?.options || [])].map(o => o.value);
    const pick = v => { input.value = v; close(); input.focus(); input.dispatchEvent(new Event('change', { bubbles: true })); };
    const paint = pop => {
      pop.querySelectorAll('.dd-opt').forEach((o, i) => o.classList.toggle('active', i === active));
      pop.querySelector('.dd-opt.active')?.scrollIntoView({ block: 'nearest' });
    };
    const openList = (all = false) => {
      const q = input.value.trim().toLowerCase();
      items = source().filter(v => all || !q || v.toLowerCase().includes(q));
      if (!items.length) return close();
      active = -1;
      let pop = open?.anchor === wrap ? open.pop : null;
      if (!pop) {
        pop = show(wrap, 'dd-menu', e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % items.length; paint(open.pop); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + items.length) % items.length; paint(open.pop); }
          else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active]); }
        });
        pop.setAttribute('role', 'listbox');
        pop.addEventListener('mousedown', e => e.preventDefault());
        pop.addEventListener('click', e => { const o = e.target.closest('.dd-opt'); if (o) pick(items[+o.dataset.i]); });
      }
      const cur = input.value.trim().toLowerCase();
      pop.innerHTML = items.map((v, i) => `<div class="dd-opt${v.toLowerCase() === cur ? ' selected' : ''}" role="option" data-i="${i}">${TICK}<span>${esc(v)}</span></div>`).join('');
      place();
    };
    input.addEventListener('focus', () => openList(true));
    input.addEventListener('click', () => { if (!open) openList(true); });
    input.addEventListener('input', () => openList());
    input.addEventListener('keydown', e => { if (!open && e.key === 'ArrowDown') { e.preventDefault(); openList(true); } });
    tog.addEventListener('mousedown', e => e.preventDefault());
    tog.addEventListener('click', () => { if (open?.anchor === wrap) close(); else { input.focus(); openList(true); } });
  }

  // ---------------------------------------------------------- month / year picker
  // Opens under `anchor`; calls onPick(firstOfMonthDate). Clicking the anchor again closes it.
  function monthPicker(anchor, current, onPick) {
    if (open?.anchor === anchor) return close();
    let year = current.getFullYear();
    let focus = current.getMonth();
    const now = today();
    const pick = (y, m) => { close(); anchor.focus(); onPick(new Date(y, m, 1)); };
    const draw = pop => {
      let months = '';
      for (let m = 0; m < 12; m++) {
        const cls = ['mp-month',
          year === current.getFullYear() && m === current.getMonth() && 'selected',
          year === now.getFullYear() && m === now.getMonth() && 'now',
          m === focus && 'focus'].filter(Boolean).join(' ');
        months += `<button type="button" tabindex="-1" class="${cls}" data-m="${m}">${new Date(2000, m, 1).toLocaleDateString(undefined, { month: 'short' })}</button>`;
      }
      pop.innerHTML = `
        <div class="dp-head">
          <button type="button" tabindex="-1" class="dp-nav" data-y="-1" title="Previous year">${LEFT}</button>
          <div class="mp-year">${year}</div>
          <button type="button" tabindex="-1" class="dp-nav" data-y="1" title="Next year">${RIGHT}</button>
        </div>
        <div class="mp-grid">${months}</div>`;
    };
    const pop = show(anchor, 'mp', e => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
      if (step) {
        e.preventDefault();
        focus += step;
        if (focus < 0) { focus += 12; year--; } else if (focus > 11) { focus -= 12; year++; }
        draw(pop);
      }
      else if (e.key === 'PageUp') { e.preventDefault(); year--; draw(pop); }
      else if (e.key === 'PageDown') { e.preventDefault(); year++; draw(pop); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(year, focus); }
    });
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Choose month and year');
    pop.addEventListener('mousedown', e => e.preventDefault());
    pop.addEventListener('click', e => {
      e.stopPropagation(); // keep the app's global click handler out of it
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.y) { year += +b.dataset.y; draw(pop); }
      else if (b.dataset.m) pick(year, +b.dataset.m);
    });
    draw(pop); place();
  }

  // ---------------------------------------------------------- action menu
  // items: [{ label, icon (svg string), run, disabled, danger (red when hovered) }]. Clicking the anchor again closes it.
  function menu(anchor, items) {
    if (open?.anchor === anchor) return close();
    let active = items.findIndex(i => !i.disabled);
    const run = i => { const it = items[i]; if (!it || it.disabled) return; close(); it.run(); };
    const paint = () => pop.querySelectorAll('.dd-opt').forEach((o, i) => o.classList.toggle('active', i === active));
    const step = dir => {
      for (let k = 1; k <= items.length; k++) {
        const j = (active + dir * k + items.length) % items.length;
        if (!items[j].disabled) { active = j; return paint(); }
      }
    };
    const pop = show(anchor, 'dd-menu menu', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(active); }
    });
    pop.setAttribute('role', 'menu');
    pop.innerHTML = items.map((it, i) =>
      `<div class="dd-opt menu-opt${it.disabled ? ' disabled' : ''}${it.danger ? ' danger' : ''}" role="menuitem" data-i="${i}"${it.disabled ? ' aria-disabled="true"' : ''}>${it.icon || ''}<span>${esc(it.label)}</span></div>`).join('');
    pop.addEventListener('mousedown', e => e.preventDefault());
    pop.addEventListener('click', e => { e.stopPropagation(); const o = e.target.closest('.dd-opt'); if (o) run(+o.dataset.i); });
    pop.addEventListener('mousemove', e => { const o = e.target.closest('.dd-opt'); if (o && !items[+o.dataset.i].disabled) { active = +o.dataset.i; paint(); } });
    place(); paint();
  }

  // ---------------------------------------------------------- type-ahead suggestions
  // Shows matches under a text input while typing. find(query) → [{ label, meta, tag }];
  // pick(item) runs on click / Enter. Arrow keys move, Escape closes. Opens only once
  // something is typed, so an empty field stays quiet.
  function suggest(input, { find, pick, title = '' }) {
    if (input._suggest) return;
    input._suggest = true;
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-autocomplete', 'list');
    let active = -1, items = [];
    const paint = () => open?.pop.querySelectorAll('.dd-opt').forEach((o, i) => o.classList.toggle('active', i === active));
    const choose = i => { const it = items[i]; if (!it) return; close(); pick(it); input.focus(); };
    const refresh = () => {
      const q = input.value.trim();
      items = q ? find(q) : [];
      if (!items.length) { if (open?.anchor === input) close(); return; }
      active = -1;
      let pop = open?.anchor === input ? open.pop : null;
      if (!pop) {
        pop = show(input, 'dd-menu suggest', e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % items.length; paint(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + items.length) % items.length; paint(); }
          else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(active); }
        });
        pop.setAttribute('role', 'listbox');
        pop.addEventListener('mousedown', e => e.preventDefault());
        pop.addEventListener('click', e => { e.stopPropagation(); const o = e.target.closest('.dd-opt'); if (o) choose(+o.dataset.i); });
        pop.addEventListener('mousemove', e => { const o = e.target.closest('.dd-opt'); if (o) { active = +o.dataset.i; paint(); } });
      }
      pop.innerHTML = (title ? `<div class="sg-title">${esc(title)}</div>` : '') + items.map((it, i) =>
        `<div class="dd-opt sg-opt" role="option" data-i="${i}"><span class="sg-main"><span class="sg-label">${esc(it.label)}</span>${it.tag ? `<span class="sg-tag">${esc(it.tag)}</span>` : ''}</span>${it.meta ? `<span class="sg-meta">${esc(it.meta)}</span>` : ''}</div>`).join('');
      place();
    };
    input.addEventListener('input', refresh);
    input.addEventListener('blur', () => { if (open?.anchor === input) close(); });
  }

  // ---------------------------------------------------------- public
  function enhance(root = document) {
    root.querySelectorAll('select').forEach(enhanceSelect);
    root.querySelectorAll('input[data-datepicker]').forEach(enhanceDate);
    root.querySelectorAll('input[data-combo]').forEach(enhanceCombo);
  }
  function refresh(root = document) {
    root.querySelectorAll('select').forEach(syncSelect);
    root.querySelectorAll('input[data-datepicker]').forEach(syncDate);
  }
  return { enhance, refresh, close, monthPicker, menu, suggest, isOpen: () => !!open };
})();
