/* The bosses and the engineer's turret. Each boss is built from cut shapes, lit from the top left.
   Four frames of breathing, and a second set for when it is attacking (atk). Feet are at the bottom middle. */
import { INK, c, mk, outlined, pic, r, setOf, sprite, tint } from '/draw.js';
import { TAU, W } from '/shared/state.js';
export const BW = 96, BH = 102;
const X = BW / 2, Y = BH - 4; // middle, and the ground

/* ---------- shapes ---------- */
/* KS: how big. LIFT: this frame's breath. SWAY: cloth moving near the ground, from SX out */
let KS = 1, LIFT = 0, SWAY = 0, SX = 99;
const at = (x, y) => [X + x * KS + (SWAY && y > -26 && Math.abs(x) >= SX ? SWAY * (y + 26) / 26 : 0), Y + y * KS + (y < -34 ? LIFT : y < -14 ? LIFT * (-14 - y) / 20 : 0)];
const curve = (p, n = 7) => { const o = [], L = p.length; for (let i = 0; i < L; i++) { const a = p[(i + L - 1) % L], b = p[i], d = p[(i + 1) % L], e = p[(i + 2) % L]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(q => .5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t3))) } } return o };
/* fill a polygon. P: deep, shade, base, light. sh: how wide the shaded side is. m: mirror */
function G(pts, P, { sh = 5, lt = 1, m = 0, deep = 1 } = {}) {
  if (m) { G(pts, P, { sh, lt, deep }); return G(pts.map(([x, y]) => [-1 - x, y]).reverse(), P, { sh: sh + 1, lt: Math.max(0, lt - 1), deep }) }
  const q = pts.map(p => at(...p)), M = new Uint8Array(BW * BH), on = (x, y) => x >= 0 && y >= 0 && x < BW && y < BH && M[y * BW + x], ys = q.map(p => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 1), y1 = Math.min(BH, Math.ceil(Math.max(...ys)) + 1);
  for (let y = y0; y < y1; y++) { const xs = [], py = y + .5; for (let i = 0; i < q.length; i++) { const [ax, a] = q[i], [bx, b] = q[(i + 1) % q.length]; if ((a <= py) !== (b <= py)) xs.push(ax + (bx - ax) * (py - a) / (b - a)) } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.round(xs[i])); x < Math.min(BW, Math.round(xs[i + 1])); x++) M[y * BW + x] = 1 }
  for (let y = y0; y < y1; y++) for (let x = 0; x < BW; x++) { if (!M[y * BW + x]) continue; let a = 0, b = 0; while (a < 3 && on(x - a - 1, y - (a + 1 >> 1))) a++; while (b < sh + 1 && on(x + b + 1, y + (b + 1 >> 1))) b++; r(x, y, 1, 1, P[b < deep ? 0 : b < sh ? 1 : a < lt ? 3 : 2]) }
}
const S = (pts, P, o) => G(curve(pts), P, o);
const D = (x, y, w, h, f) => { const [a, b] = at(x, y), l = Math.round(a), t = Math.round(b); r(l, t, Math.max(1, Math.round(a + w * KS) - l), Math.max(1, Math.round(b + h * KS) - t), f) };
const DM = (x, y, w, h, f, g = f) => { D(x, y, w, h, f); D(-x - w, y, w, h, g) };
function B(p, w0, w1, P, o) { const L = [], R = [], n = 8, q = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], d = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; q.push([0, 1].map(z => .5 * (2 * b[z] + (d[z] - a[z]) * t + (2 * a[z] - 5 * b[z] + 4 * d[z] - e[z]) * t * t + (3 * b[z] - a[z] - 3 * d[z] + e[z]) * t * t * t))) } } q.push(p.at(-1)); q.forEach(([x, y], i) => { const [a, b] = q[Math.max(0, i - 1)], [d, e] = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(d - a, e - b) || 1, w = (w0 + (w1 - w0) * i / (q.length - 1)) / 2, nx = -(e - b) / l * w, ny = (d - a) / l * w; L.push([x + nx, y + ny]); R.unshift([x - nx, y - ny]) }); G([...L, ...R], P, { sh: Math.max(1, Math.round((w0 + w1) / 5)), lt: w0 > 3 ? 1 : 0, deep: w0 > 4 ? 1 : 0, ...o }) }
const L1 = (p, f) => { for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [d, e] = p[i + 1], n = Math.max(1, Math.ceil(Math.max(Math.abs(d - a), Math.abs(e - b)))); for (let k = 0; k <= n; k++) D(Math.round(a + (d - a) * k / n), Math.round(b + (e - b) * k / n), 1, 1, f) } };
const crystal = (x, y, w, h) => { G([[x, y - h], [x + w, y - h * .35], [x + w * .8, y + h * .5], [x, y + h], [x - w * .8, y + h * .5], [x - w, y - h * .35]], GEM, { sh: Math.max(2, w), lt: 1 }); L1([[x, y - h + 1], [x - 1, y + h * .4]], GEM[3]) };
const F = (p, c) => G(p, [c, c, c, c], { lt: 0 }), F2 = (p, a, b) => { F(p.map(([x, y]) => [-x, y]), a); F(p, b) };
const edge = (p, d = '#141824') => { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) F(p.map(([x, y]) => [x + a, y + b]), d) };
/* a limb with hard corners, folded down its middle */
const limb = (p, w, P, e) => { const n = p.length, nn = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }), L = p.map(([x, y], i) => [x + nn[i][0] * w[i] / 2, y + nn[i][1] * w[i] / 2]), R = p.map(([x, y], i) => [x - nn[i][0] * w[i] / 2, y - nn[i][1] * w[i] / 2]);
  if (e) edge([...L, ...[...R].reverse()]); F([...L, ...[...R].reverse()], P[1]); for (let i = 0; i < n - 1; i++) { const s = nn[i][0] + nn[i][1] * .8 < 0 ? L : R; F([p[i], s[i], s[i + 1], p[i + 1]], P[2]); L1([s[i], s[i + 1]].map(q => q.map(Math.round)), P[3]) } };
const spike = (a, b, t, P) => { F([a, b, t], P[1]); F([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t], P[2]) };
const shard = (x, y, k) => { for (const [a, b, l, h, q] of [[-1, 1, -7, 3, 0], [0, 3, 6, 7, 1], [0, 0, 5, -4, 0]]) { const X1 = x + a, Y1 = y + b; F([[X1, Y1 - 1], [X1 + l * .6, Y1 + h * .2 - 2], [X1 + l, Y1 + h], [X1 + l * .3, Y1 + h * .7 + 1]], LEAF[q ? 1 : k ? 3 : 2]) } };
const K = '#15121b', BARK = ['#2b2328', '#41343a', '#5a4a48', '#786458'], LEAF = ['#4f2a26', '#74382c', '#984d34', '#bd7444'], MOSS = ['#2f3d2e', '#45573a', '#64774a', '#869a60'], GOO = ['#1f3631', '#2c4a3f', '#3d6350', '#5f8a6c'], GOLD = ['#4e3d28', '#775c34', '#a28248', '#cfb272'], STEEL = ['#232a3b', '#37425a', '#546280', '#8593ae'], CLOAK = ['#1a2032', '#262f47', '#364262', '#4d5c80'], GOWN = ['#2b2340', '#403459', '#5a4a7a', '#8474a6'], SKIN = ['#5a546c', '#7c768e', '#a29cb2', '#ccc6d6'], GEM = ['#51407c', '#7a64ac', '#ac96da', '#e4d6fa'], IRON = ['#1c1a22', '#2c2a34', '#403e4a', '#625f6e'], EMB = ['#6e2c1e', '#b04c26', '#ea8240', '#ffcc80'], COAT = ['#18151f', '#25212e', '#363042', '#50485e'], BONE = ['#5c564e', '#847c70', '#b3aa98', '#d9d2c2'], WOOD = ['#2c2220', '#42342e', '#5c493e', '#7c6652'], BLADE = ['#444b58', '#666e7c', '#8f97a3', '#c6ccd3'], ICE = '#b4e6f4', WINE = ['#2a161e', '#43222c', '#5e303a', '#7e4850'], SOUL = ['#24584a', '#3f9470', '#86d6a4', '#dcffe4'];

const ART = {
  rustroot(p, atk) { // heavy: weight on its fists, back bristling with splinters
    const GLOW = atk ? '#fff0b8' : EMB[3];
    const P = BARK, dk = P[0];
      for (const [a, b, t] of [[[-21, -58], [-9, -65], [-25, -79]], [[-14, -63], [-2, -68], [-15, -93]], [[-5, -67], [6, -68], [-2, -85]], [[1, -68], [12, -65], [20, -89]], [[10, -65], [21, -58], [27, -75]]]) spike(a, b, t, P);
      for (const d of [-1, 1]) { limb([[d * 6, -28], [d * 14, -17], [d * 10, -7], [d * 17, 1]], [12, 10, 8, 2], P); limb([[d * 8, -10], [d * 5, 1]], [5, 1], P) }
      F([[0, -70], [16, -66], [24, -55], [13, -40], [9, -24], [0, -18]], P[1]); F([[0, -70], [-16, -66], [-24, -55], [-13, -40], [-9, -24], [0, -18]], P[2]); F([[-16, -66], [-24, -55], [-13, -40], [-14, -55]], P[3]); F([[24, -55], [13, -40], [9, -24], [5, -34], [12, -50]], dk); F([[0, -44], [-5, -34], [0, -20], [5, -34]], P[1]); F([[0, -44], [5, -34], [0, -20]], dk);
      for (const d of [-1, 1]) { if (atk) { limb([[d * 17, -58], [d * 37, -58], [d * 33, -78], [d * 38, -93]], [15, 13, 10, 13], P); spike([d * 36, -52], [d * 40, -61], [d * 48, -46], P); for (const [x, t] of [[32, 28], [38, 38], [44, 47]]) spike([d * x - 3, -92], [d * x + 3, -92], [d * t, -106], P) } else { limb([[d * 17, -59], [d * 33, -50], [d * 27, -27], [d * 31, -12]], [15, 13, 10, 13], P); spike([d * 30, -57], [d * 37, -49], [d * 41, -66], P); for (const [x, t] of [[24, 22], [30, 30], [36, 39]]) spike([d * x - 3, -13], [d * x + 3, -13], [d * t, 1], P) } }
      F([[-10, -66], [0, -72], [0, -40], [-7, -49], [-11, -58]], P[2]); F([[0, -72], [10, -66], [11, -58], [7, -49], [0, -40]], P[1]); F([[-10, -66], [-11, -58], [-7, -49], [-8, -60]], P[3]); F([[11, -58], [7, -49], [0, -40], [4, -52]], dk);
      F2([[1, -56], [9, -63], [9, -58], [3, -53]], K, K); F([[-8, -60], [-3, -55], [-7, -57]], GLOW); D(-6, -58, 2, 1, GLOW); F([[8, -60], [3, -55], [7, -57]], GLOW); D(4, -58, 2, 1, GLOW);
      F([[-24, -55], [-20, -63], [-15, -66], [-17, -56]], MOSS[2]); F([[24, -55], [20, -63], [15, -66], [17, -56]], MOSS[1]); for (const q of [[-24, -77, 0], [-14, -90, 1], [19, -86, 1], [26, -73, 0]]) shard(...q);
  },
  gloop(p, atk) { // heavy, tired and very old; his treasure and his guests are still in there
    S([[-37, 1], [-34, -5], [-25, -9], [-22, -20], [-20, -33], [-13, -44], [-2, -48], [9, -45], [17, -35], [20, -21], [25, -10], [33, -6], [38, 1], [0, 3]], GOO, { sh: 11, lt: 2 }); S([[-14, -28], [-12, -38], [-5, -43], [-9, -34], [-11, -25]], [GOO[2], GOO[2], GOO[3], GOO[3]], { sh: 1, lt: 0 });
    /* inside, one tone apart */
    const g = GOO[3], q = '#4e765f'; S([[8, -24], [14, -23], [16, -18], [13, -14], [9, -14], [6, -18]], [q, q, q, g], { sh: 2 }); D(8, -20, 2, 3, GOO[1]); D(12, -20, 2, 3, GOO[1]); D(9, -13, 5, 2, q); B([[-1, -4], [4, -12], [9, -11]], 2, 2, [q, q, q, q]); for (let i = 0; i < 4; i++) B([[-16 + i, -6 - i * 3], [-10, -9 - i * 3], [-5, -5 - i * 3]], 1.6, 1, [q, q, q, q]); B([[17, -4], [25, -5]], 2, 2, [q, q, q, q]);
    B([[-28, -3], [-19, -22]], 2, 2, BLADE); L1([[-22, -20], [-16, -17]], WOOD[2]); L1([[-22, -19], [-16, -16]], WOOD[1]); B([[-19, -22], [-17, -27]], 2, 2, WOOD);
    for (const [x, h] of [[-31, 4], [-23, 7], [19, 10], [28, 5], [14, 6]]) { const j = h + (x + 40 + p * 3) % 3 - 1; D(x, -j - 1, 2, j, GOO[2]); D(x, -j - 1, 1, j, GOO[3]) }
    /* heavy lids */
    for (const d of [-11, 4]) { S([[d, -32], [d + 4, -35], [d + 8, -32], [d + 7, -28], [d + 1, -28]], [K, K, K, K], { lt: 0 }); D(d + 3, -31, 2, 2, SOUL[atk ? 3 : 2]); G([[d - 1, -36], [d + 9, -36], [d + 9, -32], [d - 1, -32]], GOO, { sh: 2, lt: 1 }) } S(atk ? [[-10, -24], [0, -27], [10, -24], [8, -14], [0, -11], [-8, -14]] : [[-7, -24], [0, -25], [7, -24], [5, -21], [-5, -21]], [K, K, K, K], { lt: 0 }); if (atk) S([[-6, -16], [0, -18], [6, -16], [0, -13]], [GOO[0], GOO[0], GOO[1], GOO[1]], { lt: 0 });
    const T = q => q.map(([x, y]) => [x * .985 + y * .17 + 2, y * .985 - x * -.17 - 46]); G(T([[-13, -1], [-15, -10], [-9, -4], [-7, -12], [-3, -4], [0, -15], [3, -4], [7, -12], [9, -4], [15, -10], [13, -1]]), GOLD, { sh: 2 }); G(T([[-13, -3], [13, -3], [13, 3], [-13, 3]]), GOLD, { sh: 6 }); for (const [x, f] of [[-8, SOUL[1]], [0, '#8c3c3c'], [8, SOUL[1]]]) { const [[a, b]] = T([[x, 0]]); D(Math.round(a) - 1, Math.round(b) - 1, 3, 2, f) }
  },
  warden(p, atk) { // all straight cuts, both hands on his sword until he raises it
    const P = STEEL, Q = CLOAK, I = ['#4a7a9c', '#7ab4cc', ICE, '#f2fcff'];
    F([[0, -62], [-17, -58], [-25, -34], [-31, 0], [-23, -6], [-17, 1], [-10, -7], [0, -2]], Q[2]); F([[0, -62], [17, -58], [25, -34], [31, 0], [23, -6], [17, 1], [10, -7], [0, -2]], Q[1]); F([[-17, -50], [-20, -20], [-17, 1], [-10, -7]], Q[1]); F([[17, -50], [20, -20], [17, 1], [10, -7]], Q[0]); L1([[-18, -56], [-25, -34], [-30, -2]], Q[3]);
    for (const d of [-1, 1]) { const x = d * 7; limb([[d * 5, -32], [x + d, -18], [x, -4]], [10, 8, 5], P); F([[x - 4, -18], [x + 0, -25], [x + 5, -18], [x, -12]], P[1]); F([[x - 4, -18], [x, -25], [x, -12]], P[3]); F([[x - 4, -5], [x + 3, -5], [x + (d > 0 ? 9 : 2), 1], [x - (d < 0 ? 10 : 3), 1]], P[1]); F([[x - 4, -5], [x, -5], [x - 1, 1], [x - (d < 0 ? 10 : 3), 1]], P[2]) }
    /* hips and chest, all points */
    F([[0, -38], [-9, -38], [-14, -21], [-6, -26], [0, -15]], P[2]); F([[0, -38], [9, -38], [14, -21], [6, -26], [0, -15]], P[1]); F([[-9, -38], [-14, -21], [-8, -28]], P[3]); L1([[-6, -26], [-4, -37]], P[0]); L1([[6, -26], [4, -37]], P[0]);
    F([[0, -60], [-13, -59], [-14, -49], [-7, -36], [0, -33]], P[2]); F([[0, -60], [13, -59], [14, -49], [7, -36], [0, -33]], P[1]); F([[-13, -59], [-14, -49], [-7, -36], [-6, -48]], P[3]); F([[14, -49], [7, -36], [0, -33], [5, -46]], P[0]); L1([[0, -58], [0, -34]], P[3]);
    const pad = d => { edge([[d * 8, -58], [d * 13, -67], [d * 30, -73], [d * 25, -57], [d * 22, -43], [d * 14, -46], [d * 9, -52]]); const a = d < 0 ? P[2] : P[1], b = d < 0 ? P[3] : P[2], e = d < 0 ? P[1] : P[0]; F([[d * 11, -53], [d * 25, -53], [d * 22, -43], [d * 14, -46]], e); F([[d * 8, -58], [d * 13, -67], [d * 30, -73], [d * 25, -57], [d * 18, -49], [d * 9, -52]], a); F([[d * 13, -67], [d * 30, -73], [d * 20, -60]], b); L1([[d * 9, -52], [d * 18, -49], [d * 25, -57]], P[0]) };
    const hand = (x, y) => { edge([[x - 4, y - 2], [x, y - 5], [x + 5, y - 2], [x + 4, y + 3], [x - 3, y + 4]]); F([[x - 4, y - 2], [x, y - 5], [x + 5, y - 2], [x + 4, y + 3], [x - 3, y + 4]], P[1]); F([[x - 4, y - 2], [x, y - 5], [x, y + 3], [x - 3, y + 4]], P[3]) };
    const sw = (x, y, a, l, w) => { const u = Math.cos(a), h = Math.sin(a), q = (f, g) => [x + u * f - h * g, y + h * f + u * g]; F([q(-12, -1.5), q(0, -1.5), q(0, 1.5), q(-12, 1.5)], WOOD[2]); F([q(-16, 0), q(-13, -2.6), q(-10, 0), q(-13, 2.6)], P[3]); edge([q(1, -w), q(l * .7, -w * .8), q(l, 0), q(l * .7, w * .8), q(1, w)]); F([q(1, -w), q(l * .7, -w * .8), q(l, 0), q(1, 0)], BLADE[1]); F([q(1, w), q(l * .7, w * .8), q(l, 0), q(1, 0)], BLADE[3]); L1([q(2, 0), q(l * .82, 0)].map(p => p.map(Math.round)), I[2]); edge([q(-2, -10), q(4, -7), q(2, 0), q(4, 7), q(-2, 10), q(-1, 0)]); F([q(-2, -10), q(4, -7), q(2, 0), q(4, 7), q(-2, 10), q(-1, 0)], P[1]); F([q(-2, 10), q(4, 7), q(2, 0), q(-1, 0)], P[3]) };
    if (!atk) { sw(0, -35, Math.PI / 2, 38, 4); limb([[17, -54], [23, -41], [4, -39]], [9, 9, 6], P, 1); limb([[-17, -54], [-23, -41], [-4, -45]], [9, 9, 6], P, 1); hand(1, -39); hand(-1, -46); pad(-1); pad(1) }
    else { limb([[-16, -54], [-25, -44], [-14, -36]], [9, 9, 6], P, 1); hand(-13, -35); sw(29, -73, -1, 33, 4); limb([[16, -56], [30, -60], [29, -73]], [9, 9, 6], P, 1); hand(29, -73); pad(-1); pad(1) }
    /* helm: a wedge with a V cut through it */
    spike([-8, -76], [-7, -82], [-19, -93], I); spike([8, -76], [7, -82], [19, -93], I);
    F([[0, -92], [-8, -80], [-9, -69], [-5, -59], [0, -53]], P[2]); F([[0, -92], [8, -80], [9, -69], [5, -59], [0, -53]], P[1]); F([[0, -92], [-8, -80], [-9, -69], [-5, -78]], P[3]); F([[9, -69], [5, -59], [0, -53], [3, -62]], P[0]);
    F([[-9, -75], [0, -69], [0, -65], [-8, -71]], K); F([[9, -75], [0, -69], [0, -65], [8, -71]], K); L1([[-7, -72], [-3, -69]], ICE); L1([[7, -72], [3, -69]], ICE); if (atk) { L1([[-7, -71], [-3, -68]], '#f2fcff'); L1([[7, -71], [3, -68]], '#f2fcff') } L1([[0, -91], [0, -54]], P[3]);
  },
  prism(p, atk) { // hood, blank mask, and a crystal held to her chest. Her ring is drawn by ring() below
    /* thin arms, held away from the body */
    const el = [16, -48], ha = [25, -37];
    if (atk) for (const d of [-1, 1]) {
      S([[d * 5, -62], [d * 10, -58], [d * (el[0] + 2), el[1] - 1], [d * (ha[0] + 1), ha[1] - 2], [d * (ha[0] - 2), ha[1] + 2], [d * (el[0] - 1), el[1] + 5], [d * 6, -50]], GOWN, { sh: d < 0 ? 2 : 4, lt: d < 0 ? 2 : 1 });
      /* sleeve hanging from the wrist */
      S([[d * (el[0] + 1), el[1]], [d * (ha[0] - 1), ha[1] + 2], [d * (ha[0] - 2), ha[1] + 11], [d * (ha[0] - 5), ha[1] + 18], [d * (el[0] - 1), el[1] + 9]], GOWN, { sh: 4, lt: 1 });
      const c = d < 0 ? 2 : 1, x = d * ha[0], y = ha[1]; D(x - 1, y - 1, 3, 3, SKIN[c]); D(x + (d < 0 ? -2 : 2), y + 1, 1, 4, SKIN[c + 1]); D(x, y + 2, 1, 4, SKIN[c]); D(x - d, y + 2, 1, 2, SKIN[c])
    }
    /* one long gown, narrow at the top, coming to a point */
    S([[-6, -64], [-8, -52], [-8, -42], [-12, -28], [-17, -13], [-11, -13], [-7, -7], [-4, -9], [0, 1], [4, -9], [8, -6], [11, -13], [17, -14], [12, -28], [8, -42], [8, -52], [6, -64]], GOWN, { sh: 8, lt: 2 });
    for (const p of [[[-5, -40], [-10, -17]], [[-2, -36], [-3, -13]], [[4, -38], [6, -13]], [[7, -40], [12, -17]]]) L1(p, GOWN[0]); L1([[-7, -38], [-13, -17]], GOWN[3]); L1([[1, -34], [1, -8]], GOWN[1]);
    D(-7, -45, 14, 2, GOLD[2]); D(-7, -44, 14, 1, GOLD[0]);
    /* hood */
    S([[-9, -62], [-11, -72], [-8, -81], [0, -85], [8, -81], [10, -72], [9, -62], [11, -54], [5, -57], [0, -53], [-6, -57], [-12, -54]], GOWN, { sh: 5, lt: 2 });
    /* a blank mask with two slits */
    const M = [[-5, -67], [-6, -73], [-4, -78], [4, -78], [6, -73], [5, -67], [0, -61]], k = SKIN[1]; S(M, [SKIN[2], SKIN[2], SKIN[2], SKIN[3]], { sh: 0, lt: 0 }); S([[1, -78], [4, -78], [6, -73], [5, -67], [1, -62]], [k, k, k, k], { lt: 0 }); DM(-4, -71, 3, 1, atk ? GEM[3] : K); if (atk) DM(-4, -72, 3, 1, K);
    D(-1, -57, 3, 3, GEM[2]); D(-1, -57, 1, 1, GEM[3]);
    D(-8, -84, 17, 5, GOLD[2]); D(-8, -84, 1, 5, GOLD[3]); D(5, -84, 4, 5, GOLD[1]); D(-8, -80, 17, 1, GOLD[1]); for (const [x, h] of [[-8, 5], [-4, 7], [0, 10], [4, 7], [8, 5]]) { D(x, -84 - h, 1, h, GOLD[x > 3 ? 2 : 3]); if (x > -8) D(x - 1, -87, 1, 3, GOLD[2]); if (x < 8) D(x + 1, -87, 1, 3, GOLD[1]) } D(0, -84, 1, 3, GEM[3]); D(-1, -83, 3, 1, GEM[3]);
    if (!atk) { S([[-6, -60], [-13, -52], [-15, -41], [-13, -27], [-8, -34], [-3, -39], [-6, -49]], GOWN, { sh: 4, lt: 2 }); S([[6, -60], [13, -52], [15, -41], [13, -27], [8, -34], [3, -39], [6, -49]], GOWN, { sh: 5, lt: 1 }); D(-7, -41, 4, 3, SKIN[2]); D(4, -41, 4, 3, SKIN[1]); crystal(0, -42, 4, 9) }
  },
  guardian(p, atk) { // a smith-knight, hands on his hammer
    const HOT = EMB[atk || p & 1 ? 3 : 2];
    S([[-19, -46], [-26, -24], [-28, -2], [0, 1], [27, -2], [25, -24], [18, -46]], [IRON[0], IRON[0], '#352a2c', '#4a3834'], { sh: 8 }); for (const [x, h] of [[-23, 20], [20, 24], [24, 12]]) D(x, -h, 1, h - 3, IRON[0]); DM(-27, -4, 5, 2, EMB[0]);
    G([[-13, -20], [-15, -5], [-17, 0], [-4, 0], [-4, -20]], IRON, { sh: 4, m: 1 }); G([[-15, -14], [-5, -14], [-5, -11], [-16, -11]], IRON, { sh: 2, m: 1 });
    S([[-17, -47], [-20, -36], [-14, -22], [0, -18], [13, -22], [19, -36], [16, -47], [0, -50]], IRON, { sh: 9, lt: 2 }); L1([[-1, -48], [-1, -24]], IRON[0]); L1([[0, -47], [0, -26]], IRON[3]); G([[-9, -25], [9, -25], [11, -6], [6, -3], [-6, -3], [-11, -6]], ['#1a161a', '#262026', '#332a2e', '#443a3c'], { sh: 5 }); D(-12, -26, 24, 3, WOOD[1]); D(-3, -27, 6, 5, GOLD[1]); D(-3, -27, 6, 1, GOLD[3]);
    for (const p of [[[-14, -42], [-10, -37], [-12, -32]], [[9, -44], [12, -38], [9, -32], [11, -28]]]) L1(p, HOT); 
    S([[-30, -34], [-29, -45], [-21, -52], [-12, -49], [-12, -40], [-19, -34]], IRON, { sh: 4, lt: 2, m: 1 }); L1([[-28, -39], [-20, -40], [-13, -43]], IRON[0]); L1([[26, -39], [18, -40], [12, -43]], IRON[0]); for (const [x, y] of [[-24, -46], [-18, -48], [18, -48], [23, -45]]) D(x, y, 1, 1, GOLD[2]);
    G([[-9, -48], [-9, -63], [-6, -67], [6, -67], [9, -63], [9, -48], [0, -45]], IRON, { sh: 5, lt: 2 }); D(-7, -60, 14, 3, K); DM(-6, -59, 4, 1, HOT); D(-1, -66, 2, 20, IRON[0]); D(-1, -66, 1, 20, IRON[3]); DM(-6, -54, 1, 5, EMB[1]); DM(-4, -54, 1, 6, EMB[1]);
    if (!atk) {
    B([[-25, -36], [-24, -29], [-9, -31]], 7, 6, IRON); B([[23, -36], [23, -29], [8, -31]], 7, 6, IRON); D(-2, -41, 5, 28, K); D(-1, -41, 3, 28, WOOD[2]); D(-1, -41, 1, 28, WOOD[3]); D(1, -41, 1, 28, WOOD[1]); D(-2, -42, 5, 3, GOLD[2]); for (const y of [-37, -31]) { S([[-6, y], [6, y], [7, y + 5], [-7, y + 5]], IRON, { sh: 3, lt: 2 }); D(-3, y + 2, 1, 3, IRON[0]); D(1, y + 2, 1, 3, IRON[0]) }
    D(-19, -14, 38, 15, K); G([[-14, -13], [14, -13], [14, 0], [-14, 0]], BLADE, { sh: 6, lt: 2 }); G([[-18, -14], [-11, -14], [-11, 1], [-18, 1]], BLADE, { sh: 3, lt: 2 }); G([[11, -14], [18, -14], [18, 1], [11, 1]], BLADE, { sh: 3, lt: 2 }); L1([[-9, -4], [-5, -8], [-1, -5], [3, -9], [8, -6]], HOT); L1([[-5, -8], [-4, -12]], EMB[1]); L1([[3, -9], [5, -12]], EMB[1]);
    } else { // hammer up
      B([[23, -38], [33, -42], [33, -54]], 8, 6, IRON); B([[-25, -38], [-32, -28], [-27, -17]], 8, 6, IRON); S([[-33, -19], [-24, -19], [-22, -12], [-28, -8], [-34, -12]], IRON, { sh: 3, lt: 2 });
      D(31, -76, 5, 46, K); D(32, -76, 3, 46, WOOD[2]); D(32, -76, 1, 46, WOOD[3]); D(34, -76, 1, 46, WOOD[1]); S([[27, -58], [39, -58], [40, -51], [27, -51]], IRON, { sh: 3, lt: 2 });
      const h = -75; D(20, h - 14, 26, 15, K); G([[24, h - 13], [42, h - 13], [42, h], [24, h]], BLADE, { sh: 5, lt: 2 }); G([[21, h - 14], [27, h - 14], [27, h + 1], [21, h + 1]], BLADE, { sh: 2, lt: 2 }); G([[39, h - 14], [45, h - 14], [45, h + 1], [39, h + 1]], BLADE, { sh: 2, lt: 2 }); L1([[28, h - 4], [31, h - 8], [34, h - 5], [38, h - 9]], EMB[3]); L1([[31, h - 8], [32, h - 11]], EMB[2]);
    }
  },
  baron(p, atk) { // a lich: hangs in the air inside his own robes
    S([[-12, -46], [-19, -30], [-20, -16], [-15, -8], [-12, -1], [-8, -8], [-3, 0], [1, -7], [6, -2], [10, -9], [16, -13], [20, -28], [12, -46]], COAT, { sh: 8, lt: 2 }); for (const p of [[[-11, -34], [-14, -14]], [[-5, -30], [-5, -9]], [[6, -30], [8, -10]], [[12, -32], [14, -16]]]) L1(p, COAT[0]); G([[-4, -44], [4, -44], [6, -14], [0, -8], [-6, -14]], WINE, { sh: 4 }); L1([[-4, -43], [-6, -14]], GOLD[1]); L1([[4, -43], [6, -14]], GOLD[1]); D(-2, -31, 4, 1, GOLD[2]); D(-2, -23, 4, 1, GOLD[2]); D(0, -33, 1, 6, GOLD[2]); D(0, -25, 1, 6, GOLD[2]);
    /* wide sleeves */
    S([[-12, -44], [-24, -36], [-33, -36], [-30, -26], [-28, -14], [-22, -22], [-13, -30]], COAT, { sh: 5, lt: 2 }); S([[12, -44], [23, -36], [32, -36], [30, -26], [27, -14], [21, -22], [12, -30]], COAT, { sh: 6, lt: 1 }); L1([[-33, -35], [-28, -15]], GOLD[1]); L1([[31, -35], [27, -15]], GOLD[1]);
    for (const d of [-1, 1]) { const x = d < 0 ? -37 : 33, f = atk ? 4 : p & 1; D(x, -37, 4, 4, BONE[2]); for (const q of [0, 2, 4]) D(x + q - (d < 0 ? 1 : 0), -40, 1, 3, BONE[2]); S([[x + 2 + (p & 2 ? 1 : -1), -53 - f], [x + 5 + f / 3, -47], [x + 4, -43], [x, -43], [x - 1 - f / 3, -47]], SOUL, { sh: 2 }) }
    S([[-17, -46], [-20, -57], [-9, -53], [-5, -45], [5, -45], [9, -53], [19, -57], [16, -46], [8, -39], [0, -42], [-8, -39]], COAT, { sh: 5, lt: 1 }); L1([[-20, -57], [-10, -52], [-5, -45]], GOLD[2]); L1([[18, -57], [8, -52], [4, -45]], GOLD[1]);
    S([[-6, -49], [-8, -57], [-5, -64], [4, -64], [7, -57], [5, -49], [3, -44], [-4, -44]], BONE, { sh: 4, lt: 2 }); DM(-6, -57, 4, 4, K); DM(-5, -56, 2, 2, SOUL[atk ? 3 : 2]); D(-1, -52, 1, 2, K); if (atk) { D(-3, -48, 6, 3, K); D(-2, -47, 4, 1, SOUL[1]) } else { D(-3, -48, 6, 1, K); for (const x of [-2, 0, 2]) D(x, -49, 1, 3, BONE[0]) }
    G([[-7, -61], [-8, -71], [-4, -65], [0, -76], [3, -65], [8, -71], [7, -61]], GOLD, { sh: 3 }); D(-1, -65, 2, 3, SOUL[2]);
  }
};
const SIZE = { rustroot: .86, warden: .88, prism: .88 }, CLOTH = { warden: 15, prism: 0, baron: 0, guardian: 20 };
/* made the first time a boss is met: [normal or attacking][frame] = [plain or flash][facing] */
const DONE = {};
const pose = (id, p, atk) => { KS = SIZE[id] || 1; LIFT = [0, 1, 1, 0][p]; SX = CLOTH[id] ?? 99; SWAY = SX < 99 ? [0, 1.4, 0, -1.4][p] : 0; const s = outlined(BW, BH, () => ART[id](p, atk)); KS = 1; LIFT = SWAY = 0; return setOf(s) };
export const bossPic = id => DONE[id] ||= [false, true].map(atk => [0, 1, 2, 3].map(p => pose(id, p, atk)));

/* ---------- what circles a boss: crystals round the Queen, skulls round the Baron ---------- */
let BITS;
const bits = () => BITS ||= {
  prism: [[2.4, 5], [2.8, 6], [3.2, 6.5], [3.6, 7.5]].map(([w, h]) => outlined(BW, BH, () => crystal(0, -40, w, h))),
  baron: [0, 0, 1, 1].map(k => outlined(BW, BH, () => { const y = -38; S([[-3, y - 3], [0, y - 6], [4, y - 3], [3, y], [1, y + 2], [-2, y]], k ? BONE : BONE.map((_, i) => BONE[Math.max(0, i - 1)]), { sh: 2 }); D(-2, y - 3, 2, 2, K); D(1, y - 3, 2, 2, K) }))
};
const RING = { prism: { n: 6, R: 35, ry: 9, y: 33, v: .9 }, baron: { n: 3, R: 29, ry: 7, y: 6, v: 1.3 } };
export function ring(m, x, y, front) {
  const o = RING[m.kind]; if (!o) return; const t = W.time * o.v * (m.rage ? 1.6 : 1);
  if (m.kind === 'prism') for (let i = 0; i < 72; i++) { const a = i / 72 * TAU + t; if (i % 12 > 2 && i % 12 < 9 && i % 3 && (Math.sin(a) > 0) === front) r(Math.round(x + Math.cos(a) * o.R), Math.round(y - o.y + Math.sin(a) * o.ry), 1, 1, GEM[front ? 2 : 1]) }
  for (let i = 0; i < o.n; i++) { const a = i / o.n * TAU + t, s = Math.sin(a); if ((s > 0) === front) pic(bits()[m.kind][Math.min(3, Math.floor((s + 1) * 2))], Math.round(x + Math.cos(a) * o.R) - X, Math.round(y - o.y + s * o.ry) - Y + (m.kind === 'prism' ? 40 : 38)) }
}

/* ---------- the engineer's turret: a plain iron gun on a tripod, with one small light ---------- */
const TQ = { k: INK, 1: '#26242e', 2: '#3e3c4a', 3: '#5c5a6a', 4: '#86869a', o: '#f0a050' };
export const TURRETBASE = sprite(['.....kkk.....', '.....k3k.....', '....k322k....', '...k3k2k2k...', '..k3kk2kk2k..', '.k3k.k2k.k2k.', 'k3k..k2k..k2k', 'kk...kkk...kk'], TQ);
const gun = sprite(['..kkkkkkk.......', '.k4444443kkkkkkk', 'k433333332444443', 'k42oo2222133332k', 'k322222221kkkkk.', '.k1111111k......', '..kkkkkkk.......'], TQ), hurt = tint(gun, '#ffffff');
export const turretGun = (x, y, a, kick, hit) => { c.save(); c.translate(x, y); c.rotate(a); if (Math.cos(a) < 0) c.scale(1, -1); c.drawImage(hit ? hurt : gun, -5 - kick, -3); c.restore() };
