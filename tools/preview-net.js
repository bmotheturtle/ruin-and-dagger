/* Stands in for public/net.js in the one-page test version. It runs the real server rules (rooms.js and world.js)
   inside the page, solo. The test buttons below do not exist on the real server. */
import { Rooms } from '../server/rooms.js';
import { TICK, W, use, L } from '../shared/state.js';
import { enter, nextLevel } from '../shared/step.js';
import { hitMob } from '../shared/mobs.js';
import { WEAPONS } from '../shared/weapons.js';
import { PARTS, readAccount } from '../shared/meta.js';
import { gain, lvl, xpAt } from '../shared/profile.js';
const tester = { id: 1, name: 'Tester' }, KEY = 'ruin-dagger-test';
export async function api(path) { return { user: path === 'me' ? tester : null } }
let kept = { gold: 0, who: 'rogue', carry: null, save: null, runs: 0, wins: 0, coins: 0, kills: 0, best: null, level: null };
try { Object.assign(kept, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)) } catch {} };
export const fresh = async () => location.reload();
export class Net {
  static preview = true;
  constructor(on) { this.on = on }
  /* server and browser share one page here, so each gets its own world back before it carries on */
  as(fn) { const mine = W; fn(); if (mine) use(mine); while (this.post.length) { const m = this.post.shift(); this.on[m.t]?.(m) } }
  post = [];
  open() {
    this.rooms = new Rooms({
      stats: () => ({ ...kept }), kept: () => readAccount(kept.save, kept, kept), keep: (_, a) => { kept.save = JSON.stringify(a); save() },
      addRun: r => { kept.runs++; kept.kills += r.kills; if (r.result === 'win') kept.wins++; kept.level = Math.max(kept.level ?? 0, r.level); save() },
    });
    this.ws = { readyState: 1, bufferedAmount: 0, close() {}, send: s => { this.post.push(JSON.parse(s)) } };
    this.as(() => this.rooms.connect(this.ws, tester));
    let due = performance.now();
    setInterval(() => { const now = performance.now(); if (now - due > 250) due = now; this.as(() => { while (due <= now) { this.rooms.tick(); due += 1000 / TICK } }) }, 4);
  }
  send(o) { if (this.rooms) this.as(() => this.rooms.message(this.ws, tester, JSON.parse(JSON.stringify(o)))) }
  close() {}
  cheat(kind, what) { this.as(() => this.trick(kind, what)) }
  trick(kind, what) {
    const w = this.rooms.at.get(1)?.world, h = w?.hero(1); if (!h) return; use(w);
    if (kind === 'refill') for (const q of w.heroes) Object.assign(q, { state: 'ok', hp: q.max, sh: q.maxSh, en: q.maxEn, acd: 0, second: true });
    if (kind === 'low') Object.assign(h, { hp: 1, sh: 0, quiet: 0 });
    if (kind === 'god') { h.god = !h.god; w.ev.push({ a: 0, e: ['say', h.god ? 'You can\'t be hurt' : 'You can be hurt', 1.5] }) }
    if (kind === 'gold') { if (w.run) h.gold += 50; else { h.acct.cash += 500; w.changed(h) } }
    if (kind === 'parts') { for (const p in PARTS) if (w.run) h.haul.parts[p] = (h.haul.parts[p] || 0) + 10; else h.acct.parts[p] += 20; if (!w.run) { for (const id in WEAPONS) if (!WEAPONS[id].nodrop) h.acct.found[id] = 5; w.changed(h) } }
    if (kind === 'level') { gain(h.acct, xpAt(lvl(h.acct) + 1) - h.acct.xp); h.acct.wins = Math.max(1, h.acct.wins); w.changed(h); w.ev.push({ a: 0, e: ['say', 'Level ' + lvl(h.acct), 1.5] }) }
    if (kind === 'dry') { for (let i = 0; i < 20; i++) h.acct.garden[i] = 1; w.changed(h) }
    if (kind === 'give' && WEAPONS[what]) { h.slots[h.cur] = what; h.sw = -1 }
    if (!w.run) return;
    if (kind === 'beat') { w.marks = []; for (const m of [...w.mobs]) { m.safe = false; m.arm = 0; hitMob(m, 1e6, 0, 0, h) } }
    if (kind === 'next') nextLevel();
    if (kind === 'boss') enter(Math.floor(L.n / 5) * 5 + 4);
  }
}
