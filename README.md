# BQ or Bust

A mobile-first marathon survival and chaos simulator. Manage effort, stamina, GI distress, and hype across 13 checkpoints to Mile 26.2, dodge porta-potties and photographers, and find out whether you Boston Qualify or bust.

Built for English-speaking running culture: Garmin status memes, carbon-plated shoes, GU gels, Zone 2, and questionable race-day decisions.

## Features

- **Two renderers**: a low-poly Three.js 3D street runner (lazy-loaded) and the original Classic text mode, used automatically when WebGL2 is unavailable (`?classic=1` forces it).
- **Deterministic runs**: the same seed plus the same choices (and, in 3D, the same input trace) produces the same race. Seeds are shareable via `?seed=...` for head-to-head challenges.
- **Daily Marathon**: a UTC-seeded global run with a persistent leaderboard.
- **Bonk system**: the first bonk auto-revives; the second ends the run with a DNF.
- **Share cards**: client-side Canvas renders a 1080x1350 Strava-parody activity card (fake GPS map, pace, Garmin status, epitaph).
- **AdSense-ready ads**: abstracted ad service with `mock` and `adsense` modes, rewarded revives, and interstitials with cooldowns.
- **Compliance pages**: `/glossary`, `/about`, `/privacy`, `/terms` for ad network content review.
- **Share pages with SSR OG tags**: `/r/:id` renders runner-specific Open Graph metadata on the server.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Lucide React |
| 3D | Three.js 0.187 (lazy-loaded, quality tiers, automatic Classic fallback) |
| Backend | Node.js (22.12+), Fastify, `@fastify/static`, `@fastify/cors` |
| Database | SQLite via `better-sqlite3` |
| Utilities | `seedrandom` (deterministic RNG), `nanoid` (short run IDs) |
| Tests | Vitest |
| Deployment | Docker, Docker Compose, Nginx, Cloudflare |

## Repository Layout

```
client/                 React + Vite frontend
  src/components/       Setup, race (Classic), result, leaderboard, footer pages
  src/game/             3D runtime: scene, world, runner, entities, input, audio, HUD
  src/engine/           Pure simulator + seeded RNG + golden regression fixtures
  src/data/             Event pool, archetypes, epitaphs, glossary
  src/services/         API client, ad service
  src/utils/            Share-card renderer, formatters
server/                 Fastify API + SQLite + share-page OG rendering
DEPLOY.md               VPS / Docker / Nginx / Cloudflare runbook
SPEC.md                 Original game specification
SPEC_V2.md              3D redesign specification
ACCEPTANCE.md           Acceptance criteria
```

## Getting Started

Requirements: Node.js **22.12+** and npm.

```bash
npm install          # installs workspaces (client + server)
npm run dev          # frontend on http://localhost:5173
npm run dev:server   # API on http://localhost:3000 (run in a second terminal)
```

The Vite dev server proxies `/api` to `http://localhost:3000`, so the daily board and run submission work in development once the server is running.

### Root Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run dev:server` | Start the API with `tsx watch` |
| `npm run build` | Type-check and build client, then compile server |
| `npm start` | Serve the production build (expects `client/dist`) |
| `npm run preview` | Preview the built client |
| `npm run typecheck` | Type-check both workspaces |

### Tests

```bash
npm test --workspace client    # Vitest: simulator, layout, weather, formatters
```

The simulator suite is locked to golden fixtures in `client/src/engine/__fixtures__/golden.json`; changing game balance requires regenerating them intentionally.

## Environment Variables

### Client (build time, `VITE_` prefix)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_AD_MODE` | `mock` | `mock` or `adsense` |
| `VITE_ADSENSE_CLIENT` | — | AdSense publisher ID |
| `VITE_ADSENSE_SLOT_TOP` | — | Ad slot ID for the top slot |
| `VITE_ADSENSE_SLOT_BOTTOM` | — | Ad slot ID for the bottom slot |
| `VITE_AD_REWARD_FALLBACK` | `grant` | When H5 Games Ads (`window.adBreak`) is unavailable: `grant` still grants the BONK revive, `deny` skips it |
| `VITE_DISABLE_3D` | — | `1` forces Classic text mode |

### Server

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | API / static server port |
| `HOST` | `0.0.0.0` | Bind address (compose uses `127.0.0.1` port mapping) |
| `DB_PATH` | `data/bqorbust.db` | SQLite file location |
| `CLIENT_DIST` | auto-detected | Override the `client/dist` path |
| `CORS_ORIGIN` | dev: `true`, prod: `false` | Comma-separated allowed origins |
| `LOG_LEVEL` | `info` | Fastify log level |
| `ADSENSE_PUBLISHER_ID` | — | `pub-` + 16 digits; when set, `GET /ads.txt` serves the Google seller line, otherwise it returns 404 |

## API

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness check |
| `GET` | `/api/daily` | Today's UTC seed, weather, and top 20 runs |
| `POST` | `/api/runs` | Submit a completed run, returns `{ id, sharePath, rank }` |
| `GET` | `/api/runs/:id` | Fetch a stored run |
| `GET` | `/r/:id` | HTML share page with server-rendered OG tags |

## Deployment

See [DEPLOY.md](DEPLOY.md) for the full Docker + Nginx + Cloudflare runbook, including TLS, caching rules, rate limiting, backups, and troubleshooting.

```bash
npm run build
docker compose up -d --build
```

The SQLite database is bind-mounted from `./data` so it survives rebuilds.

## Documentation

- [SPEC.md](SPEC.md) — original game design, determinism, and API contracts
- [SPEC_V2.md](SPEC_V2.md) — 3D reconstruction plan, quality tiers, and fallback rules
- [ACCEPTANCE.md](ACCEPTANCE.md) — acceptance criteria and verification steps
