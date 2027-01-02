/* Parties: who is playing together, and passing messages between sockets and the World. */
import { randomInt } from 'node:crypto';
import { World } from './world.js';
import { MAX_PARTY } from '../shared/state.js';
import { readInput } from '../shared/input.js';
import { CIDS } from '../shared/heroes.js';
import { buy, cleanPads, viewAccount } from '../shared/meta.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', GRACE = 60e3, MAX_ROOMS = 50, SEND_EVERY = 2;

export class Rooms {
  rooms = new Map(); at = new Map(); tries = new Map(); // code -> room, user id -> room, user id -> recent code guesses
  constructor(store) { this.store = store }
  send(p, o) { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(o)) }
  all(room, o) { for (const p of room.players.values()) this.send(p, o) }

  /* ---------- a player's socket ---------- */
  connect(ws, user) {
    const room = this.at.get(user.id);
    ws.send(JSON.stringify({ t: 'hello', user, stats: this.store.stats(user.id), acct: viewAccount(room?.world.hero(user.id)?.acct || this.store.kept(user.id)) }));
    if (!room) return;
    const p = room.players.get(user.id), old = p.ws;
    p.ws = ws; p.goneAt = 0; this.fresh(p); room.world.resetInput(p.id); room.world.away(p.id, false);
    if (old && old !== ws) old.close(4001, 'opened elsewhere');
    this.tellRoom(room); this.send(p, { t: 'start' });
    if (room.result) this.send(p, { t: 'over', ...room.result, ...p.got }); else this.tellPause(room, p);
  }
  disconnect(ws, user) {
    const p = this.at.get(user.id)?.players.get(user.id);
    if (p?.ws === ws) { p.ws = null; p.goneAt = Date.now(); const room = this.at.get(user.id); room.world.away(p.id, true); if (!room.solo && room.by === p.id) this.pause(room, false); this.tellRoom(room) }
  }
  fresh(p) { p.sent = {}; p.items = new Map() } // send this player everything again

  /* ---------- messages ---------- */
  message(ws, user, m) {
    const room = this.at.get(user.id), p = room?.players.get(user.id);
    if (p && p.ws !== ws) return;
    const say = s => ws.send(JSON.stringify({ t: 'err', m: s }));
    switch (m.t) {
      case 'i':
        if (!p || room.paused || room.world.over) return;
        if (!Number.isSafeInteger(m.s) || m.s < 1 || !Array.isArray(m.a) || m.a.length > 12 || (m.v !== undefined && !Number.isSafeInteger(m.v))) return false;
        for (let k = 0; k < m.a.length; k++) { const inp = readInput(m.a[k], m.s + k); if (!inp) return false; inp.v = m.v; room.world.push(user.id, inp) }
        return;
      case 'solo': case 'create': {
        if (room) return say('You are already playing.');
        if (this.rooms.size >= MAX_ROOMS) return say('The server is full. Try again soon.');
        let code; do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (this.rooms.has(code));
        const r = { code, solo: m.t === 'solo', players: new Map(), world: null, paused: false, by: 0, result: null, open: m.t === 'create' && m.open === true };
        r.world = new World({
          keep: (id, account) => { this.store.keep(id, account); this.tellAccount(r, id, account) },
          ended: (id, got, result) => { if (result !== 'left' || got.kills || got.earned) this.store.addRun({ userId: id, result, coins: got.earned, kills: got.kills, party: r.players.size, seconds: got.seconds, level: got.level }) },
        });
        this.rooms.set(code, r); this.join(r, ws, user); if (m.cont === true) r.world.resume(user.id); return;
      }
      case 'join': {
        if (room) return say('You are already playing.');
        const now = Date.now(), tries = (this.tries.get(user.id) || []).filter(t => now - t < 6e4);
        if (tries.length >= 10) return say('Too many tries. Wait a minute.');
        tries.push(now); this.tries.set(user.id, tries);
        const r = typeof m.code === 'string' && this.rooms.get(m.code.trim().toUpperCase());
        if (!r || r.solo) return say('No party has that code.');
        if (r.players.size >= MAX_PARTY) return say('That party is full.');
        return this.join(r, ws, user);
      }
      case 'list': { // parties anyone may join
        const l = []; for (const r of this.rooms.values()) if (r.open && !r.solo && r.players.size && r.players.size < MAX_PARTY && ![...r.players.values()].every(q => !q.ws)) l.push({ code: r.code, host: r.players.values().next().value.name, n: r.players.size, max: MAX_PARTY, at: r.world.run ? r.world.run.n : -1, bad: !!r.world.run?.bad });
        ws.send(JSON.stringify({ t: 'parties', l: l.slice(0, 30) })); return;
      }
      case 'open': if (p && !room.solo) { room.open = m.on === true; this.tellRoom(room) } return;
      case 'leave': if (p) { this.leave(room, p); ws.send(JSON.stringify(this.title(user.id))) } return;
      case 'go': // off on a run, from the teleporting table
        if (m.helper != null && !CIDS.includes(m.helper)) return false;
        if (!p || room.paused || room.world.run || !room.world.nearTable(p.id)) return;
        if (room.world.start(m.helper, m.bad === true && room.world.hero(p.id).acct.wins > 0)) for (const q of room.players.values()) q.saved = false;
        return;
      case 'camp': if (p && room.world.run && (room.result || room.solo)) this.toCamp(room); return;
      case 'try': if (typeof m.w !== 'string') return false; if (p) room.world.tryWeapon(p.id, m.w); return;
      case 'buy': { if (typeof m.k !== 'string') return false; if (!p) { if (m.k === 'quest' || m.k === 'pet') { const a = this.store.kept(user.id), e = buy(a, m); if (e) return say(e); this.store.keep(user.id, a); ws.send(JSON.stringify({ t: 'acct', a: viewAccount(a) })) } return } const no = room.world.purchase(p.id, m); if (no) say(no); return }
      case 'pads': { const l = cleanPads(m.p); if (!l) return false; const h = p && room.world.hero(p.id), a = h?.acct || this.store.kept(user.id); a.pads = l; this.store.keep(user.id, a); return } // touch buttons go with the account, to every device
      case 'buff': if (!Number.isInteger(m.i) || m.i < 0 || m.i > 2) return false; if (p) room.world.pickBuff(p.id, m.i); return;
      case 'pause': if (p && (room.solo || m.on !== true || room.world.run && !room.result)) this.pause(room, m.on === true, p); return; // one player's pause stops the run for the whole party, and anyone can carry on
      case 'ping': if (!Number.isSafeInteger(m.n)) return false; ws.send(JSON.stringify({ t: 'pong', n: m.n })); return;
      default: return false; // anything unknown gets the socket closed
    }
  }

  pause(room, on, p = null) {
    if (room.paused === on) return; room.paused = on; room.by = on && p ? p.id : 0;
    for (const q of room.players.values()) { room.world.resetQueue(q.id); if (!room.solo) this.tellPause(room, q, true) }
  }
  tellPause(room, p, always = false) { if (!room.solo && (room.paused || always)) this.send(p, { t: 'paused', on: room.paused, id: room.by, by: room.players.get(room.by)?.name || '' }) }
  /* ---------- parties ---------- */
  join(room, ws, user) {
    const p = { id: user.id, name: user.name, ws, goneAt: 0, sent: {}, items: new Map(), saved: false, got: { cash: 0, kills: 0 } };
    room.players.set(user.id, p); this.at.set(user.id, room);
    const account = this.store.kept(user.id); if (!room.result) room.world.add(user.id, user.name, account);
    this.tellRoom(room); this.send(p, { t: 'start' }); this.tellAccount(room, p.id, account);
    if (room.result) this.send(p, { t: 'over', ...room.result, ...p.got }); else this.tellPause(room, p);
  }
  tellAccount(room, id, account) { const p = room.players.get(id); if (p) this.send(p, { t: 'acct', a: viewAccount(account) }) }
  title(id, m) { return { t: 'lobby', stats: this.store.stats(id), acct: viewAccount(this.store.kept(id)), m } }
  tellRoom(room) {
    const members = [...room.players.values()].map(p => ({ id: p.id, name: p.name, on: !!p.ws }));
    this.all(room, { t: 'room', code: room.code, solo: room.solo, open: !!room.open, members });
  }
  /* leaving keeps the run: it was saved when the level started, and can be continued from the title */
  leave(room, p) {
    const h = room.world.hero(p.id); if (h && !p.saved) room.world.saveMoney(h);
    room.world.remove(p.id); room.players.delete(p.id); this.at.delete(p.id); if (!room.solo && room.by === p.id) this.pause(room, false);
    if (room.players.size) this.tellRoom(room); else this.rooms.delete(room.code);
  }
  toCamp(room) {
    for (const p of room.players.values()) this.save(room, p, 'left');
    room.world.camp(); room.result = null; room.paused = false; room.by = 0;
    for (const p of room.players.values()) { this.fresh(p); if (!room.world.hero(p.id)) room.world.add(p.id, p.name, this.store.kept(p.id)) }
    this.all(room, { t: 'start' });
  }
  save(room, p, result) { // each player's part of a run ends once: coins become cash
    if (p.saved || !room.world.run) return; const got = room.world.finish(p.id, result); if (got) { p.saved = true; p.got = got }
  }

  /* the server is stopping, usually for an update */
  close() { for (const room of this.rooms.values()) for (const p of room.players.values()) { const h = room.world.hero(p.id); if (h && !p.saved) room.world.saveMoney(h) } }

  /* ---------- clock ---------- */
  tick() {
    const now = Date.now();
    for (const room of [...this.rooms.values()]) {
      try {
        for (const p of [...room.players.values()]) if (!p.ws && p.goneAt && now - p.goneAt > GRACE) this.leave(room, p);
        if (!room.players.size || room.paused || room.result || ![...room.players.values()].some(p => p.ws)) continue;
        const w = room.world; w.step();
        if (w.over) {
          this.snapshot(room); room.result = { result: w.over, party: room.players.size, team: w.team() };
          for (const p of room.players.values()) { this.save(room, p, w.over); this.send(p, { t: 'over', ...room.result, ...p.got, stats: this.store.stats(p.id) }) }
        } else if (w.tick % SEND_EVERY === 0) this.snapshot(room);
      } catch (e) { // one broken run must not take the others down
        console.error('run', room.code, e);
        for (const p of [...room.players.values()]) { this.at.delete(p.id); this.send(p, this.title(p.id, 'That run hit a server error and was closed. You can continue it from the last level.')) }
        this.rooms.delete(room.code);
      }
    }
  }
  snapshot(room) {
    const w = room.world, base = w.shared(), slow = Object.entries(w.slow()).map(([k, v]) => [k, v, JSON.stringify(v)]);
    for (const p of room.players.values()) {
      if (!w.hero(p.id) || p.ws?.readyState !== 1) continue;
      if (p.ws.bufferedAmount > 262144) { this.fresh(p); continue } // slow connection: skip rather than pile up
      const o = { t: 's', k: w.tick, a: w.pads.get(p.id).ack, me: w.own(p.id), ...base }, ev = w.newsFor(p.id), it = w.items4(p.items);
      if (ev.length) o.ev = ev; if (it) o.it = it;
      const haul = w.run ? w.hero(p.id).haul : null, hs = JSON.stringify(haul); if (p.sent.haul !== hs) { o.haul = haul; p.sent.haul = hs }
      for (const [k, v, s] of slow) if (p.sent[k] !== s) { o[k] = v; p.sent[k] = s }
      if (o.lv && !it) o.it = [[], []];
      this.send(p, o);
    }
    w.ev = [];
  }
}
