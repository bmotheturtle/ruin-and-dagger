import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { openDb } from './db.js';
import { makeAuth, HttpError } from './auth.js';
import { Rooms } from './rooms.js';
import { TICK } from '../shared/state.js';
import { createHash } from 'node:crypto';

const PORT = Number(process.env.PORT || 3000), HOST = '0.0.0.0', DATA = process.env.DATA_DIR || '/data';
const PROXY = process.env.TRUST_PROXY === '1'; // only behind your own reverse proxy
const store = openDb(DATA), auth = makeAuth(store), rooms = new Rooms(store);

/* ---------- files: a fixed list held in memory, so no path can reach anything else ---------- */
const root = fileURLToPath(new URL('..', import.meta.url)), files = new Map();
for (const [url, path, type] of [
  ['/', 'public/index.html', 'text/html; charset=utf-8'], ['/style.css', 'public/style.css', 'text/css; charset=utf-8'],
  ['/vt323.woff2', 'public/vt323.woff2', 'font/woff2'],
  // the Home Screen picture. Some devices ask for apple-touch-icon.png without reading the page
  ['/icon-180.png', 'public/icon-180.png', 'image/png'], ['/apple-touch-icon.png', 'public/icon-180.png', 'image/png'], ['/icon-540.png', 'public/icon-540.png', 'image/png'], ['/app.webmanifest', 'public/app.webmanifest', 'application/manifest+json'],
  ...['state', 'input', 'arsenal', 'meta', 'profile', 'weapons', 'heroes', 'world', 'mobs', 'step'].map(n => [`/shared/${n}.js`, `shared/${n}.js`, 'text/javascript; charset=utf-8']),
  ...['game', 'net', 'draw', 'art', 'mobart', 'bossart', 'home', 'petart', 'render', 'fx', 'menus'].map(n => [`/${n}.js`, `public/${n}.js`, 'text/javascript; charset=utf-8']),
]) files.set(url, { body: readFileSync(root + path), type });

/* Every page carries the version it came from. After an update, pages that were left open are told to reload instead of playing on with old rules. */
const VERSION = createHash('sha256').update(Buffer.concat([...files.values()].map(f => f.body))).digest('hex').slice(0, 12);
{ const f = files.get('/'), html = f.body.toString(); if (!html.includes('%VERSION%')) throw new Error('index.html has lost its version tag'); f.body = Buffer.from(html.replace('%VERSION%', VERSION)) }
/* The page asks for its files under /v/<version>/, so every update has new addresses and no phone, browser or proxy can mix in files it kept from before. */
const AT = `/v/${VERSION}`;
for (const [url, f] of files) if (/javascript|css|html/.test(f.type)) f.body = Buffer.from(f.body.toString().replace(/(\bfrom\s*['"]|\bimport\s*['"]|url\(|(?:href|src)=")(\/[\w/.-]+)/g, (all, a, path) => files.has(path) && path !== '/' && !path.endsWith('.webmanifest') ? a + AT + path : all));

const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const last = v => String(v || '').split(',').at(-1).trim();
function address(req) {
  let ip = (PROXY && last(req.headers['x-forwarded-for'])) || req.socket.remoteAddress || '?';
  ip = ip.replace(/^::ffff:/, '');
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; // one IPv6 home counts as one address
}
const secure = req => PROXY && last(req.headers['x-forwarded-proto']) === 'https';
const cookieName = req => secure(req) ? '__Host-session' : 'session';
function token(req) {
  for (const part of (req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (part.slice(0, i).trim() === cookieName(req)) return part.slice(i + 1).trim() }
  return null;
}
const cookie = (req, value, age) => `${cookieName(req)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure(req) ? '; Secure' : ''}`;
/* other websites cannot act as a logged-in player */
function sameSite(req) {
  const host = (PROXY && last(req.headers['x-forwarded-host'])) || req.headers.host;
  try { return new URL(req.headers.origin).host === host } catch { return false }
}
async function body(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Send JSON.');
  let size = 0; const parts = [];
  for await (const c of req) { if ((size += c.length) > 4096) throw new HttpError(413, 'Too much data.'); parts.push(c) }
  let o; try { o = JSON.parse(Buffer.concat(parts)) } catch { throw new HttpError(400, 'That was not valid JSON.') }
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new HttpError(400, 'Send a JSON object.');
  return o;
}

const sockets = new Map(); // session token -> sockets, so logging out also ends play
const server = createServer(async (req, res) => {
  const reply = (status, o, extra) => { res.writeHead(status, { ...HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra }); res.end(JSON.stringify(o)) };
  try {
    let path = (req.url || '/').split('?')[0]; const kept = path.startsWith(AT + '/'), get = req.method === 'GET' || req.method === 'HEAD';
    if (get) path = path.replace(/^\/v\/\w{12}(?=\/.)/, '');
    if (get && files.has(path)) { const f = files.get(path); res.writeHead(200, { ...HEADERS, 'Content-Type': f.type, 'Cache-Control': kept ? 'public, max-age=31536000, immutable' : path === '/' ? 'no-store' : 'no-cache', 'Content-Length': f.body.length }); return res.end(req.method === 'HEAD' ? undefined : f.body) }
    if (get && path === '/healthz') { store.db.prepare('SELECT 1').get(); return reply(200, { ok: true }) }
    if (get && path === '/api/me') { const u = auth.who(token(req)); return reply(200, { user: u ? { ...u } : null, v: VERSION }) }
    if (req.method === 'POST' && ['/api/register', '/api/login', '/api/logout'].includes(path)) {
      if (!sameSite(req)) throw new HttpError(403, 'Refused: this request came from another site.');
      if (path === '/api/logout') {
        const t = token(req); auth.logout(t); for (const ws of sockets.get(t) || []) ws.close(4003, 'logged out');
        return reply(200, { ok: true }, { 'Set-Cookie': cookie(req, '', 0) });
      }
      const b = await body(req), r = await auth[path === '/api/login' ? 'login' : 'register'](b.name, b.password, address(req));
      return reply(200, { user: r.user }, { 'Set-Cookie': cookie(req, r.token, auth.maxAge) });
    }
    throw new HttpError(404, 'Not found.');
  } catch (e) {
    if (res.headersSent) return res.destroy();
    if (!(e instanceof HttpError)) console.error(e);
    reply(e.status || 500, { error: e instanceof HttpError ? e.message : 'Something went wrong on the server.' }, { ...(e.retry ? { 'Retry-After': e.retry } : {}), ...(e.status === 413 ? { Connection: 'close' } : {}) });
  }
});
server.requestTimeout = 15e3; server.headersTimeout = 10e3; server.maxConnections = 1000;

/* ---------- live play ---------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false }), perIp = new Map();
server.on('upgrade', (req, sock, head) => {
  sock.on('error', () => {});
  const no = s => sock.end(`HTTP/1.1 ${s}\r\nConnection: close\r\n\r\n`);
  let user, t, ip, current;
  try {
    const [path, query] = (req.url || '').split('?'); if (path !== '/ws') return no('404 Not Found'); current = query === 'v=' + VERSION;
    if (!sameSite(req)) return no('403 Forbidden');
    t = token(req); user = auth.who(t); if (!user) return no('401 Unauthorized');
    ip = address(req); if ((perIp.get(ip) || 0) >= 20) return no('429 Too Many Requests');
  } catch (e) { console.error(e); return no('500 Internal Server Error') }
  wss.handleUpgrade(req, sock, head, ws => {
    const me = { id: user.id, name: user.name };
    if (!current) { // an old page: newer ones reload themselves on 4010, the oldest can only show a message
      const old = JSON.stringify({ t: 'lobby', user: me, stats: {}, m: 'The game was updated. Close it completely, then open it again. Your money is safe.' });
      ws.alive = true; ws.still = () => !!auth.who(t); ws.on('pong', () => { ws.alive = true }); ws.on('error', () => {}); if (/^\/ws\?v=/.test(req.url)) return ws.close(4010, 'updated');
      ws.send(JSON.stringify({ t: 'hello', user: me, stats: {} })); ws.send(old); ws.on('message', d => { if (!String(d).includes('"ping"') && ws.readyState === 1) ws.send(old) }); return;
    }
    perIp.set(ip, (perIp.get(ip) || 0) + 1); if (!sockets.has(t)) sockets.set(t, new Set()); sockets.get(t).add(ws);
    ws.alive = true; ws.still = () => !!auth.who(t);
    let tokens = 200, at = Date.now();
    ws.on('pong', () => { ws.alive = true }); ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      const now = Date.now(); tokens = Math.min(200, tokens + (now - at) * .1); at = now; // 100 messages a second, with room for bursts
      if (binary || --tokens < 0) return ws.close(1008, 'too fast');
      let m; try { m = JSON.parse(data) } catch { return ws.close(1008, 'bad message') }
      if (!m || typeof m !== 'object' || rooms.message(ws, me, m) === false) ws.close(1008, 'bad message');
    });
    ws.on('close', () => {
      rooms.disconnect(ws, me); const s = sockets.get(t); s?.delete(ws); if (!s?.size) sockets.delete(t);
      const n = perIp.get(ip) - 1; if (n > 0) perIp.set(ip, n); else perIp.delete(ip);
    });
    rooms.connect(ws, me);
  });
});
const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive || !ws.still()) { ws.terminate(); continue } ws.alive = false; ws.ping() } }, 20e3);
const sweep = setInterval(() => auth.sweep(), 36e5); auth.sweep();

/* fixed 60 steps a second; after a long stall it carries on instead of racing to catch up */
let due = performance.now();
const clock = setInterval(() => {
  const now = performance.now(); if (now - due > 250) due = now;
  while (due <= now) { rooms.tick(); due += 1000 / TICK }
}, 4);

let closing = false;
function stop() {
  if (closing) return; closing = true;
  clearInterval(clock); clearInterval(beat); clearInterval(sweep);
  rooms.close(); // runs were saved when their level started; this adds the coins and parts earned since
  for (const ws of wss.clients) ws.close(1012, 'restarting');
  server.close(); setTimeout(() => { for (const ws of wss.clients) ws.terminate(); server.closeAllConnections(); store.close(); process.exit(0) }, 500);
}
process.on('SIGTERM', stop); process.on('SIGINT', stop);
server.listen(PORT, HOST, () => console.log(`Ruin & Dagger is listening on ${HOST}:${server.address().port}, saving to ${DATA}`));
