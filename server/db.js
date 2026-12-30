import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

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
  } catch (e) {
    throw new Error(`Cannot open the database in ${dir}: ${e.message}. That folder must be writable by the user this runs as (uid ${process.getuid?.()}).`);
  }
  const q = {
    addRun: db.prepare('INSERT INTO runs(user_id,result,coins,kills,party,seconds,ended_at) VALUES(?,?,?,?,?,?,?)'),
    stats: db.prepare(`SELECT COUNT(*) runs, COALESCE(SUM(result='win'),0) wins, COALESCE(SUM(coins),0) coins, COALESCE(SUM(kills),0) kills,
      MIN(CASE WHEN result='win' THEN seconds END) best FROM runs WHERE user_id=?`),
  };
  return {
    db,
    addRun: r => q.addRun.run(r.userId, r.result, r.coins, r.kills, r.party, r.seconds, Date.now()),
    stats: id => ({ ...q.stats.get(id) }),
    close: () => db.close(),
  };
}
