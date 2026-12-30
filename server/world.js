/* One party's world: the camp, and the run they are on. The server alone decides hits, damage, drops, gold, rooms and winning.
   The rules themselves are in shared/. This file feeds them each player's controls and turns the result into messages. */
import { DT, TICK, L, clamp, newState, use, dist } from '../shared/state.js';
import { B, press } from '../shared/input.js';
import { CIDS, OWN, STATES, newHero, updateHero, botInput } from '../shared/heroes.js';
import { WEAPONS, WIDS } from '../shared/weapons.js';
import { KINDS, addMob, updateMob } from '../shared/mobs.js';
import { stepItems, stepRooms, stepShots, stepThings, stepTimers, startRun, toCamp, spotFor } from '../shared/step.js';

const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
const REWIND = 15;               // most ticks (a quarter second) a hit may be judged in the past
const QUEUE_MAX = 10, HOLD = 15; // input buffer, and how many ticks to repeat a missing input
const HELPER = -1;               // the computer helper's id; players have ids from 1

export class World {
  constructor(onSave) {
    Object.assign(this, newState({ server: true }));
    this.pads = new Map(); this.run = null; this.levelNo = 0; this.onSave = onSave;
    this.save = h => { if (!h.bot) this.onSave?.(h.id, { gold: this.run ? h.home : h.gold, who: h.who, carry: h.carry || null }) };
    use(this); toCamp(); this.ev = [];
  }
  hero(id) { return this.heroes.find(h => h.id === id) }
  add(id, name, kept = {}) {
    use(this);
    const who = CIDS.includes(kept.who) ? kept.who : 'rogue', h = newHero(who, id), carry = WEAPONS[kept.carry] ? kept.carry : null, gold = kept.gold || 0;
    Object.assign(h, { name, kills: 0, earned: 0, home: gold, carry, gold: this.run ? 0 : gold });
    const mate = this.run && (this.heroes.find(q => q.state === 'ok') || this.heroes[0]);
    if (mate) Object.assign(h, { x: mate.x, y: mate.y, inv: 2 }); // joined late: appear beside a friend
    else { Object.assign(h, spotFor(this.heroes.length, L.start)); h.slots[1] = carry }
    this.heroes.push(h); this.pads.set(id, { queue: [], last: null, ack: 0, lag: 0, held: 0, low: Infinity, watch: 0 });
    return h;
  }
  remove(id) { this.heroes = this.heroes.filter(h => h.id !== id); this.pads.delete(id); for (const k of ['shots', 'lobs', 'zones', 'mines', 'turrets', 'circles', 'timers']) this[k] = this[k].filter(o => (o.own?.id ?? o.a) !== id) }
  resetInput(id) { const p = this.pads.get(id); if (p) Object.assign(p, { queue: [], last: null, ack: 0 }) }
  resetQueue(id) { const p = this.pads.get(id); if (p) p.queue = [] }
  camp() { use(this); toCamp() }
  start(helper) {
    use(this); if (this.run || !this.heroes.length) return false;
    if (helper && this.heroes.length === 1) this.heroes.push(newHero(helper, HELPER, true));
    startRun(); return true;
  }
  nearTable(id) { use(this); const h = this.hero(id), t = L.things.find(q => q.kind === 'table'); return !!h && !!t && dist(h, t) < 70 }
  tryWeapon(id, w) { use(this); const h = this.hero(id); if (this.run || !h || !WIDS.includes(w)) return; h.slots[h.cur] = w; h.sw = -1; h.cd = .1 }
  /* gold from a run becomes the player's to keep */
  bank(h) { const got = h.gold; h.home += got; h.gold = 0; this.save(h); return got }

  /* ---------- input: one step per hero per tick, whatever the client sends ---------- */
  push(id, inp) {
    const p = this.pads.get(id); if (!p) return;
    if (inp.s <= p.ack || (p.queue.length && inp.s <= p.queue.at(-1).s)) return;
    p.queue.push(inp);
    if (p.queue.length > QUEUE_MAX) { // running ahead of the server: skip old ones, keep button taps
      let b = 0; for (const c of p.queue.splice(0, p.queue.length - 3)) b |= c.b & ~B.fire;
      press(p.queue[0], p.queue[0].b | b);
    }
  }
  next(h) {
    const p = this.pads.get(h.id);
    /* after a network hiccup, inputs can sit waiting and make every hit late. If some have waited for a whole second, drop one. */
    p.low = Math.min(p.low, p.queue.length);
    if (++p.watch >= TICK) {
      if (p.low > 2) { const skip = p.queue.shift(); press(p.queue[0], p.queue[0].b | skip.b & ~B.fire) }
      p.low = Infinity; p.watch = 0;
    }
    const q = p.queue.shift();
    if (q) { p.ack = q.s; p.last = q; p.held = 0; h.lag = Number.isInteger(q.v) ? clamp(this.tick - q.v, 0, REWIND) : 0; return q }
    if (p.last && p.held++ < HOLD) return press({ ...p.last }, p.last.b & B.fire);
    return press({ s: p.ack, x: 0, y: 0, aim: h.aim, d: 0 }, 0);
  }

  /* ---------- one tick ---------- */
  step() {
    if (this.over) return;
    use(this); this.tick++; this.time += DT; this.actor = 0;
    const level = this.levelNo; stepTimers(DT); if (level !== this.levelNo) return; // a new level begins on a clean step
    for (const h of [...this.heroes]) updateHero(h, DT, h.bot ? botInput(h, DT, null) : this.next(h));
    if (this.run) {
      stepRooms(DT);
      if (this.heroes.length && !this.heroes.some(h => h.state === 'ok' || h.state === 'kneel')) for (const h of this.heroes) if (h.state === 'down') { // nobody left to revive them
        h.st = 0; if (this.heroes.length === 1 && h.second) { h.state = 'kneel'; h.second = false } else h.state = 'poof'; }
      if (this.heroes.length && this.heroes.every(h => h.state === 'poof' && h.st > 2.4)) { this.over = 'lost'; return }
    }
    for (const m of this.marks) if ((m.t -= DT) <= 0) addMob(m.kind, m.x, m.y, m.minion ? { minion: true } : {});
    this.marks = this.marks.filter(m => m.t > 0);
    for (const m of [...this.mobs]) if (!m.dead) { updateMob(m, DT); m.past.push({ x: m.x, y: m.y, z: m.z }); if (m.past.length > REWIND + 2) m.past.shift(); m.at = this.tick }
    this.mobs = this.mobs.filter(m => !m.dead);
    stepShots(DT); stepThings(DT); stepItems(DT);
    this.mobs = this.mobs.filter(m => !m.dead); this.actor = 0;
  }

  /* ---------- what clients see ---------- */
  shared() {
    const o = {
      p: this.heroes.map(h => [h.id, r2(h.x), r2(h.y), r2(h.aim), (h.flip ? 1 : 0) | (h.moving ? 2 : 0) | (h.bot ? 4 : 0), r2(h.walk), STATES.indexOf(h.state), r2(h.st), r2(h.sw), r2(h.swT), h.side, r1(h.kick), r2(h.inv), r2(h.fl), r2(h.dash), r2(h.rush), r2(h.dx), r2(h.dy), r1(h.buff), h.bonus, r2(h.rev), CIDS.indexOf(h.who), WIDS.indexOf(h.slots[h.cur]), h.hp, h.max, r1(h.sh), h.maxSh]),
      m: this.mobs.map(m => [m.id, m.boss ? m.kind : KINDS.indexOf(m.kind), r2(m.x), r2(m.y), r1(m.z), r1(m.hp), m.max, (m.hop ? 1 : 0) | (m.face < 0 ? 2 : 0) | (m.safe ? 4 : 0) | (m.rage ? 8 : 0) | (m.gen ? 16 : 0) | (m.shake > 0 ? 32 : 0) | (m.burn > 0 ? 64 : 0) | (m.poison > 0 ? 128 : 0) | (m.slow > 0 ? 256 : 0) | (m.stun > 0 ? 512 : 0), Math.round((m.step || 0) % 420), r2(m.act || 0), r2(m.t), m.log?.length > 1 ? Math.round(m.log.reduce((n, q) => n + q[1], 0) / clamp(this.time - m.log[0][0], .6, 3)) : 0]),
    };
    if (this.turrets.length) o.u = this.turrets.map(t => [t.id, r1(t.x), r1(t.y), r1(Math.max(0, t.hp)), t.max, r2(t.aim), t.fl > 0 ? 1 : 0, r2(t.up)]);
    const home = this.shots.filter(s => s.foe && s.home); if (home.length) o.h = home.map(s => [s.id, r1(s.x), r1(s.y), r1(s.vx), r1(s.vy)]);
    return o;
  }
  slow() { // only sent when it changes
    const l = this.L;
    return {
      lv: { no: this.levelNo, kind: l.kind, n: l.n, th: l.tid, seed: l.seed },
      things: l.things.map(t => [t.tid, t.kind, r1(t.x), r1(t.y), t.off ? 1 : 0, t.who || 0]),
      rs: l.rooms.map(q => q.state + (q.seen ? 4 : 0)), gone: l.broken,
      mines: this.mines.map(m => [m.id, r1(m.x), r1(m.y)]), circles: this.circles.map(z => [z.id, r1(z.x), r1(z.y), z.R, Math.round(z.end ??= this.tick + z.t * TICK)]),
    };
  }
  /* items move while being picked up, so only the ones that changed since last time are sent to each player */
  items4(seen) {
    const out = [], now = new Set();
    for (const i of this.items) { const v = [i.n, i.type, r1(i.x), r1(i.y), i.id || 0, i.price || 0], s = v.join(); now.add(i.n); if (seen.get(i.n) !== s) { seen.set(i.n, s); out.push(v) } }
    const gone = []; for (const n of seen.keys()) if (!now.has(n)) { gone.push(n); seen.delete(n) }
    return out.length || gone.length ? [out, gone] : null;
  }
  own(id) {
    const h = this.hero(id), o = {}; for (const k of OWN) { const v = h[k]; o[k] = typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v }
    o.carry = h.carry || null; return o;
  }
  newsFor(id) { const l = []; for (const e of this.ev) if (e.a !== id && (!e.to || e.to === id)) l.push(e.e); return l }
}
