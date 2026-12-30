/* One dungeon run. The server alone decides hits, damage, pickups, waves and winning. */
import { TAU, clamp, DT, TICK, T, MAX, ROOM, STAIRS, B, makeGates, makeProps, WEAPONS, weaponOf, blocked, move, newHero, stepHero, inSwing, touches, pushOf, crateAt } from '../shared/sim.js';

const rnd = (a, b) => a + Math.random() * (b - a), r2 = v => Math.round(v * 100) / 100;
const WAVES = [['slime', 'slime', 'slime', 'slime', 'shroom'], ['slime', 'slime', 'slime', 'shroom', 'shroom', 'shroom']];
const EXTRA_MOBS = 2;           // added to each wave for every player after the first
const REWIND = 15;              // most ticks (a quarter second) a hit may be judged in the past
const QUEUE_MAX = 10, HOLD = 15; // input buffer, and how many ticks to repeat a missing input

export class World {
  constructor() {
    this.tick = 0; this.heroes = new Map(); this.mobs = []; this.shots = []; this.marks = [];
    this.items = []; this.gates = makeGates(); this.props = makeProps();
    this.room = 0; this.wave = 0; this.waveT = 0; this.over = null; this.ev = []; this.nid = 1; this.guns = 0;
    this.item('potion', ROOM.x0 + 12 * T, ROOM.y0 + 14.5 * T);
  }
  item(type, x, y, extra) { this.items.push({ n: this.nid++, type, x, y, t: 0, ...extra }) }
  fx(e, o) { this.ev.push({ e, ...o }) }

  add(id) {
    const i = this.heroes.size, H = newHero(4 * T, (10.5 + [0, 1.2, -1.2, 2.2][i % 4]) * T);
    Object.assign(H, { id, coins: 0, kills: 0, queue: [], last: null, ack: 0, lag: 0, held: 0, low: Infinity, watch: 0, struck: new Set() });
    if (this.room > 0) { // joined late: appear beside someone who is still up
      const mate = [...this.heroes.values()].find(h => h.state === 'ok');
      if (mate) { H.x = mate.x; H.y = mate.y } else { H.x = ROOM.x0 + 3 * T; H.y = 10.5 * T }
      H.inv = 2;
    }
    this.heroes.set(id, H);
    if (this.guns < this.heroes.size) { // one of each gun per player
      const k = this.guns++;
      this.item('weapon', 7 * T, (9 + k * .9) * T, { id: 'blunder' });
      this.item('weapon', 44.5 * T, (9 + k * .9) * T, { id: 'blaster' });
    }
    return H;
  }
  remove(id) { this.heroes.delete(id) }

  /* ---------- input: one step per hero per tick, whatever the client sends ---------- */
  push(id, inp) {
    const H = this.heroes.get(id); if (!H) return;
    if (inp.s <= H.ack || (H.queue.length && inp.s <= H.queue.at(-1).s)) return;
    H.queue.push(inp);
    if (H.queue.length > QUEUE_MAX) { // running ahead of the server: skip old ones, keep button taps
      const cut = H.queue.splice(0, H.queue.length - 3); let b = 0; for (const c of cut) b |= c.b & ~B.fire;
      H.queue[0].b |= b;
    }
  }
  next(H) {
    /* after a network hiccup, inputs can sit waiting and make every hit late. If some have waited for a whole second, drop one. */
    H.low = Math.min(H.low, H.queue.length);
    if (++H.watch >= TICK) {
      if (H.low > 2) { const skip = H.queue.shift(); H.queue[0].b |= skip.b & ~B.fire }
      H.low = Infinity; H.watch = 0;
    }
    const q = H.queue.shift();
    if (q) { H.ack = q.s; H.last = q; H.held = 0; H.lag = Number.isInteger(q.v) ? clamp(this.tick - q.v, 0, REWIND) : 0; return q }
    if (H.last && H.held++ < HOLD) return { ...H.last, b: H.last.b & B.fire };
    return { s: H.ack, mx: 0, my: 0, aim: H.aim, b: 0 };
  }

  /* ---------- fighting ---------- */
  /* A player sees mobs slightly in the past, so their hits are checked against where the mob was
     on their screen. REWIND caps this, so claiming a huge delay gains nothing. */
  seen(m, lag) { return m.past[Math.max(0, m.past.length - 1 - (m.at - (this.tick - lag)))] || m }
  hurt(H, d, a) {
    if (H.inv > 0 || H.dash > 0 || H.state !== 'ok' || this.over) return;
    H.inv = .9; H.quiet = 0; H.fl = .12; H.kx = Math.cos(a) * 130; H.ky = Math.sin(a) * 130;
    const sh = H.sh >= 1;
    if (sh) H.sh = Math.max(0, H.sh - d); else { H.sh = 0; H.hp -= d }
    this.fx('hurt', { p: H.id, x: r2(H.x), y: r2(H.y), sh });
    if (H.hp <= 0) {
      H.hp = 0; H.st = 0; H.dash = 0; H.sw = -1;
      if (H.second) { H.state = 'kneel'; H.second = false; this.fx('say', { s: 'Last stand', l: 2, p: H.id }) } else H.state = 'poof';
      if (![...this.heroes.values()].some(h => h.state === 'ok')) for (const s of this.shots) if (s.foe) this.pop(s);
    }
  }
  hitMob(m, d, a, push, by) {
    if (m.dead) return;
    m.hp -= d; m.fl = .1; m.kx += Math.cos(a) * push; m.ky += Math.sin(a) * push;
    this.fx('hit', { p: by?.id, i: m.id, x: r2(m.x), y: r2(m.y), d: Math.round(d * 10) / 10, k: m.kind });
    if (m.hp <= 0) {
      m.dead = true; if (by) by.kills++;
      this.fx('die', { i: m.id, x: r2(m.x), y: r2(m.y), k: m.kind });
      for (let i = 0; i < 3; i++) this.item('energy', m.x + rnd(-8, 8), m.y + rnd(-5, 5));
      this.item('coin', m.x + rnd(-8, 8), m.y + rnd(-5, 5));
    }
  }
  hitCrate(p, d, by) {
    if (!p || p.kind !== 'crate' || p.hp <= 0) return;
    p.hp -= d; const broke = p.hp <= 0;
    this.fx('crate', { p: by?.id, id: p.id, x: p.x, y: p.y, broke });
    if (broke) {
      this.props.splice(this.props.indexOf(p), 1);
      if (Math.random() < .6) this.item(Math.random() < .4 ? 'energy' : 'coin', p.x + 8, p.y + 6);
    }
  }
  pop(s) { s.l = 0; this.fx('pop', { id: s.id, x: r2(s.x), y: r2(s.y) }) }
  swing(H) {
    const w = weaponOf(H), inArc = (x, y, pad) => inSwing(H, x, y, pad);
    for (const m of this.mobs) { const o = this.seen(m, H.lag); if (!H.struck.has(m) && inArc(o.x, o.y - 6, 4)) { H.struck.add(m); this.hitMob(m, w.dmg, Math.atan2(o.y - H.y, o.x - H.x), pushOf(w), H) } }
    for (const p of [...this.props]) if (p.kind === 'crate' && !H.struck.has(p) && inArc(p.x + 8, p.y + 4, 6)) { H.struck.add(p); this.hitCrate(p, w.dmg, H) }
    for (const s of this.shots) if (s.foe && s.l > 0 && inArc(s.x, s.y, 3)) this.pop(s);
  }
  grab(H) {
    const d = i => Math.hypot(i.x - H.x, i.y - H.y);
    const it = this.items.filter(i => i.type === 'weapon' && d(i) < 28).sort((a, b) => d(a) - d(b))[0]; if (!it) return;
    const free = H.slots.indexOf(null);
    if (free >= 0) { H.slots[free] = it.id; H.cur = free; this.items.splice(this.items.indexOf(it), 1) }
    else { const old = H.slots[H.cur]; H.slots[H.cur] = it.id; it.id = old; it.t = 0 }
    H.cd = Math.max(H.cd, .15); this.fx('grab', { p: H.id, w: H.slots[H.cur], x: r2(H.x), y: r2(H.y) });
  }
  hooks = {
    swingStart: H => { H.struck = new Set() },
    swing: H => this.swing(H),
    grab: H => this.grab(H),
    dash: H => this.fx('dash', { p: H.id, x: r2(H.x), y: r2(H.y) }),
    dashEnd: H => this.fx('dashEnd', { p: H.id, x: r2(H.x), y: r2(H.y) }),
    shoot: (H, shots, f) => shots.forEach((s, i) => {
      const w = WEAPONS[s.w]; s.id = H.id + ':' + s.id;
      this.shots.push({ ...s, d: w.dmg, push: pushOf(w), by: H, lag: H.lag });
      this.fx('shot', { p: H.id, id: s.id, x: r2(s.x), y: r2(s.y), vx: r2(s.vx), vy: r2(s.vy), w: s.w, ...(i ? {} : { f: { x: r2(f.x), y: r2(f.y), big: f.big } }) });
    }),
    rise: H => {
      this.fx('rise', { p: H.id, x: r2(H.x), y: r2(H.y) });
      for (const m of this.mobs) { const a = Math.atan2(m.y - H.y, m.x - H.x), d = Math.hypot(m.x - H.x, m.y - H.y); if (d < 75) { m.kx += Math.cos(a) * 230; m.ky += Math.sin(a) * 230 } }
    },
  };

  /* ---------- mobs ---------- */
  nearest(x, y) { let b = null, q = Infinity; for (const h of this.heroes.values()) if (h.state === 'ok') { const d = Math.hypot(h.x - x, h.y - y); if (d < q) { q = d; b = h } } return b }
  addMob(kind, x, y) { this.mobs.push({ id: this.nid++, kind, x, y, hp: kind === 'slime' ? 7 : 8, z: 0, t: rnd(.2, .7), hop: false, a: 0, fl: 0, kx: 0, ky: 0, side: 0, sideT: 0, load: rnd(1, 2), aimT: 0, past: [], at: 0 }) }
  spawnWave() {
    const base = WAVES[this.wave], list = [...base]; for (let i = 0; i < (this.heroes.size - 1) * EXTRA_MOBS; i++) list.push(base[(i * 3 + 1) % base.length]);
    for (const kind of list) {
      let x, y, k = 0;
      do { x = rnd(ROOM.x0 + 20, ROOM.x1 - 20); y = rnd(ROOM.y0 + 24, ROOM.y1 - 16) }
      while (k++ < 80 && (blocked(this, x, y, 8, 6) || [...this.heroes.values()].some(h => Math.hypot(x - h.x, y - h.y) < 85)));
      const t = .9 + Math.random() * .3; this.marks.push({ x, y, kind, t }); this.fx('mark', { x: r2(x), y: r2(y), t: r2(t) });
    }
    this.wave++; this.fx('say', { s: 'Wave ' + this.wave + ' of ' + WAVES.length });
  }
  stepMob(m) {
    const dt = DT, H = this.nearest(m.x, m.y), calm = !H;
    m.fl -= dt; m.t -= dt; m.sideT -= dt; if (m.sideT <= 0) m.side = 0;
    const dx = H ? H.x - m.x : 1, dy = H ? H.y - m.y : 0, d = H ? Math.hypot(dx, dy) || 1 : 999;
    let vx = m.kx, vy = m.ky; const f = Math.pow(.002, dt); m.kx *= f; m.ky *= f;
    if (m.kind === 'slime') {
      if (m.hop) { m.z = Math.sin(clamp(1 - m.t / .42, 0, 1) * Math.PI) * 8; vx += Math.cos(m.a) * 82; vy += Math.sin(m.a) * 82; if (m.t <= 0) { m.hop = false; m.z = 0; m.t = rnd(.28, .6) } }
      else if (m.t <= 0 && !calm) { m.hop = true; m.t = .42; m.a = Math.atan2(dy, dx) + m.side + rnd(-.25, .25) }
    } else {
      m.load -= dt;
      if (m.aimT > 0) {
        m.aimT -= dt;
        if (m.aimT <= 0) {
          m.load = rnd(1.9, 2.7); const a = Math.atan2(dy - 1, dx);
          if (!calm) for (const o of [-.3, 0, .3]) {
            const s = { foe: true, id: 'f' + this.nid++, x: m.x, y: m.y - 6, vx: Math.cos(a + o) * 74, vy: Math.sin(a + o) * 74, l: 3 };
            this.shots.push(s); this.fx('foe', { id: s.id, x: r2(s.x), y: r2(s.y), vx: r2(s.vx), vy: r2(s.vy) });
          }
        }
      } else {
        const a = Math.atan2(dy, dx) + m.side, s = d > 105 ? 30 : d < 55 ? -30 : 0;
        if (!calm) { vx += Math.cos(a) * s; vy += Math.sin(a) * s; m.a += Math.abs(s) * dt }
        if (m.load <= 0 && d < 190 && !calm) m.aimT = .55;
      }
    }
    for (const o of this.mobs) if (o !== m) { const ox = m.x - o.x, oy = m.y - o.y, q = Math.hypot(ox, oy); if (q < 13 && q > .1) { vx += ox / q * 30; vy += oy / q * 30 } }
    if (move(this, m, vx * dt, vy * dt, 6, 3) && !m.side) { m.side = Math.random() < .5 ? 1.3 : -1.3; m.sideT = .9 }
    m.past.push({ x: m.x, y: m.y, z: m.z }); if (m.past.length > REWIND + 2) m.past.shift(); m.at = this.tick;
    if (!m.dead) for (const h of this.heroes.values()) if (Math.hypot(h.x - m.x, h.y - m.y) < 12 && Math.abs(h.y - m.y) < 9) this.hurt(h, 1, Math.atan2(h.y - m.y, h.x - m.x));
  }

  /* ---------- one tick ---------- */
  step() {
    if (this.over) return;
    this.tick++;
    for (const H of this.heroes.values()) stepHero(this, H, this.next(H), this.hooks);
    const all = [...this.heroes.values()];

    if (this.room === 0) {
      const lead = all.find(h => h.state === 'ok' && h.x > ROOM.x0 + 14);
      if (lead) { // the gate shuts, so bring everyone along
        this.room = 1; this.gates[0].open = false; this.waveT = .7;
        for (const h of all) if (h !== lead && h.x <= ROOM.x0 + 14) { h.x = lead.x; h.y = lead.y; h.dash = 0; h.inv = Math.max(h.inv, 1) }
        this.fx('say', { s: '', shake: 2 });
      }
    } else if (this.room === 1) {
      if (this.waveT > 0 && (this.waveT -= DT) <= 0) this.spawnWave();
      if (this.waveT <= 0 && !this.mobs.length && !this.marks.length) {
        if (this.wave < WAVES.length) this.waveT = 1;
        else { this.room = 2; this.gates.forEach(g => g.open = true); this.fx('say', { s: 'Room clear!', l: 2.6, shake: 2 }); this.item('potion', ROOM.x0 + 22 * T, ROOM.y0 + 8.5 * T) }
      }
    } else if (all.some(h => h.state === 'ok' && Math.hypot(h.x - STAIRS.x, h.y - STAIRS.y) < 11)) this.over = 'win';
    if (all.length && all.every(h => h.state === 'poof') && Math.min(...all.map(h => h.st)) > 2.6) this.over = 'lost';

    for (const m of this.marks) if ((m.t -= DT) <= 0) { this.addMob(m.kind, m.x, m.y); this.fx('spawn', { x: r2(m.x), y: r2(m.y) }) }
    this.marks = this.marks.filter(m => m.t > 0);
    for (const m of this.mobs) this.stepMob(m);
    this.mobs = this.mobs.filter(m => !m.dead);

    for (const s of this.shots) {
      if (s.l <= 0) continue;
      s.x += s.vx * DT; s.y += s.vy * DT; s.l -= DT; if (s.l <= 0) continue;
      if (blocked(this, s.x, s.y + 5, 1, 1)) {
        if (!s.foe) this.hitCrate(crateAt(this, s.x, s.y + 5), s.d, s.by);
        this.pop(s); continue;
      }
      if (s.foe) { for (const h of all) if (h.state === 'ok' && h.dash <= 0 && Math.hypot(s.x - h.x, s.y - (h.y - 8)) < 8) { const safe = h.inv > 0; this.hurt(h, 1, Math.atan2(s.vy, s.vx)); if (!safe) { this.pop(s); break } } }
      else for (const m of this.mobs) { const o = this.seen(m, s.lag); if (m.dead || !touches(s, o.x, o.y, o.z)) continue; this.pop(s); this.hitMob(m, s.d, Math.atan2(s.vy, s.vx), s.push, s.by); break }
    }
    this.shots = this.shots.filter(s => s.l > 0); this.mobs = this.mobs.filter(m => !m.dead);

    for (const i of this.items) {
      i.t += DT; if (i.type === 'weapon') continue;
      const H = this.nearest(i.x, i.y); if (!H) continue;
      const d = Math.hypot(H.x - i.x, H.y - i.y);
      if (i.type === 'potion') { if (d < 13 && H.hp < MAX.hp) { i.gone = true; H.hp = Math.min(MAX.hp, H.hp + 2); this.fx('heal', { p: H.id, x: r2(H.x), y: r2(H.y) }) } continue }
      if (i.t > .35 && d < 46 && d > 1) { i.x += (H.x - i.x) / d * 150 * DT; i.y += (H.y - i.y) / d * 150 * DT }
      if (i.t > .35 && d < 8) { i.gone = true; if (i.type === 'coin') H.coins++; else H.en = Math.min(MAX.en, H.en + 3) }
    }
    this.items = this.items.filter(i => !i.gone);
  }

  /* ---------- what clients see ---------- */
  shared() {
    return {
      p: [...this.heroes.values()].map(h => ({ id: h.id, x: r2(h.x), y: r2(h.y), aim: r2(h.aim), flip: h.flip, walk: r2(h.walk), moving: h.moving, state: h.state, st: r2(h.st), sw: r2(h.sw), kick: r2(h.kick), inv: r2(h.inv), fl: r2(h.fl), dash: r2(h.dash), dx: r2(h.dx), dy: r2(h.dy), w: h.slots[h.cur], hp: h.hp })),
      m: this.mobs.map(m => [m.id, m.kind === 'slime' ? 0 : 1, r2(m.x), r2(m.y), r2(m.z), m.hop ? 1 : 0, r2(m.t), r2(m.aimT), r2(m.fl), r2(m.a), r2(m.hp)]),
    };
  }
  slow() { // only sent when it changes
    return {
      items: this.items.map(i => [i.n, i.type, r2(i.x), r2(i.y), i.id || 0]),
      props: this.props.map(p => p.id), gates: this.gates.map(g => g.open), room: this.room,
    };
  }
  own(id) {
    const { queue, last, lag, held, low, watch, struck, id: _i, ack, kills, ...h } = this.heroes.get(id);
    for (const k in h) if (typeof h[k] === 'number') h[k] = Math.round(h[k] * 1e4) / 1e4;
    return h;
  }
}
