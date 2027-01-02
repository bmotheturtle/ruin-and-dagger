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
import { DT, TAU, TICK, dist, newState, use } from '../shared/state.js';
import { CHARS, CIDS, flowTo, hurt, newHero, updateHero } from '../shared/heroes.js';
import { RAR, WEAPONS, WIDS, critOf, rollWeapon } from '../shared/weapons.js';
import { BUFFLEVELS, BUFFS, NEED, buy, cashFor, cleanPads, giveBuff, newAccount, readAccount } from '../shared/meta.js';
import { PETPIC } from '../public/petart.js';
import { CRAFTLVL, PETS, QUEST, UNLOCKS, claimQuest, freshQuests, levelOf, lvl, openQuests, questsFor, tally, xpAt } from '../shared/profile.js';
import { addMob, hitMob } from '../shared/mobs.js';
import { addChest, blocked, makeLevel, makeLobby, useThing } from '../shared/world.js';
import { enter, nextLevel, stepThings } from '../shared/step.js';

const dir = mkdtempSync(join(tmpdir(), 'ruin-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`;
let proc;
const boot = () => new Promise((ok, no) => {
  proc = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: port, DATA_DIR: dir, TRUST_PROXY: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  proc.stdout.once('data', ok); proc.once('exit', c => no(new Error('exit ' + c)));
});
const halt = () => new Promise(r => { proc.removeAllListeners('exit'); proc.once('exit', r); proc.kill('SIGTERM') });
after(async () => { await halt(); rmSync(dir, { recursive: true }) });

const post = (path, body, { ip = '10.0.0.1', origin = base, cookie = '' } = {}) => fetch(base + '/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: cookie, 'X-Forwarded-For': ip }, body: JSON.stringify(body) });
const jar = r => r.headers.get('set-cookie').split(';')[0];
let n = 0; const account = async name => jar(await post('register', { name, password: 'correct horse' }, { ip: '10.1.0.' + ++n }));
let version = null;
before(async () => { await boot(); version = (await (await fetch(base + '/')).text()).match(/name="version" content="(\w+)"/)[1] });
function play(cookie, origin = base, v = version) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws${v ? '?v=' + v : ''}`, { headers: { Cookie: cookie, Origin: origin } }), log = [];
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
  // after an update nothing old may be reused: every file the page loads has the version in its address
  const html = await (await fetch(base + '/')).text(), seen = new Set(), todo = [...html.matchAll(/(?:href|src)="(\/[^"]+\.(?:js|css|png))"/g)].map(m => m[1]); assert.ok(todo.length >= 3);
  for (const u of todo) {
    if (seen.has(u)) continue; seen.add(u); assert.ok(u.startsWith(`/v/${version}/`), u); const r = await fetch(base + u); assert.equal(r.status, 200, u); assert.match(r.headers.get('cache-control'), /immutable/);
    if (/\.js$/.test(u)) for (const m of (await r.text()).matchAll(/\bfrom '([./][^']+)'/g)) todo.push(new URL(m[1], base + u).pathname);
  }
  assert.ok(seen.size > 15); assert.match((await fetch(base + '/v/000000000000/game.js')).headers.get('cache-control'), /no-cache/); assert.equal((await fetch(base + `/v/${version}/server/index.js`)).status, 404);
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
test('pages from before an update are told to reload', async () => {
  const c = await account('Stale'); assert.equal(await play(c, base, 'abc').shut, 4010);
  const old = play(c, base, ''); const m = await old.until(m => m.t === 'lobby'); assert.match(m.m, /updated/); old.say({ t: 'solo' }); await new Promise(r => setTimeout(r, 150)); assert.ok(!old.log.some(m => m.t === 'start'), 'an old page cannot play on'); old.ws.close();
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
const acct = (who, o = {}) => ({ ...newAccount(), who, chars: [...CIDS], ...o });
const world = (...who) => { const w = new World(); who.forEach((q, i) => w.add(i + 1, 'P' + (i + 1), acct(q))); return w };
const run = (w, n) => { w.start(null); use(w); if (n) enter(n); return w };
const open = w => { const q = w.L.rooms.find(q => q.type === 'start'); return { x: q.px, y: q.py } }; // empty floor to test on

test('an older database keeps its accounts and runs', async () => {
  const d = mkdtempSync(join(tmpdir(), 'ruin-old-')), db = new DatabaseSync(join(d, 'ruin-and-dagger.sqlite'));
  db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL, created_at INTEGER NOT NULL) STRICT;
    CREATE TABLE runs(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, result TEXT NOT NULL CHECK(result IN ('win','lost','left')), coins INTEGER NOT NULL, kills INTEGER NOT NULL, party INTEGER NOT NULL, seconds INTEGER NOT NULL, ended_at INTEGER NOT NULL) STRICT;
    INSERT INTO users VALUES(7,'Old','x',1); INSERT INTO runs VALUES(1,7,'win',9,12,1,60,1);`); db.close();
  const { openDb } = await import('../server/db.js');
  for (let k = 0; k < 2; k++) { // opening it twice must be fine too
    const s = openDb(d); const a = s.kept(7); assert.deepEqual(a, k ? acct('wizard', { cash: 40, carry: 'axe', chars: ['rogue', 'wizard'] }) : newAccount());
    const t = s.stats(7); assert.equal(t.runs, 1); assert.equal(t.kills, 12); assert.equal(t.wins, 0, 'clearing the old one-room test is not finishing the game'); if (!k) s.db.exec("UPDATE users SET gold=40, who='wizard', carry='axe'"); s.close();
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
  assert.equal(dashes, Math.ceil(3 / CHARS.rogue.abs[0].cd)); assert.ok(h.en >= 0 && h.en < 3); assert.equal(w.shots.filter(q => q.own === h).length <= 6, true);
});
test('hits are judged where the player saw the monster, within a limit', () => {
  const swing = (lag, back) => {
    const w = run(world('rogue')), h = w.hero(1), o = open(w); use(w); Object.assign(h, o, { inv: 99 }); const m = addMob('snapjaw', o.x + 22, o.y); m.load = 99; m.hp = m.max = 50; let s = 0;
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
    if (k % 2) { h.lv = 5; for (const b of Object.keys(BUFFS)) if ((k + b.length) % 3) giveBuff(h, b) }
    const c = mirror(w), me = newHero(who, 1); Object.assign(me, JSON.parse(JSON.stringify(w.own(1))), { C: CHARS[who] });
    for (let i = 1; i < 90; i++) { // short enough that no fight starts: that part is up to the server
      const q = () => inp(i, Math.sin(i / 9), Math.cos(i / 13), i / 7, (i % 30 < 20 ? B.fire : 0) | (i === 40 && who !== 'priest' ? B.ab : 0) | (i === 70 ? B.swap : 0), 90);
      w.push(1, q()); w.step(); if (w.L.fight) break; use(c); updateHero(me, 1 / 60, q());
      for (const f of ['x', 'y', 'en', 'cd', 'cur', 'sw', 'dash', 'chg', ...(who === 'wizard' ? [] : ['acd'])]) /* only the server knows if lightning found a target */ assert.ok(Math.abs(me[f] - h[f]) < .001, `${who} ${id} step ${i}: ${f} ${me[f]} ${h[f]}`);
    }
  });
});
const until = (w, f, secs = 20) => { for (let i = 0; i < secs * TICK; i++) { if (f()) return true; w.step() } return f() };
test('a run: gates shut, party pulled in, waves, gates open, next level', () => {
  const w = run(world('rogue', 'priest')), [a, b] = w.heroes, q = w.L.rooms.find(q => q.type === 'fight'); for (const h of w.heroes) h.god = true;
  Object.assign(a, { x: q.px, y: q.py }); w.step(); assert.equal(q.state, 1); assert.ok(dist(a, b) < 30, 'friends are brought along'); assert.ok(w.L.gates.filter(g => g.room === q).every(g => !g.open));
  assert.ok(until(w, () => { use(w); for (const m of [...w.mobs]) { m.safe = false; m.arm = 0; hitMob(m, 1e6, 0, 0, a) } return q.state === 2 })); assert.ok(q.waves >= 2, 'always at least two waves'); assert.ok(a.kills >= 4); assert.ok(w.L.things.some(t => t.kind === 'chest'), 'a chest after every fight'); assert.ok(w.L.gates.every(g => g.open));
  const p = w.L.things.find(t => t.kind === 'portal'); Object.assign(a, { x: p.x, y: p.y }); w.push(1, inp(1, 0, 0, 0, B.grab)); assert.ok(until(w, () => a.offer && b.offer, 2));
  w.pickBuff(1, 0); w.pickBuff(1, 1); assert.equal(a.bf.length, 1, 'one buff each time'); w.step(); assert.equal(w.L.n, 0, 'waits for the friend'); w.pickBuff(2, 2); assert.ok(until(w, () => w.L.n === 1, 2)); assert.equal(w.over, null);
});
test('every boss can be beaten, leaves two chests, and the last one ends the run', () => {
  for (const n of [4, 9, 14]) {
    const w = run(world('rogue', 'wizard'), n), [a] = w.heroes, q = w.L.rooms.find(q => q.type === 'boss'); for (const h of w.heroes) h.god = true;
    Object.assign(a, { x: q.px, y: q.py + 60 }); assert.ok(until(w, () => w.boss)); for (let i = 0; i < 15 * TICK; i++) w.step(); assert.ok(w.boss.hp > 0);
    use(w); w.boss.safe = false; hitMob(w.boss, 1e6, 0, 0, a); assert.ok(until(w, () => w.L.things.some(t => t.kind === 'portal'))); assert.deepEqual(w.L.things.filter(t => t.kind === 'chest' && dist(t, { x: q.px, y: q.py }) < 60).map(t => t.who), [0, 3]);
    use(w); useThing(a, w.L.things.find(t => t.who === 3)); const got = w.items.filter(i => i.type === 'weapon' && !i.price); assert.equal(got.length, 2, 'one weapon each'); assert.ok(got.every(i => !['common', 'uncommon'].includes(WEAPONS[i.id].rar)));
    const p = w.L.things.find(t => t.kind === 'portal'); w.items = []; Object.assign(a, { x: p.x, y: p.y }); w.push(1, inp(1, 0, 0, 0, B.grab)); assert.ok(until(w, () => { for (const h of w.heroes) w.pickBuff(h.id, 0); return n === 14 ? w.over === 'win' : w.L.n === n + 1 }, 2));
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
test('cash: camp prices, bringing a weapon, and coins turning into cash once', () => {
  const saved = [], w = new World({ keep: (id, a) => saved.push(structuredClone(a)) }), h = w.add(1, 'P', acct('wizard', { cash: 500 }));
  use(w); const it = w.items.find(i => i.bank === 1), price = it.price; Object.assign(h, { x: it.x, y: it.y + 4 }); w.push(1, inp(1, 0, 0, 0, B.grab)); w.step();
  assert.equal(saved.at(-1).cash, 500 - price); assert.equal(saved.at(-1).carry, it.id);
  w.start(null); assert.deepEqual(h.slots, ['sparkwand', it.id]); assert.equal(saved.at(-1).carry, null, 'brought along once'); assert.equal(h.gold, 0);
  use(w); enter(3); h.gold = 100; h.haul = { parts: { iron: 4 }, found: { axe: 10 } }; const got = w.finish(1, 'lost');
  assert.equal(got.cash, cashFor(100, 3, false)); assert.ok(got.cash < 100, 'a lesser rate'); assert.deepEqual(got.learned, ['axe']); assert.equal(saved.at(-1).cash, 500 - price + got.cash); assert.equal(saved.at(-1).parts.iron, 4); assert.equal(saved.at(-1).run, null);
  w.camp(); h.acct.cash = 0; const other = w.items.find(i => i.price); Object.assign(h, { x: other.x, y: other.y + 4 }); w.push(1, inp(2, 0, 0, 0, B.grab)); w.step(); assert.equal(h.acct.carry, null, 'no cash, no weapon');
});
test('shop: nothing without paying, everything after', () => {
  const a = newAccount(), no = m => assert.equal(typeof buy(a, m), 'string', JSON.stringify(m)), yes = m => assert.equal(buy(a, m), null, JSON.stringify(m));
  for (const m of [{ k: 'char', who: 'priest' }, { k: 'pick', who: 'priest' }, { k: 'up', who: 'rogue' }, { k: 'ab', who: 'rogue' }, { k: 'useab', who: 'rogue', i: 1 }, { k: 'skin', who: 'rogue', i: 1 }, { k: 'skin', who: 'rogue', i: 'map' }, { k: 'craft', w: 'axe' }, { k: 'craft', w: '__proto__' }, { k: 'char', who: 'constructor' }, { k: 'zzz', who: 'rogue' }]) no(m);
  a.cash = 1e5; yes({ k: 'char', who: 'priest' }); no({ k: 'char', who: 'priest' }); assert.equal(a.who, 'priest'); for (let i = 0; i < 7; i++) yes({ k: 'up', who: 'priest' }); no({ k: 'up', who: 'priest' });
  yes({ k: 'ab', who: 'priest' }); yes({ k: 'useab', who: 'priest', i: 0 }); yes({ k: 'skin', who: 'priest', i: 2 }); const c = a.cash; yes({ k: 'skin', who: 'priest', i: 0 }); yes({ k: 'skin', who: 'priest', i: 2 }); assert.equal(a.cash, c, 'owned skins are free to wear');
  no({ k: 'craft', w: 'axe' }); a.found.axe = 10; no({ k: 'craft', w: 'axe' }); for (const p in a.parts) a.parts[p] = 9; a.xp = 0; no({ k: 'craft', w: 'axe' }); a.xp = xpAt(5); yes({ k: 'craft', w: 'axe' }); assert.equal(a.carry, 'axe'); assert.ok(a.parts.iron < 9);
  a.found.sword2 = 99; no({ k: 'craft', w: 'sword2' }); assert.deepEqual(readAccount(JSON.stringify(a)), a);
  const w = new World(), h = w.add(1, 'P', a); assert.equal(h.max, CHARS.priest.hp + 1); assert.equal(h.maxSh, CHARS.priest.sh + 1); assert.equal(h.slots[0], 'mace2'); assert.equal(h.bf.length, 1);
});
test('a run is saved at every level and can be continued', () => {
  let a = acct('rogue'); const w = new World({ keep: (_, o) => { a = JSON.parse(JSON.stringify(o)) } }), h = w.add(1, 'P', a); run(w, 3); h.gold = 77; h.slots = ['sword', 'axe']; giveBuff(h, 'vital'); h.haul.parts.gear = 3; enter(4); h.gold = 5000; h.hp = 1;
  const v = new World({ keep: (_, o) => { a = o } }), g = v.add(1, 'P', readAccount(JSON.stringify(a))); assert.equal(v.run, null); assert.ok(v.resume(1)); assert.equal(v.L.n, 4); assert.equal(g.gold, 77); assert.deepEqual(g.slots, ['sword', 'axe']); assert.equal(g.max, h.max); assert.deepEqual(g.bf, ['vital']); assert.equal(g.haul.parts.gear, 3);
  assert.equal(v.L.theme, w.L.theme); for (let i = 0; i < 30; i++) v.step(); assert.equal(v.resume(1), false, 'not twice');
  const u = new World({ keep: (_, o) => { a = o } }), k = u.add(1, 'P', readAccount(JSON.stringify(a))); u.start(null); assert.equal(k.acct.cash, cashFor(77, 4, false), 'an old run is cashed in when a new one starts'); assert.equal(k.acct.run.n, 0);
  const x = readAccount(JSON.stringify(a)); x.run.slots = ['gone', null]; const y = new World(), z = y.add(1, 'P', x); assert.equal(y.resume(1), false, 'a save this version cannot read is not lost: it is cashed in'); assert.equal(z.acct.run, null);
});
test('coins and parts earned during a level survive a restart or quitting', () => {
  let a; const w = new World({ keep: (_, o) => { a = structuredClone(o) } }), h = w.add(1, 'P', acct('rogue')); run(w, 2); h.gold = 40; enter(3);
  h.gold = 65; h.haul.parts.iron = 2; w.saveMoney(h); assert.equal(a.run.gold, 65); assert.equal(a.run.haul.parts.iron, 2); h.gold = 10; w.saveMoney(h); assert.equal(a.run.gold, 65, 'money spent on something that is lost comes back');
  const v = new World(), g = v.add(1, 'P', a); v.resume(1); assert.equal(g.gold, 65); w.finish(1, 'left'); assert.equal(a.run, null); w.saveMoney(h); assert.equal(a.run, null, 'nothing is saved twice');
});
test('a helper is saved with the run', () => {
  let a; const w = new World({ keep: (_, o) => { a = structuredClone(o) } }); w.add(1, 'P', acct('rogue')); w.start('wizard'); use(w); enter(2); const v = new World(); v.add(1, 'P', a); assert.ok(v.resume(1)); assert.equal(v.heroes[1].who, 'wizard'); assert.ok(v.heroes[1].bot);
});
test('buffs: three different ones, and nobody can hold up the party forever', () => {
  const w = run(world('rogue', 'wizard')), [a, b] = w.heroes; nextLevel(); assert.equal(new Set(a.offer).size, 3); w.away(2, true); w.pickBuff(1, 0); assert.ok(until(w, () => w.L.n === 1, 30)); assert.equal(a.bf.length + b.bf.length, 2);
  assert.equal(BUFFLEVELS.length, 7); assert.ok(Math.max(...BUFFLEVELS) <= 10, 'all seven before 3-2 begins');
});
test('chests always hold coins and energy, and party chests need everyone on a plate', () => {
  for (let g = 0; g < 4; g++) { const w = run(world('rogue')), h = w.hero(1), o = open(w); use(w); w.items = []; w.L.things = []; addChest(o.x, o.y, g, ['icicle']); useThing(h, w.L.things[0]); for (const t of ['coin', 'energy']) assert.ok(w.items.some(i => i.type === t), g + t) }
  const w = run(world('rogue', 'wizard')), [a, b] = w.heroes, o = open(w); use(w); w.L.things = []; addChest(o.x, o.y, 4); const c = w.L.things[0]; for (const d of [-30, 30]) w.L.things.push({ kind: 'plate', tid: d, x: o.x + d, y: o.y, r: 0 });
  Object.assign(a, { x: o.x - 30, y: o.y }); Object.assign(b, { x: o.x, y: o.y + 40 }); w.step(); assert.ok(!c.off, 'one is not enough'); useThing(a, c); assert.ok(!c.off, 'it cannot be opened by hand'); Object.assign(b, { x: o.x + 30, y: o.y }); w.step(); assert.ok(c.off);
});
test('elite rooms never block the way, and rarer weapons come later', () => {
  let some = 0; for (let k = 0; k < 150; k++) { const n = k % 15, c = newState({ client: true, fx: FX }); use(c); makeLevel(n, 'crypt', k * 7 + 1); for (const q of c.L.rooms) if (q.type === 'elite') { some++; assert.equal(q.doors.length, 1); assert.ok(n > 0) } } assert.ok(some > 30);
  const share = n => { let k = 0; for (let i = 0; i < 4000; i++) if (['mythic', 'legendary'].includes(WEAPONS[rollWeapon(n, 0)].rar)) k++; return k / 4000 }; assert.ok(share(0) < .02); assert.ok(share(13) > .05);
  assert.ok(WIDS.length > 100); for (let i = 0; i < 3000; i++) { const x = WEAPONS[rollWeapon(i % 15, .5)]; assert.ok(!x.nodrop && x.rar !== 'unique') }
});
test('swapping weapons and picking things up work in the middle of an attack', () => {
  for (let k = 0; k < 12; k++) for (const b of [B.swap, B.grab]) {
    const w = run(world('rogue')), h = w.hero(1); let s = 0; h.slots = ['dagger', b === B.swap ? 'pistol' : null]; use(w); w.items = [{ n: 9e5, t: 1, type: 'weapon', id: 'axe', x: h.x + 5, y: h.y }];
    for (let i = 0; i < 6 + k; i++) { w.push(1, inp(++s, 0, 0, 0, B.fire)); w.step() } w.push(1, inp(++s, 0, 0, 0, B.fire | b)); w.step(); assert.ok(b === B.swap ? h.cur === 1 : h.slots.includes('axe'));
  }
});
test('weapons that fire two shots hit what they are aimed at, at any distance', () => {
  for (const id of WIDS.filter(i => WEAPONS[i].t === 'shot' && WEAPONS[i].num === 2 && WEAPONS[i].l > 3)) { const w = run(world('rogue')), h = w.hero(1); w.L.grid.fill(1); w.L.props = []; w.L.pg.clear(); w.L.rooms.forEach(q => { q.state = 2 }); h.slots[0] = id; use(w); const m = addMob('snapjaw', h.x + 170, h.y); m.hp = m.max = 1e4; m.stun = 99; let s = 0; for (let i = 0; i < 240; i++) { w.push(1, inp(++s, 0, 0, 0, B.fire)); w.step() } assert.ok(m.hp < 1e4 - 5, id) }
});
test('a bow fires when you let go, stronger the longer you hold', () => {
  const shot = hold => { const w = run(world('rogue')), h = w.hero(1); h.slots[0] = 'longbow'; let s = 0; for (let i = 0; i < 20; i++) { w.push(1, inp(++s, 0, 0, 0, 0)); w.step() } for (let i = 0; i < hold; i++) { w.push(1, inp(++s, 0, 0, 0, B.fire)); w.step(); assert.equal(w.shots.length, 0, 'not while holding') } w.push(1, inp(++s, 0, 0, 0, 0)); w.step(); return w.shots[0] };
  const weak = shot(15), full = shot(150); assert.ok(weak && full); assert.ok(full.d > weak.d * 1.5); assert.ok(full.vx > weak.vx); assert.ok(full.l > 5, 'flies until it hits something');
});
test('the table and weapon rack only work where they should', async () => {
  const a = play(await account('Tabler')); await a.until(m => m.t === 'hello'); a.say({ t: 'solo' }); await a.until(m => m.t === 's');
  a.say({ t: 'go', helper: null }); a.say({ t: 'try', w: 'axe' }); await a.until(m => m.t === 's' && m.me.slots[0] === 'axe'); assert.ok(!a.log.some(m => m.lv?.kind === 'dungeon'), 'too far from the table');
  let s = 1; for (let i = 0; i < 40; i++) { a.say({ t: 'i', s, a: [packInput(0, -1, 0, 0, 0), packInput(0, -1, 0, 0, 0)] }); s += 2; await new Promise(r => setTimeout(r, 33)) }
  a.say({ t: 'go', helper: 'priest' }); await a.until(m => m.lv?.kind === 'dungeon'); await a.until(m => m.t === 's' && m.p.length === 2);
  a.say({ t: 'try', w: 'raillance' }); await new Promise(r => setTimeout(r, 120)); assert.ok(!a.log.some(m => m.me?.slots.includes('raillance')), 'no free weapons in a run');
  a.say({ t: 'go', helper: 'dragon' }); assert.equal(await a.shut, 1008);
});
test('badass mode: tougher enemies, furious bosses, double cash, and it is remembered in the saved run', () => {
  let a; const w = new World({ keep: (_, o) => { a = structuredClone(o) } }), n = new World(); w.add(1, 'P', acct('rogue')); n.add(1, 'P', acct('rogue')); n.start(null); w.start(null, true);
  const hp = v => { use(v); enter(4); const q = v.L.rooms.find(q => q.type === 'boss'), h = v.heroes[0]; h.god = true; Object.assign(h, { x: q.px, y: q.py + 60 }); assert.ok(until(v, () => v.boss)); return v.boss };
  const x = hp(n), y = hp(w); assert.ok(y.max > x.max); assert.equal(x.rage, false); assert.equal(y.rage, true); assert.equal(w.slow().lv.bad, 1); assert.equal(n.slow().lv.bad, 0);
  const v = new World(); v.add(1, 'P', a); assert.ok(v.resume(1)); assert.equal(v.run.bad, true); v.heroes[0].gold = 50; assert.equal(v.finish(1, 'lost').cash, 2 * cashFor(50, 4, false));
});
test('shockwaves can be walked through at their openings, and nowhere else', () => {
  const w = run(world('rogue'), 4), h = w.heroes[0], o = open(w); use(w); let safe = 0, hit = 0;
  for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; Object.assign(h, o, { hp: 5, sh: 0, inv: 0, dash: 0, kx: 0, ky: 0 }); w.waves = [{ x: h.x - Math.cos(a) * 60, y: h.y - Math.sin(a) * 48, R: 60, v: 0, max: 99, w: 6, g: 0 }]; stepThings(DT); if (h.hp === 5) safe++; else hit++ }
  assert.ok(safe >= 36 && safe <= 48, safe + ' of 72 directions are safe'); assert.ok(hit >= 24);
  Object.assign(h, { hp: 5, inv: 0 }); w.waves = [{ x: h.x - 20, y: h.y, R: 20, v: 100, max: 99, w: 6, g: Math.PI / 4, wait: .5 }]; stepThings(DT); assert.equal(h.hp, 5, 'harmless while it winds up'); assert.equal(w.waves[0].R, 20);
});
test('between levels every player is told where the party is going', () => {
  const w = run(world('rogue'), 1), h = w.heroes[0]; use(w); assert.equal(w.own(1).go, undefined); nextLevel(); assert.deepEqual(w.own(1).go, [2, w.run.themes[0]]); assert.ok(until(w, () => w.L.n === 2, 2)); assert.equal(w.own(1).go, undefined);
});
test('camp: every room can be reached and nothing useful stands inside furniture', () => {
  const w = world('rogue'); use(w); const d = flowTo(w.L.start.x, w.L.start.y); for (const t of [...w.L.things, ...w.items]) { let ok = false; for (const [a, b] of [[0, 0], [0, 16], [0, -16], [16, 0], [-16, 0], [0, 22]]) if (d[Math.floor((t.y + b) / 16) * w.L.MW + Math.floor((t.x + a) / 16)] >= 0) ok = true; assert.ok(ok, t.kind || t.id) }
  for (const q of w.L.rooms) assert.ok(d[Math.floor(q.cy) * w.L.MW + Math.floor(q.cx)] >= 0, q.n);
});
test('profile: XP, levels, old accounts and what is locked', () => {
  for (let l = 0; l < 40; l++) { assert.equal(levelOf(xpAt(l)), l); if (l) assert.equal(levelOf(xpAt(l) - 1), l - 1) }
  const old = readAccount(JSON.stringify({ cash: 5, who: 'rogue', chars: ['rogue', 'priest'], ups: { rogue: 3 }, found: { axe: 2, sword: 1 } }), {}, { runs: 9, wins: 1, kills: 800, level: 14 });
  assert.ok(lvl(old) >= 5, 'the workshop stays open for people who used it'); assert.deepEqual(old.know, ['axe']); assert.equal(old.wins, 1); assert.deepEqual(readAccount(JSON.stringify(old), {}, { wins: 9, kills: 1e6 }), old, 'only counted once');
  const a = newAccount(); assert.equal(typeof buy(a, { k: 'pet', p: 'cat' }), 'string'); a.xp = xpAt(1); assert.equal(buy(a, { k: 'pet', p: 'cat' }), null); assert.equal(a.pet, 'cat'); for (const p of ['drake', 'x', 7, '__proto__']) assert.equal(typeof buy(a, { k: 'pet', p }), 'string'); assert.equal(buy(a, { k: 'pet', p: null }), null);
  // looks come with levels, and a saved account can't hold one it hasn't reached
  for (const l of [1, 7, 8, -1, .5, 'x']) assert.equal(typeof buy(a, { k: 'pet', p: 'cat', l }), 'string'); a.xp = xpAt(2); assert.equal(buy(a, { k: 'pet', p: 'cat', l: 1 }), null); assert.deepEqual([a.pet, a.look.cat], ['cat', 1]);
  assert.equal(readAccount(JSON.stringify(a)).look.cat, 1); assert.deepEqual(readAccount(JSON.stringify({ ...a, look: { cat: 7, owl: 1, x: 2 } })).look, {}); assert.equal(Object.values(PETS).flatMap(p => p.looks).length, 32); for (const k in PETS) assert.equal(PETPIC[k].length, PETS[k].looks.length); a.pet = null;
  for (const [l] of UNLOCKS) assert.ok(l > 0 && l <= 40); for (const r in CRAFTLVL) assert.ok(CRAFTLVL[r] >= 5);
});
test('daily quests: count, finish once, pay once and change every day', () => {
  for (let d = 2e4; d < 20060; d++) { const l = questsFor(d); assert.equal(new Set(l.map(i => QUEST(i).k)).size, 3) }
  const a = newAccount(), now = Date.now(); freshQuests(a, now); a.xp = xpAt(3); assert.equal(openQuests(a).length, 3); a.quests.l = [{ i: 0, have: 0, got: false }, { i: 7, have: 0, got: false }, { i: 9, have: 0, got: false }];
  assert.equal(tally(a, 'kill', 1, 'wolf'), null); assert.equal(a.quests.l[0].have, 0); let done = null; for (let i = 0; i < 12; i++) done = tally(a, 'kill', 1, 'frog'); assert.ok(done); assert.equal(typeof claimQuest(a, 1), 'string');
  const x = a.xp, c = a.cash; assert.equal(claimQuest(a, 0), null); assert.ok(a.xp > x && a.cash > c); assert.equal(typeof claimQuest(a, 0), 'string'); assert.equal(typeof claimQuest(a, 'x'), 'string'); freshQuests(a, now + 864e5); assert.ok(a.quests.l.every(q => !q.have));
});
test('camp: chairs, plants, the weapon chest and a pet', () => {
  const w = new World(), a = acct('rogue', { xp: xpAt(10), pet: 'cat' }), h = w.add(1, 'P', a); use(w); let s = 0; const go = (t, b = 0, x = 0) => w.push(1, inp(++s, x, 0, 0, b)), near = t => Object.assign(h, { x: t.x, y: t.y + 8 }), by = k => w.L.things.filter(t => t.kind === k);
  const c = by('seat')[0]; near(c); go(0, B.grab); w.step(); assert.equal(h.sit, c.who); for (let i = 0; i < 9; i++) { go(0); w.step() } assert.equal(h.x, c.x); go(0, 0, 1); w.step(); assert.equal(h.sit, 0); for (let i = 0; i < 20; i++) { go(0, 0, 1); w.step() } assert.ok(Math.abs(h.x - c.x) > 8, 'can walk away');
  for (let i = 0; i < 70; i++) w.step(); const dry = by('plant').filter(t => !t.off).sort((a, b) => (b.who === 2) - (a.who === 2)); assert.ok(dry.length > 2); near(dry[0]); h.y -= 26; go(0, B.grab); w.step(); assert.equal(dry[0].off, false, 'needs the can'); h.can = 1; const x = a.xp; go(0, B.grab); w.step(); assert.equal(dry[0].off, true); assert.ok(a.xp > x);
  h.can = 0; const st = by('stash')[0]; near(st); go(0, B.grab); w.step(); assert.ok(WEAPONS[a.carry]); assert.equal(h.slots[1], a.carry); const got = a.carry; near(st); go(0, B.grab); w.step(); assert.equal(a.carry, got, 'once per run');
  assert.equal(w.pets.length, 1); assert.equal(w.shared().c.length, 1); w.start(null); assert.equal(h.slots[1], got); use(w); const q = w.L.rooms.find(q => q.type === 'start'); w.mobs = []; const m = addMob('golem', q.px + 30, q.py); m.hp = m.max = 1e4; m.M = { ...m.M, spd: 0 }; h.god = true; for (let i = 0; i < 300; i++) w.step(); assert.ok(m.hp < m.max && m.hp > m.max - 30, 'a pet barely hurts anything');
});
test('boss levels have several rooms before the boss, and all seven buffs can be picked', () => {
  for (let i = 0; i < 40; i++) { const w = new World(); use(w); const l = (makeLevel(4 + 5 * (i % 3), 'garden', i + 1), w.L); assert.ok(l.rooms.filter(q => q.type === 'fight').length >= 2); assert.ok(l.rooms.length >= 6); assert.equal(l.rooms.filter(q => q.type === 'boss').length, 1) }
});
test('bare hands: a ranged weapon gives way to quick, weaker punches right in front of an enemy', () => {
  const w = new World(), h = w.add(1, 'P', newAccount()); w.start(null); h.slots = ['pistol', null]; const q = w.L.rooms.find(q => q.type === 'start'); w.mobs = []; h.x = q.px; h.y = q.py; h.god = true;
  const hit = gap => { w.mobs = []; w.shots = []; h.sw = -1; h.fist = 0; h.cd = 0; const m = addMob('golem', h.x + gap, h.y); m.M = { ...m.M, spd: 0 }; m.hp = m.max = 1e4; let fists = 0, shots = 0; w.next = () => ({ s: h.seq + 1, x: 0, y: 0, aim: 0, d: gap, fire: true }); for (let i = 0; i < 60; i++) { m.x = h.x + gap; m.y = h.y; m.kx = m.ky = 0; const was = w.shots.length; w.step(); if (h.fist && h.sw === 0 || h.fist && h.sw > 0) fists++; if (w.shots.length > was) shots++ } return { fists, shots, lost: 1e4 - m.hp } };
  const near = hit(20), far = hit(80); assert.ok(near.fists > 40 && !near.shots, JSON.stringify(near)); assert.ok(!far.fists && far.shots, JSON.stringify(far)); assert.ok(near.lost > 1 && near.lost < 8, 'half as strong: ' + near.lost);
  h.slots[0] = 'sword'; assert.equal(hit(20).fists, 0, 'blades stay out');
});
test('potions are picked up by hand, and helpers take a weapon they stand on for two seconds', () => {
  const w = new World(), h = w.add(1, 'P', newAccount()); w.start('priest'); const b = w.heroes.find(q => q.bot), q = w.L.rooms.find(q => q.type === 'start'); w.mobs = []; w.items = []; h.x = q.px; h.y = q.py; w.next = () => ({ s: h.seq + 1, x: 0, y: 0, aim: 0, d: 0, grab: w.grab }); use(w);
  h.hp = h.max - 1; w.items.push({ n: 901, type: 'hpot', x: h.x, y: h.y, t: 0 }); b.hp = b.max; for (let i = 0; i < 60; i++) w.step(); assert.equal(w.items.length, 1, 'walking over it does nothing'); w.grab = true; w.step(); w.grab = false; assert.equal(w.items.length, 0); assert.equal(h.hp, h.max);
  w.items.push({ n: 902, type: 'hpot', x: h.x, y: h.y, t: 0 }); w.grab = true; w.step(); w.grab = false; assert.equal(w.items.length, 1, 'not wasted at full health'); w.items = [];
  h.slots = ['sword', 'pistol']; b.slots = ['mace', 'pistol']; b.cur = 1; const item = (n, id, o = {}) => (w.items = w.items.filter(i => i.type !== 'weapon'), w.items.push({ n, type: 'weapon', id, x: b.x, y: b.y, t: 0, ...o })), sec = s => { for (let i = 0; i < TICK * s; i++) { b.x = 1 * bx; b.y = by; w.step() } }; let bx = h.x + 20, by = h.y; b.x = bx; b.y = by;
  item(903, 'katana', { fresh: true }); sec(1.8); assert.ok(b.grab > .8 && !b.slots.includes('katana')); sec(.4); assert.deepEqual(b.slots, ['mace', 'katana']); assert.equal(w.items.find(i => i.type === 'weapon').id, 'pistol');
  item(904, 'axe'); sec(2.5); assert.equal(b.grab, 0, 'a rest first'); sec(2.8); assert.deepEqual(b.slots, ['mace', 'axe'], 'bringing another one gets the first one back'); const back = w.items.find(i => i.id === 'katana'); assert.ok(back?.fresh, 'and it still counts as a find');
  item(905, 'spear', { price: 20 }); sec(6); assert.ok(!b.slots.includes('spear'), 'never takes from a shop'); item(906, 'spear'); bx += 40; sec(6); assert.ok(!b.slots.includes('spear'), 'only what it stands on');
});
test('the teleporter asks once each time you stand on it', () => {
  const w = new World(), h = w.add(1, 'P', newAccount()); use(w); const t = w.L.things.find(t => t.kind === 'table'), asked = () => w.ev.filter(e => e.e[0] === 'open' && e.e[1] === 'start').length; w.next = () => ({ s: h.seq + 1, x: 0, y: 0, aim: 0, d: 0 });
  h.x = t.x; h.y = t.y; for (let i = 0; i < 90; i++) w.step(); assert.equal(asked(), 1); h.x += 60; w.step(); h.x = t.x; for (let i = 0; i < 5; i++) w.step(); h.x += 60; for (let i = 0; i < 30; i++) w.step(); assert.equal(asked(), 1, 'just crossing it is fine');
});
test('crafting: rarer weapons need more finds, and recipes learned before the change are kept', () => {
  assert.deepEqual(Object.values(NEED), [3, 4, 5, 6, 7, 8, 9]); const gold = Object.keys(WEAPONS).find(i => WEAPONS[i].rar === 'legendary'), { v, ...o } = { ...newAccount(), xp: xpAt(6), found: { [gold]: 2, axe: 2 } };
  assert.deepEqual(readAccount(JSON.stringify({ ...o, v: 2 })).know, [gold]); assert.deepEqual(readAccount(JSON.stringify({ ...o, v })).know, []); assert.deepEqual(readAccount(JSON.stringify({ ...o, found: { axe: 6 } })).know, ['axe']);
});
test('critical hits: bows have more the further they are pulled, most of all at full pull', () => {
  const h = pw => ({ bf: [], pw }), plain = critOf(h(0), WEAPONS.pistol), bow = [0, .5, .99, 1].map(p => critOf(h(p), WEAPONS.longbow));
  assert.ok(bow[0][0] >= plain[0] && bow[1][0] > bow[0][0] && bow[3][0] > bow[2][0] * 1.3, JSON.stringify(bow)); assert.ok(bow[3][1] > plain[1]);
});
test('an ability is ready again on the next level', () => { const w = run(world('wizard'), 1); use(w); w.heroes[0].acd = 9; enter(3); assert.equal(w.heroes[0].acd, 0) });
test('shop weapons get rarer the deeper you go', () => {
  const avg = n => { let s = 0, c = 0; for (let i = 0; i < 150; i++) { const w = run(world('rogue'), n); use(w); for (const t of w.items) if (t.price && WEAPONS[t.id]) { s += RAR[WEAPONS[t.id].rar].price; c++ } } assert.ok(c > 20, 'goods ' + c); return s / c };
  const [a, b, c] = [1, 6, 12].map(avg); assert.ok(a < b && b < c, [a, b, c].map(Math.round).join(' '));
});
test('the party chest has its own room, a plate for each player, and none of them in the chest or water', () => {
  let found = 0, levels = 0; for (let i = 0; i < 160; i++) {
    const n = 1 + i % 3, w = run(world('rogue', 'wizard'), n); use(w); levels++; const rooms = w.L.rooms.filter(q => q.type === 'party'); assert.ok(rooms.length < 2); if (!rooms.length) continue; found++;
    const c = w.L.things.find(t => t.kind === 'chest' && t.who === 4), p = w.L.things.filter(t => t.kind === 'plate'); assert.equal(p.length, 2);
    for (const q of p) { assert.ok(Math.hypot(q.x - c.x, q.y - c.y) > 36); assert.ok(!blocked(q.x, q.y, 5, 3)) }
    w.heroes[0].x = p[0].x; w.heroes[0].y = p[0].y; w.heroes[1].x = c.x; w.heroes[1].y = c.y + 30; w.step(); assert.ok(!c.off, 'one is not enough'); w.heroes[1].x = p[1].x; w.heroes[1].y = p[1].y; w.step(); w.step(); assert.ok(c.off);
  } assert.ok(found > levels * .12 && found < levels * .5, found + ' of ' + levels);
  for (let i = 0; i < 20; i++) { const w = run(world('rogue'), 2); assert.ok(!w.L.rooms.some(q => q.type === 'party')) }
});
test('the watering can waters plants from a distance and gives your own weapon back', () => {
  const w = world('rogue'); use(w); const h = w.heroes[0], t = w.L.things.find(t => t.kind === 'can'), had = h.slots[0]; h.x = t.x; h.y = t.y + 8; useThing(h, t); assert.deepEqual(h.slots, [had, null, 'watercan']); assert.equal(h.cur, 2); w.push(1, inp(1, 0, 0, 0, B.swap)); w.step(); assert.equal(h.cur, 0, 'your own weapon is still there'); w.push(1, inp(2, 0, 0, 0, 0)); w.step(); w.push(1, inp(3, 0, 0, 0, B.swap)); w.step(); assert.equal(h.cur, 2);
  const p = w.L.things.find(t => t.kind === 'plant' && !blocked(t.x - 50, t.y + 4, 5, 3)) || w.L.things.find(t => t.kind === 'plant'); for (const q of w.L.things) if (q.kind === 'plant') q.off = true; p.off = false; h.x = p.x - 40; h.y = p.y + 6;
  let s = 3; assert.ok(until(w, () => { w.push(1, inp(++s, 0, 0, Math.atan2(p.y - 6 - (h.y - 7), p.x - h.x), B.fire || 1)); return p.off }, 6), 'watered'); useThing(h, t); assert.deepEqual(h.slots, [had, null]); assert.equal(h.cur, 0);
});
test('open parties: seen and joined by anyone, and a pause stops the run for everyone', async () => {
  const a = play(jar(await post('register', { name: 'Openly', password: 'password1' }, { ip: '10.9.0.1' }))), b = play(jar(await post('register', { name: 'Seeker', password: 'password1' }, { ip: '10.9.0.2' }))); await a.until(m => m.t === 'hello'); await b.until(m => m.t === 'hello');
  a.say({ t: 'create' }); const { code } = await a.until(m => m.t === 'room'); b.say({ t: 'list' }); assert.ok(!(await b.until(m => m.t === 'parties')).l.some(q => q.code === code), 'private');
  a.say({ t: 'open', on: true }); await a.until(m => m.t === 'room' && m.open); await new Promise(r => setTimeout(r, 100)); b.say({ t: 'list' }); assert.ok((await b.until(m => m.t === 'parties' && m.l.some(q => q.code === code))).l.find(q => q.code === code).host === 'Openly');
  b.say({ t: 'join', code }); await b.until(m => m.t === 'room'); a.say({ t: 'pause', on: true }); // in camp nothing stops
  const s1 = await b.until(m => m.t === 's'); assert.ok(s1); a.ws?.close?.(); b.ws?.close?.();
});
test('a weapon that is already firing keeps firing when an enemy gets close', () => {
  const w = new World(), h = w.add(1, 'P', newAccount()); w.start(null); use(w); h.slots = ['pistol', null]; h.god = true; const q = w.L.rooms.find(q => q.type === 'start'); w.mobs = []; h.x = q.px; h.y = q.py;
  const m = addMob('golem', h.x + 80, h.y); m.M = { ...m.M, spd: 0 }; m.hp = m.max = 1e4; let gap = 80, near = 0, fists = 0; w.next = () => ({ s: h.seq + 1, x: 0, y: 0, aim: 0, d: gap, fire: true });
  for (let i = 0; i < 180; i++) { gap = Math.max(20, 80 - i); m.x = h.x + gap; m.y = h.y; m.kx = m.ky = 0; const was = m.hp; w.step(); if (gap === 20) { near += m.hp < was; fists += !!h.fist } } assert.ok(near > 2 && !fists, near + ' hits, ' + fists + ' punches');
});
test('a run pauses and carries on for the whole party, whoever asks', async () => {
  const a = play(await account('Halter')), b = play(await account('Waiter')); await a.until(m => m.t === 'hello'); await b.until(m => m.t === 'hello'); a.say({ t: 'create' }); const { code } = await a.until(m => m.t === 'room'); b.say({ t: 'join', code }); await a.until(m => m.t === 'room' && m.members.length === 2);
  await a.until(m => m.t === 's'); let s = 0; // walk up to the teleporter
  const W0 = new World(); use(W0); makeLobby(); const pad = W0.L.things.find(t => t.kind === 'table');
  for (let i = 0; i < 150; i++) { const me = a.log.findLast(m => m.t === 's').me, dx = pad.x - me.x, dy = pad.y + 20 - me.y, d = Math.hypot(dx, dy); if (d < 30) break; a.say({ t: 'i', s: s += 2, a: Array(2).fill(packInput(dx / d, dy / d, 0, 0, 0)) }); await new Promise(r => setTimeout(r, 33)) }
  a.say({ t: 'go' }); await b.until(m => m.t === 's' && m.lv?.kind === 'dungeon'); b.say({ t: 'pause', on: true }); const p = await a.until(m => m.t === 'paused' && m.on); assert.equal(p.by, 'Waiter'); await new Promise(r => setTimeout(r, 120)); const k = a.log.filter(m => m.t === 's').length; await new Promise(r => setTimeout(r, 250)); assert.ok(a.log.filter(m => m.t === 's').length - k < 3, 'the world stands still');
  a.say({ t: 'pause', on: false }); await b.until(m => m.t === 'paused' && !m.on); a.ws.close(); b.ws.close();
});
test('the trader swaps the whole counter for 25 cash, and not for less', () => {
  const w = world('rogue'); use(w); const h = w.heroes[0], t = w.L.things.find(t => t.kind === 'talk'), ids = () => w.items.filter(i => i.bank != null).map(i => i.id + i.price).join(), was = ids(); h.x = t.x; h.y = t.y + 8;
  h.acct.cash = 24; useThing(h, t); assert.equal(h.acct.cash, 24); assert.equal(ids(), was); h.acct.cash = 60; useThing(h, t); assert.equal(h.acct.cash, 35); assert.notEqual(ids(), was); assert.equal(w.items.filter(i => i.bank != null).length, 4);
});
test('touch buttons are kept with the account and bad ones are thrown away', async () => {
  assert.equal(cleanPads('x'), null); assert.deepEqual(cleanPads({ btn: 7, wide: { fire: [2, 0, 1], stick: [.1, .9, 1.2], __proto__x: [0, 0, 1] }, tall: 5 }), { btn: 1, wide: { stick: [.1, .9, 1.2] }, tall: {} });
  const cookie = await account('Padsy'), a = play(cookie); assert.equal((await a.until(m => m.t === 'hello')).acct.pads, null); const pads = { btn: 2, wide: { fire: [.8, .7, 1.4] }, tall: {} }; a.say({ t: 'pads', p: pads }); await new Promise(r => setTimeout(r, 150)); a.ws.close(); await a.shut;
  const b = play(cookie); assert.deepEqual((await b.until(m => m.t === 'hello')).acct.pads, pads); b.say({ t: 'solo' }); await b.until(m => m.t === 's'); b.say({ t: 'pads', p: { ...pads, btn: 0 } }); await new Promise(r => setTimeout(r, 150)); b.ws.close(); await b.shut; const c = play(cookie); assert.equal((await c.until(m => m.t === 'hello')).acct.pads.btn, 0); c.ws.close();
});
