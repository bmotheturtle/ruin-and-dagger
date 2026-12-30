/* Stands in for public/net.js in the one-page test version. It runs the real server rules
   (rooms.js and world.js) inside the page. These test buttons do not exist on the real server. */
const tester = { id: 1, name: 'Tester' };
async function api(path) { return { user: path === 'me' ? tester : null } }
class Net {
  static preview = true;
  constructor(on) { this.on = on }
  open() {
    const nothing = { runs: 0, wins: 0, coins: 0, kills: 0, best: null };
    this.rooms = new Rooms({ stats: () => nothing, addRun() {} });
    this.ws = { readyState: 1, bufferedAmount: 0, close() {}, send: s => { const m = JSON.parse(s); this.on[m.t]?.(m) } };
    this.rooms.connect(this.ws, tester);
    let due = performance.now();
    setInterval(() => { const now = performance.now(); if (now - due > 250) due = now; while (due <= now) { this.rooms.tick(); due += 1000 / TICK } }, 4);
  }
  send(o) { this.rooms?.message(this.ws, tester, JSON.parse(JSON.stringify(o))) }
  close() {}
  cheat(kind) {
    const H = this.rooms.at.get(1)?.world.heroes.get(1); if (!H || H.state !== 'ok') return;
    if (kind === 'refill') Object.assign(H, { hp: MAX.hp, sh: MAX.sh, en: MAX.en, acd: 0, second: true }); else Object.assign(H, { hp: 1, sh: 0, quiet: 0 });
  }
}
