# Ruin & Dagger

A pixel art dungeon crawler for one to four players: five characters to unlock and upgrade, over 100 weapons, 30 kinds of monsters, crafting, buffs, three floors of five levels with random rooms, and a boss on every fifth level. One Node server runs the page, the accounts and the live multiplayer, and saves everything in one SQLite file.

## Run it on a server

Copy `compose.yml` to the server, then:

```
docker compose up -d
```

The game is on port 3000. To update: `docker compose pull && docker compose up -d`.

Without Compose:

```
docker run -d --name ruin-and-dagger --restart unless-stopped --cap-drop ALL \
  --security-opt no-new-privileges -p 3000:3000 -v ruin-data:/data \
  ghcr.io/bmotheturtle/ruin-and-dagger:latest
```

If `docker pull` says "denied", the package is still private. On GitHub open the package, then Package settings, Change visibility, Public.

### /data

The container always runs as uid 1000 and cannot change file ownership. A named volume, as above, works by itself. To use a folder on the server instead, give it to that user first: `sudo chown 1000:1000 ./data`.

Back up a running game with:

```
docker exec ruin-and-dagger node -e "new (require('node:sqlite').DatabaseSync)('/data/ruin-and-dagger.sqlite').exec(\"VACUUM INTO '/data/backup.sqlite'\")"
docker cp ruin-and-dagger:/data/backup.sqlite .
```

Delete `/data/backup.sqlite` before making the next one.

### Use HTTPS on the internet

Plain `http://` sends passwords unprotected. Put a reverse proxy in front, set `TRUST_PROXY` to `"1"`, and change the port line to `"127.0.0.1:3000:3000"` so the proxy is the only way in. With Caddy the whole config is:

```
game.example.com {
  reverse_proxy 127.0.0.1:3000
}
```

nginx also needs to pass WebSockets and these headers: `Host`, `X-Forwarded-For`, `X-Forwarded-Proto`. Behind any proxy, leaving `TRUST_PROXY` at `"0"` makes all players look like one address, and they will share one login limit.

### Settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port, always on 0.0.0.0 |
| `DATA_DIR` | `/data` | Where the database lives |
| `TRUST_PROXY` | `0` | `1` when behind your own reverse proxy |

There are no passwords or keys to set.

### A player forgot their password

```
docker exec ruin-and-dagger node server/reset-password.js NAME
```

This prints a new random password and signs them out everywhere.

## Work on it

Needs Node 24. `npm install`, then `npm run dev` and open http://localhost:3000. `npm test` runs the tests.

- `shared/`: the rules, used by server and browser. `arsenal.js` (the list of weapons), `weapons.js` (how they behave), `meta.js` (cash, prices, upgrades, crafting, buffs), `heroes.js` (characters and abilities), `mobs.js` (monsters and bosses), `world.js` (themes, levels, camp), `step.js` (shots, pickups, rooms, runs), `input.js` and `state.js`
- `server/world.js`: runs those rules for one party. The server decides every hit, drop, coin and win
- `server/rooms.js`: parties. `server/auth.js`: accounts. `server/db.js`: SQLite
- `public/game.js`: controls, prediction and smoothing. `render.js`, `art.js`, `mobart.js`, `bossart.js`, `draw.js` and `fx.js`: pictures and sounds. `menus.js`: menus
- `npm run preview`: builds `dist/preview.html`, the solo game as one page that needs no server, for trying changes quickly

Try bigger changes on a branch first. Every push to `main` runs the tests and publishes `latest` to ghcr.io.

The menu font is VT323, under the SIL Open Font License in `public/`.
