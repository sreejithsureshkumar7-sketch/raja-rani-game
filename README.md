# Raja Rani Game — by CodeQor

A secret chit party game for **4 to 10 players**, in English only.

- **Play Online** — the host creates a room and shares a 6-character code.
  Friends join from their own mobiles; every player sees their secret card
  only on their own phone, taps Ready, the Police guesses the Thief, and
  the scoreboard syncs to every phone.
- **Pass & Play** — one phone passed around the group, with secret chit
  reveal and auto-hide when the app is switched away.
- Names, scores, settings and in-progress matches **save between opens**
  (online rooms in the database, Pass & Play in the browser), with
  Resume / Rejoin after a refresh or close.
- How to Play tutorial for both modes, Privacy & Security page with a
  working Clear all data button, PWA manifest so friends can add the game
  to their home screen, sound toggle and confetti.

## Rules

Roles by player count: Raja 1000, Rani 800, Police 600, Thief 0
(5+ adds Sipai 400, 6+ adds Senapathi 500, 7–10 add Praja 300 each).
Only the Police is revealed in the Court; Raja, Rani and Thief stay secret (names only) until the final result; the Police guesses the Thief —
1 guess at 4–7 players, 2 guesses at 8–10. Correct on the 1st guess:
Police 600, Thief 0. Correct on the 2nd: 300 each. All wrong: the
Thief steals 600. Highest score after all rounds wins.

## Data safety

Only player names (nicknames are fine) and scores are stored — no
account, password, phone number, email or location. Room codes are
random and wrong-code joins are rate-limited. Each player has a secret
token; hidden roles are kept server-side and a player's card is sent
only to that player. Guesses and scores are computed and locked on the
server. Rooms auto-delete after 24 hours of inactivity, the host can end
a room any time, and Clear all data wipes saved data from the phone.

## Run locally

```bash
npm install
npm start          # http://localhost:3000
npm test           # game logic + multi-client API tests
```

No setup is needed locally: without `DATABASE_URL` the app uses a local
SQLite file (`data/raja-rani.db`, created automatically).

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Production only | Neon Postgres connection string. Set it **only** in the Render dashboard — never in chat, GitHub or a committed file. Unset = local SQLite. |
| `PORT` | No | Port to listen on (Render sets this). Default `3000`. |
| `HOST` | No | Bind address. Default `0.0.0.0`. |
| `DB_PATH` | No | Local SQLite file path override (dev/tests). |

## Deploy

See [DEPLOY.md](DEPLOY.md) — GitHub repo → Neon project (Singapore,
"Just Postgres") → Render Blueprint (`render.yaml`) with `DATABASE_URL`
entered in the Render dashboard. Expected live URL:
`https://raja-rani-game-codeqor.onrender.com`
(Render free sleeps after idle, so the first open can take about a minute.)

## Project layout

```
server.js                 entry point
src/app.js                HTTP server, static files, security headers
src/routes/api.js         REST-ish JSON API for rooms
src/services/gameService.js  server-authoritative room game logic
src/models/store.js       dual DB adapter: Neon Postgres / local SQLite
src/middleware/security.js   headers, body limits, rate limiting
src/utils/validate.js     input validation, room codes, tokens
public/                   frontend (index, styles, app, game-logic, PWA)
test/                     node:test suites (logic + multi-client API)
render.yaml               Render Blueprint (free web service)
```

Only one runtime dependency: `pg` (used only when `DATABASE_URL` is set).
