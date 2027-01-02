/* The world being worked on right now, plus small helpers.
   The same rules run on the server (which decides) and in the browser (which predicts your own hero).
   use(world) picks whose turn it is; every rule then reads and writes W. */
export const TAU = Math.PI * 2, TICK = 60, DT = 1 / TICK, MAX_PARTY = 4;
export let W = null, L = null; // the world, and its level
export const use = w => { W = w; L = w.L; return w };
export const setLevel = l => L = W.L = l;

export const newState = o => ({
  server: false, client: false, mute: false, // mute: replaying old inputs, so no pictures or sounds
  actor: 0, src: null, ev: [], nid: 1, tick: 0, time: 0, L: null, over: null,
  heroes: [], mobs: [], shots: [], lobs: [], mines: [], zones: [], warns: [], waves: [], beams: [], marks: [], items: [], turrets: [], circles: [], timers: [], pets: [],
  rays: [], bolts: [], ringFx: [], spikesFx: [], slashFx: [], boss: null, trade: [], themes: [], flows: new Map(), ...o,
});

/* ---------- chance ----------
   withSeed makes rolls repeatable: levels come out the same on both sides, and so does the spread of your own shots. */
let rand = Math.random;
export const roll = () => rand();
export function withSeed(seed, fn) {
  const old = rand; let a = seed >>> 0;
  rand = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  try { return fn() } finally { rand = old }
}
export const rnd = (a, b) => a + rand() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1)), pick = a => a[Math.floor(rand() * a.length)];
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i);[a[i], a[j]] = [a[j], a[i]] } return a };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/* ---------- telling players what happened ----------
   On the server these become messages; in the browser they are shown at once.
   W.actor is the player whose own browser already showed it, so it is not sent to them twice. */
const tidy = v => typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(tidy) : v;
export function show(name, ...a) {
  if (W.server) W.ev.push({ a: W.actor, e: [name, ...a.map(tidy)] }); else if (!W.mute) W.fx[name]?.(...a);
}
export const showTo = (h, name, ...a) => { if (W.server) W.ev.push({ a: 0, to: h.id, e: [name, ...a.map(tidy)] }) };
/* do something that the player's browser does not guess, so everyone including them must be told */
export const free = fn => { const a = W.actor; W.actor = 0; try { return fn() } finally { W.actor = a } };
/* something only the player at this screen should feel, such as their own kickback */
export const feel = (name, ...a) => { if (W.client && !W.mute) W.fx[name]?.(...a) };
export const puff = (x, y, n, cols, sp = 50) => show('puff', x, y, n, cols, sp);
export const num = (x, y, s, col) => show('num', x, y, s, col);
export const say = (s, t = 1.8) => show('say', s, t);
export const tell = (h, s, t = 1.8) => showTo(h, 'say', s, t);
export const sfx = (n, mul = 1) => show('sfx', n, mul, W.src?.x ?? 0, W.src?.y ?? 0);
export const jolt = n => show('jolt', n, W.src?.x ?? 0, W.src?.y ?? 0);
export const later = (t, fn) => { if (!W.mute) W.timers.push({ t, fn, a: W.actor }) };

/* things that fly, burn or warn: made once, then each side moves its own copy */
const KEEP = ['id', 'foe', 'x', 'y', 'vx', 'vy', 'l', 'l0', 'look', 'col', 'len', 'wid', 'ret', 'home', 'bounce', 'wob', 'curve', 'pull', 'block', 'z', 'T', 'vz0', 'R', 't', 't0', 'v', 'max', 'w', 'slow', 'kind', 'c', 'a', 'spin', 'warn', 'fall', 'spike', 'slash', 'soft', 'tele', 'pool', 'x1', 'y1', 'p', 'fill', 'k', 'pierce'];
export function spawn(list, o) {
  if (W.mute) return o;
  o.id ??= W.nid++; W[list].push(o); const first = list === 'shots' && !o.foe && W.actor && W.src === o.own && o.own?.id === W.actor; // fired by a player this very moment
  if (first && W.client) { W.fired?.set(o.own.seq, false); if (W.fired?.size > 200) W.fired.clear() }
  if (W.server) { const c = {}; for (const k of KEEP) if (o[k] !== undefined && o[k] !== null && o[k] !== 0 && o[k] !== false) c[k] = tidy(o[k]); if (o.own) c.o = o.own.id; W.ev.push({ a: o.tur ? 0 : W.actor, q: first ? o.own.seq : 0, e: ['+', list, c] }) }
  return o;
}
/* shockwaves are rings with four openings. How far a spot is from the middle of the nearest one, as an angle */
export const GAPS = 4, GAPW = .44;
/* is this spot in one of a shockwave's openings? more: a little extra room, in the player's favour */
export const toGap=(w,x,y)=>{const s=TAU/GAPS,a=angDiff(Math.atan2((y-w.y)/.8,x-w.x),w.g),k=a-Math.round(a/s)*s;return k};
export const inGap=(w,x,y,more=0)=>w.g!==undefined&&Math.abs(toGap(w,x,y))<GAPW+more;
