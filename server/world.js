/* One party's world: the camp, and the run they are on. The server alone decides hits, damage, drops, gold, rooms and winning.
   The rules themselves are in shared/. This file feeds them each player's controls and turns the result into messages. */
import { DT, TICK, L, clamp, newState, use, dist, free, tell } from '../shared/state.js';
import { B, press } from '../shared/input.js';
import { CIDS, OWN, STATES, newHero, updateHero, botInput } from '../shared/heroes.js';
import { WEAPONS, WIDS } from '../shared/weapons.js';
import { BUFFLEVELS, buy, cashIn, giveBuff } from '../shared/meta.js';
import { THEMES, dress, kitOf, putCan, stepGarden, stepPad, stepSplash } from '../shared/world.js';
import { lookOf, lvl, unlockedBetween } from '../shared/profile.js';
import { KINDS, addMob, updateMob } from '../shared/mobs.js';
import { enter, newHaul, offerFor, outfit, stepGrab, stepItems, stepPicking, stepRooms, stepShots, stepThings, stepTimers, startRun, stepFriends, takeBuff, PETIDS, toCamp, spotFor } from '../shared/step.js';

const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
const REWIND = 15;               // most ticks (a quarter second) a hit may be judged in the past
const QUEUE_MAX = 10, HOLD = 15; // input buffer, and how many ticks to repeat a missing input
const HELPER = -1;               // the computer helper's id; players have ids from 1

/* what is remembered about a hero between levels */
const KEPT = 'who lv abi skin bf max hp maxSh sh maxEn en slots cur second gold earned kills secs sum'.split(' ');

export class World {
  /* on.keep(id, account): something a player owns changed. on.ended(id, details, result): their run is over */
  constructor(on = {}) {
    Object.assign(this, newState({ server: true }));
    this.pads = new Map(); this.run = null; this.levelNo = 0; this.on = on;
    this.changed = h => this.on.keep?.(h.id, h.acct);
    this.saveRun = () => { for (const h of this.heroes) if (!h.bot && h.acct) { h.acct.run = this.photo(h); this.changed(h) } }; // at the start of every level
    use(this); toCamp(); this.ev = [];
  }
  /* keep coins and parts earned since the level began, so a restart, a dropped connection or quitting never costs money.
     Whatever was spent this level is given back, because the level starts again without the thing that was bought. */
  saveMoney(h) {
    const o = h.acct?.run; if (h.bot || !this.run || this.over || !o || o.rid !== this.run.rid) return; const news = h.news; h.news = false; // quest progress
    const gold = Math.max(o.gold, h.gold), parts = JSON.stringify(h.haul.parts); if (gold === o.gold && parts === JSON.stringify(o.haul.parts)) { if (news || h.qs !== JSON.stringify(h.acct.quests)) { h.qs = JSON.stringify(h.acct.quests); this.changed(h) } return }
    Object.assign(o, { gold, earned: h.earned, kills: h.kills, secs: h.secs }); o.haul.parts = JSON.parse(parts); this.changed(h);
  }
  hero(id) { return this.heroes.find(h => h.id === id) }
  add(id, name, acct) {
    use(this);
    const h = newHero(acct.who, id, false, kitOf(acct, acct.who)); Object.assign(h, { name, acct, kills: 0, earned: 0, secs: 0, haul: newHaul() });
    const mate = this.run && (this.heroes.find(q => q.state === 'ok') || this.heroes[0]);
    if (this.run) { // joined late: appear beside a friend
      if (acct.run?.rid === this.run.rid) this.restore(h, acct.run); // back in a run they were already part of
      else { this.settle(h); outfit(h); for (const n of BUFFLEVELS) if (n < this.run.n) giveBuff(h, offerFor(h)[0]) }
      if (mate) Object.assign(h, { x: mate.x, y: mate.y, inv: 2 });
    } else { h.slots[1] = acct.carry || null; Object.assign(h, spotFor(this.heroes.length, L.start)) }
    this.heroes.push(h); this.pads.set(id, { queue: [], last: null, ack: 0, lag: 0, held: 0, low: Infinity, watch: 0 });
    return h;
  }
  remove(id) { this.heroes = this.heroes.filter(h => h.id !== id); this.pads.delete(id); for (const k of ['shots', 'lobs', 'zones', 'mines', 'turrets', 'circles', 'timers']) this[k] = this[k].filter(o => (o.own?.id ?? o.a) !== id) }
  away(id, v) { const h = this.hero(id); if (h) h.away = v }
  resetInput(id) { const p = this.pads.get(id); if (p) Object.assign(p, { queue: [], last: null, ack: 0 }) }
  resetQueue(id) { const p = this.pads.get(id); if (p) p.queue = [] }
  camp() { use(this); toCamp() }
  start(helper, bad = false) {
    use(this); if (this.run || !this.heroes.length) return false;
    if (helper && this.heroes.length === 1) this.heroes.push(newHero(helper, HELPER, true, { lv: Math.min(4, this.heroes[0].acct.ups[helper] || 0) }));
    const old = this.heroes.filter(h => !h.bot).map(h => [h, this.settle(h)]);
    startRun(bad === true); for (const [h, got] of old) if (got) tell(h, 'Your saved run became ' + got.cash + ' cash', 3); return true;
  }
  /* ---------- a run is saved whenever a level starts ---------- */
  photo(h) {
    const o = { rid: this.run.rid, n: this.run.n, bad: !!this.run.bad, themes: this.run.themes, party: this.heroes.filter(q => !q.bot).length > 1, haul: structuredClone(h.haul) }, bot = this.heroes.find(q => q.bot);
    for (const k of KEPT) o[k] = h[k]; if (bot) { o.helper = {}; for (const k of KEPT) o.helper[k] = bot[k] } return structuredClone(o);
  }
  restore(h, o) { const base = newHero(o.who, h.id, h.bot, o); for (const k of KEPT) base[k] = structuredClone(o[k] ?? base[k]); Object.assign(h, base, { haul: structuredClone(o.haul || newHaul()), offer: null }) }
  /* carry on from the start of the level the player last reached */
  resume(id) {
    use(this); const h = this.hero(id), o = h?.acct.run, fits = q => CIDS.includes(q.who) && q.slots.every(w => !w || WEAPONS[w]);
    if (this.run || !o) return false;
    if (!fits(o) || !o.themes.every(t => THEMES[t])) { this.settle(h); this.changed(h); return false } // from a version with different weapons or places
    this.run = { n: o.n, bad: !!o.bad, themes: o.themes, rid: o.rid, back: true }; this.restore(h, o);
    if (o.helper && fits(o.helper)) { const b = newHero(o.helper.who, HELPER, true); this.restore(b, o.helper); this.heroes.push(b) }
    enter(o.n); return true;
  }
  settle(h) { // an older run that was never finished is cashed in
    const o = h.acct.run; if (!o) return null; const got = cashIn(h.acct, o, false);
    this.on.ended?.(h.id, { ...got, earned: o.earned, kills: o.kills, level: o.n, who: o.who, seconds: Math.round(o.secs) }, 'left'); return got;
  }
  /* this player's run is over: win, lost or left */
  finish(id, result) {
    const h = this.hero(id); if (!h || !this.run) return null; const n = this.run.n;
    const got = { ...cashIn(h.acct, { gold: h.gold, haul: h.haul, n, bad: this.run.bad, kills: h.kills }, result === 'win'), earned: h.earned, kills: h.kills, level: n, who: h.who, bad: !!this.run.bad, seconds: Math.round(h.secs) };
    this.changed(h); this.on.ended?.(id, got, result); return got;
  }
  /* everybody's numbers for the end of the run */
  team() {
    return this.heroes.map(h => { const s = h.sum || {}, fav = Object.keys(s).filter(k => k.startsWith('w_')).sort((a, b) => s[b] - s[a])[0];
      return { id: h.id, name: h.name || h.C.n, who: h.who, skin: h.skin, bot: h.bot, kills: h.kills || 0, fav: fav ? fav.slice(2) : null, ...Object.fromEntries(['dealt', 'taken', 'hits', 'skills', 'crits', 'best', 'downs', 'revives', 'potions', 'finds'].map(k => [k, Math.round(s[k] || 0)])) } });
  }
  nearTable(id) { use(this); const h = this.hero(id), t = L.things.find(q => q.kind === 'table'); return !!h && !!t && dist(h, t) < 70 }
  tryWeapon(id, w) { use(this); const h = this.hero(id); if (this.run || !h || !WIDS.includes(w)) return; putCan(h); h.slots[h.cur] = w; h.sw = -1; h.chg = 0; h.cd = .1 }
  /* the camp's shops. Returns why not, or null */
  purchase(id, m) {
    use(this); const h = this.hero(id); if (this.run || !h) return 'You can only do that in camp.';
    const was = lvl(h.acct), no = buy(h.acct, m); if (no) return no; if (m.k === 'quest' || m.k === 'pet') { this.grew(h, was); this.changed(h); return null }
    free(() => dress(h)); this.grew(h, was); this.changed(h); return null;
  }
  grew(h, was) { const now = lvl(h.acct); if (now > was) { const l = unlockedBetween(was, now); tell(h, 'Level ' + now + '!' + (l.length ? ' New: ' + l.join(', ') : ''), 4) } }
  pickBuff(id, i) { use(this); const h = this.hero(id); if (h?.offer && this.picking > 0) free(() => takeBuff(h, i)) }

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
      if (this.tick % (TICK * 5) === 0) for (const h of this.heroes) this.saveMoney(h);
      for (const h of this.heroes) h.secs = (h.secs || 0) + DT;
      stepRooms(DT); stepPicking(DT);
      if (this.heroes.length && !this.heroes.some(h => h.state === 'ok' || h.state === 'kneel')) for (const h of this.heroes) if (h.state === 'down') { // nobody left to revive them
        h.st = 0; if (this.heroes.length === 1 && h.second) { h.state = 'kneel'; h.second = false } else h.state = 'poof'; }
      if (this.heroes.length && this.heroes.every(h => h.state === 'poof' && h.st > 2.4)) { this.over = 'lost'; return }
    }
    for (const m of this.marks) if ((m.t -= DT) <= 0) addMob(m.kind, m.x, m.y, { ...(m.minion ? { minion: true } : {}), el: m.el || 0 });
    this.marks = this.marks.filter(m => m.t > 0);
    for (const m of [...this.mobs]) if (!m.dead) { updateMob(m, DT); m.past.push({ x: m.x, y: m.y, z: m.z }); if (m.past.length > REWIND + 2) m.past.shift(); m.at = this.tick }
    this.mobs = this.mobs.filter(m => !m.dead);
    stepShots(DT); stepThings(DT); stepFriends(DT); stepItems(DT); stepGrab(DT); if (!this.run) { stepPad(DT); stepSplash(); if (this.tick % 60 === 1) stepGarden() }
    this.mobs = this.mobs.filter(m => !m.dead); this.actor = 0;
  }

  /* ---------- what clients see ---------- */
  shared() {
    const o = {
      p: this.heroes.map(h => [h.id, r2(h.x), r2(h.y), r2(h.aim), (h.flip ? 1 : 0) | (h.moving ? 2 : 0) | (h.bot ? 4 : 0) | (h.sit || 0) << 3 | (h.can ? 64 : 0) | (h.bf.includes('orbit') ? 128 : 0) | (h.fist && h.sw >= 0 ? 256 : 0), r2(h.walk), STATES.indexOf(h.state), r2(h.st), r2(h.sw), r2(h.swT), h.side, r1(h.kick), r2(h.inv), r2(h.fl), r2(h.dash), r2(h.rush), r2(h.dx), r2(h.dy), r1(h.buff), h.bonus, r2(h.rev), CIDS.indexOf(h.who), WIDS.indexOf(h.slots[h.cur]), h.hp, h.max, r1(h.sh), h.maxSh, r2(h.chg), h.veil > 0 ? 1 : 0, h.skin, r2(h.grab || 0)]),
      m: this.mobs.map(m => [m.id, m.boss ? m.kind : KINDS.indexOf(m.kind), r2(m.x), r2(m.y), r1(m.z), r1(m.hp), m.max, (m.hop ? 1 : 0) | (m.face < 0 ? 2 : 0) | (m.safe ? 4 : 0) | (m.rage ? 8 : 0) | (m.gen ? 16 : 0) | (m.shake > 0 ? 32 : 0) | (m.burn > 0 ? 64 : 0) | (m.poison > 0 ? 128 : 0) | (m.slow > 0 ? 256 : 0) | (m.stun > 0 ? 512 : 0) | m.el << 10 | (m.under ? 4096 : 0) | (m.stone ? 8192 : 0) | (m.arm > 0 ? 16384 : 0) | (m.spinT > 0 || m.shotsLeft > 0 ? 32768 : 0), Math.round((m.step || 0) % 420), r2(m.act || 0), r2(m.M.front ? m.look ?? 0 : m.t), m.log?.length > 1 ? Math.round(m.log.reduce((n, q) => n + q[1], 0) / clamp(this.time - m.log[0][0], .6, 3)) : 0]),
    };
    if (this.turrets.length) o.u = this.turrets.map(t => [t.id, r1(t.x), r1(t.y), r1(Math.max(0, t.hp)), t.max, r2(t.aim), t.fl > 0 ? 1 : 0, r2(t.up)]);
    if (this.pets.length) o.c = this.pets.map(p => [p.own.id, PETIDS.indexOf(p.kind) * 8 + lookOf(p.own.acct, p.kind), r1(p.x), r1(p.y), p.face, p.go]);
    const home = this.shots.filter(s => s.foe && s.home); if (home.length) o.h = home.map(s => [s.id, r1(s.x), r1(s.y), r1(s.vx), r1(s.vy)]);
    return o;
  }
  slow() { // only sent when it changes
    const l = this.L;
    return {
      lv: { no: this.levelNo, kind: l.kind, n: l.n, th: l.tid, seed: l.seed, bad: this.run?.bad ? 1 : 0, pp: l.people || 1 },
      things: l.things.map(t => [t.tid, t.kind, r1(t.x), r1(t.y), t.off ? 1 : 0, t.who || 0]),
      rs: l.rooms.map(q => q.state + (q.seen ? 4 : 0)), gone: l.broken,
      mines: this.mines.map(m => [m.id, r1(m.x), r1(m.y)]), circles: this.circles.map(z => [z.id, r1(z.x), r1(z.y), z.R, Math.round(z.end ??= this.tick + z.t * TICK)]),
    };
  }
  /* items move while being picked up, so only the ones that changed since last time are sent to each player */
  items4(seen) {
    const out = [], now = new Set();
    for (const i of this.items) { const v = [i.n, i.type, r1(i.x), r1(i.y), i.id || i.p || i.v || 0, i.price || 0], s = v.join(); now.add(i.n); if (seen.get(i.n) !== s) { seen.set(i.n, s); out.push(v) } }
    const gone = []; for (const n of seen.keys()) if (!now.has(n)) { gone.push(n); seen.delete(n) }
    return out.length || gone.length ? [out, gone] : null;
  }
  own(id) {
    const h = this.hero(id), o = {}, l0 = this.L; for (const k of OWN) { const v = h[k]; o[k] = typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v }
    if (h.offer) o.pick = Math.ceil(this.picking);
    if (this.goNext && this.run && l0.kind === 'dungeon') o.go = [l0.n + 1, this.run.themes[Math.floor((l0.n + 1) / 5)]]; // on the way to the next level
    return o;
  }
  /* a player's own shots were already shown by their browser. They are sent along with the moment they were fired, in case the browser missed one */
  newsFor(id) { const l = []; for (const e of this.ev) if (e.a !== id && (!e.to || e.to === id)) l.push(e.e); else if (e.q && e.a === id) l.push(['mine', e.q, e.e[2]]); return l }
}
