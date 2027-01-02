/* Camp: furniture, wall decorations, floors and lamplight. Sizes of solid pieces are in FURN in shared/world.js */
import { G, INK, c, disc, mk, outlined, pic, pline, r, setOf, spr } from '/draw.js';
import { PETPIC } from '/petart.js';
import { CHESTLVL, lookOf } from '/shared/profile.js';
import { L, W } from '/shared/state.js';
import { FL, T, cell, thash } from '/shared/world.js';
const WD = ['#33211e', '#4d3228', '#6c4632', '#8b5f40', '#ab7c52', '#cfa572'], ST = ['#2b2833', '#403c4a', '#5a5564', '#787284', '#9a94a4'], RD = ['#4a1f2c', '#702f3a', '#95434a', '#b9655c'], GN = ['#23402f', '#35603f', '#4f8450', '#7dad66'], BL = ['#22374c', '#335872', '#4f8297', '#86b8bd'], PU = ['#2f2748', '#4a3d70', '#6b5a9c', '#9c8bc8'], CR = ['#6e5c50', '#a58d74', '#d0b998', '#efe0c0'], MT = ['#23262f', '#3b414e', '#5e6776', '#8f99a8', '#c8d0d8'], GD = ['#5f4526', '#94703a', '#cda250', '#f0d488'];
/* a block with a lit top edge and a dark foot */
const box = (x, y, w, h, P, a = 2) => { r(x, y, w, h, P[a]); r(x, y, w, 1, P[a + 1]); r(x, y, 1, h, P[a + 1]); r(x + w - 1, y + 1, 1, h - 1, P[a - 1]); r(x, y + h - 1, w, 1, P[a - 1]) };
const books = (x, y, w, h, s) => { const C = [RD[2], GN[1], BL[1], GD[1], PU[1], CR[1], RD[1], BL[2]]; for (let i = 0, k = s; i < w; k++) { const q = 2 + (k * 7) % 2, t = h - (k * 5) % 3; if (i + q > w) break; r(x + i, y + h - t, q, t, C[(k * 3) % 8]); r(x + i, y + h - t, 1, t, 'rgba(255,240,210,.22)'); r(x + i, y + h - t + 2, q, 1, 'rgba(20,12,20,.35)'); i += q } };
const jar = (x, y, f, g) => { r(x, y + 2, 5, 6, f); r(x, y + 2, 1, 6, g); r(x + 1, y, 3, 2, CR[1]); r(x + 1, y + 3, 1, 2, '#ffffff') };
const ART = {
  sofa: [50, 29, () => { box(2, 1, 45, 17, BL); r(3, 2, 43, 1, BL[3]); for (const x of [13, 24, 36]) r(x, 7, 1, 1, BL[0]); r(24, 3, 1, 12, BL[1]); box(0, 9, 7, 15, BL); r(1, 9, 5, 2, BL[3]); box(42, 9, 7, 15, BL); r(43, 9, 5, 2, BL[3]); r(7, 14, 35, 7, BL[3]); r(7, 14, 35, 1, '#a8d0cc'); r(24, 14, 1, 7, BL[1]); r(7, 20, 35, 4, BL[1]); r(7, 20, 35, 1, BL[2]); r(9, 7, 8, 8, GD[2]); r(9, 7, 8, 1, GD[3]); r(10, 9, 6, 5, GD[1]); r(33, 6, 8, 9, RD[2]); r(33, 6, 8, 1, RD[3]); r(35, 8, 4, 5, RD[1]); r(2, 24, 3, 3, WD[1]); r(44, 24, 3, 3, WD[1]) }],
  board: [42, 40, () => { r(4, 8, 3, 30, WD[1]); r(34, 8, 3, 30, WD[1]); box(1, 3, 39, 25, WD, 3); r(3, 6, 35, 19, '#a8825a'); for (let i = 0; i < 30; i++) r(4 + (i * 13) % 33, 7 + (i * 7) % 17, 1, 1, '#8e6b48'); r(0, 1, 41, 3, WD[4]); r(0, 1, 41, 1, WD[5]);
    for (const [x, y, w, h, t] of [[5, 7, 10, 13, 0], [17, 8, 9, 11, 1], [28, 7, 9, 14, 0]]) { r(x, y, w, h, CR[3]); r(x, y + h - 1, w, 1, CR[2]); for (let j = 3; j < h - 3; j += 2) r(x + 2, y + j, w - 4 - (j % 3), 1, CR[0]); r(x + (w >> 1), y, 1, 2, t ? BL[2] : RD[2]); r(x + w - 4, y + h - 4, 2, 2, RD[2]) } r(18, 21, 7, 3, GD[3]) }],
  hearth: [62, 58, () => { /* stone chimney breast with a wide mantel */
    box(8, 0, 44, 26, ST); for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { const x = 9 + i * 8 - (j % 2) * 4, w = Math.min(7, 51 - x); if (x >= 9) { r(x, 2 + j * 5, w, 4, ST[(i * 3 + j * 5) % 4 ? 2 : 3]); r(x, 5 + j * 5, w, 1, ST[1]) } }
    box(1, 24, 58, 6, WD, 3); r(3, 30, 54, 1, WD[0]);
    box(3, 31, 54, 24, ST); for (const [x, y, w] of [[4, 33, 8], [4, 38, 7], [4, 44, 8], [4, 49, 7], [48, 33, 7], [49, 38, 7], [48, 44, 7], [49, 49, 7]]) { r(x, y, w, 4, ST[3]); r(x, y + 3, w, 1, ST[1]) }
    r(14, 35, 32, 20, INK); r(16, 33, 28, 3, INK); r(16, 34, 28, 1, ST[1]); r(15, 53, 30, 2, ST[1]); pline(18, 51, 40, 48, WD[2], 3); pline(20, 47, 42, 51, WD[1], 3); r(1, 55, 58, 3, ST[1]); r(1, 55, 58, 1, ST[3]);
    r(8, 18, 4, 6, GD[2]); r(9, 15, 2, 3, CR[3]); r(47, 18, 4, 6, GD[2]); r(48, 14, 2, 4, CR[3]); box(24, 9, 13, 14, GD); r(26, 11, 9, 10, BL[1]); r(26, 17, 9, 4, GN[1]); r(31, 12, 2, 2, CR[3]); jar(16, 16, RD[2], RD[3]); books(39, 17, 7, 7, 2) }],
  books: [38, 43, () => { box(1, 1, 35, 40, WD); for (let j = 0; j < 3; j++) { r(4, 5 + j * 12, 29, 10, WD[0]); r(3, 15 + j * 12, 31, 2, WD[4]) } books(5, 6, 20, 9, 1); r(27, 8, 5, 7, GN[1]); r(26, 6, 3, 4, GN[2]); r(30, 5, 3, 5, GN[2]); r(27, 12, 5, 3, RD[2]); books(5, 18, 11, 9, 4); jar(18, 19, BL[2], BL[3]); books(24, 18, 9, 9, 7); books(5, 30, 27, 9, 9) }],
  potions: [38, 43, () => { box(1, 1, 35, 40, WD); for (let j = 0; j < 3; j++) { r(4, 5 + j * 12, 29, 10, WD[0]); r(3, 15 + j * 12, 31, 2, WD[4]) } jar(6, 7, RD[2], RD[3]); jar(12, 7, BL[2], BL[3]); jar(19, 7, GN[2], GN[3]); jar(26, 7, PU[2], PU[3]); r(6, 20, 9, 7, CR[1]); r(6, 20, 9, 1, CR[3]); jar(18, 19, GD[2], GD[3]); jar(25, 19, RD[1], RD[3]); jar(6, 31, GN[1], GN[3]); r(14, 32, 8, 7, WD[3]); r(14, 34, 8, 1, WD[1]); jar(26, 31, BL[1], BL[3]) }],
  table: [30, 24, () => { r(4, 10, 3, 12, WD[1]); r(22, 10, 3, 12, WD[1]); box(1, 7, 27, 6, WD, 3); r(2, 8, 25, 1, WD[5]); r(5, 3, 5, 5, CR[2]); r(10, 4, 2, 3, CR[1]); r(5, 3, 5, 1, WD[1]); r(15, 6, 9, 2, BL[1]); r(15, 5, 4, 1, CR[3]); r(20, 5, 4, 1, CR[3]) }],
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
/* ---------- armchairs, seen from the side so two can face each other. The front is drawn again over whoever sits in one ---------- */
const chairBack = P => { /* a tall, rounded, buttoned back */
  r(4, 1, 5, 1, P[2]); r(3, 2, 8, 1, P[3]); r(2, 3, 10, 20, P[1]); r(3, 3, 8, 19, P[2]); r(3, 3, 2, 18, P[3]); r(10, 4, 2, 17, P[1]); r(6, 7, 1, 1, P[0]); r(8, 11, 1, 1, P[0]); r(6, 15, 1, 1, P[0]); r(11, 5, 3, 5, P[2]); r(12, 5, 2, 1, P[3]); r(12, 9, 2, 1, P[1]);
  r(10, 12, 14, 3, P[1]); r(10, 12, 14, 1, P[2]); r(9, 15, 16, 4, P[3]); r(9, 15, 16, 1, '#f0d4b4'); r(24, 16, 1, 3, P[2]) };
const chairFront = P => { /* the near arm, rolled at the end, and the skirt below the seat */
  r(5, 19, 20, 7, P[1]); r(5, 25, 20, 1, P[0]); r(5, 17, 18, 5, P[2]); r(4, 15, 20, 3, P[3]); r(4, 15, 20, 1, '#e8b89c'); r(22, 14, 4, 6, P[2]); r(22, 14, 4, 1, P[3]); r(23, 16, 2, 2, GD[2]); r(6, 21, 18, 1, GD[1]); for (let x = 7; x < 24; x += 3) r(x, 22, 1, 2, P[0]); r(5, 26, 3, 3, WD[1]); r(21, 26, 3, 3, WD[1]); r(5, 26, 1, 3, WD[3]); r(21, 26, 1, 3, WD[3]) };
const mirror = s => mk(s.width, s.height, () => { c.translate(s.width, 0); c.scale(-1, 1); c.drawImage(s, 0, 0) });
const CHAIRS = {}, chair = (k, front) => CHAIRS[k + front] ||= (s => k === 'chairR' ? mirror(s) : s)(outlined(28, 30, () => { const P = k === 'chairR' ? GN : RD; if (!front) chairBack(P); chairFront(P) }));
/* ---------- plants and flowers. dry: they hang their heads until someone waters them ---------- */
const pot = (x, y, w, h, P) => { r(x + 1, y + 3, w - 2, h - 3, P[2]); r(x + 1, y + 3, 2, h - 3, P[3]); r(x + w - 3, y + 3, 2, h - 3, P[1]); r(x, y, w, 3, P[3]); r(x, y + 2, w, 1, P[1]); r(x + 2, y + h - 1, w - 4, 1, P[0]); r(x + 1, y, w - 2, 1, '#3a2a24') };
const leafC = dry => dry ? ['#4a4526', '#6e6636', '#93884a', '#b5a862'] : GN;
const stalk = (x, y, X, Y, dry) => { const L = leafC(dry); pline(x, y, X, Y, L[1], 2) };
const head = { rose: (x, y) => { r(x - 2, y - 2, 5, 5, '#a82f42'); r(x - 1, y - 2, 3, 1, '#e86a72'); r(x - 2, y - 1, 1, 3, '#d8485a'); r(x, y, 2, 1, '#6e1c30'); r(x - 1, y + 1, 2, 1, '#d8485a') }, tulip: (x, y, i) => { const P = [['#e8a838', '#ffd66a'], ['#d0608a', '#f4a0b8'], ['#8a6ac0', '#bca0ea']][i % 3]; r(x - 2, y - 2, 5, 5, P[0]); r(x - 2, y - 3, 1, 2, P[1]); r(x, y - 3, 1, 2, P[1]); r(x + 2, y - 3, 1, 2, P[0]); r(x - 2, y - 1, 1, 3, P[1]) }, daisy: (x, y) => { r(x - 2, y, 5, 1, '#f4f0e4'); r(x, y - 2, 1, 5, '#f4f0e4'); r(x - 1, y - 1, 3, 3, '#dcd6c8'); r(x, y, 1, 1, '#f0b840'); r(x - 1, y, 1, 1, '#f0b840') } };
const flowers = (k, x0, list, dry) => list.forEach(([x, y], i) => { const X = x + (dry ? (x > x0 ? 2 : -2) : 0), Y = y + (dry ? 6 : 0), L = leafC(dry); stalk(x0 + (x - x0) * .35, 21, X, Y, dry); r(Math.round((x0 + X) / 2) - 1, Math.round((21 + Y) / 2), 3, 2, L[2]); r(Math.round((x0 + X) / 2) - 1, Math.round((21 + Y) / 2), 2, 1, L[3]); if (dry) { r(X - 1, Y - 1, 3, 3, '#8a6a4a'); r(X - 1, Y - 1, 2, 1, '#b08a62') } else head[k](X, Y, i) });
const POTS = {
  plant: d => { pot(4, 20, 12, 10, RD); const L = leafC(d); for (const [a, b] of [[3, 8], [16, 7], [10, 2], [1, 15], [18, 14]]) { const y = b + (d ? 7 : 0); pline(10, 20, a, y, L[1], 3); pline(10, 20, a, y, L[2], 1) } for (const [x, y] of [[3, 7], [16, 6], [10, 2], [1, 13], [17, 13], [7, 9], [13, 10]]) { const Y = y + (d ? 7 : 0); r(x - 1, Y - 1, 4, 4, L[2]); r(x - 1, Y - 1, 3, 1, L[3]) } },
  fern: d => { pot(4, 21, 12, 9, BL); const L = leafC(d); for (const k of [-1, 1]) for (const [w, h] of [[9, 9], [8, 15], [4, 18], [9, 3]]) for (let t = 0; t <= 1; t += .07) { const x = 10 + k * w * t, y = 21 - h * Math.sin(t * (d ? 2.9 : 2.1)) * 1.05; r(x, y, 1, 3, L[2]); r(x, y, 1, 1, L[t > .5 ? 3 : 1]) } },
  rose: d => { pot(4, 21, 12, 9, CR); flowers('rose', 10, [[4, 13], [15, 11], [10, 6], [8, 14], [13, 17]], d) },
  tulip: d => { pot(4, 21, 12, 9, PU); flowers('tulip', 10, [[4, 10], [10, 5], [16, 9]], d) },
  daisy: d => { pot(4, 21, 12, 9, GD); flowers('daisy', 10, [[3, 12], [8, 7], [14, 6], [17, 13], [11, 13], [6, 16]], d) },
  planter: d => { r(1, 20, 38, 10, WD[3]); r(1, 20, 38, 1, WD[5]); r(1, 29, 38, 1, WD[1]); r(1, 25, 38, 1, WD[2]); for (const x of [10, 20, 30]) r(x, 21, 1, 9, WD[2]); r(2, 20, 36, 1, '#3a2a24'); for (const [x0, k, l] of [[7, 'rose', [[4, 13], [9, 10]]], [16, 'tulip', [[14, 11], [19, 9]]], [25, 'daisy', [[23, 12], [28, 10]]], [34, 'tulip', [[32, 12], [37, 11]]]]) flowers(k, x0, l, d) }
};
const PLANT = {}, potArt = (k, d) => PLANT[k + d] ||= outlined(k === 'planter' ? 40 : 20, 32, () => POTS[k](d));
const DROP = outlined(8, 10, () => { r(3, 0, 1, 2, '#8fe0f8'); r(2, 2, 3, 2, '#6cc0ee'); r(1, 4, 5, 3, '#4a9ae0'); r(2, 7, 3, 1, '#3f86d0'); r(2, 4, 1, 2, '#e6fbff') });
/* ---------- pets: standing, moving and blinking, made from one picture each ---------- */
const row = (s, n) => n > 0 ? '.'.repeat(n) + s.slice(0, -n) : n < 0 ? s.slice(-n) + '.'.repeat(-n) : s;
const MOVES = {
  /* legs pass each other and the tip of the tail swings */
  cat: a => { const n = a.length, top = /^\.{5}/.test(a[0]) ? 4 : 2, two = a[n - 2].match(/[^.]+/g).length > 2; return a.map((s, j) => { if (j < top) return row(s.slice(0, 5), 1) + s.slice(5); if (j < n - (two ? 2 : 1)) return s; let k = 0; const o = [...'.'.repeat(s.length)]; for (const m of s.matchAll(/[^.]+/g)) { const d = k++ % 2 ? -1 : 1; [...m[0]].forEach((ch, i) => o[m.index + i + d] = ch) } return o.join('') }) },
  /* squashed: one row lower and a little wider at the bottom */
  slime: a => { const n = a.length, k = n - 8; return a.filter((_, j) => j !== k).map((s, j) => j >= n - 5 ? s[0] + s + s[0] : '.' + s + '.') },
  /* little wings out */
  owl: a => a.map((s, j) => { const w = { 8: ['bb', 'bb'], 9: ['bbb', 'bbb'], 10: ['.bb', 'bb.'] }[j] || ['...', '...']; return w[0].padStart(3, '.') + s + w[1].padEnd(3, '.') }),
  /* wings beat down, or the whole body ripples if it has none */
  drake: a => {
    const w = a[0].length; if (a.length < 12) return a.concat('.'.repeat(w)).map((_, j, l) => [...'.'.repeat(w)].map((_, x) => { const d = x > 11 ? 0 : Math.round(Math.sin(x * .75)); return l[j - d]?.[x] || '.' }).join(''));
    const o = a.map(s => [...s]), wing = o.slice(0, 7).map(l => l.slice(2, 12)); for (let j = 0; j < 7; j++) for (let x = 2; x < 12; x++) o[j][x] = '.';
    for (let j = 0; j < 3; j++) for (let x = 0; x < 10; x++) { const q = wing[j * 2 + 1][x]; if (q !== '.') o[j + 4][x + 2] = q } return o.map(l => l.join(''));
  }
};
const blink = a => a.map((s, j) => s.replace(/e+/g, (m, x) => a[j + 1]?.[x] === 'e' ? s[x - 1].repeat(m.length) : '#'.repeat(m.length)));
/* a size smaller, in the same pixels: these columns and rows are left out. Eyes, noses and markings stay whole */
const SMALLER = { cat: [[1, 7], [3, 10]], slime: [[1, 7], [8]], owl: [[1, 12], [5, 13]], drake: null }, ODDCUT = { slime0: [[1, 8], [8]], slime3: [[1, 7], [4]], slime5: [[2, 7], [10]], slime6: [[2, 7], [4]], slime7: [[1, 7], [11]], cat4: [[1, 7], [3, 7]], owl3: [[1, 12], [11, 13]] };
const dull = (a, i) => Math.min(...[i - 1, i + 1].map(k => [...a[i]].reduce((n, ch, x) => n + (ch !== a[k][x]), 0))), turn = a => [...a[0]].map((_, x) => a.map(s => s[x]).join(''));
const dullest = (a, n) => { const out = []; while (out.length < n) { let b = 1; for (let i = 1, q = 99; i < a.length - 1; i++) { const d = out.some(o => Math.abs(o - i) < 2) ? 99 : dull(a, i); if (d < q) { q = d; b = i } } out.push(b) } return out };
function shrink(k, l, a, frames) {
  const [cx, cy] = ODDCUT[k + l] || SMALLER[k] || [dullest(turn(a), 2), dullest(a, 1)];
  return frames.map(f => { const o = (f[0].length - a[0].length) / 2, low = f.length < a.length ? a.length - 8 : 99; return f.filter((_, j) => !cy.includes(j >= low ? j + 1 : j)).map(s => [...s].filter((_, x) => !cx.includes(x - o)).join('')) });
}
const PETART = {};
export const petArt = (k, l = 0) => PETART[k + l] ||= (([a, m]) => shrink(k, l, a, [a, MOVES[k](a), blink(a)]).map(q => setOf(outlined(q[0].length + 2, q.length + 2, () => spr(q, 1, 1, { ...m, '#': INK })))))(PETPIC[k][l] || PETPIC[k][0]);
export function drawPet(p) {
  const t = W.time, fly = p.kind === 'drake', hop = p.kind === 'owl' || p.kind === 'slime', x = Math.round(p.x), y = Math.round(p.y), A = petArt(p.kind, p.look), u = (t * 3.2) % 1, jump = hop && p.go ? Math.round(Math.sin(u * Math.PI) * 5) : 0,
    q = fly ? Math.floor(t * (p.go ? 9 : 5)) % 2 : hop ? p.go ? p.kind === 'owl' ? +(jump > 1) : +(jump < 2) : (t + p.look * .7) % 3.4 < .14 ? 2 : p.kind === 'slime' ? Math.floor(t * 2) % 2 : 0 : p.go ? Math.floor(t * 9) % 2 : (t + .9) % 3.1 < .14 ? 2 : 0,
    s = A[q][0][p.face < 0 ? 1 : 0], up = fly ? 9 + Math.round(Math.sin(t * 4) * 2) : jump;
  r(x - 5, y - 1, 11, 2, 'rgba(20,16,28,.3)'); pic(s, x - Math.floor(s.width / 2), y - s.height - up + 1);
}
const CAN = outlined(20, 15, () => { r(5, 4, 9, 9, MT[2]); r(5, 4, 9, 1, MT[4]); r(5, 4, 2, 9, MT[3]); r(5, 12, 9, 1, MT[1]); pline(13, 10, 18, 4, MT[3], 2); r(16, 2, 3, 2, MT[4]); pline(5, 5, 2, 8, MT[3], 1); pline(2, 8, 5, 11, MT[3], 1); r(7, 1, 5, 1, MT[3]); r(6, 2, 1, 2, MT[3]); r(12, 2, 1, 2, MT[3]) });
/* what a hero in camp carries, or sits in */
export const drawCan = (x, y, flip) => { const s = flip ? CAN2 : CAN; pic(s, x + (flip ? -20 : 1), y - 17) };
const CAN2 = mk(CAN.width, CAN.height, () => { c.translate(CAN.width, 0); c.scale(-1, 1); c.drawImage(CAN, 0, 0) });
export function seatFront(h) { const k = h.sit === 2 ? 'chairR' : 'chairL', s = chair(k, 1), x = Math.round(h.x) + (h.sit === 2 ? 2 : -2); pic(s, x - Math.floor(s.width / 2), Math.round(h.y - .5) - s.height + 1) }
const STASH = [0, 1].map(open => outlined(32, 28, () => { box(2, 13, 28, 13, WD, 3); if (open) { r(2, 3, 28, 6, WD[1]); r(2, 3, 28, 1, WD[3]); r(3, 9, 26, 5, INK); r(5, 12, 22, 2, GD[0]) } else { box(2, 6, 28, 8, WD, 4); r(4, 5, 24, 1, WD[5]) } for (const x of [5, 24]) { r(x, open ? 3 : 5, 3, open ? 6 : 9, MT[2]); r(x, 14, 3, 12, MT[2]); r(x, 14, 1, 12, MT[3]) } r(2, 25, 28, 1, MT[1]); r(13, 12, 6, 7, GD[2]); r(13, 12, 6, 1, GD[3]); r(15, 14, 2, 3, INK) }));
const CHAIN = mk(34, 30, () => { for (const [a, b, d, e] of [[3, 8, 31, 26], [31, 8, 3, 26]]) for (let t = 0; t <= 1; t += .09) { const x = a + (d - a) * t, y = b + (e - b) * t; r(x - 1, y - 1, 4, 3, INK); r(x, y, 2, 1, MT[4]) } r(13, 13, 9, 9, INK); r(14, 15, 7, 6, GD[2]); r(14, 15, 7, 1, GD[3]); r(17, 17, 1, 3, INK); r(15, 12, 5, 1, MT[4]); r(15, 13, 1, 2, MT[4]); r(19, 13, 1, 2, MT[4]) });
/* a slanted sheet of metal */
function G4(p, P) { const [a, b, d, e] = p, y0 = a[1], y1 = d[1]; for (let y = y0; y <= y1; y++) { const t = (y - y0) / (y1 - y0), l = Math.round(a[0] + (e[0] - a[0]) * t), q = Math.round(b[0] + (d[0] - b[0]) * t); r(l, y, q - l + 1, 1, P[2]); r(l, y, 3, 1, P[3]); r(q - 3, y, 4, 1, P[1]) } }
const PIC = {}, art = k => PIC[k] ||= outlined(ART[k][0], ART[k][1], ART[k][2]);
const glow = (x, y, R, a) => { c.globalAlpha = a; disc(x, y, R, '#ff9a3a'); disc(x, y, Math.round(R * .6), '#ff9a3a'); c.globalAlpha = 1 };
const flames = (x, y, w, h) => { for (let i = 0; i < w; i += 2) { const q = Math.sin(W.time * 9 + i * 1.7) * .5 + .5, e = 1 - Math.abs(i - w / 2) / (w / 2), t = Math.round(h * (.35 + .65 * e) * (.65 + .35 * q)); r(x + i, y - t, 2, t, '#c8451f'); r(x + i, y - Math.round(t * .7), 2, Math.round(t * .7), '#f28a3a'); if (e > .3) r(x + i, y - Math.round(t * .4), 2, Math.round(t * .4), '#ffd66a') } };
/* solid furniture. x: its middle, b: where it touches the floor */
export function drawFurn(p) {
  const pot1 = p.pot !== undefined && L.things.find(t => t.kind === 'plant' && t.who === p.pot), dry = pot1 && !pot1.off, me = G.acct, stash = p.k === 'stash';
  const s = p.pot !== undefined ? potArt(p.k, dry ? 1 : 0) : p.k === 'chairL' || p.k === 'chairR' ? chair(p.k, 0) : stash ? STASH[me?.freebie ? 1 : 0] : art(p.k), x = Math.round(p.x + p.w / 2), b = p.y + p.h, X = x - Math.floor(s.width / 2); r(X + 1, b - 1, s.width - 2, 3, 'rgba(20,16,28,.3)'); pic(s, X, b - s.height + 1);
  if (dry) { const q = Math.round(Math.sin(W.time * 3 + p.pot) * 1.5), y = b - 33 + q; c.globalAlpha = .18; disc(x, y + 5, 9, '#8fe0f8'); c.globalAlpha = 1; pic(DROP, x - 5, y) }
  if (stash) { if ((me?.level || 0) < CHESTLVL) pic(CHAIN, X, b - 29); else if (!me.freebie && !me.carry) { c.globalAlpha = .12 + .05 * Math.sin(W.time * 4); disc(x, b - 12, 19, '#f0c750'); c.globalAlpha = 1 } }
  if (p.k === 'board' && me?.quests?.l.some(q => q.ready)) { const y = b - 54 + Math.round(Math.sin(W.time * 4) * 1.5); r(x - 2, y, 5, 9, INK); r(x - 1, y + 1, 3, 4, '#f0c750'); r(x - 1, y + 6, 3, 2, '#f0c750') }
  if (p.k === 'hearth') { glow(x, b - 10, 34 + Math.floor(W.time * 7) % 2, .08); flames(X + 18, b - 5, 24, 15) }
  if (p.k === 'candles') for (const [a, q] of [[2, 25], [8, 27], [14, 25]]) { r(X + a, b - q + (a === 8 ? 0 : 0) - 1, 2, 2 + Math.floor(W.time * 6 + a) % 2, '#ffd66a') }
  if (p.k === 'furnace') { glow(X + 20, b - 12, 30 + Math.floor(W.time * 9) % 2, .1); flames(X + 11, b - 6, 19, 13); for (const a of [12, 17, 22, 27]) r(X + a, b - 22, 1, 16, MT[1]); for (let i = 0; i < 4; i++) { const u = (W.time * .5 + i / 4) % 1; c.globalAlpha = .35 * (1 - u); disc(X + 20 + Math.sin(u * 5 + i) * 4, b - 66 - u * 20, 3 + u * 4, '#a8a0b0'); c.globalAlpha = 1 } }
  if (p.k === 'anvil') { c.globalAlpha = .14; disc(X + 16, b - 21, 11, '#ff9a3a'); c.globalAlpha = 1; for (let i = 0; i < 3; i++) { const u = (W.time * .9 + i * .33) % 1; if (u < .5) r(X + 14 + (i - 1) * u * 24, b - 23 - Math.sin(u * 6.28) * 9, 1, 1, '#ffe08a') } }
  if (p.k === 'quench') for (let i = 0; i < 3; i++) { const u = (W.time * .45 + i / 3) % 1; c.globalAlpha = .3 * (1 - u); disc(X + 15 + Math.sin(u * 6 + i * 2) * 3, b - 20 - u * 16, 2 + u * 3, '#dce8ee'); c.globalAlpha = 1 }
}
/* a cat, asleep by the fire. Its side rises and falls, and an ear twitches now and then */
const CATS = {}, napper = l => CATS[l] ||= (([, m]) => [0, 1].map(k => outlined(22, 13, () => { const y = 3 - k; r(3, y + 2, 15, 8 + k, m.a); r(5, y, 11, 3, m.a); r(5, y, 9, 1, m.c || m.a); for (const x of [8, 11, 14]) r(x, y, 1, 4, m.b); r(1, 5, 7, 6, m.a); r(1, 3, 2, 2, m.a); r(5, 3, 2, 2, m.a); r(2, 8, 2, 1, INK); r(5, 8, 2, 1, INK); r(4, 10, 14, 1, m.b); r(16, 6, 4, 4, m.b); r(8, 10, 9, 1, m.c || m.a) })))(PETPIC.cat[l]);
export function drawCanSpot(t) { if (G.me?.can) return; r(t.x - 6, t.y, 13, 2, 'rgba(20,16,28,.3)'); pic(CAN, t.x - 10, t.y - 14) }
/* the teleporter: a ring of old stones set into the floor, with runes that light up in turn */
let PAD = null;
const padArt = () => PAD ||= mk(66, 48, () => {
  oval(33, 24, 32, 22, [[0, INK], [1, '#5a4c60'], [2, '#8d7d92'], [3, '#75667c'], [8, '#4a3d52'], [9, INK], [10, '#1d3440'], [12, '#23485a'], [17, '#1d3440'], [18, '#2c6478'], [19, '#1b3a4a']]);
    for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2; for (let q = 0; q < 6; q++) r(33 + Math.cos(a) * (31 - q), 24 + Math.sin(a) * (21 - q), 1, 1, '#4a3d52') }
    for (const [x, y] of [[6, 18], [52, 9], [14, 40], [58, 30]]) { r(x, y, 2, 1, '#6fa04a'); r(x + 1, y + 1, 2, 1, '#4f7a3a') }
});
/* ---------- the camp teleporter: a dark hole in the floor with a faint whirl of light, a big crystal floating over it, small ones circling and rings of light spinning up round it ---------- */
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), mixC = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('') };
const WHIRL = {}, TURNS = 16;
/* half a turn in 16 pictures; both arms look the same, so it never jumps. Deep and dark at the edge, glowing in the middle */
const whirl = (w, h, a, b) => WHIRL[w + a + b] ||= (() => {
  const C = [mixC(a, '#0c1226', .84), mixC(a, '#0c1226', .68), mixC(a, '#0c1226', .46), mixC(a, '#0c1226', .2), b, mixC(b, '#ffffff', .6), '#ffffff'];
  return Array.from({ length: TURNS }, (_, f) => mk(w * 2 + 3, h * 2 + 3, () => { for (let y = -h; y <= h; y++) for (let x = -w; x <= w; x++) {
    const X = x / (w + .4), Y = y / (h + .4), d = Math.hypot(X, Y); if (d > 1) continue; const arm = .5 + .5 * Math.sin(2 * Math.atan2(Y, X) + 7 * Math.sqrt(d) + f / TURNS * Math.PI * 2), v = arm ** 2 * (1.05 - d) * 1.15 + Math.max(0, .36 - d) * 2.2 - Math.max(0, d - .8) * .6;
    r(x + w + 1, y + h + 1, 1, 1, C[Math.max(0, Math.min(6, Math.floor(v * 7 + .55)))]) } })) })();
const shard = (x, y, a, b) => { r(x - 2, y - 3, 5, 7, INK); r(x - 1, y - 4, 3, 9, INK); r(x - 1, y - 2, 3, 5, a); r(x, y - 3, 1, 7, a); r(x - 1, y - 2, 1, 4, b); r(x, y - 3, 1, 2, '#ffffff') };
const ellipse = (x, y, w, h, f) => { for (let j = -h; j <= h; j++) { const q = Math.round(Math.sqrt(1 - (j / (h + .5)) ** 2) * w); r(x - q, y + j, q * 2 + 1, 1, f) } };
/* the big crystal. Each row: pixels to the left, to the right, and where the ridge between the light and dark side runs */
const GEM = [[0, 1, 0], [1, 1, 0], [2, 2, 0], [3, 2, 0], [3, 3, 1], [4, 4, 1], [5, 4, 1], [5, 5, 1], [5, 5, 1], [5, 5, 2], [5, 5, 2], [6, 5, 2], [6, 5, 1], [5, 5, 1], [5, 4, 1], [4, 4, 1], [4, 3, 1], [3, 3, 0], [3, 2, 0], [2, 2, 0], [1, 1, 0], [1, 0, 0]], ICE = ['#e4f8ff', '#a9e2f5', '#6fbfe0', '#3f8fb8', '#2a678c'];
let GEMPIC = null;
const gemPic = () => GEMPIC ||= outlined(15, 24, () => { GEM.forEach(([a, b, m], j) => { const y = j + 1, low = j > 13; r(7 - a, y, a + m + 1, 1, ICE[low ? 2 : 1]); if (m < b) { r(8 + m, y, b - m, 1, ICE[low ? 4 : 3]); if (j) r(7 + m, y, 1, 1, ICE[low ? 1 : 0]) } if (a > 1) r(7 - a, y, 1, 1, ICE[low ? 1 : 0]) });
  r(4, 11, 2, 1, ICE[3]); r(5, 12, 1, 2, ICE[3]); r(11, 9, 1, 2, ICE[2]) });
const PADW = 21, PADH = 12, GLOWA = '#2f86c0', GLOWB = '#8fe8ff';
const nearPad = d => G.me && Math.hypot(G.me.x - d.x, (G.me.y - d.y) * 1.45) < 44;
const RUNES = ['x.x|.x.|x.x', 'xx.|.xx|.x.', '.x.|xxx|.x.', 'x..|xxx|..x', 'xxx|x..|xxx', '.xx|x..|.xx', 'x.x|xxx|x.x', 'xx.|x.x|xx.'].map(s => s.split('|'));
/* the part set into the floor, under everyone's feet */
function drawPad(d) {
  const t = W.time, x = d.x, y = d.y, near = nearPad(d);
  c.globalAlpha = .055 + .008 * Math.sin(t * 1.5); disc(x, y, 42, '#4aa8d0'); disc(x, y, 36, '#4aa8d0'); c.globalAlpha = 1; pic(padArt(), x - 33, y - 24);
  RUNES.forEach((R, i) => { const a = (i + .5) / 8 * Math.PI * 2 - Math.PI / 2, X = Math.round(x + Math.cos(a) * 26.5), Y = Math.round(y + Math.sin(a) * 17), on = near || Math.floor(t * 6) % 8 === i || Math.floor(t * 6 + 7) % 8 === i; r(X - 2, Y - 2, 5, 5, '#3a2f44'); R.forEach((s, j) => [...s].forEach((ch, k) => { if (ch === 'x') r(X + k - 1, Y + j - 1, 1, 1, on ? '#d5f6ff' : '#5aa8c0') })) });
/* a deep hole with a soft light at the bottom, and a faint whirl turning in it */
  ellipse(x, y, PADW, PADH, INK); ellipse(x, y, PADW - 1, PADH - 1, '#10182c'); ellipse(x, y + 1, PADW - 4, PADH - 3, '#13243a'); ellipse(x, y + 1, PADW - 9, PADH - 6, '#193a56'); ellipse(x, y + 1, 7, 3, '#25597c'); ellipse(x, y + 1, 4, 1, '#4595b8');
  c.globalAlpha = .3; pic(whirl(PADW, PADH, '#2a74a6', '#7fd2ec')[Math.floor(t * (near ? 16 : 8)) % TURNS], x - PADW - 1, y - PADH - 1); c.globalAlpha = 1;
}
/* the part that stands up, so heroes can walk in front of it and behind it */
export function drawPadTop(d) {
  const t = W.time, x = d.x, y = d.y, sp = nearPad(d) ? 2 : 1, up = Math.round(Math.sin(t * 1.5) * 1.6);
  const half = front => {
    for (let i = 0; i < 3; i++) { const q = (t * .28 * sp + i / 3) % 1, k = 1 - q * .42, Y = y - q * 44, n = 132, off = Math.floor(t * 22 * (i % 2 ? 1 : -1)); c.globalAlpha = Math.min(1, q * 8) * (1 - q) * .8;
      for (let m = 0; m < n; m++) { const a = m / n * Math.PI * 2; if (Math.sin(a) > 0 === front && (m + off + 9999) % 11 < 6) r(x + Math.cos(a) * PADW * k, Y + Math.sin(a) * PADH * k, 1, 1, i % 2 ? '#ffffff' : GLOWB) } } c.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { const a = t * .9 * sp + i / 6 * Math.PI * 2, s = Math.sin(a); if (s >= 0 === front) shard(Math.round(x + Math.cos(a) * (PADW + 7)), Math.round(y + s * (PADH + 5) - 9 + Math.sin(t * 2.4 + i * 1.7) * 2), GLOWA, GLOWB) } };
  half(false); pic(gemPic(), x - 7, y - 27 - up); half(true);
  for (let i = 0; i < 4; i++) { const q = (t * .25 * sp + i / 4) % 1, a = i * 2.4; c.globalAlpha = (1 - q) * .6; r(x + Math.cos(a) * PADW * .8, y + Math.sin(a) * PADH * .8 - q * 34, 1, q < .5 ? 2 : 1, i % 3 ? GLOWB : '#ffffff') } c.globalAlpha = 1;
}
export function drawDeco(d) {
  if (d.k === 'cat') { if (G.acct?.pet === 'cat') return;  r(d.x - 9, d.y - 1, 19, 3, 'rgba(20,16,28,.3)'); pic(napper(lookOf(G.acct, 'cat'))[Math.sin(W.time * 1.6) > 0 ? 1 : 0], d.x - 11, d.y - 12); const u = (W.time * .3) % 1; if (u < .7) { c.globalAlpha = 1 - u; r(d.x - 9 - u * 4, d.y - 14 - u * 12, 3, 1, '#efe0c0'); r(d.x - 8 - u * 4, d.y - 13 - u * 12, 1, 1, '#efe0c0'); r(d.x - 9 - u * 4, d.y - 12 - u * 12, 3, 1, '#efe0c0'); c.globalAlpha = 1 } }
  if (d.k === 'pad') drawPad(d);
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
