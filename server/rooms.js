/* Parties: who is in which run, and passing messages between sockets and the World. */
import { randomInt } from 'node:crypto';
import { World } from './world.js';
import { MAX_PARTY, TICK, readInput } from '../shared/sim.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', GRACE = 60e3, MAX_ROOMS = 50, SEND_EVERY = 2;

export class Rooms {
  rooms = new Map(); at = new Map(); tries = new Map(); // code -> room, user id -> room, user id -> recent code guesses
  constructor(store) { this.store = store }
  send(p, o) { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(o)) }
  all(room, o) { for (const p of room.players.values()) this.send(p, o) }

  /* ---------- a player's socket ---------- */
  connect(ws, user) {
    const room = this.at.get(user.id);
    ws.send(JSON.stringify({ t: 'hello', user, stats: this.store.stats(user.id) }));
    if (!room) return;
    const p = room.players.get(user.id), old = p.ws;
    p.ws = ws; p.goneAt = 0; p.sent = {}; this.resetInput(room, p);
    if (old && old !== ws) old.close(4001, 'opened elsewhere');
    this.tellRoom(room); this.send(p, { t: 'start' });
    if (room.result) this.send(p, { t: 'over', ...room.result });
  }
  disconnect(ws, user) {
    const p = this.at.get(user.id)?.players.get(user.id);
    if (p?.ws === ws) { p.ws = null; p.goneAt = Date.now(); this.tellRoom(this.at.get(user.id)) }
  }
  resetInput(room, p) { const H = room.world.heroes.get(p.id); if (H) Object.assign(H, { queue: [], last: null, ack: 0 }) }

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
        if (room) return say('You are already in a run.');
        if (this.rooms.size >= MAX_ROOMS) return say('The server is full. Try again soon.');
        let code; do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (this.rooms.has(code));
        const r = { code, solo: m.t === 'solo', players: new Map(), world: new World(), paused: false, result: null };
        this.rooms.set(code, r); return this.join(r, ws, user);
      }
      case 'join': {
        if (room) return say('You are already in a run.');
        const now = Date.now(), tries = (this.tries.get(user.id) || []).filter(t => now - t < 6e4);
        if (tries.length >= 10) return say('Too many tries. Wait a minute.');
        tries.push(now); this.tries.set(user.id, tries);
        const r = typeof m.code === 'string' && this.rooms.get(m.code.trim().toUpperCase());
        if (!r || r.solo) return say('No party has that code.');
        if (r.players.size >= MAX_PARTY) return say('That party is full.');
        return this.join(r, ws, user);
      }
      case 'leave': if (p) { this.leave(room, p); ws.send(JSON.stringify({ t: 'lobby', stats: this.store.stats(user.id) })) } return;
      case 'restart': if (p && (room.world.over || room.solo)) this.restart(room); return;
      case 'pause': if (p && room.solo) { room.paused = m.on === true; const H = room.world.heroes.get(p.id); if (H) H.queue = [] } return;
      case 'ping': if (!Number.isSafeInteger(m.n)) return false; ws.send(JSON.stringify({ t: 'pong', n: m.n })); return;
      default: return false; // anything unknown gets the socket closed
    }
  }

  /* ---------- parties ---------- */
  join(room, ws, user) {
    room.players.set(user.id, { id: user.id, name: user.name, ws, goneAt: 0, sent: {}, saved: false, began: room.world.tick });
    this.at.set(user.id, room);
    if (!room.world.over) room.world.add(user.id);
    this.tellRoom(room); this.send(room.players.get(user.id), { t: 'start' });
    if (room.result) this.send(room.players.get(user.id), { t: 'over', ...room.result, coins: 0, kills: 0 });
  }
  tellRoom(room) {
    const members = [...room.players.values()].map(p => ({ id: p.id, name: p.name, on: !!p.ws }));
    this.all(room, { t: 'room', code: room.code, solo: room.solo, members });
  }
  leave(room, p) {
    this.save(room, p, 'left');
    room.world.remove(p.id); room.players.delete(p.id); this.at.delete(p.id);
    if (room.players.size) this.tellRoom(room); else this.rooms.delete(room.code);
  }
  restart(room) {
    for (const p of room.players.values()) this.save(room, p, 'left');
    room.world = new World(); room.result = null; room.paused = false;
    for (const p of room.players.values()) { p.sent = {}; p.saved = false; p.began = 0; room.world.add(p.id) }
    this.all(room, { t: 'start' });
  }
  save(room, p, result) { // each player's part of a run is written once
    const H = room.world.heroes.get(p.id); if (!H || p.saved) return;
    p.saved = true; const seconds = Math.round((room.world.tick - p.began) / TICK);
    if (result === 'left' && !H.kills && !H.coins) return; // nothing happened yet
    this.store.addRun({ userId: p.id, result, coins: H.coins, kills: H.kills, party: room.players.size, seconds });
  }

  /* ---------- clock ---------- */
  tick() {
    const now = Date.now();
    for (const room of [...this.rooms.values()]) {
      try {
        for (const p of [...room.players.values()]) if (!p.ws && p.goneAt && now - p.goneAt > GRACE) this.leave(room, p);
        if (!room.players.size || room.paused || room.result || ![...room.players.values()].some(p => p.ws)) continue;
        const w = room.world; w.step();
        if (w.over) {
          const size = room.players.size; this.snapshot(room); room.result = { result: w.over, party: size };
          for (const p of room.players.values()) {
            this.save(room, p, w.over); const H = w.heroes.get(p.id);
            this.send(p, { t: 'over', ...room.result, coins: H?.coins || 0, kills: H?.kills || 0, hp: H?.hp || 0, stats: this.store.stats(p.id) });
          }
        } else if (w.tick % SEND_EVERY === 0) this.snapshot(room);
      } catch (e) { // one broken run must not take the others down
        console.error('run', room.code, e);
        for (const p of [...room.players.values()]) { this.at.delete(p.id); this.send(p, { t: 'lobby', stats: this.store.stats(p.id), m: 'That run hit a server error and was closed.' }) }
        this.rooms.delete(room.code);
      }
    }
  }
  snapshot(room) {
    const w = room.world, base = w.shared(), slow = Object.entries(w.slow()).map(([k, v]) => [k, v, JSON.stringify(v)]), ev = w.ev; w.ev = [];
    for (const p of room.players.values()) {
      const H = w.heroes.get(p.id); if (!H || p.ws?.readyState !== 1) continue;
      if (p.ws.bufferedAmount > 262144) { p.sent = {}; continue } // slow connection: skip rather than pile up
      const o = { t: 's', k: w.tick, a: H.ack, me: w.own(p.id), ...base }; if (ev.length) o.ev = ev;
      for (const [k, v, s] of slow) if (p.sent[k] !== s) { o[k] = v; p.sent[k] = s }
      this.send(p, o);
    }
  }
  close() { for (const room of this.rooms.values()) for (const p of room.players.values()) this.save(room, p, 'left') }
}
