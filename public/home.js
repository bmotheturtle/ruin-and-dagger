/* Camp: furniture, wall decorations, floors and lamplight. Sizes of solid pieces are in FURN in shared/world.js */
import { INK, c, disc, mk, outlined, pic, pline, r } from '/draw.js';
import { L, W } from '/shared/state.js';
import { FL, T, cell, thash } from '/shared/world.js';
const WD = ['#33211e', '#4d3228', '#6c4632', '#8b5f40', '#ab7c52', '#cfa572'], ST = ['#2b2833', '#403c4a', '#5a5564', '#787284', '#9a94a4'], RD = ['#4a1f2c', '#702f3a', '#95434a', '#b9655c'], GN = ['#23402f', '#35603f', '#4f8450', '#7dad66'], BL = ['#22374c', '#335872', '#4f8297', '#86b8bd'], PU = ['#2f2748', '#4a3d70', '#6b5a9c', '#9c8bc8'], CR = ['#6e5c50', '#a58d74', '#d0b998', '#efe0c0'], MT = ['#23262f', '#3b414e', '#5e6776', '#8f99a8', '#c8d0d8'], GD = ['#5f4526', '#94703a', '#cda250', '#f0d488'];
/* a block with a lit top edge and a dark foot */
const box = (x, y, w, h, P, a = 2) => { r(x, y, w, h, P[a]); r(x, y, w, 1, P[a + 1]); r(x, y, 1, h, P[a + 1]); r(x + w - 1, y + 1, 1, h - 1, P[a - 1]); r(x, y + h - 1, w, 1, P[a - 1]) };
const books = (x, y, w, h, s) => { const C = [RD[2], GN[1], BL[1], GD[1], PU[1], CR[1], RD[1], BL[2]]; for (let i = 0, k = s; i < w; k++) { const q = 2 + (k * 7) % 2, t = h - (k * 5) % 3; if (i + q > w) break; r(x + i, y + h - t, q, t, C[(k * 3) % 8]); r(x + i, y + h - t, 1, t, 'rgba(255,240,210,.22)'); r(x + i, y + h - t + 2, q, 1, 'rgba(20,12,20,.35)'); i += q } };
const jar = (x, y, f, g) => { r(x, y + 2, 5, 6, f); r(x, y + 2, 1, 6, g); r(x + 1, y, 3, 2, CR[1]); r(x + 1, y + 3, 1, 2, '#ffffff') };
const ART = {
  hearth: [62, 58, () => { /* stone chimney breast with a wide mantel */
    box(8, 0, 44, 26, ST); for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { const x = 9 + i * 8 - (j % 2) * 4, w = Math.min(7, 51 - x); if (x >= 9) { r(x, 2 + j * 5, w, 4, ST[(i * 3 + j * 5) % 4 ? 2 : 3]); r(x, 5 + j * 5, w, 1, ST[1]) } }
    box(1, 24, 58, 6, WD, 3); r(3, 30, 54, 1, WD[0]);
    box(3, 31, 54, 24, ST); for (const [x, y, w] of [[4, 33, 8], [4, 38, 7], [4, 44, 8], [4, 49, 7], [48, 33, 7], [49, 38, 7], [48, 44, 7], [49, 49, 7]]) { r(x, y, w, 4, ST[3]); r(x, y + 3, w, 1, ST[1]) }
    r(14, 35, 32, 20, INK); r(16, 33, 28, 3, INK); r(16, 34, 28, 1, ST[1]); r(15, 53, 30, 2, ST[1]); pline(18, 51, 40, 48, WD[2], 3); pline(20, 47, 42, 51, WD[1], 3); r(1, 55, 58, 3, ST[1]); r(1, 55, 58, 1, ST[3]);
    r(8, 18, 4, 6, GD[2]); r(9, 15, 2, 3, CR[3]); r(47, 18, 4, 6, GD[2]); r(48, 14, 2, 4, CR[3]); box(24, 9, 13, 14, GD); r(26, 11, 9, 10, BL[1]); r(26, 17, 9, 4, GN[1]); r(31, 12, 2, 2, CR[3]); jar(16, 16, RD[2], RD[3]); books(39, 17, 7, 7, 2) }],
  chair: [24, 27, () => { box(3, 1, 17, 15, RD); r(5, 3, 13, 9, RD[2]); for (const x of [7, 11, 15]) r(x, 6, 1, 1, RD[0]); box(1, 11, 5, 12, RD); box(17, 11, 5, 12, RD); r(6, 14, 11, 7, RD[3]); r(6, 14, 11, 1, '#d08872'); r(6, 20, 11, 3, RD[1]); r(2, 23, 3, 3, WD[1]); r(18, 23, 3, 3, WD[1]) }],
  chair2: [24, 27, () => { box(3, 1, 17, 15, GN); r(5, 3, 13, 9, GN[1]); for (const x of [7, 11, 15]) r(x, 6, 1, 1, GN[0]); box(1, 11, 5, 12, GN); box(17, 11, 5, 12, GN); r(6, 14, 11, 7, GN[2]); r(6, 14, 11, 1, GN[3]); r(6, 20, 11, 3, GN[0]); r(7, 9, 8, 7, GD[2]); r(8, 10, 6, 5, GD[1]); r(2, 23, 3, 3, WD[1]); r(18, 23, 3, 3, WD[1]) }],
  books: [38, 43, () => { box(1, 1, 35, 40, WD); for (let j = 0; j < 3; j++) { r(4, 5 + j * 12, 29, 10, WD[0]); r(3, 15 + j * 12, 31, 2, WD[4]) } books(5, 6, 20, 9, 1); r(27, 8, 5, 7, GN[1]); r(26, 6, 3, 4, GN[2]); r(30, 5, 3, 5, GN[2]); r(27, 12, 5, 3, RD[2]); books(5, 18, 11, 9, 4); jar(18, 19, BL[2], BL[3]); books(24, 18, 9, 9, 7); books(5, 30, 27, 9, 9) }],
  potions: [38, 43, () => { box(1, 1, 35, 40, WD); for (let j = 0; j < 3; j++) { r(4, 5 + j * 12, 29, 10, WD[0]); r(3, 15 + j * 12, 31, 2, WD[4]) } jar(6, 7, RD[2], RD[3]); jar(12, 7, BL[2], BL[3]); jar(19, 7, GN[2], GN[3]); jar(26, 7, PU[2], PU[3]); r(6, 20, 9, 7, CR[1]); r(6, 20, 9, 1, CR[3]); jar(18, 19, GD[2], GD[3]); jar(25, 19, RD[1], RD[3]); jar(6, 31, GN[1], GN[3]); r(14, 32, 8, 7, WD[3]); r(14, 34, 8, 1, WD[1]); jar(26, 31, BL[1], BL[3]) }],
  plant: [20, 32, () => { box(5, 20, 10, 9, RD, 2); r(4, 19, 12, 3, RD[3]); for (const [a, b, d, e] of [[10, 20, 3, 8], [10, 20, 16, 7], [10, 20, 10, 2], [10, 20, 1, 15], [10, 20, 18, 14]]) { pline(a, b, d, e, GN[1], 3); pline(a, b, d, e, GN[2], 1) } for (const [x, y] of [[3, 7], [16, 6], [10, 2], [1, 13], [17, 13], [7, 9], [13, 10]]) { r(x - 1, y - 1, 4, 4, GN[2]); r(x - 1, y - 1, 3, 1, GN[3]) } }],
  table: [30, 24, () => { r(4, 10, 3, 12, WD[1]); r(22, 10, 3, 12, WD[1]); box(1, 7, 27, 6, WD, 3); r(2, 8, 25, 1, WD[5]); r(5, 3, 5, 5, CR[2]); r(10, 4, 2, 3, CR[1]); r(5, 3, 5, 1, WD[1]); r(15, 6, 9, 2, BL[1]); r(15, 5, 4, 1, CR[3]); r(20, 5, 4, 1, CR[3]) }],
  sofa: [48, 26, () => { box(2, 1, 43, 15, BL); r(23, 3, 1, 12, BL[1]); box(0, 9, 6, 13, BL); box(41, 9, 6, 13, BL); r(6, 13, 35, 7, BL[3]); r(6, 13, 35, 1, '#a8d0cc'); r(23, 13, 1, 7, BL[1]); r(6, 19, 35, 3, BL[1]); r(9, 7, 8, 8, GD[2]); r(10, 8, 6, 6, GD[1]); r(32, 6, 8, 9, RD[2]); r(33, 7, 6, 7, RD[1]); r(2, 22, 3, 3, WD[1]); r(42, 22, 3, 3, WD[1]) }],
  sacks: [28, 22, () => { for (const [x, y, w, h] of [[14, 6, 12, 14], [1, 5, 13, 15], [8, 9, 12, 12]]) { box(x, y, w, h, CR, 1); r(x + 3, y - 3, w - 6, 3, CR[1]); r(x + 2, y - 1, w - 4, 1, WD[2]) } }],
  hay: [32, 22, () => { box(1, 3, 29, 17, GD, 2); for (let i = 0; i < 26; i++) r(2 + (i * 11) % 26, 5 + (i * 7) % 14, 3, 1, GD[i % 2 ? 1 : 3]); r(8, 3, 2, 17, WD[2]); r(21, 3, 2, 17, WD[2]) }],
  arrows: [18, 28, () => { box(3, 13, 11, 13, WD); r(3, 16, 11, 1, MT[2]); r(3, 23, 11, 1, MT[2]); for (const [x, y] of [[4, 4], [7, 1], [10, 3], [12, 6]]) { r(x, y + 3, 1, 10, WD[4]); r(x - 1, y, 3, 4, x % 2 ? RD[3] : CR[3]) } }],
  candles: [18, 30, () => { r(8, 10, 2, 17, MT[2]); r(8, 10, 1, 17, MT[3]); r(4, 26, 10, 2, MT[2]); r(3, 9, 12, 2, MT[2]); r(2, 5, 2, 5, CR[3]); r(8, 3, 2, 7, CR[3]); r(14, 5, 2, 5, CR[3]) }],
  /* ---- the workshop ---- */
  furnace: [58, 66, () => { /* brick furnace with a hood, a pot of molten metal and bellows */
    box(12, 0, 16, 20, ST); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) r(13 + i * 8 - (j % 2) * 0, 1 + j * 5, 6, 4, ST[(i + j) % 2 ? 2 : 3]);
    G4([[10, 18], [30, 18], [40, 30], [0, 30]], MT); r(0, 30, 41, 3, MT[3]); r(0, 32, 41, 1, MT[1]);
    box(1, 33, 39, 30, ST); for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = 2 + i * 7 - (j % 2) * 3, a = Math.max(2, x), w = Math.min(39, x + 6) - a; if (w > 1) { r(a, 34 + j * 5, w, 4, [RD[1], '#7d3f3c', '#8c4b42', RD[0]][(i * 2 + j * 3) % 4]); r(a, 34 + j * 5, w, 1, 'rgba(255,220,190,.18)') } }
    r(9, 42, 23, 16, INK); r(11, 40, 19, 2, INK); r(9, 41, 23, 1, ST[3]); r(8, 58, 25, 2, MT[2]); for (const x of [12, 17, 22, 27]) r(x, 42, 1, 16, MT[1]);
    box(42, 45, 13, 8, WD); r(41, 47, 2, 4, MT[3]); for (const x of [45, 48, 51]) r(x, 46, 1, 7, WD[1]); r(53, 41, 2, 5, WD[4]); r(44, 53, 2, 9, WD[1]); r(52, 53, 2, 9, WD[1]) }],
  anvil: [30, 28, () => { box(9, 17, 12, 9, WD, 2); r(9, 19, 12, 1, MT[2]); r(9, 24, 12, 1, MT[2]); r(11, 12, 8, 5, MT[1]); r(4, 7, 22, 5, MT[2]); r(4, 7, 22, 1, MT[4]); r(1, 8, 4, 2, MT[3]); r(5, 12, 19, 1, MT[1]); r(8, 5, 17, 2, '#ff9a3a'); r(8, 5, 17, 1, '#ffe08a'); r(5, 5, 3, 2, WD[3]) }],
  bench: [58, 40, () => { /* tools, a vice, a plan and a half-built blade */
    r(4, 22, 4, 16, WD[1]); r(50, 22, 4, 16, WD[1]); r(8, 31, 42, 3, WD[1]); box(1, 16, 56, 7, WD, 3); r(2, 17, 54, 1, WD[5]); for (const x of [14, 27, 41]) r(x, 18, 1, 5, WD[2]);
    box(12, 25, 12, 7, WD); r(17, 28, 3, 1, GD[2]); r(28, 27, 6, 4, MT[2]); r(36, 26, 8, 5, CR[1]);
    r(5, 11, 14, 6, BL[2]); r(5, 11, 14, 1, BL[3]); r(7, 13, 8, 1, CR[3]); r(7, 15, 5, 1, CR[3]); r(23, 14, 13, 2, MT[4]); r(23, 15, 13, 1, MT[2]); r(20, 13, 3, 4, GD[2]); r(17, 14, 3, 2, WD[3]);
    r(40, 9, 7, 7, MT[2]); r(40, 9, 7, 1, MT[4]); r(42, 6, 3, 3, MT[3]); r(47, 11, 4, 2, MT[3]); jar(52, 8, GD[1], GD[3]) }],
  grind: [26, 30, () => { r(3, 16, 3, 12, WD[2]); r(19, 16, 3, 12, WD[2]); r(3, 23, 19, 2, WD[1]); disc(12, 12, 9, ST[2]); disc(12, 11, 7, ST[3]); disc(12, 12, 6, ST[2]); disc(12, 12, 2, MT[1]); r(12, 12, 11, 2, MT[3]); r(22, 9, 2, 6, WD[4]) }],
  quench: [24, 27, () => { box(2, 9, 19, 16, WD); for (const x of [6, 11, 16]) r(x, 10, 1, 14, WD[1]); r(2, 13, 19, 1, MT[3]); r(2, 21, 19, 1, MT[3]); r(2, 7, 19, 5, INK); r(3, 8, 17, 3, BL[2]); r(5, 8, 7, 1, BL[3]); r(14, 0, 2, 10, MT[4]); r(13, 2, 4, 1, GD[2]) }],
  coal: [32, 18, () => { for (const [x, y, w] of [[3, 10, 7], [9, 8, 8], [17, 9, 7], [23, 11, 6], [7, 4, 7], [14, 3, 8], [20, 6, 6], [12, 12, 8]]) { r(x, y, w, 5, MT[0]); r(x, y, w - 2, 1, MT[2]); r(x, y + 1, 1, 2, MT[1]) } r(24, 2, 2, 9, WD[3]); r(22, 10, 6, 5, MT[2]) }],
  ingots: [30, 20, () => { box(1, 13, 27, 5, WD); const I = (x, y, P) => { r(x, y, 8, 4, P[2]); r(x + 1, y, 6, 1, P[3]); r(x, y + 3, 8, 1, P[1]) }; I(2, 9, MT); I(11, 9, MT); I(20, 9, GD); I(6, 5, MT); I(15, 5, GD); I(11, 1, GD) }],
  parts: [42, 45, () => { box(1, 1, 39, 42, WD); for (let j = 0; j < 3; j++) { r(4, 5 + j * 13, 33, 10, WD[0]); r(3, 15 + j * 13, 35, 2, WD[4]) } for (let i = 0; i < 4; i++) { const x = 5 + i * 8; box(x, 8, 7, 7, WD, 3); r(x + 2, 6, 3, 3, [MT[3], CR[3], GD[2], PU[3]][i]) } jar(6, 20, PU[2], PU[3]); jar(13, 20, GD[2], GD[3]); r(20, 24, 14, 4, MT[2]); r(20, 24, 14, 1, MT[4]); r(24, 20, 6, 4, MT[3]); for (let i = 0; i < 5; i++) { disc(8 + i * 6, 37, 2, i % 2 ? CR[1] : BL[3]) } }],
};
/* a slanted sheet of metal */
function G4(p, P) { const [a, b, d, e] = p, y0 = a[1], y1 = d[1]; for (let y = y0; y <= y1; y++) { const t = (y - y0) / (y1 - y0), l = Math.round(a[0] + (e[0] - a[0]) * t), q = Math.round(b[0] + (d[0] - b[0]) * t); r(l, y, q - l + 1, 1, P[2]); r(l, y, 3, 1, P[3]); r(q - 3, y, 4, 1, P[1]) } }
const PIC = {}, art = k => PIC[k] ||= outlined(ART[k][0], ART[k][1], ART[k][2]);
const glow = (x, y, R, a) => { c.globalAlpha = a; disc(x, y, R, '#ff9a3a'); disc(x, y, Math.round(R * .6), '#ff9a3a'); c.globalAlpha = 1 };
const flames = (x, y, w, h) => { for (let i = 0; i < w; i += 2) { const q = Math.sin(W.time * 9 + i * 1.7) * .5 + .5, e = 1 - Math.abs(i - w / 2) / (w / 2), t = Math.round(h * (.35 + .65 * e) * (.65 + .35 * q)); r(x + i, y - t, 2, t, '#c8451f'); r(x + i, y - Math.round(t * .7), 2, Math.round(t * .7), '#f28a3a'); if (e > .3) r(x + i, y - Math.round(t * .4), 2, Math.round(t * .4), '#ffd66a') } };
/* solid furniture. x: its middle, b: where it touches the floor */
export function drawFurn(p) {
  const s = art(p.k), x = Math.round(p.x + p.w / 2), b = p.y + p.h, X = x - Math.floor(s.width / 2); r(X + 1, b - 1, s.width - 2, 3, 'rgba(20,16,28,.3)'); pic(s, X, b - s.height + 1);
  if (p.k === 'hearth') { glow(x, b - 10, 34 + Math.floor(W.time * 7) % 2, .08); flames(X + 18, b - 5, 24, 15) }
  if (p.k === 'candles') for (const [a, q] of [[2, 25], [8, 27], [14, 25]]) { r(X + a, b - q + (a === 8 ? 0 : 0) - 1, 2, 2 + Math.floor(W.time * 6 + a) % 2, '#ffd66a') }
  if (p.k === 'furnace') { glow(X + 20, b - 12, 30 + Math.floor(W.time * 9) % 2, .1); flames(X + 11, b - 6, 19, 13); for (const a of [12, 17, 22, 27]) r(X + a, b - 22, 1, 16, MT[1]); for (let i = 0; i < 4; i++) { const u = (W.time * .5 + i / 4) % 1; c.globalAlpha = .35 * (1 - u); disc(X + 20 + Math.sin(u * 5 + i) * 4, b - 66 - u * 20, 3 + u * 4, '#a8a0b0'); c.globalAlpha = 1 } }
  if (p.k === 'anvil') { c.globalAlpha = .14; disc(X + 16, b - 21, 11, '#ff9a3a'); c.globalAlpha = 1; for (let i = 0; i < 3; i++) { const u = (W.time * .9 + i * .33) % 1; if (u < .5) r(X + 14 + (i - 1) * u * 24, b - 23 - Math.sin(u * 6.28) * 9, 1, 1, '#ffe08a') } }
  if (p.k === 'quench') for (let i = 0; i < 3; i++) { const u = (W.time * .45 + i / 3) % 1; c.globalAlpha = .3 * (1 - u); disc(X + 15 + Math.sin(u * 6 + i * 2) * 3, b - 20 - u * 16, 2 + u * 3, '#dce8ee'); c.globalAlpha = 1 }
}
/* a cat, asleep by the fire. Its side rises and falls, and an ear twitches now and then */
const CAT = [0, 1].map(k => outlined(22, 13, () => { const y = 3 - k; r(3, y + 2, 15, 8 + k, '#d08a4a'); r(5, y, 11, 3, '#d08a4a'); r(5, y, 9, 1, '#e8ac6c'); for (const x of [8, 11, 14]) r(x, y, 1, 4, '#a8642e'); r(1, 5, 7, 6, '#d08a4a'); r(1, 3, 2, 2, '#d08a4a'); r(5, 3, 2, 2, '#d08a4a'); r(2, 8, 2, 1, INK); r(5, 8, 2, 1, INK); r(4, 10, 14, 1, '#a8642e'); r(16, 6, 4, 4, '#a8642e'); r(8, 10, 9, 1, '#e8ac6c') }));
export function drawDeco(d) {
  if (d.k === 'cat') { r(d.x - 9, d.y - 1, 19, 3, 'rgba(20,16,28,.3)'); pic(CAT[Math.sin(W.time * 1.6) > 0 ? 1 : 0], d.x - 11, d.y - 12); const u = (W.time * .3) % 1; if (u < .7) { c.globalAlpha = 1 - u; r(d.x - 9 - u * 4, d.y - 14 - u * 12, 3, 1, '#efe0c0'); r(d.x - 8 - u * 4, d.y - 13 - u * 12, 1, 1, '#efe0c0'); r(d.x - 9 - u * 4, d.y - 12 - u * 12, 3, 1, '#efe0c0'); c.globalAlpha = 1 } }
  if (d.k === 'lantern') { const s = Math.round(Math.sin(W.time * 1.3 + d.x) * 1); r(d.x, d.y - 60, 1, 14, MT[0]); r(d.x - 4 + s, d.y - 47, 9, 12, INK); r(d.x - 3 + s, d.y - 46, 7, 2, MT[2]); r(d.x - 3 + s, d.y - 44, 7, 7, '#f0b050'); r(d.x - 1 + s, d.y - 43, 3, 5, '#ffeeb0'); r(d.x - 3 + s, d.y - 37, 7, 1, MT[2]); c.globalAlpha = .1; disc(d.x + s, d.y - 41, 17, '#ffb858'); c.globalAlpha = 1 }
}

/* ---------- painted once into the floor picture ---------- */
const FLOORS = { hall: ['#8d6444', '#96694a', '#845c40', '#66452f'], trade: ['#8d6444', '#96694a', '#845c40', '#66452f'], heroes: ['#7a5142', '#835848', '#724a3c', '#553329'], train: ['#8a6a4a', '#93724f', '#806244', '#664b34'], forge: ['#5d5862', '#66606b', '#544f5a', '#3d3944'] };
function floorAt(type, i, j) {
  const F = FLOORS[type] || FLOORS.hall, x = i * T, y = j * T;
  if (type === 'forge') { for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const q = thash(i * 2 + a, j * 2 + b, 5), X = x + a * 8, Y = y + b * 8; r(X, Y, 8, 8, F[3]); r(X, Y, 7, 7, F[q % 3]); r(X, Y, 7, 1, '#746e79'); if (q > 92) { r(X + 2, Y + 3, 3, 1, F[3]); r(X + 4, Y + 4, 1, 2, F[3]) } } return }
  for (let b = 0; b < 2; b++) { const Y = y + b * 8, row = j * 2 + b, cut = (thash(row, 3, 7) % 5) * 16, id = Math.floor((x + cut) / 80), q = thash(id, row, 9); r(x, Y, 16, 8, F[q % 3]); r(x, Y + 7, 16, 1, F[3]); r(x, Y, 16, 1, 'rgba(255,225,180,.09)'); if ((x + cut) % 80 === 0) { r(x, Y, 1, 7, F[3]); r(x + 2, Y + 2, 1, 1, F[3]); r(x + 2, Y + 5, 1, 1, F[3]) } if (q % 4 === i % 4) r(x + 3 + q % 6, Y + 2 + q % 3, 6, 1, 'rgba(50,25,15,.22)'); if (q % 23 === i % 23) { r(x + 6, Y + 3, 3, 2, F[3]) } }
}
const oval = (cx, cy, rx, ry, rows) => rows.forEach(([k, f]) => { const a = rx - k, b = ry - k; for (let j = -b; j <= b; j++) { const h = Math.floor(Math.sqrt(1 - (j / (b + .5)) ** 2) * a); r(cx - h, cy + j, h * 2, 1, f) } });
const carpet = (x, y, w, h, P, z) => { r(x, y, w, h, P[0]); r(x + 2, y + 2, w - 4, h - 4, P[2]); r(x + 4, y + 4, w - 8, h - 8, P[1]); r(x + 6, y + 6, w - 12, 1, z); r(x + 6, y + h - 7, w - 12, 1, z); r(x + 6, y + 6, 1, h - 12, z); r(x + w - 7, y + 6, 1, h - 12, z); for (let i = x + 14; i < x + w - 12; i += 14) { const m = y + (h >> 1); r(i, m - 3, 1, 7, z); r(i - 3, m, 7, 1, z); r(i - 1, m - 1, 3, 3, P[3]) } for (let i = y + 1; i < y + h - 1; i += 2) { r(x - 2, i, 2, 1, CR[2]); r(x + w, i, 2, 1, CR[2]) } };
const WALL = { /* x: middle, y: foot of the wall */
  window(x, y) { r(x - 12, y - 21, 24, 20, INK); r(x - 11, y - 20, 22, 18, WD[3]); r(x - 9, y - 18, 18, 14, '#2c3a62'); r(x - 9, y - 9, 18, 5, '#1f2a49'); r(x - 6, y - 16, 4, 4, '#f2e8c0'); for (const [a, b] of [[2, -15], [6, -12], [5, -17], [-1, -10]]) r(x + a, y + b, 1, 1, '#e8e4f0'); r(x - 1, y - 18, 1, 14, WD[4]); r(x - 9, y - 11, 18, 1, WD[4]); r(x - 13, y - 21, 5, 18, RD[1]); r(x + 8, y - 21, 5, 18, RD[1]); r(x - 13, y - 21, 1, 18, RD[2]); r(x + 8, y - 21, 1, 18, RD[2]); r(x - 14, y - 23, 28, 2, GD[1]); r(x - 12, y - 2, 24, 2, WD[4]) },
  banner(x, y, k) { const P = [GN, PU, GD, CR, BL, RD][k]; r(x - 7, y - 23, 14, 2, WD[4]); r(x - 6, y - 21, 12, 17, INK); r(x - 5, y - 21, 10, 15, P[1]); r(x - 5, y - 21, 2, 15, P[2]); r(x - 5, y - 6, 4, 2, P[1]); r(x + 1, y - 6, 4, 2, P[1]); r(x - 1, y - 18, 3, 7, P[3]); r(x - 3, y - 16, 7, 3, P[3]) },
  painting(x, y) { r(x - 12, y - 20, 24, 16, INK); r(x - 11, y - 19, 22, 14, GD[2]); r(x - 9, y - 17, 18, 10, '#c98a5a'); r(x - 9, y - 11, 18, 4, GN[1]); r(x - 5, y - 14, 6, 4, ST[2]); r(x - 3, y - 16, 2, 2, ST[3]); r(x + 5, y - 15, 2, 2, CR[3]) },
  lights(x, y, n) { for (let i = 0; i < n; i++) { const X = x + i * 28; for (let k = 0; k < 28; k++) r(X + k, y - 24 + Math.round(Math.sin(k / 28 * Math.PI) * 6), 1, 1, INK); for (const k of [5, 14, 23]) { const Y = y - 23 + Math.round(Math.sin(k / 28 * Math.PI) * 6); r(X + k - 1, Y, 3, 4, INK); r(X + k - 1, Y, 3, 3, ['#ffd66a', '#f28a5a', '#a8d88a'][(i + k) % 3]); r(X + k - 1, Y, 1, 1, '#fff6d8') } } },
  tools(x, y) { r(x - 32, y - 23, 64, 21, INK); r(x - 31, y - 22, 62, 19, WD[2]); for (let i = 0; i < 4; i++) r(x - 31, y - 18 + i * 5, 62, 1, WD[1]); r(x - 31, y - 22, 62, 1, WD[4]);
    r(x - 27, y - 19, 8, 4, MT[3]); r(x - 24, y - 15, 2, 9, WD[4]); r(x - 14, y - 19, 2, 13, MT[3]); r(x - 11, y - 19, 2, 13, MT[3]); r(x - 13, y - 12, 3, 2, MT[4]); r(x - 5, y - 18, 11, 5, MT[4]); for (let i = 0; i < 5; i++) r(x - 5 + i * 2, y - 13, 1, 1, MT[2]); r(x + 6, y - 19, 4, 7, WD[4]); r(x + 14, y - 19, 3, 3, MT[3]); r(x + 14, y - 14, 3, 8, MT[3]); r(x + 13, y - 19, 1, 3, MT[3]); r(x + 21, y - 19, 7, 7, MT[2]); r(x + 23, y - 17, 3, 3, WD[2]); r(x + 24, y - 12, 1, 6, MT[2]) },
  plan(x, y) { r(x - 11, y - 21, 22, 17, INK); r(x - 10, y - 20, 20, 15, BL[1]); r(x - 10, y - 20, 20, 1, BL[2]); pline(x - 6, y - 8, x + 5, y - 17, CR[3], 1); pline(x - 5, y - 13, x - 1, y - 8, CR[3], 1); r(x + 3, y - 10, 5, 1, BL[3]); r(x + 3, y - 8, 4, 1, BL[3]); r(x - 11, y - 21, 2, 2, RD[3]); r(x + 9, y - 21, 2, 2, RD[3]) },
  shields(x, y) { for (const [d, P] of [[-9, RD], [9, BL]]) { r(x + d - 6, y - 19, 13, 9, INK); r(x + d - 4, y - 11, 9, 5, INK); r(x + d - 5, y - 18, 11, 8, P[2]); r(x + d - 3, y - 10, 7, 3, P[2]); r(x + d - 5, y - 18, 11, 1, P[3]); r(x + d, y - 18, 1, 11, GD[2]); r(x + d - 5, y - 15, 11, 1, GD[2]) } }
};
export function paintHome() {
  const roomOf = (i, j) => L.rooms.find(q => i >= q.x0 && i <= q.x1 && j >= q.y0 && j <= q.y1);
  for (let j = 0; j < L.MH; j++) for (let i = 0; i < L.MW; i++) if (cell(i, j) === FL) { floorAt(roomOf(i, j)?.type || (i > 47 && j > 24 ? 'forge' : 'hall'), i, j); if (cell(i, j - 1) !== FL) r(i * T, j * T, 16, 4, 'rgba(20,10,20,.35)') }
  for (const [k, ...a] of L.rugs) k === 'oval' ? oval(...a) : carpet(...a.slice(0, 4), { RD, GN, BL, PU }[a[4]], GD[2]);
  for (const [x, y] of L.rings) { oval(x, y, 22, 14, [[0, WD[1]], [1, GD[1]], [3, GD[2]], [7, GD[1]], [8, GD[2]]]); for (let i = 0; i < 40; i++) { const a = i * 2.4, q = Math.sqrt(i / 40); r(x + Math.cos(a) * 20 * q, y + Math.sin(a) * 12 * q, 3, 1, GD[i % 2 ? 3 : 1]) } }
  for (const [x, y] of L.soot) for (let i = 0; i < 90; i++) { const a = i * 2.4, q = Math.sqrt(i / 90); r(x + Math.cos(a) * 34 * q, y + Math.sin(a) * 15 * q, 2, 1, i % 9 ? 'rgba(20,14,22,.4)' : '#b4502a') }
  for (const [k, x, y, ...a] of L.wall) WALL[k](Math.round(x), y, ...a);
  /* lamplight: dark corners, warm middle, mixed in with a fine dither */
  const w = L.MW * T, D = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (const q of L.rooms.concat(L.halls)) {
    const x0 = q.x0 * T, y0 = q.y0 * T - 16, W2 = (q.x1 - q.x0 + 1) * T, H2 = (q.y1 - q.y0 + 1) * T + 16, near = L.lights.filter(l => l[0] > x0 - l[2] && l[0] < x0 + W2 + l[2] && l[1] > y0 - l[2] && l[1] < y0 + H2 + l[2]), im = c.getImageData(x0, y0, W2, H2), d = im.data;
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { let s = 0; for (const [a, b, R] of near) { const e = 1 - Math.hypot(x + x0 - a, (y + y0 - b) * 1.15) / R; if (e > 0) s += e } const t = Math.min(1, s * .85 + .12) * 6 + (D[(y & 3) * 4 + (x & 3)] / 16 - .5) * .9, k = Math.max(0, Math.min(6, Math.round(t))) / 6, i = (y * W2 + x) * 4; d[i] *= .5 + .56 * k; d[i + 1] *= .43 + .55 * k; d[i + 2] *= .56 + .34 * k }
    c.putImageData(im, x0, y0)
  }
}
