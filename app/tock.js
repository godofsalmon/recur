// Tock, the mascot: a wide-eyed alarm clock in a torn white receipt shirt.
// He is redrawn from numbers for every frame, so there is one drawing of him for the whole app:
//   Tock.play(svg, 'sit')     sitting on the Next up card (hover it and he waves)
//   Tock.play(svg, 'write')   writing with a big pencil, on empty pages
//   Tock.play(svg, 'peek')    peeking over the top edge of a modal
// Rules for new poses: arms are always ARM long and legs LEG + FOOT long (bend or turn them, never
// stretch them), and the hem of the shirt follows the legs. app/tock-head.svg and icon.png are his head.
const Tock = (() => {
  'use strict';
  const INK = '#1A1A1A', RED = '#C8434A', YELLOW = '#FFC93C', GREEN = '#0F9150', SHADE = '#0B7A41', WHITE = '#fff', PINK = '#FF9FD2';
  const ARM = 68, SLEEVE = 30, LEG = 60, THIGH = 24, FOOT = 12, GROUND = 358, FAR = 25, NEAR = 25, RAD = Math.PI / 180;
  let clips = 0;

  /* ---------- drawing ---------- */
  const at = (x, y, turn, body) => `<g transform="translate(${x} ${y}) rotate(${turn})">${body}</g>`;
  const line = (d, w, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const limb = (d, w) => line(d, w + 16) + line(d, w, GREEN);   // an ink stroke with green on top
  const oval = (x, y, rx, ry, fill, edge = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${edge ? ` stroke="${INK}" stroke-width="${edge}"` : ''}/>`;
  const shape = (d, fill, w = 8) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : a + (b - a) * k;
  // the hand-drawn wobble in his outline (needs the filter that play() adds to the page)
  const rough = body => `<g filter="url(#tockRough)">${body}</g>`;

  /* ---------- head: turn -1 (left) to 1 (right), eyes 1 open to 0 shut, mouth 0 smile to 1 wide open ---------- */
  function head({ turn = 0, eyes = 1, mouth = 0, look } = {}) {
    const id = 'tockDial' + clips++, away = Math.abs(turn);
    const [px, py] = look || [6 * (1 - away) + turn * 9, 3];
    const bell = (x, r) => at(x, -68, r, shape('M-34 16Q-34 -28 0 -28Q34 -28 34 16Z', YELLOW));
    const eye = (x, y) => {
      const cx = turn * 13 + x * (1 - .1 * away), rx = 29 * (1 - .16 * Math.max(0, Math.sign(x) * turn));
      if (eyes < .72) return line(`M${cx - 20} ${y + 4}Q${cx} ${y + 20} ${cx + 20} ${y + 4}`, 7);
      const cy = y + 10 * (1 - eyes);
      return oval(cx, cy, rx, 32 * eyes, WHITE, 8) + oval(cx + px, cy + py * eyes, 10.5, 14.5 * eyes, INK);
    };
    const lips = mouth < .12 ? line('M-15 33Q0 48 17 32', 7)
      : `<g transform="translate(0 28) scale(${.8 + .2 * mouth} ${mouth}) translate(0 -28)">${shape('M-21 28H23Q22 57 1 57Q-20 57 -21 28Z', INK, 5)}<path d="M-10 49Q1 39 12 49Q8 55 1 55Q-6 55 -10 49Z" fill="#FF6B6B"/></g>`;
    return bell(-66 - turn * 6, -34) + bell(66 - turn * 6, 34)
      + shape('M-108 6C-110 -48 -62 -84 0 -84C62 -84 110 -48 108 6C106 56 60 80 0 80C-60 80 -106 56 -108 6Z', RED)
      + `<clipPath id="${id}"><path transform="translate(${turn * 6} 0)" d="M-86 6C-88 -36 -50 -62 0 -62C50 -62 88 -36 86 6C84 44 48 62 0 62C-48 62 -84 44 -86 6Z"/></clipPath>`
      + `<g clip-path="url(#${id})"><rect x="-130" y="-90" width="260" height="190" fill="${WHITE}"/>${line(`M${turn * 12 - 75} 6h9M${turn * 12 + 66} 6h9`, 7)}</g>`
      + eye(-31, -20) + eye(31, -22) + `<g transform="translate(${turn * 14} 0)">${lips}</g>`;
  }

  /* ---------- arms: [a, b] = direction at the shoulder (0 straight out, 90 down) and how far it bends ---------- */
  function armPoints(a, b, to = ARM) {
    const over = ARM - 24 * clamp((b - 20) / 42, 0, 1), pts = [[0, 0]];
    let x = 0, y = 0;
    for (let k = 0; k < to; k++) {
      const dir = (a + b * Math.min(1, (k + .5) / over)) * RAD;
      pts.push([x += Math.cos(dir), y += Math.sin(dir)]);
    }
    return pts;
  }
  const path = pts => 'M' + pts.map(p => p.map(v => v.toFixed(2)).join(' ')).join('L');
  const sleevePath = ([a, b], to) => path([[-12 * Math.cos(a * RAD), -12 * Math.sin(a * RAD)], ...armPoints(a, b, to)]);
  const shoulder = (side, body) => `<g transform="translate(${34 * side} 4) scale(${side} 1)" fill="none">${body}</g>`;
  // behind the shirt: the arm and the sleeve's outline. In front: the white sleeve, so no line parts it from the shirt
  const armBack = (side, arm) => shoulder(side, limb(path(armPoints(...arm)), 22) + `<path d="${sleevePath(arm, SLEEVE + 8)}" stroke="${INK}" stroke-width="38"/>`);
  const armFront = (side, arm) => shoulder(side, `<path d="${sleevePath(arm, SLEEVE)}" stroke="${WHITE}" stroke-width="22"/>`);
  const lift = ([a, b]) => Math.max(0, -Math.sin((a + b) * RAD)) * 6;   // a raised arm pulls the shirt up a little

  /* ---------- the shirt, with its torn hem between two corners ---------- */
  function shirt(from, to, sag, tear) {
    const pts = [];
    const ctrl = [0, 1].map(i => 2 * sag[i] - (from[i] + to[i]) / 2);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, p = [0, 1].map(i => (1 - t) ** 2 * from[i] + 2 * t * (1 - t) * ctrl[i] + t * t * to[i]);
      const d = [0, 1].map(i => (1 - t) * (ctrl[i] - from[i]) + t * (to[i] - ctrl[i])), len = Math.hypot(...d), up = k % 2 ? tear : 0;
      pts.push([p[0] + d[1] / len * up, p[1] - d[0] / len * up]);
    }
    return shape(path([[-32, -24], ...pts, [32, -24]]) + 'Z', WHITE, 7.5);
  }

  /* ---------- standing: l and r = how far each leg swings out ---------- */
  function stand({ L, R, l = 0, r = 0, x = 0, y, tilt = 0, hx = 0, hy = -92, ...face }) {
    const low = s => LEG * Math.cos(s * RAD) + Math.max(0, -FOOT * Math.sin(s * RAD));   // hip to the lowest part of the foot
    const leg = (side, s) => `<g transform="translate(${22 * side} 40) scale(${side} 1) rotate(${-s})">${limb(`M0 0V${LEG}h${FOOT}`, 24)}</g>`;
    const corner = (side, s, arm) => {
      const k = -s * .5 * RAD;
      return [side * (22 + 24 * Math.cos(k) - 20 * Math.sin(k)), 40 + 24 * Math.sin(k) + 20 * Math.cos(k) - lift(arm)];
    };
    const A = corner(-1, l, L), B = corner(1, r, R), apart = Math.max(0, l + r);
    return at(x, y ?? GROUND - 40 - Math.max(low(l), low(r)), 0,
      leg(-1, l) + leg(1, r) + armBack(-1, L) + armBack(1, R)
      + shirt(A, B, [(A[0] + B[0]) * .3, 61 - (lift(L) + lift(R)) / 2 + apart / 40], 11 + apart / 24)
      + armFront(-1, L) + armFront(1, R) + at(hx, hy, tilt, head(face)));
  }

  /* ---------- standing, turned a little to the left: s = how far both legs lean, held = drawn in front of his hand ---------- */
  function standTurned({ L, R, s = 0, x = 0, y, tilt = 0, hx = 0, hy = -92, held = '', ...face }) {
    const dx = -Math.sin(s * RAD) * LEG, dy = Math.cos(s * RAD) * LEG;
    const leg = (hx, hy, c) => { const d = path([[hx, hy], [hx + dx, hy + dy], [hx + dx - FOOT, hy + dy]]); return line(d, 40) + line(d, 24, c); };
    const near = body => `<g transform="translate(${NEAR} 4)" fill="none">${body}</g>`, arm = armPoints(...R);
    const sleeve = sleevePath(R, SLEEVE), cuff = path(arm.slice(SLEEVE - 1, SLEEVE + 9)), hand = path(arm.slice(SLEEVE + 4));
    return at(x, y, 0,
      leg(-15, 33, SHADE) + `<g transform="translate(${34 - FAR} 0)">${armBack(-1, L)}</g>` + leg(19, 40, GREEN)
      + near(`<path d="${sleevePath(R, SLEEVE + 8)}" stroke="${INK}" stroke-width="38"/>`)
      + shirt([-36 + dx * .3, 53], [43 + dx * .3, 58], [6 + dx * .4, 65], 11)
      + `<g transform="translate(${34 - FAR} 0)">${armFront(-1, L)}</g>` + held
      + near(limb(hand, 22) + `<path d="${cuff}" stroke="${INK}" stroke-width="38"/><path d="${sleeve}" stroke="${WHITE}" stroke-width="22"/>`)
      + at(hx, hy, tilt, head(face)));
  }

  /* ---------- sitting on an edge, turned a little to the left: a and b = how far each shin swings ---------- */
  function sit({ L, R, a = 0, b = 0, y = 256, tilt = 0, hx = 0, ...face }) {
    const go = (p, dir, n) => [p[0] + Math.cos(dir * RAD) * n, p[1] + Math.sin(dir * RAD) * n];
    const leg = (hip, thigh, shin) => {   // thigh + shin = LEG, so they're as long as when he stands
      const knee = go(hip, thigh, THIGH), heel = go(knee, shin, LEG - THIGH);
      return limb(path([hip, knee, heel, go(heel, shin + 90, FOOT)]), 24);
    };
    const id = 'tockKnee' + clips++;   // the left sleeve stops where the knee starts
    return at(0, y, 0, armBack(-1, L) + armBack(1, R) + leg([19, 42], 152, 90 + b) + leg([-31, 38], 174, 90 + a)
      + shirt([-36, 31 - lift(L)], [43, 50], [3.5, 45.5 - lift(L) / 2], 11)
      + `<clipPath id="${id}"><rect x="-140" y="-80" width="280" height="99"/></clipPath><g clip-path="url(#${id})">${armFront(-1, L)}</g>`
      + armFront(1, R) + at(hx, -92, tilt, head(face)));
  }

  /* ---------- timing ---------- */
  // keys(t, [time, value], …): the value at time t, eased between the keys
  function keys(t, ...list) {
    if (t <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) if (t < list[i][0]) {
      const [t0, v0] = list[i - 1], [t1, v1] = list[i], q = (t - t0) / (t1 - t0);
      return mix(v0, v1, q * q * (3 - 2 * q));
    }
    return list[list.length - 1][1];
  }
  const blink = (t, ...times) => Math.min(...times.map(b => keys(t, [b, 1], [b + .08, 0], [b + .13, 0], [b + .24, 1])));
  const wave = (t, period) => Math.sin(t / period * 2 * Math.PI);
  const DOWN = [12, 62];
  const LINE = -100;   // where each line he writes begins
  const waving = t => { const w = wave(t, .55); return [10 + w * 8, -54 + w * 16]; };

  /* ---------- what he does; each gets the seconds since it started ---------- */
  const acts = {
    // a 9s loop: waves, looks to the side, swings his feet. hover (0 to 1) keeps him waving
    sit(time, hover = 0) {
      const t = time % 9, on = Math.max(hover, keys(t, [.5, 0], [.95, 1], [3.1, 1], [3.6, 0]));
      const turn = (1 - hover) * keys(t, [4.1, 0], [4.6, -1], [6, -1], [6.6, 0]);
      return rough(sit({
        L: mix([64, 18], waving(time), on), R: [48, 8], a: 4 + wave(time, 1.8) * 9, b: 2 + wave(time + .75, 1.8) * 9,
        turn, mouth: Math.max(hover, keys(t, [.6, 0], [.85, 1], [3, 1], [3.3, 0])), eyes: blink(t, .2, 3.75, 7.4),
        tilt: 6 * on + turn * 3 + wave(t, 3), hx: on * 4
      }));
    },

    // a 9.6s loop of four lines: he writes one, lifts the pencil back, and looks up at you after the third
    write(time) {
      const t = time % 9.6, n = t % 2.4, up = keys(t, [7.1, 0], [7.5, 1], [8.7, 1], [9.1, 0]);
      const go = up > 0 ? 0 : keys(n, [.1, 0], [1.7, 1], [1.95, 1], [2.35, 0]), writing = up === 0 && n > .1 && n < 1.7;
      const squiggle = x => Math.sin(x * .5) * 5;
      // his hand holds the pencil at a fixed height, so work out the arm that reaches it
      const bend = -12 - 84 * go, half = bend / 2 * RAD, chord = ARM * Math.sin(half) / half;
      const raise = keys(n, [1.7, 0], [1.95, 10], [2.35, 0]) * (up ? 0 : 1) + up * 12;
      const lean = (2 * go - 1) * 9, legs = Math.asin(lean / LEG) / RAD, hipY = GROUND - 40 - LEG * Math.cos(legs * RAD);
      const reach = Math.asin((34 - 4 - raise) / chord), L = [reach / RAD - bend / 2, bend];
      const hand = [lean - FAR - chord * Math.cos(reach), hipY + 34 - raise];
      const tip = [hand[0] - 4 + go * 14, 384 - raise + (writing ? squiggle(hand[0]) : 0)];
      const angle = Math.atan2(tip[0] - hand[0] - 14, tip[1] - hand[1]) / RAD;
      const ink = [];
      if (!up) for (let x = LINE; x <= (n < 1.7 ? tip[0] : LINE + 44); x++) ink.push([x, 384 + squiggle(x)]);
      const pencil = at(tip[0], tip[1], -angle, shape('M-13 -30H13L0 0Z', '#F4D9B0', 7) + `<path d="M-6 -13H6L0 0Z" fill="${INK}"/>`
        + shape('M-13 -30V-108H13V-30Z', YELLOW, 7) + shape('M-13 -108V-118H13V-108Z', '#CFCFCF', 7) + shape('M-13 -118V-126Q-13 -136 0 -136Q13 -136 13 -126V-118Z', PINK, 7));
      const scribble = ink.length > 1 ? `<g opacity="${keys(n, [1.8, 1], [2.2, 0])}">${line(path(ink), 6, 'var(--ink)')}</g>` : '';
      return `<ellipse cx="8" cy="384" rx="76" ry="7" fill="${INK}" opacity=".14"/>` + scribble
        + rough(standTurned({
          L, R: [58 + wave(t, 2.4) * 4, 52], x: lean, y: hipY, s: legs, held: at(-lean, -hipY, 0, pencil), turn: mix(-1 + .45 * go, .1, up), look: mix([-9, 9], [4, 2], up),
          eyes: blink(t, 2.05, 5.6, 7.3, 8.6), mouth: keys(t, [7.4, 0], [7.6, 1], [8.4, 1], [8.7, 0]), tilt: mix(-8 + 2 * go, 4, up), hy: -92 + wave(t, 1.2)
        }));
    },

    // rises from behind the modal's top edge (y=0), stopping when just his eyes show; then a 7s loop:
    // waves both arms, ducks a little and looks down at the form
    peek(time) {
      const t = Math.max(0, time - 1.6) % 7, on = time < 1.2 ? 0 : keys(t, [0, 0], [.35, 1], [1.7, 1], [2.05, 0]);
      const rise = time < 1.6 ? keys(time, [.16, 235], [.72, 96], [1.02, 90], [1.38, -8], [1.6, 0]) : keys(t, [2, 0], [2.6, 34], [6.5, 34], [7, 0]);
      const down = keys(t, [2.7, 0], [3.1, 1], [4.6, 1], [5, 0]), w = wave(t, .55), arm = mix([40, 50], [10 + w * 8, -54 + w * 16], on);
      return rough(stand({
        L: arm, R: arm, y: rise - 8 - on * 14 + wave(time, 5.2) * 1.5, mouth: on, eyes: blink(time < 1.6 ? 9 : t, 2.2, 5.6),
        turn: -.6 * down, look: mix([6, 3], [-9, 10], down)
      }));
    }
  };

  /* ---------- playing: about 24 drawings a second, and only while he can be seen ---------- */
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const STILL = { sit: 1.05, write: 1, peek: 4.4 };   // the moment to show when motion is turned off
  const players = new Map();
  let running = false, last = 0;
  const seen = svg => svg.isConnected && svg.getClientRects().length > 0;

  function draw(svg, p, now) {
    const over = p.hoverOn && p.hoverOn.matches(':hover');
    p.hover = clamp(p.hover + (over ? 1 : -1) * Math.min(.1, (now - last) / 1000) * 3, 0, 1);
    svg.innerHTML = acts[p.act](still.matches ? STILL[p.act] : (now - p.start) / 1000, still.matches ? 0 : p.hover);
  }
  function frame(now) {
    let moving = false;
    for (const [svg, p] of players) {
      if (!svg.isConnected) { players.delete(svg); continue; }
      if (seen(svg)) draw(svg, p, now);
      moving = true;
    }
    last = now;
    running = moving && !still.matches;
    if (running) setTimeout(() => requestAnimationFrame(frame), 32);
  }
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  still.addEventListener('change', wake);

  // start (or restart) an act in this <svg>. hoverOn: the element that makes him wave while the mouse is on it
  function play(svg, act, hoverOn) {
    if (!document.getElementById('tockRough')) document.body.insertAdjacentHTML('beforeend',
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="tockRough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="1" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter></svg>');
    const p = { act, hoverOn, hover: 0, start: performance.now() };
    players.set(svg, p);
    last = p.start;
    draw(svg, p, p.start);
    wake();
  }
  return { play, acts, head };
})();
