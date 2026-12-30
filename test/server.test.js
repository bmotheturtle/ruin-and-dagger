import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { World } from '../server/world.js';
import { stepHero, newHero, packInput, readInput, makeGates, makeProps, B, T, ROOM, STAIRS } from '../shared/sim.js';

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
  for (let i = 0; i < 20; i++) { a.say({ t: 'i', s, a: [packInput(1, 0, 0, 0), packInput(1, 0, 0, 0)] }); s += 2; await new Promise(r => setTimeout(r, 33)) }
  await b.until(m => m.t === 's' && m.p.some(p => p.x > x0 + 30));
  b.say({ t: 'i', s: 1, a: [[9999, 0, 0, 0]] }); assert.equal(await b.shut, 1008);
  a.say({ t: 'restart' }); await new Promise(r => setTimeout(r, 100)); assert.equal(a.log.filter(m => m.t === 'start').length, 1, 'a party cannot be restarted mid-run');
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
const inp = (s, mx, my, aim, b) => readInput(packInput(mx, my, aim, b), s);
test('flooding inputs does not make anyone faster', () => {
  const fair = new World(), cheat = new World(); fair.add(1); cheat.add(1); let s = 0;
  for (let t = 1; t <= 60; t++) { fair.push(1, inp(t, 1, 0, 0, 0)); for (let k = 0; k < 20; k++) cheat.push(1, inp(++s, 1, 0, 0, 0)); fair.step(); cheat.step() }
  assert.ok(fair.heroes.get(1).x > 5 * T); assert.ok(Math.abs(fair.heroes.get(1).x - cheat.heroes.get(1).x) < .01);
});
test('going silent does not freeze a dash or its protection', () => {
  const w = new World(), h = w.add(1); w.push(1, inp(1, 1, 0, 0, B.dash)); w.step(); assert.ok(h.dash > 0);
  for (let i = 0; i < 20; i++) w.step(); assert.equal(h.dash, 0); w.hurt(h, 1, 0); assert.equal(h.sh, 2);
});
test('dash cooldown, energy and walls are enforced', () => {
  const w = new World(), h = w.add(1); h.slots[1] = 'blaster'; h.cur = 1; h.en = 3; let dashes = 0, shots = 0;
  const { dash, shoot } = w.hooks; w.hooks.dash = x => { dashes++; dash(x) }; w.hooks.shoot = (...a) => { shots++; shoot(...a) };
  for (let t = 1; t <= 120; t++) { w.push(1, inp(t, -1, 0, 0, B.dash | B.fire)); w.step() }
  assert.equal(dashes, 2); assert.equal(shots, 3); assert.ok(h.x > 2 * T);
});
test('hits are judged where the player saw the monster, within a limit', () => {
  const swing = v => {
    const w = new World(), h = w.add(1); w.addMob('slime', h.x + 25, h.y); const m = w.mobs[0]; let s = 0;
    for (let t = 0; t < 40; t++) { m.t = 9; m.x = h.x + 25 + Math.max(0, t - 32) * 6; m.kx = m.ky = 0; w.push(1, inp(++s, 0, 0, 0, 0)); w.step(); h.inv = 1 } // it darts away at the end
    for (let t = 0; t < 12; t++) { m.t = 9; const i = inp(++s, 0, 0, 0, t ? 0 : B.fire); i.v = v(w.tick); w.push(1, i); w.step() }
    return m.hp < 7;
  };
  assert.equal(swing(t => t), false); assert.equal(swing(t => t - 14), true); assert.equal(swing(() => -1e9), swing(t => t - 14)); assert.equal(swing(t => t + 1e9), false);
});
test('a backlog of inputs after a hiccup drains away', () => {
  const w = new World(), h = w.add(1); let s = 0; for (let k = 0; k < 9; k++) w.push(1, inp(++s, 0, 0, 0, 0));
  for (let t = 0; t < 600; t++) { w.push(1, inp(++s, 0, 0, 0, 0)); w.step() }
  assert.ok(h.queue.length <= 3, String(h.queue.length));
});
test('bad inputs are refused', () => { for (const a of [null, [1, 2, 3], [1, 2, 3, 16], [128, 0, 0, 0], [NaN, 0, 0, 0], [0, 0, '1', 0], [0, 0, 1e9, 0]]) assert.equal(readInput(a, 1), null) });
test('the browser prediction matches the server exactly', () => {
  const w = new World(), h = w.add(1), me = newHero(h.x, h.y), local = { gates: makeGates(), props: makeProps() };
  for (let t = 1; t <= 90; t++) { const i = inp(t, Math.cos(t / 9), Math.sin(t / 7), t / 10, t === 30 ? B.dash : t > 50 ? B.fire : 0); w.push(1, i); w.step(); stepHero(local, me, i) }
  for (const k of ['x', 'y', 'cd', 'acd', 'sw', 'aim']) assert.ok(Math.abs(me[k] - h[k]) < 1e-9, k);
});
test('a full run: gate, party pulled in, two waves, stairs', () => {
  const w = new World(), a = w.add(1), b = w.add(2); a.x = ROOM.x0 + 20; w.step();
  assert.equal(w.room, 1); assert.ok(b.x > ROOM.x0 + 14); assert.equal(w.gates[0].open, false);
  for (let i = 0; i < 1500 && w.room === 1; i++) { a.inv = b.inv = 1; for (const m of w.mobs) w.hitMob(m, 99, 0, 0, a); w.step() }
  assert.equal(w.room, 2); assert.equal(a.kills, 11 + 4); a.x = STAIRS.x; a.y = STAIRS.y; w.step(); assert.equal(w.over, 'win');
});
test('second chance, then the run is lost once everyone is down', () => {
  const w = new World(), a = w.add(1); a.sh = 0; a.hp = 1; w.hurt(a, 1, 0); assert.equal(a.state, 'kneel');
  for (let i = 0; i < 110; i++) w.step(); assert.equal(a.state, 'ok'); assert.equal(a.hp, 1);
  a.sh = 0; a.inv = 0; w.hurt(a, 1, 0); assert.equal(a.state, 'poof'); for (let i = 0; i < 170; i++) w.step(); assert.equal(w.over, 'lost');
});
