/* For whoever runs the server: gives a player who forgot their password a new random one.
   docker exec ruin-and-dagger node server/reset-password.js NAME */
import { randomBytes } from 'node:crypto';
import { openDb } from './db.js';
import { makeAuth } from './auth.js';
const name = process.argv[2]; if (!name) { console.error('Usage: node server/reset-password.js NAME'); process.exit(1) }
const store = openDb(process.env.DATA_DIR || '/data'), pw = randomBytes(12).toString('base64url');
const ok = await makeAuth(store).setPassword(name, pw); store.close();
if (!ok) { console.error('No player with that name.'); process.exit(1) }
console.log(`New password for ${name}: ${pw}`);
