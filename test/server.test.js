import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { World } from '../server/world.js';
import { B, packInput, readInput } from '../shared/input.js';
import { TICK, dist, newState, use } from '../shared/state.js';
import { CHARS, CIDS, hurt, newHero, updateHero } from '../shared/heroes.js';
import { WIDS } from '../shared/weapons.js';
import { addMob, hitMob } from '../shared/mobs.js';
import { makeLevel, makeLobby } from '../shared/world.js';
import { enter } from '../shared/step.js';

const dir = mkdtempSync(join(tmpdir(), 'ruin-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`;
let proc;
const boot = () => new Promise((ok, no) => {
  proc = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: port, DATA_DIR: dir, TRUST_PROXY: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  proc.stdout.once('data', ok); proc.once('exit', c => no(new Error('exit ' + c)));
});
const halt = () => new Promise(r => { proc.removeAllListeners('exit'); proc.once('exit', r); proc.kill('SIGTERM') });
before(boot); after(async () => { await halt(); rmSync(dir, { recursive: true }) });

const post = (path, body, { ip = '10.0.0.1', origin = base, cookie = '' } = {}) => fetch(base + '/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: cookie, 'X-Forwarded-For': ip }, body: JSON.stringify(body) });
const jar = r => r.headers.get('set-cookie').split(';')[0];
let n = 0; const account = async name => jar(await post('register', { name, password: 'correct horse' }, { ip: '10.1.0.' + ++n }));
function play(cookie, origin = base) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { Cookie: cookie, Origin: origin } }), log = [];
  ws.on('message', d => log.push(JSON.parse(d))); ws.on('error', () => {});
  return { ws, log, say: o => ws.send(JSON.stringify(o)), until: async f => { for (let i = 0; i < 300; i++) { const m = log.find(f); if (m) return m; await new Promise(r => setTimeout(r, 10)) } throw new Error('timed out: ' + f) }, shut: new Promise(r => { ws.on('close', c => r(c)); ws.on('unexpected-response', (_, x) => { r(x.statusCode); ws.terminate() }) }) };
}

test('passwords are stored hashed and cookies are protected', async () => {
  const r = await post('register', { name: 'Hasher', password: 'correct horse' }); assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  const db = new DatabaseSync(join(dir, 'ruin-and-dagger.sqlite')), u = db.prepare("SELECT * FROM users WHERE name='hasher'").get(), s = db.prepare('SELECT token_hash FROM sessions').all();
  assert.match(u.pass, /^scrypt\$/); assert.ok(!u.pass.includes('correct')); assert.ok(!s.some(x => jar(r).includes(x.token_hash))); db.close();
});
test('sign-up refuses weak passwords, bad names and duplicates', async () => {
  const o = { ip: '10.2.0.1' };
  assert.equal((await post('register', { name: 'Shorty', password: 'short' }, o)).status, 400);
  assert.equal((await post('register', { name: '<b>x</b>', password: 'correct horse' }, o)).status, 400);
  assert.equal((await post('register', { name: 'HASHER', password: 'correct horse' }, o)).status, 409);
  assert.equal((await post('register', { name: { a: 1 }, password: [] }, o)).status, 400);
});
test('login attempts are limited, even when sent all at once', async () => {
  await account('Target');
  const all = await Promise.all(Array.from({ length: 12 }, () => post('login', { name: 'Target', password: 'wrong guess' }, { ip: '10.3.0.1' })));
  assert.equal(all.filter(r => r.status === 401).length, 5); assert.equal(all.filter(r => r.status === 429).length, 7);
  assert.equal((await post('login', { name: 'Target', password: 'correct horse' }, { ip: '10.3.0.1' })).status, 429);
  assert.equal((await post('login', { name: 'Target', password: 'correct horse' }, { ip: '10.3.0.2' })).status, 200);
});
test('other websites and logged-out visitors are refused', async () => {
  const c = await account('Origin');
  assert.equal((await post('login', { name: 'Origin', password: 'correct horse' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal(await play('').shut, 401); assert.equal(await play(c, 'https://evil.example').shut, 403);
});
test('files outside the game are not served', async () => {
  for (const p of ['/server/index.js', '/package.json', '/%2e%2e/etc/passwd', '/shared/../server/db.js']) assert.equal((await fetch(base + p)).status, 404);
  assert.equal((await fetch(base + '/')).status, 200);
});
test('two players share a party; junk gets you disconnected', async () => {
  const a = play(await account('Alice')), b = play(await account('Bob')); await a.until(m => m.t === 'hello'); await b.until(m => m.t === 'hello');
  a.say({ t: 'create' }); const { code } = await a.until(m => m.t === 'room');
  b.say({ t: 'join', code: 'ZZZZZ' }); await b.until(m => m.t === 'err');
  b.say({ t: 'join', code: code.toLowerCase() }); await a.until(m => m.t === 'room' && m.members.length === 2);
  let s = 1; const x0 = (await a.until(m => m.t === 's')).me.x;
  for (let i = 0; i < 20; i++) { a.say({ t: 'i', s, a: [packInput(1, 0, 0, 0, 0), packInput(1, 0, 0, 0, 0)] }); s += 2; await new Promise(r => setTimeout(r, 33)) }
  await b.until(m => m.t === 's' && m.p.some(p => p[1] > x0 + 30));
  b.say({ t: 'i', s: 1, a: [[9999, 0, 0, 0, 0]] }); assert.equal(await b.shut, 1008);
  a.say({ t: 'camp' }); await new Promise(r => setTimeout(r, 100)); assert.equal(a.log.filter(m => m.t === 'start').length, 1, 'one player cannot pull a party back to camp mid-run');
  a.ws.close();
});
test('logging out ends play', async () => {
  const c = await account('Leaver'), p = play(c); await p.until(m => m.t === 'hello'); await post('logout', {}, { cookie: c }); assert.equal(await p.shut, 4003);
  assert.equal((await (await fetch(base + '/api/me', { headers: { Cookie: c } })).json()).user, null);
});
test('accounts and logins survive a restart', async () => {
  const c = await account('Keeper'); await halt(); await boot();
  assert.equal((await (await fetch(base + '/api/me', { headers: { Cookie: c } })).json()).user.name, 'Keeper');
});

/* ---------- the rules ---------- */
const inp = (s, x, y, aim, b, d = 0) => readInput(packInput(x, y, aim, d, b), s);
const world = (...who) => { const w = new World(); who.forEach((q, i) => w.add(i + 1, 'P' + (i + 1), { who: q })); return w };
const run = (w, n) => { w.start(null); use(w); if (n) enter(n); return w };
const open = w => { const q = w.L.rooms.find(q => q.type === 'start'); return { x: q.px, y: q.py } }; // empty floor to test on

test('an older database keeps its accounts and runs', async () => {
  const d = mkdtempSync(join(tmpdir(), 'ruin-old-')), db = new DatabaseSync(join(d, 'ruin-and-dagger.sqlite'));
  db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL, created_at INTEGER NOT NULL) STRICT;
    CREATE TABLE runs(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, result TEXT NOT NULL CHECK(result IN ('win','lost','left')), coins INTEGER NOT NULL, kills INTEGER NOT NULL, party INTEGER NOT NULL, seconds INTEGER NOT NULL, ended_at INTEGER NOT NULL) STRICT;
    INSERT INTO users VALUES(7,'Old','x',1); INSERT INTO runs VALUES(1,7,'win',9,12,1,60,1);`); db.close();
  const { openDb } = await import('../server/db.js');
  for (let k = 0; k < 2; k++) { // opening it twice must be fine too
    const s = openDb(d); assert.deepEqual({ ...s.kept(7) }, k ? { gold: 40, who: 'wizard', carry: 'axe' } : { gold: 0, who: null, carry: null });
    const t = s.stats(7); assert.equal(t.runs, 1); assert.equal(t.kills, 12); assert.equal(t.wins, 0, 'clearing the old one-room test is not finishing the game'); s.keep(7, { gold: 40, who: 'wizard', carry: 'axe' }); s.close();
  }
  rmSync(d, { recursive: true });
});
test('flooding inputs does not make anyone faster', () => {
  const fair = world('rogue'), cheat = world('rogue'); let s = 0;
  for (let i = 0; i < 60; i++) { fair.push(1, inp(i + 1, 1, 0, 0, 0)); for (let k = 0; k < 40; k++) cheat.push(1, inp(++s, 1, 0, 0, 0)); fair.step(); cheat.step() }
  assert.ok(cheat.heroes[0].x <= fair.heroes[0].x + .001);
  const d = readInput([127, 127, 0, 0, 0], 1); assert.ok(Math.hypot(d.x, d.y) <= 1.0001, 'diagonal is not faster');
});
test('going silent does not freeze a dash or its protection', () => {
  const w = world('rogue'), h = w.hero(1); w.push(1, inp(1, 1, 0, 0, B.ab)); w.step(); assert.ok(h.dash > 0); for (let i = 0; i < 60; i++) w.step(); assert.equal(h.dash, 0);
});
test('ability cooldown and energy are enforced in a run', () => {
  const w = run(world('rogue')), h = w.hero(1); h.slots[1] = 'blaster'; h.cur = 1; h.en = 3; let dashes = 0, was = 0, s = 0;
  for (let i = 0; i < 180; i++) { w.push(1, inp(++s, Math.cos(i), Math.sin(i), i, B.ab | B.fire)); w.step(); if (h.dash > 0 && !was) dashes++; was = h.dash > 0 }
  assert.equal(dashes, Math.ceil(3 / CHARS.rogue.ab.cd)); assert.ok(h.en >= 0 && h.en < 3); assert.equal(w.shots.filter(q => q.own === h).length <= 6, true);
});
test('hits are judged where the player saw the monster, within a limit', () => {
  const swing = (lag, back) => {
    const w = run(world('rogue')), h = w.hero(1), o = open(w); use(w); Object.assign(h, o, { inv: 99 }); const m = addMob('spitter', o.x + 22, o.y); m.load = 99; m.hp = m.max = 50; let s = 0;
    for (let i = 0; i < 20; i++) { w.push(1, inp(++s, 0, 0, 0, 0)); w.step() } m.x = o.x + 200; for (let i = 0; i < back; i++) { w.push(1, inp(++s, 0, 0, 0, 0)); w.step() }
    for (let i = 0; i < 14; i++) { const q = inp(++s, 0, 0, 0, B.fire); q.v = w.tick - lag; w.push(1, q); w.step() } return m.hp < 50 };
  assert.equal(swing(0, 1), false); assert.equal(swing(12, 1), true); assert.equal(swing(1000, 25), false, 'claiming a huge delay gains nothing');
});
test('a backlog of inputs after a hiccup drains away', () => {
  const w = world('rogue'); let s = 0; for (let k = 0; k < 9; k++) w.push(1, inp(++s, 0, 0, 0, 0));
  for (let i = 0; i < TICK * 9; i++) { w.push(1, inp(++s, 0, 0, 0, 0)); w.step() } assert.ok(w.pads.get(1).queue.length <= 2);
});
test('bad inputs are refused', () => { for (const a of [null, [1, 2, 3], [1, 2, 3, 0, 16], [128, 0, 0, 0, 0], [NaN, 0, 0, 0, 0], [0, 0, '1', 0, 0], [0, 0, 1e9, 0, 0], [0, 0, 0, 256, 0], [0, 0, 0, 0, 0, 0]]) assert.equal(readInput(a, 1), null) });

const FX = new Proxy({}, { get: () => () => {} });
const mirror = w => { // the browser's own copy of a level, built only from what the server sends
  const c = newState({ client: true, fx: FX, onHit() {} }), v = w.slow().lv; use(c); if (v.kind === 'lobby') makeLobby(); else makeLevel(v.n, v.th, v.seed); return c };
test('the browser builds the same levels as the server', () => {
  for (let n = 0; n < 15; n++) { const w = run(world('rogue'), n), c = mirror(w); assert.deepEqual(c.L.grid, w.L.grid); assert.deepEqual(c.L.props.map(p => [p.id, p.kind, p.x, p.y, p.w, p.h]), w.L.props.map(p => [p.id, p.kind, p.x, p.y, p.w, p.h])); assert.equal(c.items.length, 0) }
});
test('the browser prediction matches the server, for every character and every weapon', () => {
  WIDS.forEach((id, k) => {
    const who = CIDS[k % 5], w = run(world(who), k % 15), h = w.hero(1); h.slots[1] = id; h.cur = 1; use(w);
    const c = mirror(w), me = newHero(who, 1); Object.assign(me, JSON.parse(JSON.stringify(w.own(1))), { C: CHARS[who] });
    for (let i = 1; i < 90; i++) { // short enough that no fight starts: that part is up to the server
      const q = () => inp(i, Math.sin(i / 9), Math.cos(i / 13), i / 7, (i % 30 < 20 ? B.fire : 0) | (i === 40 && who !== 'priest' ? B.ab : 0) | (i === 70 ? B.swap : 0), 90);
      w.push(1, q()); w.step(); if (w.L.fight) break; use(c); updateHero(me, 1 / 60, q());
      for (const f of ['x', 'y', 'en', 'cd', 'cur', 'sw', 'dash', ...(who === 'wizard' ? [] : ['acd'])]) /* only the server knows if lightning found a target */ assert.ok(Math.abs(me[f] - h[f]) < .001, `${who} ${id} step ${i}: ${f} ${me[f]} ${h[f]}`);
    }
  });
});
const until = (w, f, secs = 20) => { for (let i = 0; i < secs * TICK; i++) { if (f()) return true; w.step() } return f() };
test('a run: gates shut, party pulled in, waves, gates open, next level', () => {
  const w = run(world('rogue', 'priest')), [a, b] = w.heroes, q = w.L.rooms.find(q => q.type === 'fight'); for (const h of w.heroes) h.god = true;
  Object.assign(a, { x: q.px, y: q.py }); w.step(); assert.equal(q.state, 1); assert.ok(dist(a, b) < 30, 'friends are brought along'); assert.ok(w.L.gates.filter(g => g.room === q).every(g => !g.open));
  assert.ok(until(w, () => { use(w); for (const m of [...w.mobs]) hitMob(m, 1e6, 0, 0, a); return q.state === 2 })); assert.ok(a.kills >= 3); assert.ok(w.L.gates.every(g => g.open));
  const p = w.L.things.find(t => t.kind === 'portal'); Object.assign(a, { x: p.x, y: p.y }); w.push(1, inp(1, 0, 0, 0, B.grab)); assert.ok(until(w, () => w.L.n === 1, 2)); assert.equal(w.over, null);
});
test('every boss can be beaten, drops one unique weapon each, and the last one ends the run', () => {
  for (const n of [4, 9, 14]) {
    const w = run(world('rogue', 'wizard'), n), [a] = w.heroes, q = w.L.rooms.find(q => q.type === 'boss'); for (const h of w.heroes) h.god = true;
    Object.assign(a, { x: q.px, y: q.py + 60 }); assert.ok(until(w, () => w.boss)); for (let i = 0; i < 15 * TICK; i++) w.step(); assert.ok(w.boss.hp > 0);
    use(w); w.boss.safe = false; const drop = w.boss.B.drop; hitMob(w.boss, 1e6, 0, 0, a); assert.ok(until(w, () => w.L.things.some(t => t.kind === 'portal'))); assert.equal(w.items.filter(i => i.id === drop).length, 2);
    const p = w.L.things.find(t => t.kind === 'portal'); w.items = []; Object.assign(a, { x: p.x, y: p.y }); w.push(1, inp(1, 0, 0, 0, B.grab)); assert.ok(until(w, () => n === 14 ? w.over === 'win' : w.L.n === n + 1, 2));
  }
});
const knock = (w, h) => { use(w); h.sh = 0; h.hp = 1; h.inv = 0; h.dash = 0; h.bonus = 0; assert.ok(hurt(h, 1, 0)) };
test('alone: one Last stand, then the run is lost', () => {
  const w = run(world('rogue')), h = w.hero(1); knock(w, h); assert.equal(h.state, 'kneel'); assert.ok(until(w, () => h.state === 'ok', 3)); assert.equal(h.hp, 1); assert.equal(h.sh, h.maxSh);
  knock(w, h); assert.equal(h.state, 'poof'); assert.ok(until(w, () => w.over === 'lost', 4));
});
test('together: no Last stand, friends revive you, and the run ends when everyone is down', () => {
  const w = run(world('rogue', 'wizard')), [a, b] = w.heroes, o = open(w); Object.assign(a, o); Object.assign(b, { x: o.x + 80, y: o.y });
  knock(w, a); assert.equal(a.state, 'down'); for (let i = 0; i < 4 * TICK; i++) w.step(); assert.equal(a.state, 'down', 'nobody is near'); assert.equal(w.over, null);
  Object.assign(b, { x: a.x + 10, y: a.y }); assert.ok(until(w, () => a.state === 'ok', 4)); knock(w, a); knock(w, b); assert.ok(until(w, () => w.over === 'lost', 4));
  const v = run(world('rogue', 'wizard')); knock(v, v.hero(1)); v.remove(2); v.step(); assert.equal(v.hero(1).state, 'kneel', 'if the friend leaves, the Last stand is back');
});
test('gold: bought weapons and run gold are saved to the account once', () => {
  const saved = [], w = new World((id, o) => saved.push([id, o])); const h = w.add(1, 'P', { gold: 500, who: 'wizard', carry: null }); assert.equal(h.who, 'wizard');
  use(w); const it = w.items.find(i => i.bank === 1), price = it.price; Object.assign(h, { x: it.x, y: it.y + 4 }); w.push(1, inp(1, 0, 0, 0, B.grab)); w.step();
  assert.equal(h.gold, 500 - price); assert.equal(h.carry, it.id); assert.deepEqual(saved.at(-1), [1, { gold: 500 - price, who: 'wizard', carry: it.id }]);
  w.start(null); assert.deepEqual(h.slots, ['sparkwand', it.id]); assert.equal(h.gold, 0, 'camp gold stays at home'); assert.equal(saved.at(-1)[1].carry, null); assert.equal(saved.at(-1)[1].gold, 500 - price);
  h.gold = h.earned = 25; assert.equal(w.bank(h), 25); w.bank(h); assert.equal(saved.at(-1)[1].gold, 525 - price); w.camp(); assert.equal(h.gold, 525 - price);
  Object.assign(h, { gold: 0 }); const other = w.items.find(i => i.price); Object.assign(h, { x: other.x, y: other.y + 4 }); w.push(1, inp(2, 0, 0, 0, B.grab)); w.step(); assert.equal(h.carry, null, 'no gold, no weapon');
});
test('the table and weapon rack only work where they should', async () => {
  const a = play(await account('Tabler')); await a.until(m => m.t === 'hello'); a.say({ t: 'solo' }); await a.until(m => m.t === 's');
  a.say({ t: 'go', helper: null }); a.say({ t: 'try', w: 'axe' }); await a.until(m => m.t === 's' && m.me.slots[0] === 'axe'); assert.ok(!a.log.some(m => m.lv?.kind === 'dungeon'), 'too far from the table');
  let s = 1; for (let i = 0; i < 40; i++) { a.say({ t: 'i', s, a: [packInput(0, -1, 0, 0, 0), packInput(0, -1, 0, 0, 0)] }); s += 2; await new Promise(r => setTimeout(r, 33)) }
  a.say({ t: 'go', helper: 'priest' }); await a.until(m => m.lv?.kind === 'dungeon'); await a.until(m => m.t === 's' && m.p.length === 2);
  a.say({ t: 'try', w: 'raillance' }); await new Promise(r => setTimeout(r, 120)); assert.ok(!a.log.some(m => m.me?.slots.includes('raillance')), 'no free weapons in a run');
  a.say({ t: 'go', helper: 'dragon' }); assert.equal(await a.shut, 1008);
});
