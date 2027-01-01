// Tock, the mascot: a wide-eyed alarm clock in a torn white receipt shirt.
// He is redrawn from numbers for every frame, so there is one drawing of him for the whole app:
//   Tock.play(svg, 'sit')     sitting on the Next up card (hover it and he waves)
//   Tock.play(svg, 'write')   writing with a big pencil, on empty pages
//   Tock.play(svg, 'peek')    peeking over the top edge of a modal
//   Tock.play(svg, 'dizzy')   dizzy among flying receipts, on the Bills banner
//   Tock.play(svg, 'rejoice') jumping for joy as money rains down, on the Earnings banner
//   Tock.play(svg, 'chase')   running after a money bill that got away, on the Expenses banner
//   Tock.play(svg, 'inspect') looking through a magnifying glass, on the Overview banner
// Rules for new poses: arms are always ARM long and legs LEG + FOOT long (bend or turn them, never
// stretch them), and the hem of the shirt follows the legs. app/tock-head.svg and icon.png are his head.
const Tock = (() => {
  'use strict';
  const INK = '#1A1A1A', RED = '#C8434A', YELLOW = '#FFC93C', GREEN = '#0F9150', SHADE = '#0B7A41', WHITE = '#fff', PINK = '#FF9FD2';
  const ARM = 68, SLEEVE = 30, LEG = 60, THIGH = 24, FOOT = 12, GROUND = 358, FAR = 25, NEAR = 25, RAD = Math.PI / 180;
  let clips = 0;
  // the swirl in a dizzy eye: about one and a half turns
  const SWIRL = 'M' + Array.from({ length: 46 }, (_, i) => { const q = i / 45, d = q * 2.9 * Math.PI, R = 1 + q * 17; return (R * Math.cos(d)).toFixed(1) + ' ' + (R * Math.sin(d) * 1.08).toFixed(1); }).join('L');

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

  // on a banner he's bigger and comes up from the bottom edge, which cuts him off at the shirt
  const bust = (body, x = 0, y = -69) => `<g transform="translate(${x} ${y}) scale(1.7)">${rough(body)}</g>`;

  /* ---------- head: turn -1 (left) to 1 (right), eyes 1 open to 0 shut, mouth 0 smile to 1 wide open,
     dizzy = how far his eye swirls have turned, in degrees (leave out for normal eyes),
     strain = eyes squeezed shut like >_<, wink = how far the left eye alone is shut,
     gasp = the open mouth turns into a worried D: ---------- */
  function head({ turn = 0, eyes = 1, mouth = 0, look, dizzy, strain, wink = 0, gasp } = {}) {
    const id = 'tockDial' + clips++, away = Math.abs(turn);
    const [px, py] = look || [6 * (1 - away) + turn * 9, 3];
    const bell = (x, r) => at(x, -68, r, shape('M-34 16Q-34 -28 0 -28Q34 -28 34 16Z', YELLOW));
    const eye = (x, y) => {
      const cx = turn * 13 + x * (1 - .1 * away), rx = 29 * (1 - .16 * Math.max(0, Math.sign(x) * turn));
      if (strain) return line(`M${cx + Math.sign(x) * 16} ${y - 17}L${cx - Math.sign(x) * 15} ${y}L${cx + Math.sign(x) * 16} ${y + 17}`, 10);
      const open = x < 0 ? eyes * (1 - wink) : eyes;
      if (open < .72) return line(`M${cx - 20} ${y + 4}Q${cx} ${y + 20} ${cx + 20} ${y + 4}`, 7);
      if (dizzy !== undefined) return oval(cx, y, rx, 32, WHITE, 8) + at(cx, y, Math.sign(x) * dizzy, line(SWIRL, 6.5));
      const cy = y + 10 * (1 - open);
      return oval(cx, cy, rx, 32 * open, WHITE, 8) + oval(cx + px, cy + py * open, 10.5, 14.5 * open, INK);
    };
    const wide = gasp ? shape('M-23 56Q-22 26 1 26Q24 26 25 56Z', INK, 5) + '<path d="M-12 55.5Q-8 45 1 45Q10 45 14 55.5Z" fill="#FF6B6B"/>'
      : shape('M-21 28H23Q22 57 1 57Q-20 57 -21 28Z', INK, 5) + '<path d="M-10 49Q1 39 12 49Q8 55 1 55Q-6 55 -10 49Z" fill="#FF6B6B"/>';
    const lips = dizzy !== undefined ? line('M-24 38q6 -11 12 0t12 0t12 0t12 0', 7) : mouth < .12 ? line(strain ? 'M-15 36H15' : 'M-15 33Q0 48 17 32', 7)
      : `<g transform="translate(0 28) scale(${.8 + .2 * mouth} ${mouth}) translate(0 -28)">${wide}</g>`;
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
  // an arm that passes in front of something: the hand, the cuff's edge and the white sleeve
  const sleeved = (pts, arm) => limb(path(pts.slice(SLEEVE + 4)), 22) + `<path d="${path(pts.slice(SLEEVE - 1, SLEEVE + 9))}" stroke="${INK}" stroke-width="38"/><path d="${sleevePath(arm, SLEEVE)}" stroke="${WHITE}" stroke-width="22"/>`;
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

  /* ---------- standing: l and r = how far each leg swings out, held = drawn in front of him ---------- */
  function stand({ L, R, l = 0, r = 0, x = 0, y, tilt = 0, hx = 0, hy = -92, held = '', ...face }) {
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
      + armFront(-1, L) + armFront(1, R) + at(hx, hy, tilt, head(face)) + held);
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

  // the point n further along from p, in the direction dir (0 right, 90 down)
  const onward = (p, dir, n) => [p[0] + Math.cos(dir * RAD) * n, p[1] + Math.sin(dir * RAD) * n];

  /* ---------- running to the right, seen from the side: near and far = [how far forward the thigh is, how far the knee bends] ---------- */
  function run({ L, R, near, far, lean = 11, x = 0, tilt = 0, hx = 0, hy = -92, ...face }) {
    const leg = (hip, [thigh, bend]) => {   // thigh + shin = LEG, so they're as long as when he stands
      const knee = onward(hip, 90 - thigh, THIGH), heel = onward(knee, 90 - thigh + bend, LEG - THIGH);
      return [hip, knee, heel, onward(heel, bend - thigh, FOOT)];
    };
    const A = leg([-6, 40], near), B = leg([12, 36], far), ink = (pts, c) => line(path(pts), 40) + line(path(pts), 24, c);
    const low = Math.max(92, ...[...A, ...B].map(p => p[0] * Math.sin(lean * RAD) + p[1] * Math.cos(lean * RAD)));   // under 92 both feet are off the ground
    const ahead = Math.sin(Math.max(near[0], far[0]) * RAD), behind = Math.sin(Math.max(-near[0], -far[0]) * RAD);
    const arm = armPoints(...R), side = (dx, body) => `<g transform="translate(${dx} 4)" fill="none">${body}</g>`;
    return at(x, GROUND - low, lean,
      side(18, limb(path(armPoints(...L)), 22) + `<path d="${sleevePath(L, SLEEVE + 8)}" stroke="${INK}" stroke-width="38"/>`) + ink(B, SHADE) + ink(A, GREEN)
      + side(-8, `<path d="${sleevePath(R, SLEEVE + 8)}" stroke="${INK}" stroke-width="38"/>`)
      + shirt([-32 - behind * 10, 56 - behind * 8], [34 + ahead * 10, 56 - ahead * 8], [2 + (ahead - behind) * 6, 63], 11)
      + side(18, `<path d="${sleevePath(L, SLEEVE)}" stroke="${WHITE}" stroke-width="22"/>`)
      + side(-8, sleeved(arm, R))
      + at(hx, hy, tilt, head(face)));
  }

  /* ---------- sitting on an edge, turned a little to the left: a and b = how far each shin swings ---------- */
  function sit({ L, R, a = 0, b = 0, y = 256, tilt = 0, hx = 0, ...face }) {
    const leg = (hip, thigh, shin) => {   // thigh + shin = LEG, so they're as long as when he stands
      const knee = onward(hip, thigh, THIGH), heel = onward(knee, shin, LEG - THIGH);
      return limb(path([hip, knee, heel, onward(heel, shin + 90, FOOT)]), 24);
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
  const GLASS = 92;   // from his hand to the middle of the magnifying glass
  const LINE = -100;   // where each line he writes begins
  const waving = t => { const w = wave(t, .55); return [10 + w * 8, -54 + w * 16]; };

  /* ---------- what he does; each gets the seconds since it started ---------- */
  // bills raining down in a loop, starting and ending out of sight: [across, how far down it starts (0 to 1), where in its flutter, in front of him?]
  const MONEY = [[-640, .35, 0, 0], [-215, .12, 2, 1], [30, .55, 3, 0], [390, .28, 5, 0], [620, .62, 6, 0]];
  const NOTE = `<rect x="-52" y="-28" width="104" height="56" rx="9" fill="#3FA06B"/><rect x="-43" y="-19" width="86" height="38" rx="4" fill="none" stroke="#BFE8CF" stroke-width="4"/>${oval(0, 0, 12, 12, '#BFE8CF')}`;
  // a puffy left wing for a bill: three round feathers, and a curl where it joins on at 0 0
  const WING = `<path d="M2 -14C-4 -26 -20 -46 -33 -46C-49 -46 -53 -26 -38 -14C-58 -17 -63 5 -50 8C-46 9 -40 8 -36 6C-41 17 -32 23 -24 23C-18 23 -14 19 -9 14L-3 3L2 -14Z" fill="${WHITE}"/>`
    + line('M2 -14C-4 -26 -20 -46 -33 -46C-49 -46 -53 -26 -38 -14C-58 -17 -63 5 -50 8C-46 9 -40 8 -36 6C-41 17 -32 23 -24 23C-18 23 -14 19 -9 14M-1 2C-1 -9 -8 -15 -15 -14C-22 -13 -23 -4 -19 -1C-14 2 -10 -1 -11 -6', 4.5, '#2E8A58');
  function rain(time, front) {
    return MONEY.map(([x, from, sway, near]) => {
      if (!!near !== front) return '';
      const y = -64 + (time * .2 + from) % 1 * 560, side = Math.sin(time * 1.6 + sway * 2) * 34;
      const turn = Math.sin(time * 1.6 + sway * 2 + 1.2) * 24, flat = Math.max(.4, Math.abs(Math.cos(time * 1.9 + sway * 1.7)));
      return `<g transform="translate(${(x + side).toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(1.2 ${(1.2 * flat).toFixed(3)})">${NOTE}</g>`;
    }).join('');
  }

  // little receipts caught in a whirl around him; front = the half that passes before him
  const TINTS = ['#FFC93C', '#5BA8FF', '#FF7A59', '#62C08D', '#FF7AC0'];
  function whirl(time, front) {
    return TINTS.map((c, i) => {
      const d = time * .95 + i / TINTS.length * 2 * Math.PI, z = Math.sin(d);
      if (z > 0 !== front) return '';
      const R = 520 + 130 * Math.sin(i * 2.4), x = Math.cos(d) * R, y = 202 + z * 76 + Math.sin(time * 1.7 + i * 1.9) * 12;
      const k = 1.06 + z * .2, wide = Math.max(.3, Math.abs(Math.cos(time * 1.2 + i * 1.3)));
      const paper = 'M-38 -42Q-38 -52 -28 -52H28Q38 -52 38 -42V50L28.5 42L19 50L9.5 42L0 50L-9.5 42L-19 50L-28.5 42L-38 50Z';
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.sin(time * 1.3 + i * 2.1) * 24).toFixed(1)}) scale(${(k * wide).toFixed(3)} ${k.toFixed(3)})"><path d="${paper}" transform="translate(0 5)" fill="#1A1A1A" opacity=".16"/><path d="${paper}" fill="#FFFFFF"/>`
        + `<path d="M-38 -22V-42Q-38 -52 -28 -52H28Q38 -52 38 -42V-22Z" fill="${c}"/>${line('M-24 -6H14M-24 9H4', 6, '#CFCAD8')}${line('M-24 26H24', 8)}</g>`;
    }).join('');
  }
  const acts = {
    // on the Bills banner: keeps swaying dizzily while receipts whirl around him
    dizzy(t) {
      const w = wave(t, 2.6), q = wave(t + .65, 2.6), x = w * 17, sway = Math.asin(x / LEG) / RAD;
      return whirl(t, false) + bust(stand({
        L: [-4 + w * 24, 14 + q * 22], R: [-4 - w * 24, 14 - q * 22], l: 7 + sway, r: 7 - sway, x,
        hx: w * 7, hy: -92 + Math.abs(q) * 3, tilt: w * 9 + q * 3, turn: q * .45, dizzy: t * 260 % 360
      })) + whirl(t, true);
    },
    // on the Earnings banner: keeps jumping with both arms up, looking at the money
    rejoice(t) {
      const beat = Math.abs(Math.sin(t * 3.6)), up = beat * 28, out = 7 + beat * 15, w = wave(t, .44);
      return rain(t, false) + bust(stand({
        L: [-24 + w * 11, -12 + w * 6], R: [-24 - w * 11, -12 - w * 6], l: out, r: out, y: GROUND - 40 - LEG * Math.cos(out * RAD) - up,
        tilt: wave(t, 1.745) * 5, mouth: 1, look: [wave(t, 3) * 6, -9], eyes: blink(t % 3, 2.2)
      }), 0, -36) + rain(t, true);
    },
    // on the Expenses banner, a 6s loop: runs worried after a bill with wings, squeezes his eyes shut as he nearly grabs it, and it darts off again
    chase(time) {
      const t = time % 6, p = time * 4 * Math.PI, s = Math.sin(p), grab = keys(t, [.9, 0], [1.7, 1], [3.1, 1], [3.7, 0]), hop = Math.abs(Math.cos(p));
      const strain = t > 1.42 && t < 3.3;
      const step = q => [8 + 56 * Math.sin(q), 12 + 74 * Math.max(0, Math.cos(q - .2))];
      const nx = keys(t, [0, 275], [1.2, 250], [2.5, 166], [3, 166], [3.5, 335], [6, 275]), ny = keys(t, [0, 155], [1.2, 172], [2.5, 215], [3, 215], [3.5, 142], [6, 155]) + wave(time, 1.1) * 9;
      const flap = 6 + wave(time, .36) * 20, wings = [1, -1].map(side => `<g transform="translate(${-60 * side} -8) scale(${1.3 * side} 1.3) rotate(${flap.toFixed(1)})">${WING}</g>`).join('');
      return bust(run({
          near: step(p), far: step(p + Math.PI), R: [104 + 52 * s, -112], L: mix([104 - 52 * s, -112], [2 + wave(time, .34) * 9, -14], grab), x: -130,
          turn: 1, tilt: wave(time, .5) * 2 - 6, hx: 8, hy: -92 + hop * 3, gasp: true, mouth: strain ? 0 : mix(.88, 1, grab), look: [11, (ny - 170) / 14], strain, eyes: Math.min(blink(t, 4.6), keys(t, [1.3, 1], [1.42, 0], [3.3, 0], [3.4, 1]))
        }), -15)
        + at(nx.toFixed(1), ny.toFixed(1), (wave(time, 1.4) * 7 - 6).toFixed(1), wings + `<g transform="skewY(${(wave(time, .6) * 7).toFixed(1)}) scale(1.25)">${NOTE}</g>`);
    },

    // the hills behind him on the Overview banner, an 8s loop: the peaks slowly rise and fall one after the other, like a swell.
    // Every hill is one soft bell curve, so the line has no corners. The dots ride on the two peaks
    wave(time) {
      const p = time * Math.PI / 4, bell = (x, mid, width) => Math.exp(-(((x - mid) / width) ** 2));
      const hills = (base, ripple, list) => x => list.reduce((y, [mid, tall, swell, width]) => y - (tall + swell * Math.sin(p - mid / 260)) * bell(x, mid, width), base + ripple * Math.sin(p - x / 140));
      const far = hills(106, 3, [[640, 60, 16, 145], [1020, 70, 16, 145]]), near = hills(112, 2.5, [[740, 27, 8, 200], [1230, 28, 8, 200]]);
      const curve = f => { let d = `M-800 ${f(-800).toFixed(2)}`; for (let x = -760; x <= 2400; x += 40) d += `S${(x - 40 / 3).toFixed(2)} ${(f(x) - (f(x + 1) - f(x - 1)) * 20 / 3).toFixed(2)} ${x} ${f(x).toFixed(2)}`; return d; };
      const line = curve(far);
      return `<path d="${line}V152H-800Z" fill="var(--far)"/><path d="${line}" fill="none" stroke="var(--line)" stroke-width="2.5"/>`
        + [640, 1020].map(x => `<circle cx="${x}" cy="${far(x).toFixed(2)}" r="4.5" fill="var(--line)"/>`).join('') + `<path d="${curve(near)}V152H-800Z" fill="var(--near)"/>`;
    },
    // on the Overview banner, an 8s loop: looks left and right through a magnifying glass, then takes it away and beams at you
    inspect(time) {
      const t = time % 8, away = keys(t, [5.4, 0], [5.9, 1], [7.2, 1], [7.8, 0]), side = keys(t, [0, 0], [.7, -1], [1.9, -1], [2.9, 1], [4.2, 1], [5, 0]);
      const x = side * 14, sway = Math.asin(x / LEG) / RAD, turn = side * .45, tilt = side * 5 + away * 4, hx = side * 6, hy = -92 + Math.abs(side) * 3 + wave(time, 2);
      const look = [mix(side * 11, 6, away), mix(4, 1, away)], eyes = blink(t, 2.35, 4.9, 6.6), R = mix([-25, -20 + wave(time, 2) * 2], [30, -50], away);
      // the glass is always GLASS from his hand; it points at his eye, or up beside him
      const arm = armPoints(...R), hand = [34 + arm[ARM][0], 4 + arm[ARM][1]], c = Math.cos(tilt * RAD), s = Math.sin(tilt * RAD);
      const ex = turn * 13 + 31 * (1 - .1 * Math.abs(turn)), eye = [hx + ex * c + 22 * s, hy + ex * s - 22 * c];
      const dir = mix(Math.atan2(eye[1] - hand[1], eye[0] - hand[0]) / RAD, -50, away), lens = onward(hand, dir, GLASS), id = 'tockLens' + clips++;
      const pupil = [0, 1].map(i => mix(look[i] * 1.5, (eye[i] - lens[i]) * 1.6, away));   // slides out of the glass as it moves away
      const glass = at(lens[0], lens[1], 0, `<clipPath id="${id}"><circle r="46"/></clipPath><g clip-path="url(#${id})"><circle r="46" fill="${WHITE}" opacity="${1 - away * .45}"/>`
        + (eyes < .72 ? line(`M${pupil[0] - 26} 4q26 20 52 0`, 9) : oval(pupil[0], pupil[1], 17, 23 * eyes, INK)) + '</g>' + line('M-30 -14Q-25 -27 -13 -32', 6, '#BFE0F7'))
        + at(hand[0], hand[1], dir + 90, shape('M-10 14V-44H10V14Q10 24 0 24Q-10 24 -10 14Z', YELLOW, 7) + `<circle cy="${-GLASS}" r="48" fill="none" stroke="${INK}" stroke-width="20"/><circle cy="${-GLASS}" r="48" fill="none" stroke="#CFCFCF" stroke-width="7"/>`);
      return bust(stand({ L: [12 + side * 4, 62], R, l: 7 + sway, r: 7 - sway, x, hx, hy, tilt, turn, look, eyes, mouth: away, wink: 1 - away, held: shoulder(1, sleeved(arm, R)) + glass }));
    },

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
  const STILL = { dizzy: .5, rejoice: .5, chase: 2.05, inspect: 1.2, wave: 1.2, sit: 1.05, write: 1, peek: 4.4 };   // the moment to show when motion is turned off
  const players = new Map();
  let running = false, last = 0;
  const seen = svg => svg.isConnected && svg.getClientRects().length > 0;

  function draw(svg, p, now) {
    const over = p.hoverOn && p.hoverOn.matches(':hover');
    p.hover = clamp(p.hover + (over ? 1 : -1) * Math.min(.1, (now - last) / 1000) * 3, 0, 1);
    svg.innerHTML = acts[p.act](still.matches ? STILL[p.act] : (now - p.start) / 1000, still.matches ? 0 : p.hover);
  }
  // what moves behind him on a banner. He keeps time for it too: as a CSS animation it was redrawn at every refresh of the screen
  const BACK = {
    dizzy: t => ['--spread', `${(t / 6 % 1 * 176).toFixed(2)}px`],               // ripples: a ring takes 6 seconds
    rejoice: t => ['--sway', `${(-5 * Math.cos(t * Math.PI / 5)).toFixed(3)}deg`],  // spotlights: across and back in 10
    chase: t => ['--drift', `${(t * 75 % 4200).toFixed(1)}px`],                  // clouds
  };
  function back(svg, p, now) {
    if (!BACK[p.act]) return;
    const [name, v] = BACK[p.act]((now - p.start) / 1000), stage = svg.closest('.bh-stage');
    if (still.matches) stage.style.removeProperty(name); else stage.style.setProperty(name, v);
  }
  function frame(now) {
    let moving = false;
    for (const [svg, p] of players) {
      if (!svg.isConnected) { players.delete(svg); continue; }
      if (seen(svg)) draw(svg, p, now);
      back(svg, p, now);
      moving = true;
    }
    last = now;
    running = moving && !still.matches;
    if (running) setTimeout(() => requestAnimationFrame(frame), 32);
  }
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  still.addEventListener('change', wake);

  // start an act in this <svg>. hoverOn: the element that sets him off while the mouse is on it.
  // from: what an earlier play() returned, to carry on from there after the page was redrawn
  function play(svg, act, hoverOn, from) {
    if (!document.getElementById('tockRough')) document.body.insertAdjacentHTML('beforeend',
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="tockRough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="1" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter></svg>');
    const now = performance.now(), p = { hover: 0, start: now, ...from, act, hoverOn };
    players.set(svg, p);
    last = now;
    draw(svg, p, now);
    back(svg, p, now);
    wake();
    return p;
  }
  return { play, acts, head };
})();
