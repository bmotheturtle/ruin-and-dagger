/* Accounts. Passwords are stored only as salted scrypt hashes; login cookies only as SHA-256 hashes.
   There is no server secret to configure, so there is nothing to leak. */
import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';

const N = 2 ** 15, R = 8, PAR = 3, LEN = 32; // about 32 MB and 0.1-0.3 s per guess
const DAY = 864e5, SESSION = 30 * DAY, MIN = 6e4;
const LIMITS = { // [attempts, window]
  pair: [5, 15 * MIN],      // wrong guesses at one account from one address
  ip: [30, 15 * MIN],       // wrong guesses at any account from one address
  account: [50, 15 * MIN],  // wrong guesses at one account from everywhere
  signup: [10, 60 * MIN],    // new accounts from one address
};
export class HttpError extends Error { constructor(status, msg, retry) { super(msg); this.status = status; this.retry = retry } }

/* at most two hashes at once, so a flood of logins cannot eat all memory or stall the game */
let active = 0; const waiting = [];
async function slot(fn) {
  if (active >= 2) { if (waiting.length >= 20) throw new HttpError(503, 'The server is busy. Try again in a moment.', 5); await new Promise(r => waiting.push(r)) } else active++;
  try { return await fn() } finally { const n = waiting.shift(); if (n) n(); else active-- }
}
const derive = (pw, salt, n, r, p) => slot(() => new Promise((ok, no) => scrypt(pw.normalize('NFKC'), salt, LEN, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => e ? no(e) : ok(k))));
export async function hashPassword(pw) {
  const salt = randomBytes(16), k = await derive(pw, salt, N, R, PAR);
  return ['scrypt', N, R, PAR, salt.toString('base64'), k.toString('base64')].join('$');
}
export async function checkPassword(pw, stored) {
  const [, n, r, p, salt, key] = stored.split('$'), want = Buffer.from(key, 'base64');
  return timingSafeEqual(await derive(pw, Buffer.from(salt, 'base64'), +n, +r, +p), want);
}
const sha = t => createHash('sha256').update(t).digest('hex');

export function makeAuth({ db }) {
  const q = {
    user: db.prepare('SELECT id,name,pass FROM users WHERE name=?'),
    addUser: db.prepare('INSERT INTO users(name,pass,created_at) VALUES(?,?,?)'),
    addSession: db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)'),
    session: db.prepare('SELECT u.id,u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?'),
    drop: db.prepare('DELETE FROM sessions WHERE token_hash=?'),
    count: db.prepare('SELECT COUNT(*) n, MIN(at) first FROM attempts WHERE key=? AND at>?'),
    attempt: db.prepare('INSERT INTO attempts(key,at) VALUES(?,?)'),
    forgive: db.prepare('DELETE FROM attempts WHERE rowid=?'),
    clear: db.prepare('DELETE FROM attempts WHERE key=?'),
  };
  /* counted BEFORE the slow hash, so many guesses sent at once cannot slip past */
  function spend(keys) {
    const now = Date.now();
    for (const [kind, key] of keys) {
      const [max, win] = LIMITS[kind], c = q.count.get(key, now - win);
      if (c.n >= max) { const s = Math.ceil((c.first + win - now) / 1000); throw new HttpError(429, `Too many attempts. Try again in ${Math.ceil(s / 60)} min.`, s) }
    }
    return keys.map(([, key]) => q.attempt.run(key, now).lastInsertRowid);
  }
  const text = v => typeof v === 'string' ? v : '';
  const issue = u => { const token = randomBytes(32).toString('base64url'); q.addSession.run(sha(token), u.id, Date.now() + SESSION); return { token, user: { id: u.id, name: u.name } } };
  const dummy = hashPassword(randomBytes(16).toString('hex'));

  return {
    maxAge: SESSION / 1000,
    async register(name, pw, ip) {
      name = text(name).trim(); pw = text(pw);
      if (!/^[A-Za-z0-9][A-Za-z0-9-]{2,15}$/.test(name)) throw new HttpError(400, 'Names are 3 to 16 letters, numbers or hyphens.');
      if (pw.length < 8 || pw.length > 128) throw new HttpError(400, 'Passwords need 8 to 128 characters.');
      if (pw.toLowerCase() === name.toLowerCase()) throw new HttpError(400, 'Your password can’t be your name.');
      const spent = spend([['signup', 'signup|' + ip]]);
      if (q.user.get(name)) throw new HttpError(409, 'That name is taken.');
      let hash; try { hash = await hashPassword(pw) } catch (e) { spent.forEach(id => q.forgive.run(id)); throw e }
      try { return issue({ id: Number(q.addUser.run(name, hash, Date.now()).lastInsertRowid), name }) }
      catch (e) { if (/UNIQUE/.test(e.message)) throw new HttpError(409, 'That name is taken.'); throw e }
    },
    async login(name, pw, ip) {
      name = text(name).trim().slice(0, 40); pw = text(pw).slice(0, 129);
      const low = name.toLowerCase(), pair = `pair|${ip}|${low}`, spent = spend([['pair', pair], ['ip', 'ip|' + ip], ['account', 'account|' + low]]);
      const u = q.user.get(name); let ok;
      try { ok = await checkPassword(pw, u ? u.pass : await dummy) } catch (e) { spent.forEach(id => q.forgive.run(id)); throw e }
      if (!u || !ok) throw new HttpError(401, 'Wrong name or password.'); // same answer and same time either way
      spent.forEach(id => q.forgive.run(id)); q.clear.run(pair);
      return issue(u);
    },
    who: token => (token && q.session.get(sha(token), Date.now())) || null,
    logout: token => { if (token) q.drop.run(sha(token)) },
    sweep: () => { db.prepare('DELETE FROM sessions WHERE expires_at<?').run(Date.now()); db.prepare('DELETE FROM attempts WHERE at<?').run(Date.now() - 60 * MIN) },
    async setPassword(name, pw) { // used by reset-password.js; also signs the player out everywhere
      const u = q.user.get(name); if (!u) return false;
      db.prepare('UPDATE users SET pass=? WHERE id=?').run(await hashPassword(pw), u.id);
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id); return true;
    },
  };
}
