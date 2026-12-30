/* Rules used by BOTH the server (which decides) and the browser (which predicts
   your own hero so movement feels instant). Nothing here draws or trusts anyone. */
export const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const TICK = 60, DT = 1 / TICK;
export const T = 16, MW = 52, MH = 21, FL = 1, WL = 2;
export const MAX = { hp: 5, sh: 3, en: 100 }, SHIELD_WAIT = 6, SHIELD_RATE = .5;
export const MAX_PARTY = 4;
/* buttons sent with every input */
export const B = { fire: 1, dash: 2, swap: 4, grab: 8 };

/* ---------- map ---------- */
export const grid = new Uint8Array(MW * MH);
export const cell = (x, y) => x < 0 || y < 0 || x >= MW || y >= MH ? 0 : grid[y * MW + x];
const carve = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y * MW + x] = FL };
carve(2, 7, 9, 13); carve(10, 9, 13, 11); carve(14, 2, 37, 18); carve(38, 9, 41, 11); carve(42, 7, 49, 13);
for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (!cell(x, y)) {
  let n = false;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (cell(x + i, y + j) === FL) n = true;
  if (n) grid[y * MW + x] = WL;
}
export const ROOM = { x0: 14 * T, y0: 2 * T, x1: 38 * T, y1: 19 * T };
export const STAIRS = { x: 47.5 * T, y: 10.5 * T };
export const makeGates = () => [{ x: 13, open: true, t: 0 }, { x: 38, open: false, t: 1 }];
export function makeProps() {
  const out = [], gx = (x, y) => [ROOM.x0 + x * T, ROOM.y0 + y * T];
  const box = (kind, x, y, w, h, extra) => out.push({ id: out.length, kind, x, y, w, h, ...extra });
  [[4, 4], [18, 4], [4, 13], [18, 13]].forEach(([a, b]) => { const [x, y] = gx(a, b); box('tree', x + 4, y + 8, 16, 8) });
  [[10, 3], [11, 3], [11, 4], [12, 13], [13, 13], [12, 12], [22, 2], [22, 3]].forEach(([a, b]) => { const [x, y] = gx(a, b); box('crate', x, y + 4, 16, 12, { hp: 5, fl: 0 }) });
  [[8, 8], [15, 8]].forEach(([a, b]) => { const [x, y] = gx(a, b); box('fire', x + 1, y + 6, 14, 8) });
  return out;
}

/* ---------- numbers for characters and weapons (the art lives in public/game.js) ---------- */
export const CHARACTERS = { wanderer: { name: 'Wanderer', ability: { name: 'Dash', cd: 1.6, time: .19, speed: 340 } } };
export const WEAPONS = {
  sword: { name: 'Sword', melee: true, cd: .36, dmg: 3, cost: 0, range: 31 },
  blunder: { name: 'Blunderbuss', ox: 5, oy: 4, mx: 18, my: 3, cd: .75, dmg: 1.4, cost: 4, n: 5, sp: .5, v: 190, life: .42, kick: 4 },
  blaster: { name: 'Crystal blaster', ox: 6, oy: 5, mx: 20, my: 3, cd: .16, dmg: 1, cost: 1, n: 1, sp: .1, v: 230, life: 1.1, kick: 1 },
};
export const weaponOf = H => WEAPONS[H.slots[H.cur]];

/* ---------- collisions; w is {gates, props} ---------- */
export function blocked(w, x, y, hw, hh) {
  for (let j = Math.floor((y - hh) / T); j <= Math.floor((y + hh - .01) / T); j++) for (let i = Math.floor((x - hw) / T); i <= Math.floor((x + hw - .01) / T); i++) {
    if (cell(i, j) !== FL) return true;
    for (const g of w.gates) if (!g.open && i === g.x && j >= 9 && j <= 11) return true;
  }
  return w.props.some(p => x + hw > p.x && x - hw < p.x + p.w && y + hh > p.y && y - hh < p.y + p.h);
}
export function move(w, e, dx, dy, hw, hh) {
  let hit = false; const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3));
  for (let i = 0; i < n; i++) {
    if (!blocked(w, e.x + dx / n, e.y, hw, hh)) e.x += dx / n; else hit = true;
    if (!blocked(w, e.x, e.y + dy / n, hw, hh)) e.y += dy / n; else hit = true;
  }
  return hit;
}

/* ---------- hero ---------- */
export const newHero = (x = 4 * T, y = 10.5 * T) => ({
  x, y, hp: MAX.hp, sh: MAX.sh, en: MAX.en, inv: 0, quiet: 9, vx: 0, vy: 0, flip: false, who: 'wanderer',
  acd: 0, ready: 0, dash: 0, dx: 0, dy: 0, kx: 0, ky: 0, aim: 0, walk: 0, moving: false,
  slots: ['sword', null], cur: 0, cd: 0, sw: -1, kick: 0, state: 'ok', st: 0, second: true, fl: 0,
});
export const pivot = (H, ang, flip, gun) => {
  const side = (gun ? 8 : 9) * Math.max(0, -Math.sin(ang));
  return { x: Math.round(H.x) + (flip ? (gun ? -1 : 1) - side : (gun ? 0 : -2) + side), y: Math.round(H.y) - 7 };
};
/* does the current sword swing reach this point? */
export function inSwing(H, x, y, pad) {
  const dx = x - H.x, dy = y - (H.y - 7), d = Math.hypot(dx, dy); let q = Math.atan2(dy, dx) - H.aim; q = Math.atan2(Math.sin(q), Math.cos(q));
  return d < weaponOf(H).range + pad && (Math.abs(q) < 1.3 || d < 11);
}
/* does a player's shot touch a mob standing at x, y, hopping z high? */
export const touches = (s, x, y, z) => Math.abs(s.x - x) < 9 && Math.abs(s.y - (y - 6 - z)) < 9;
export const pushOf = w => w.melee ? 150 : w.n > 1 ? 75 : 30;
export const crateAt = (w, x, y) => w.props.find(p => p.kind === 'crate' && x > p.x - 1 && x < p.x + p.w + 1 && y > p.y - 1 && y < p.y + p.h + 1);
/* same number on both sides, so predicted shots line up with the server's */
const spread = s => { const n = Math.sin(s * 127.1 + 3.7) * 43758.5453; return n - Math.floor(n) - .5 };

/* Input: {s: number, mx, my: -1..1, aim: radians, b: buttons}. Always exactly one DT long,
   so nobody can move faster by claiming more time has passed. "on" receives what happened. */
export function stepHero(w, H, inp, on = {}) {
  const dt = DT, who = CHARACTERS[H.who];
  if (H.acd > 0 && (H.acd -= dt) <= 0) H.ready = .25;
  H.ready -= dt; H.inv -= dt; H.fl -= dt; H.quiet += dt; H.kick = Math.max(0, H.kick - dt * 22);
  const drag = Math.pow(.0015, dt); H.kx *= drag; H.ky *= drag;
  if (H.state === 'kneel') {
    H.st += dt; H.moving = false; H.vx = H.vy = H.dash = 0;
    if (H.st > 1.7) { H.state = 'ok'; H.hp = 1; H.sh = MAX.sh; H.inv = 2; on.rise?.(H) }
    return;
  }
  if (H.state !== 'ok') { H.st += dt; return }

  H.cd -= dt;
  let { mx, my } = inp; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l }
  if (inp.b & B.dash && H.acd <= 0 && H.dash <= 0) {
    H.dash = who.ability.time; H.acd = who.ability.cd;
    H.dx = l > .1 ? inp.mx / l : Math.cos(H.aim); H.dy = l > .1 ? inp.my / l : Math.sin(H.aim);
    H.kx = H.ky = 0; on.dash?.(H);
  }
  if (inp.b & B.swap && H.sw < 0) {
    if (H.slots[1 - H.cur]) { H.cur = 1 - H.cur; H.cd = Math.max(H.cd, .12); on.swap?.(H) } else on.noSwap?.(H);
  }
  if (inp.b & B.grab && H.sw < 0) on.grab?.(H);

  H.moving = Math.hypot(mx, my) > .1;
  const g = 1 - Math.exp(-20 * dt); H.vx += (mx * 84 - H.vx) * g; H.vy += (my * 84 - H.vy) * g;
  if (H.dash > 0) {
    const q = Math.min(dt, H.dash), v = who.ability.speed; move(w, H, H.dx * v * q, H.dy * v * q, 5, 3); H.dash -= dt;
    if (H.dash <= 0) { H.dash = 0; H.vx = H.dx * 84; H.vy = H.dy * 84; on.dashEnd?.(H) }
  } else move(w, H, (H.vx + H.kx) * dt, (H.vy + H.ky) * dt, 5, 3);
  if (H.moving) H.walk = (H.walk + dt * 11 * Math.max(.5, Math.hypot(mx, my))) % 6; else H.walk = 0;
  if (H.sh < MAX.sh && H.quiet > SHIELD_WAIT) H.sh = Math.min(MAX.sh, H.sh + dt * SHIELD_RATE);

  if (H.sw < 0) { H.aim = inp.aim; const co = Math.cos(H.aim); if (Math.abs(co) > .12) H.flip = co < 0 }
  if (inp.b & B.fire && H.cd <= 0) attack(H, inp, on);
  if (H.sw >= 0) {
    H.sw += dt;
    if (H.sw > .05 && H.sw < .17) on.swing?.(H);
    if (H.sw > .28) H.sw = -1;
  }
}
function attack(H, inp, on) {
  const w = weaponOf(H);
  if (w.melee) { H.sw = 0; H.cd = w.cd; on.swingStart?.(H); return }
  if (H.en < w.cost) { H.cd = .4; on.noEnergy?.(H); return }
  H.en -= w.cost; H.cd = w.cd; H.kick = w.kick;
  const flip = H.flip, p = pivot(H, H.aim, flip, true), u = w.mx - w.ox, v = (w.my - w.oy) * (flip ? -1 : 1), cs = Math.cos(H.aim), sn = Math.sin(H.aim);
  const shots = [];
  for (let i = 0; i < w.n; i++) {
    const a = H.aim + (w.n > 1 ? (i / (w.n - 1) - .5) * w.sp : spread(inp.s) * w.sp);
    shots.push({ id: inp.s + ':' + i, x: p.x + 4 * cs - v * sn, y: p.y + 4 * sn + v * cs, vx: Math.cos(a) * w.v, vy: Math.sin(a) * w.v, l: w.life, w: H.slots[H.cur] });
  }
  on.shoot?.(H, shots, { x: p.x + u * cs - v * sn, y: p.y + u * sn + v * cs, big: w.kick > 2 });
  if (w.kick > 2) { H.kx -= cs * 70; H.ky -= sn * 70 }
}

/* ---------- checking inputs ----------
   On the wire an input is four whole numbers [mx, my, aim, buttons]. Anything else is refused. */
export const packInput = (mx, my, aim, b) => {
  const l = Math.max(1, Math.hypot(mx, my));
  return [Math.round(mx / l * 127), Math.round(my / l * 127), Math.round(((aim % TAU) + TAU) % TAU / TAU * 65535), b];
};
export function readInput(a, s) {
  if (!Array.isArray(a) || a.length !== 4 || !a.every(Number.isInteger)) return null;
  const [mx, my, aim, b] = a;
  if (Math.abs(mx) > 127 || Math.abs(my) > 127 || aim < 0 || aim > 65535 || b < 0 || b > 15) return null;
  return { s, mx: mx / 127, my: my / 127, aim: aim / 65535 * TAU, b };
}
