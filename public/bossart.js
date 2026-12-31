/* The bosses and the engineer's turret, drawn with light from the top left.
   Each boss has four frames of movement, and a second set for when it is attacking (atk). Feet are at the bottom middle. */
import { INK, c, flashOf, mk, outlined, pline, r, setOf, sprite, tint } from '/draw.js';
import { INKS } from '/mobart.js';
import { TAU } from '/shared/state.js';
export const BW = 78, BH = 78;
const X = BW / 2, Y = BH - 3; // middle, and the ground
/* colours run from darkest to lightest */
const BARK = ['#3a2430', '#573440', '#7a4a42', '#a06a4c', '#c8935e'], LEAFS = [['#6e2430', '#a83428', '#d8562a', '#f08a34', '#ffc04a'], ['#7a3420', '#b85424', '#e8842c', '#f8b03c', '#ffe07a']], MOSS = ['#2c5a38', '#4f8a44', '#8ac054'],
  GOO = ['#14503c', '#1f7a4a', '#36a856', '#66d86a', '#b0f49a'], GOLD = ['#7a4a18', '#b0742a', '#e0a83a', '#f8d05a', '#fff2a8'], ICE = ['#1f3a6e', '#3464a8', '#5a9cd8', '#94d0f4', '#e4f8ff'], STEEL = ['#262c48', '#3e4a70', '#64769c', '#94a8c8', '#d0def0'],
  GEMS = ['#3a1c6e', '#5f2fa8', '#9050dc', '#c08af8', '#f0d4ff'], TEAL = ['#0f5a6e', '#1f8f9c', '#4fd0d0', '#a4f4ec', '#ffffff'], IRON = ['#22202e', '#3c3a4c', '#5e5e74', '#8a8ca4', '#c4c8d8'], HOT = ['#7a1a1a', '#c8381c', '#f87a24', '#ffc040', '#fff6b8'],
  BONE = ['#6a5a5e', '#a08c80', '#d0bea0', '#f0e4c4', '#fffaea'], CLOTH = ['#171226', '#2a2042', '#432f66', '#64469a', '#8e6ac8'], SOUL = ['#0f5a3c', '#2fae5e', '#7cff9a', '#e0ffe4'], SKIN = ['#4a3a7a', '#7a62b8', '#b0a0e8', '#dcd4ff', '#ffffff'];
const px = (x, y, f) => r(x, y, 1, 1, f);
/* a rounded shape */
function ball(cx, cy, rx, ry, P, lift = 0) {
  for (let y = Math.floor(-ry); y <= ry; y++) for (let x = Math.floor(-rx); x <= rx; x++) {
    const a = x / (rx + .3), b = y / (ry + .3), d = a * a + b * b; if (d > 1) continue;
    const v = -a * .55 - b * .75 + Math.sqrt(1 - d) * .55 + lift + ((x + y) & 1 ? .06 : -.06); px(Math.round(cx + x), Math.round(cy + y), P[v < -.45 ? 0 : v < .05 ? 1 : v < .55 ? 2 : v < .95 ? 3 : 4])
  }
}
/* an arm, root or horn that gets thinner */
function limb(pts, w0, w1, P) { const n = pts.length - 1; for (let k = 0; k < n; k++) for (let i = 0; i <= 10; i++) { const t = (k + i / 10) / n, x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * i / 10, y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * i / 10, w = w0 + (w1 - w0) * t; ball(x, y, w, w, P) } }
/* a spike with a light side and a dark side */
function shard(x0, y0, x1, y1, w, P) {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, lit = nx * -.5 + ny * -.8 > 0 ? 1 : -1;
  for (let i = 0; i <= L; i += .5) { const h = w * (i < L * .22 ? .6 + .4 * i / (L * .22) : 1 - (i / L - .22) / .78); for (let j = -h; j <= h; j += .5) { const s = j * lit, f = Math.abs(j) < .5 ? P[4] : s > 0 ? P[3] : i > L * .6 ? P[2] : P[1]; px(Math.round(x0 + ux * i + nx * j), Math.round(y0 + uy * i + ny * j), f) } }
}
function plate(x, y, w, h, P, rivets) { r(x, y, w, h, P[2]); r(x, y, w, 1, P[4]); r(x, y + 1, w, 1, P[3]); r(x, y, 1, h, P[3]); r(x + w - 1, y + 1, 1, h - 1, P[1]); r(x, y + h - 2, w, 2, P[1]); r(x + 1, y + h - 1, w - 1, 1, P[0]); if (rivets) for (const [a, b] of [[2, 2], [w - 3, 2], [2, h - 4], [w - 3, h - 4]]) { px(x + a, y + b, P[4]); px(x + a, y + b + 1, P[0]) } }
/* rows of [half width], for bodies that are the same on both sides, shaded across */
function body(y, rows, P, cx = X) { rows.forEach((h, j) => { for (let x = -h; x <= h; x++) { const v = -x / (h + 1) * .8 - j / rows.length * .35 + ((x + j) & 1 ? .05 : -.05); px(cx + x, y + j, P[v < -.6 ? 0 : v < -.2 ? 1 : v < .25 ? 2 : v < .62 ? 3 : 4]) } }) }
const eye = (x, y, w, h, P, atk) => { r(x - 1, y - 1, w + 2, h + 2, INK); r(x, y, w, h, P[atk ? 3 : 2]); r(x, y, w, 1, P[3]); px(x + (w >> 1), y + (h >> 1), '#ffffff') };

const ART = {
  /* a hollow, burning old tree */
  rustroot(p, s, atk) {
    for (const [a, b, q] of [[-10, -24, 4], [10, 25, 4], [-5, -13, 3], [6, 13, 3]]) limb([[X + a, Y - 12], [X + (a + b) / 2, Y - 5], [X + b, Y - 1]], q, 1.4, BARK);
    const up = atk ? -9 : s; for (const d of [-1, 1]) { limb([[X + d * 11, Y - 31], [X + d * 22, Y - 30 + up / 2], [X + d * 27, Y - 20 + up]], 3.4, 2.3, BARK); for (const [a, b] of [[-3, 7], [1, 9], [5, 6]]) limb([[X + d * 27, Y - 20 + up], [X + d * (27 + a), Y - 20 + up + b]], 1.5, .6, BARK); ball(X + d * 22, Y - 34 + up / 2, 4, 3, LEAFS[d < 0 ? 0 : 1]) }
    body(Y - 44, [9, 10, 11, 11, 12, 12, 12, 12, 12, 12, 12, 12, 12, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 12, 12, 12, 13, 13, 14, 14, 15, 15, 16, 17], BARK);
    for (const [x, y, h] of [[-8, 38, 12], [-4, 20, 14], [1, 14, 11], [5, 19, 13], [9, 36, 14], [-10, 22, 8]]) { r(X + x, Y - y, 1, h, BARK[0]); r(X + x + 1, Y - y, 1, h - 2, BARK[3]) }
    /* face: hollow and lit from inside */
    for (const d of [-1, 1]) { const x = X + d * 6; r(x - 3, Y - 34, 6, 6, INK); r(x - 2, Y - 33, 4, 4, HOT[1]); r(x - 2, Y - 32, 4, 3, HOT[atk ? 3 : 2]); r(x - 1, Y - 32, 2, 2, HOT[4]); for (let i = 0; i < 7; i++) r(x - 4 + i, Y - 37 + Math.round((d < 0 ? i : 6 - i) * .45), 2, 2, BARK[i < 3 ? 3 : 2]) }
    const o = atk ? 9 : 6; r(X - 8, Y - 24, 17, o, INK); r(X - 7, Y - 23, 15, o - 2, HOT[0]); r(X - 5, Y - 21, 11, o - 4, HOT[2]); if (atk) r(X - 3, Y - 20, 7, 3, HOT[4]);
    for (let i = 0; i < 4; i++) { r(X - 7 + i * 4, Y - 24, 2, 3, BARK[4]); px(X - 6 + i * 4, Y - 21, BARK[3]); r(X - 5 + i * 4, Y - 25 + o, 2, 2, BARK[3]) }
    for (const [x, y] of [[-12, 12], [12, 18], [-11, 40]]) { r(X + x - 2, Y - y, 5, 2, MOSS[1]); r(X + x - 2, Y - y, 3, 1, MOSS[2]); r(X + x, Y - y + 2, 1, 3, MOSS[0]) }
    r(X + 13, Y - 14, 7, 2, '#d8d0b8'); r(X + 13, Y - 12, 5, 1, BARK[0]); r(X + 12, Y - 8, 5, 2, '#c8583a'); px(X + 13, Y - 8, '#ffe0c0');
    /* leaves */
    for (const [x, y, a, b, k] of [[-19, 50, 9, 7, 0], [19, 50, 9, 7, 1], [-10, 55, 10, 8, 1], [11, 56, 10, 8, 0], [0, 58, 12, 9, 0], [-4, 49, 9, 5, 0], [8, 48, 8, 5, 1]]) ball(X + x + (y > 52 ? s * .5 : 0), Y - y + (x < 0 ? s : -s) * .5, a, b, LEAFS[k]);
    for (let i = 0; i < 34; i++) { const x = ((i * 37) % 53) - 26, y = 42 + (i * 23) % 24; if (Math.hypot(x / 27, (y - 53) / 13) < .95) r(X + x, Y - y, 2, 1, i % 3 ? LEAFS[1][4] : LEAFS[0][0]) }
    for (const [x, y] of [[-25, 42], [24, 41], [-13, 43], [15, 42]]) r(X + x + s, Y - y + p, 2, 1, LEAFS[1][3]);
  },
  /* a see-through king with everyone he ever swallowed */
  gloop(p, s, atk) {
    const rx = 28 + s, ry = 34 - s * 1.2, by = Y - 1;
    for (let y = -ry; y <= 0; y++) { const t = y / ry, h = rx * Math.sqrt(1 - t * t) * (y > -5 ? 1 + (y + 5) * .02 : 1); for (let x = Math.ceil(-h); x <= h; x++) { const a = x / (h + .1), e = Math.abs(a), v = -a * .5 - t * .8 - e * e * .35 + ((x + Math.floor(y)) & 1 ? .04 : -.04); px(X + x, Math.round(by + y), GOO[v < -.45 ? 0 : v < -.02 ? 1 : v < .34 ? 2 : 3]) } }
    /* what is floating inside */
    const sk = (x, y, d) => { r(x - 3, y - 3, 7, 5, '#9adca0'); r(x - 2, y + 2, 5, 2, '#7cc48c'); r(x - 2 + d, y - 1, 2, 2, GOO[0]); r(x + 1 + d, y - 1, 2, 2, GOO[0]) }; sk(X - 16, by - 9 + s, 0); sk(X + 18, by - 14 - s, 0);
    pline(X - 7, by - 4 - s, X + 8, by - 8 - s, '#a8e0b0', 2); pline(X + 4, by - 10 - s, X + 6, by - 4 - s, '#d8c060', 1); for (const [x, y] of [[13, 5], [-22, 5], [2, 3]]) { r(X + x, by - y, 3, 3, '#e8c84a'); px(X + x, by - y, '#fff2a8') }
    for (const [x, y, q] of [[-20, 20, 2], [16, 25, 2], [11, 29, 1], [-9, 30, 1], [-24, 13, 1]]) { const Y2 = by - y - ((p + x) & 3); r(X + x - q, Y2 - q, q * 2 + 1, q * 2 + 1, GOO[3]); r(X + x - q, Y2 - q, q, q, GOO[4]) }
    for (let i = 0; i < 9; i++) { r(X - 19 + i, by - 26 + Math.round(i * i * -.05 + (9 - i) * .5), 2, 2, '#eaffdc') } r(X - 23, by - 19, 3, 6, '#d8ffc8');
    /* face */
    for (const d of [-1, 1]) { const x = X + d * 10; r(x - 4, by - 22, 8, 9, INK); r(x - 3, by - 21, 6, 7, '#fff8e0'); r(x - 1 + d * -1, by - 19 + (atk ? -1 : 0), 3, 4, atk ? '#d8283a' : INK); px(x - 1 + d * -1, by - 19 + (atk ? -1 : 0), '#fff'); for (let i = 0; i < 9; i++) r(x - 4 + i, by - 25 + Math.round((d < 0 ? i : 8 - i) * .4), 1, 3, GOO[0]) }
    const m = atk ? 10 : 6; r(X - 13, by - 10, 27, m, INK); r(X - 12, by - 9, 25, m - 2, '#5a1838'); r(X - 7, by - 10 + m - 3, 15, 2, '#e06a88'); for (let i = 0; i < 6; i++) { r(X - 12 + i * 4 + (i > 2 ? 1 : 0), by - 10, 3, 3, '#fffbe8'); px(X - 11 + i * 4 + (i > 2 ? 1 : 0), by - 7, '#fffbe8') } r(X - 10, by - 11 + m, 2, -2, '#fff');
    for (const x of [-27, -18, 6, 24]) { const h = 2 + ((p + x) & 3); r(X + x, by, 3, 1, GOO[1]); r(X + x, by - h - 2, 2, h, GOO[4]) }
    /* crown */
    const cy = Math.round(by - ry - 4); body(cy, [12, 13, 13, 13, 12], GOLD); r(X - 13, cy + 4, 27, 1, GOLD[0]);
    for (const [x, h] of [[-12, 8], [-6, 6], [0, 11], [6, 6], [12, 8]]) { shard(X + x, cy + 1, X + x * 1.12, cy - h, 2.6, GOLD); ball(X + x * 1.12, cy - h, 1.4, 1.4, x ? ['#8a1830', '#d8283a', '#d8283a', '#ff8a94', '#ffffff'] : TEAL) } ball(X, cy + 2, 2, 2, ['#8a1830', '#d8283a', '#d8283a', '#ff8a94', '#fff']); for (const x of [-8, 8]) ball(X + x, cy + 2, 1.4, 1.4, TEAL);
  },
  /* a frozen giant in cracked armour */
  warden(p, s, atk) {
    for (let i = 0; i < 30; i++) { const w = 13 + i * .42 + (i > 24 ? ((i * 7) % 3) : 0); r(X - w, Y - 42 + i, w * 2, 1, i % 4 === 3 ? '#1c2c58' : '#26407a') } for (const x of [-22, -12, 0, 11, 21]) r(X + x, Y - 13, 3, 4 + (Math.abs(x) + p) % 3, '#26407a');
    for (const d of [-1, 1]) { plate(X + d * 8 - 5, Y - 14, 11, 10, STEEL); plate(X + d * 9 - 7, Y - 5, 14, 5, ICE); shard(X + d * 9, Y - 12, X + d * 11, Y - 19, 3, ICE) }
    body(Y - 40, [15, 16, 16, 16, 16, 15, 15, 14, 14, 13, 13, 12, 12, 12, 12, 13, 13, 13, 14, 14, 14, 13, 12, 11, 10, 9, 7], STEEL);
    r(X - 15, Y - 36, 31, 1, STEEL[4]); r(X - 13, Y - 24, 27, 3, ICE[1]); r(X - 13, Y - 24, 27, 1, ICE[3]); for (const x of [-10, -5, 5, 10]) r(X + x, Y - 21, 1, 9, STEEL[0]);
    ball(X, Y - 30, 5, 5, ['#10244a', '#1f4a8a', '#4aa8f0', '#a8f0ff', '#fff'], atk ? .5 : .1); ringed(X, Y - 30, 6, STEEL[4]); pline(X - 14, Y - 33, X - 8, Y - 27, ICE[4]); pline(X - 8, Y - 27, X - 10, Y - 23, ICE[4]); pline(X + 9, Y - 35, X + 12, Y - 28, ICE[3]);
    const up = atk ? -10 : s; for (const d of [-1, 1]) {
      limb([[X + d * 19, Y - 36], [X + d * 27, Y - 28 + up / 3], [X + d * 27, Y - 18 + up]], 4.5, 4.5, STEEL); ball(X + d * 28, Y - 14 + up, 7, 6.5, ICE); for (let i = 0; i < 3; i++) shard(X + d * (24 + i * 4), Y - 11 + up, X + d * (24 + i * 4.5), Y - 4 + up, 2, ICE);
      ball(X + d * 20, Y - 38, 9, 6, STEEL); shard(X + d * 18, Y - 41, X + d * 18, Y - 55, 3, ICE); shard(X + d * 23, Y - 40, X + d * 29, Y - 52, 3.4, ICE); shard(X + d * 26, Y - 37, X + d * 35, Y - 42, 2.6, ICE) }
    /* helmet */
    body(Y - 57, [4, 6, 8, 9, 9, 10, 10, 10, 10, 10, 10, 10, 9, 9, 8, 7, 5], STEEL); for (const d of [-1, 1]) limb([[X + d * 8, Y - 54], [X + d * 15, Y - 56], [X + d * 17, Y - 65]], 2.6, .8, BONE); shard(X, Y - 52, X, Y - 67, 3, ICE);
    r(X - 9, Y - 50, 19, 5, INK); for (const d of [-1, 1]) { r(X + d * 5 - 2, Y - 49, 5, 3, atk ? '#ff5a5a' : '#5ae0ff'); r(X + d * 5 - 1, Y - 48, 3, 1, '#fff') } r(X - 1, Y - 50, 3, 9, STEEL[3]); r(X - 1, Y - 50, 1, 9, STEEL[4]); for (const x of [-6, -4, 4, 6]) r(X + x, Y - 43, 1, 3, INK);
    for (const [x, h] of [[-7, 4], [-3, 6], [2, 5], [6, 3]]) shard(X + x, Y - 40, X + x, Y - 40 + h, 1.4, ICE);
  },
  /* a queen cut from one giant gem */
  prism(p, s, atk) {
    const f = Math.round(s * 1.5), y0 = Y - 4 + f;
    for (const [a, d, h, q] of [[0, 32, 9, TEAL], [2.1, 32, 8, GEMS], [4.2, 32, 9, TEAL], [1.05, 29, 7, GEMS], [3.15, 34, 8, TEAL], [5.25, 30, 7, GEMS]]) { const b = a + p * .1, x = X + Math.cos(b) * d, y = Y - 32 + Math.sin(b) * 13; shard(x, y + h / 2, x, y - h / 2 - 2, 2.6, q) }
    /* gown: facets */
    const F = (pts, col) => { const ys = pts.map(q => q[1]), a = Math.floor(Math.min(...ys)), b = Math.ceil(Math.max(...ys)); for (let y = a; y <= b; y++) { let lo = 1e9, hi = -1e9; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; if ((y1 <= y && y2 >= y) || (y2 <= y && y1 >= y)) { const x = y1 === y2 ? x1 : x1 + (x2 - x1) * (y - y1) / (y2 - y1); lo = Math.min(lo, x); hi = Math.max(hi, x) } } if (hi >= lo) r(Math.round(X + lo), y0 + y, Math.round(hi - lo) + 1, 1, col) } };
    F([[-5, -34], [-19, -20], [-10, -18]], GEMS[3]); F([[-5, -34], [-10, -18], [0, -18], [0, -34]], GEMS[2]); F([[0, -34], [0, -18], [10, -18], [5, -34]], GEMS[1]); F([[5, -34], [10, -18], [19, -20]], GEMS[1]);
    F([[-19, -20], [-10, -18], [-7, -2]], GEMS[2]); F([[-10, -18], [0, -18], [0, 6], [-7, -2]], GEMS[3]); F([[0, -18], [10, -18], [7, -2], [0, 6]], GEMS[2]); F([[10, -18], [19, -20], [7, -2]], GEMS[0]); F([[-8, -16], [-2, -16], [-4, -5]], GEMS[4]);
    for (const [a, b, d, e] of [[-19, -20, -10, -18], [-10, -18, 0, -18], [0, -18, 10, -18], [-10, -18, -7, -2], [0, -18, 0, 5], [-5, -34, -10, -18]]) pline(X + a, y0 + b, X + d, y0 + e, GEMS[4]); pline(X + 10, y0 - 18, X + 19, y0 - 20, GEMS[3]);
    /* body, arms, collar */
    for (const d of [-1, 1]) for (const [a, b, h] of [[7, 12, 14], [11, 17, 9], [12, 19, 3]]) shard(X + d * a * .6, y0 - 37, X + d * b, y0 - 38 - h, 2.8, d < 0 ? GEMS : [GEMS[0], GEMS[0], GEMS[1], GEMS[2], GEMS[3]]);
    body(y0 - 42, [6, 7, 7, 6, 5, 5, 4, 5], GEMS); ball(X, y0 - 38, 2, 2.4, TEAL, .3);
    const up = atk ? -13 : f; for (const d of [-1, 1]) { limb([[X + d * 7, y0 - 40], [X + d * 15, y0 - 34 + up / 3], [X + d * 19, y0 - 38 + up / 2]], 1.8, 1.3, SKIN); ball(X + d * 20, y0 - 42 + up / 2, 3.4, 3.4, atk ? ['#a83a8a', '#f05ac0', '#ff9ae0', '#ffe0f8', '#fff'] : TEAL, .25) }
    ball(X, y0 - 50, 7, 7.5, SKIN, .12); r(X - 7, y0 - 57, 15, 4, GEMS[1]); for (const d of [-1, 1]) { limb([[X + d * 7, y0 - 54], [X + d * 9, y0 - 47], [X + d * 8, y0 - 41]], 1.8, .8, GEMS); r(X + d * 3 - 2, y0 - 51, 4, 3, INK); r(X + d * 3 - 1, y0 - 51, 2, 2, atk ? '#ff5ac8' : '#5ae8f0'); px(X + d * 3 + (d < 0 ? -2 : 2), y0 - 53, INK); px(X + d * 3, y0 - 52, INK) } r(X - 1, y0 - 45, atk ? 4 : 3, atk ? 2 : 1, '#5a1a6a');
    body(y0 - 59, [8, 8, 7], GOLD); for (const [x, h] of [[-8, 6], [-4, 5], [0, 9], [4, 5], [8, 6]]) shard(X + x, y0 - 58, X + x * 1.1, y0 - 59 - h, 2, x % 8 ? GOLD : x ? GEMS : TEAL); px(X, y0 - 58, '#ff5a7a'); px(X + 1, y0 - 58, '#ff5a7a');
  },
  /* a walking furnace */
  guardian(p, s, atk) {
    const hot = atk ? 1 : 0;
    for (const d of [-1, 1]) { r(X + d * 21 - 4, Y - 58, 8, 14, IRON[1]); r(X + d * 21 - 4, Y - 58, 2, 14, IRON[3]); r(X + d * 21 - 5, Y - 59, 10, 3, IRON[2]); r(X + d * 21 - 5, Y - 59, 10, 1, IRON[4]); const h = 5 + ((p * 3 + d) & 3) + hot * 3; for (let i = 0; i < h; i++) { const w = Math.max(1, 3 - i * .4); r(X + d * 21 - w + ((i + p) & 1), Y - 60 - i, w * 2, 1, HOT[i < 2 ? 4 : i < 4 ? 3 : 2]) } }
    for (const d of [-1, 1]) { plate(X + d * 10 - 6, Y - 13, 12, 9, IRON); r(X + d * 10 - 5, Y - 9, 10, 1, HOT[2]); plate(X + d * 11 - 8, Y - 5, 16, 6, IRON, 1) }
    body(Y - 44, [17, 18, 19, 19, 19, 19, 19, 19, 19, 19, 19, 18, 18, 18, 18, 17, 17, 17, 16, 16, 16, 16, 15, 15, 15, 14, 14, 13, 13, 12, 12], IRON); r(X - 19, Y - 40, 39, 1, IRON[4]); r(X - 18, Y - 16, 37, 2, GOLD[1]); r(X - 18, Y - 16, 37, 1, GOLD[3]);
    for (const x of [-16, -11, 11, 16]) { ball(X + x, Y - 37, 1.2, 1.2, GOLD); ball(X + x, Y - 20, 1, 1, GOLD) }
    /* furnace door */
    ball(X, Y - 28, 11, 10, IRON); ball(X, Y - 28, 9, 8, HOT, .25 + hot * .4); for (let i = 0; i < 9; i++) r(X - 7 + i * 2, Y - 24 - ((i * 5 + p * 3) % 6), 2, 5, HOT[3 + (i & 1)]); for (const x of [-7, -3, 1, 5]) { r(X + x, Y - 36, 2, 16, IRON[0]); r(X + x, Y - 35, 1, 14, IRON[2]) } r(X - 9, Y - 29, 19, 2, IRON[0]); r(X - 9, Y - 29, 19, 1, IRON[2]);
    for (const [a, b, d, e] of [[-17, -33, -14, -27], [-14, -27, -16, -22], [15, -34, 13, -29], [13, -29, 16, -23]]) pline(X + a, Y + b, X + d, Y + e, HOT[2 + hot]);
    /* arms: one hammer, one claw */
    const up = atk ? -12 : s; limb([[X - 21, Y - 38], [X - 29, Y - 30 + up / 3], [X - 28, Y - 20 + up]], 4, 3.4, IRON); limb([[X + 21, Y - 38], [X + 29, Y - 30 + up / 3], [X + 28, Y - 20 + up]], 4, 3.4, IRON);
    plate(X - 37, Y - 20 + up, 17, 13, IRON, 1); r(X - 37, Y - 14 + up, 17, 2, HOT[1]); r(X - 35, Y - 14 + up, 13, 1, HOT[3]); plate(X - 36, Y - 8 + up, 15, 3, GOLD);
    ball(X + 28, Y - 17 + up, 6, 5, IRON); for (const x of [-5, 0, 5]) shard(X + 28 + x, Y - 14 + up, X + 28 + x * .8, Y - 5 + up, 2.2, IRON); ball(X + 28, Y - 17 + up, 2.4, 2.4, HOT, .4);
    for (const d of [-1, 1]) { ball(X + d * 20, Y - 41, 8, 6, IRON); r(X + d * 20 - 6, Y - 40, 13, 1, GOLD[2]) }
    /* head */
    body(Y - 58, [7, 9, 10, 10, 10, 10, 10, 10, 10, 9, 9, 8, 8, 7], IRON); r(X - 10, Y - 56, 21, 1, IRON[4]); r(X - 1, Y - 62, 3, 9, GOLD[2]); r(X - 1, Y - 62, 1, 9, GOLD[4]); r(X - 8, Y - 53, 17, 4, INK); for (const d of [-1, 1]) { r(X + d * 5 - 2, Y - 52, 5, 2, HOT[3]); r(X + d * 5 - 1, Y - 52, 3, 1, atk ? '#ffffff' : HOT[4]) } for (const x of [-6, -3, 0, 3, 6]) { r(X + x, Y - 47, 2, 4, INK); r(X + x, Y - 46, 1, 2, HOT[2 + hot]) }
  },
  /* lord of the crypt */
  baron(p, s, atk) {
    const f = Math.round(s), up = atk ? -8 : f;
    /* cloak: torn, lined with purple */
    for (let i = 0; i < 48; i++) { const w = 10 + i * .36 + Math.sin(i * .5 + p) * .6, y = Y - 50 + i; r(X - w, y, w * 2, 1, CLOTH[1]); r(X - w, y, 3, 1, CLOTH[3]); r(X - w + 3, y, 2, 1, CLOTH[2]); r(X + w - 4, y, 4, 1, CLOTH[0]) }
    for (const x of [-26, -19, -11, -3, 6, 14, 21]) { const h = 3 + (Math.abs(x * 3) + p) % 4; for (let i = 0; i < h; i++) r(X + x + i / 2, Y - 2 + i - 1, 5 - i, 1, CLOTH[1]) } for (const [x, h] of [[-14, 26], [-8, 20], [9, 22], [15, 28]]) { r(X + x, Y - h, 1, h - 2, CLOTH[0]); r(X + x + 1, Y - h, 1, h - 5, CLOTH[2]) }
    /* ribs with a soul burning inside */
    r(X - 9, Y - 38, 19, 25, INK); ball(X, Y - 27 - (p & 1), 5, 7, ['#0f3a2c', SOUL[0], SOUL[1], SOUL[2], SOUL[3]], atk ? .5 : .15); for (let i = 0; i < 5; i++) { const w = 8 - i * .7, y = Y - 36 + i * 4; for (const d of [-1, 1]) { r(d < 0 ? X - w : X + 2, y, w - 1, 2, BONE[3]); r(d < 0 ? X - w : X + 2, y + 1, w - 1, 1, BONE[1]) } } r(X - 1, Y - 38, 3, 24, BONE[2]); r(X - 1, Y - 38, 1, 24, BONE[4]); for (let i = 0; i < 6; i++) r(X - 1, Y - 35 + i * 4, 3, 1, BONE[0]); r(X - 8, Y - 15, 17, 3, GOLD[1]); r(X - 8, Y - 15, 17, 1, GOLD[3]); ball(X, Y - 14, 2.4, 2, BONE);
    /* collar */
    for (const d of [-1, 1]) { shard(X + d * 8, Y - 38, X + d * 19, Y - 58, 5, CLOTH); pline(X + d * 8, Y - 39, X + d * 18, Y - 56, GOLD[2]); ball(X + d * 17, Y - 39, 6, 4, CLOTH); ball(X + d * 17, Y - 41, 3.4, 3, BONE); r(X + d * 17 - 2, Y - 41, 2, 2, INK); r(X + d * 17 + 1, Y - 41, 2, 2, INK) }
    /* arms */
    limb([[X - 18, Y - 37], [X - 25, Y - 30], [X - 27, Y - 26 + up / 2]], 3, 2.2, CLOTH); limb([[X + 18, Y - 37], [X + 26, Y - 31], [X + 28, Y - 30 + up / 2]], 3, 2.2, CLOTH);
    ball(X - 28, Y - 25 + up / 2, 2.6, 2.4, BONE); for (const a of [-2, 0, 2]) r(X - 29 + a, Y - 30 + up / 2, 1, 4, BONE[3]); for (let i = 0; i < 9 + (p & 1) * 2; i++) { const w = i < 3 ? 3 : i < 6 ? 2 : 1; r(X - 28 - w + ((i + p) & 1), Y - 31 + up / 2 - i, w * 2, 1, SOUL[i < 3 ? 3 : i < 6 ? 2 : 1]) }
    /* scythe */
    pline(X + 27, Y - 62 + up / 2, X + 31, Y - 1, BARK[1], 3); pline(X + 26, Y - 62 + up / 2, X + 30, Y - 2, BARK[3], 1); for (let i = 0; i < 26; i++) { const x = X + 28 - i, y = Y - 64 + up / 2 + Math.round(i * i * .022), w = Math.max(1, 6 - i * .2); r(x, y, 1, w, STEEL[3]); r(x, y, 1, 1, STEEL[2]); r(x, y + w - 1, 1, 1, '#ffffff') } ball(X + 28, Y - 61 + up / 2, 2.6, 2.6, GOLD); px(X + 28, Y - 61 + up / 2, SOUL[2]); ball(X + 29, Y - 29 + up / 2, 2.8, 2.6, BONE);
    /* skull */
    ball(X, Y - 49 + f / 2, 9, 8, BONE, .1); r(X - 5, Y - 43 + f / 2, 11, atk ? 6 : 4, BONE[2]); r(X - 5, Y - 43 + f / 2, 11, 1, BONE[0]); for (let i = 0; i < 5; i++) r(X - 4 + i * 2, Y - 43 + f / 2, 1, atk ? 6 : 4, INK); if (atk) r(X - 4, Y - 41 + f / 2, 9, 2, SOUL[1]);
    for (const d of [-1, 1]) { r(X + d * 4 - 2, Y - 51 + f / 2, 5, 5, INK); r(X + d * 4 - 1, Y - 50 + f / 2, 3, 3, SOUL[1]); r(X + d * 4 - 1, Y - 50 + f / 2, 2, 2, SOUL[atk ? 3 : 2]) } r(X, Y - 46 + f / 2, 1, 2, INK); pline(X + 4, Y - 57, X + 6, Y - 53, BONE[0]);
    /* tall hat */
    const h = Y - 57 + f / 2; r(X - 14, h, 29, 3, CLOTH[2]); r(X - 14, h, 29, 1, CLOTH[4]); r(X - 13, h + 2, 28, 1, CLOTH[0]); body(h - 11, [8, 9, 9, 9, 8, 8, 8, 8, 8, 8, 9], CLOTH); r(X - 8, h - 3, 17, 3, GOLD[1]); r(X - 8, h - 3, 17, 1, GOLD[3]); ball(X, h - 2, 2, 2, SOUL.concat('#fff')); limb([[X + 7, h - 4], [X + 11, h - 10], [X + 15, h - 11]], 1.5, .6, ['#7a1e34', '#a82a40', '#d8404a', '#f07a7a', '#ffc0c0']);
  },
};
const ringed = (x, y, R, f) => { for (let a = 0; a < TAU; a += .09) px(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R), f) };
/* made the first time a boss is met: [normal or attacking][frame] = [plain or flash][facing] */
const DONE = {};
export const bossPic = id => DONE[id] ||= [false, true].map(atk => [0, 1, 2, 3].map(p => setOf(outlined(BW, BH, () => ART[id](p, [0, 1, 0, -1][p], atk)))));

/* ---------- the engineer's turret: a little brass spider with a gun that turns ---------- */
export const TURRETBASE = sprite(['......kkk......', '....kk877kk....', '...ky8997y7k...', '..kkYyyyyYkkk..', '.k98kkkkkkk87k.', 'k98k.k77k.k87k.', 'k9k..k87k..k87k', 'kyk..kyYk..kyYk', '.k....kk....kk.'], { ...INKS, k: INK });
const GUN = ['.....kkkk.........', '...kk9998kkkkkkkk.', '..k998uuu899988yyk', '.kyy8uwWu877777YYk', '.kYY8uuuu8kkkkkkk.', '..k7788887999988yk', '...kk777kk77777YYk', '....kkkk..kkkkkkk.'];
const gun = sprite(GUN, { ...INKS, k: INK }), hurt = tint(gun, '#ffffff');
export const turretGun = (x, y, a, kick, hit) => { c.save(); c.translate(x, y); c.rotate(a); if (Math.cos(a) < 0) c.scale(1, -1); c.drawImage(hit ? hurt : gun, -6 - kick, -4); c.restore() };
