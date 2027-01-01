import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { readAccount } from '../shared/meta.js';

export function openDb(dir) {
  let db;
  try {
    mkdirSync(dir, { recursive: true });
    db = new DatabaseSync(join(dir, 'ruin-and-dagger.sqlite'));
    db.exec(`
      PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS users(
        id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL, created_at INTEGER NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS sessions(
        token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL) STRICT;
      CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
      CREATE TABLE IF NOT EXISTS attempts(key TEXT NOT NULL, at INTEGER NOT NULL) STRICT;
      CREATE INDEX IF NOT EXISTS attempts_key ON attempts(key, at);
      CREATE TABLE IF NOT EXISTS runs(
        id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        result TEXT NOT NULL CHECK(result IN ('win','lost','left')), coins INTEGER NOT NULL, kills INTEGER NOT NULL,
        party INTEGER NOT NULL, seconds INTEGER NOT NULL, ended_at INTEGER NOT NULL) STRICT;
      CREATE INDEX IF NOT EXISTS runs_user ON runs(user_id);`);
    /* columns added after the first release: older databases get them here and keep everything they had */
    const add = (table, col, def) => { if (!db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`) };
    add('users', 'gold', 'INTEGER NOT NULL DEFAULT 0'); add('users', 'who', 'TEXT'); add('users', 'carry', 'TEXT');
    add('users', 'save', 'TEXT'); // everything a player owns, as JSON. gold, who and carry are from before it existed and are only read once
    add('runs', 'level', 'INTEGER'); // empty for runs from before there were levels
  } catch (e) {
    throw new Error(`Cannot open the database in ${dir}: ${e.message}. That folder must be writable by the user this runs as (uid ${process.getuid?.()}).`);
  }
  const q = {
    addRun: db.prepare('INSERT INTO runs(user_id,result,coins,kills,party,seconds,ended_at,level) VALUES(?,?,?,?,?,?,?,?)'),
    stats: db.prepare(`SELECT COUNT(*) runs, COALESCE(SUM(result='win' AND level IS NOT NULL),0) wins, COALESCE(SUM(coins),0) coins, COALESCE(SUM(kills),0) kills,
      MIN(CASE WHEN result='win' AND level IS NOT NULL THEN seconds END) best, MAX(level) level FROM runs WHERE user_id=?`),
    kept: db.prepare('SELECT gold, who, carry, save FROM users WHERE id=?'), keep: db.prepare('UPDATE users SET save=? WHERE id=?'),
  };
  return {
    db,
    addRun: r => q.addRun.run(r.userId, r.result, r.coins, r.kills, r.party, r.seconds, Date.now(), r.level),
    stats: id => ({ ...q.stats.get(id) }),
    kept: id => { const o = q.kept.get(id) || {}; return readAccount(o.save, o, { ...q.stats.get(id) }) }, // cash, characters, upgrades, parts and a run in progress
    keep: (id, account) => q.keep.run(JSON.stringify(account), id),
    close: () => db.close(),
  };
}
