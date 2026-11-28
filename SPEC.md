\# BQ or Bust — Technical Specification \& Development Plan (SPEC.md)



> \*\*Instructions for AI Coding Agent:\*\*  

> You are tasked with building \*\*BQ or Bust\*\*, an English-language, mobile-first web mini-game (Marathon Survival \& Chaos Simulator) targeting global running enthusiasts. Read this entire specification carefully before writing code. Follow the exact directory structure, TypeScript interfaces, deterministic RNG mechanics, API contracts, and deployment setup outlined below.

> \*\*SPEC\_V2 amendment (2026-11-27):\*\* The 3D race UI, real-time gameplay, and revised determinism definition are specified in `SPEC\_V2.md`. Classic text mode retains the original `seed + choices` determinism. 3D mode determinism is `seed + choices + SegmentPerformance input trace`. Backend, API, DB, leaderboard, OG, ads, and share-card skeleton remain unchanged.



\---



\## 1. Project Overview \& Core Objectives

\- \*\*Product Name\*\*: \*\*BQ or Bust\*\* (Boston Qualifier Marathon Survival Simulator)

\- \*\*Target Audience\*\*: English-speaking runners (US, UK, AU, CA, global) familiar with running culture (Strava, Garmin status memes, Zone 2, GU energy gels, Carbon-plated shoes, Porta-potties, Boston Qualifier / BQ).

\- \*\*Core Loop\*\*: A 60–90 second text \& numerical strategy mini-game. Players start at Mile 0 and manage Effort/Pace, Stamina, GI Distress, and Hype across 13 checkpoints up to Mile 26.2 (42.2 km), making hilarious risk/reward choices during random events.

\- \*\*Viral Growth Mechanisms\*\*:

&#x20; 1. \*\*Canvas Strava-Parody Activity Card\*\*: Client-side HTML5 Canvas generates a downloadable `1080x1350` PNG summary card (fake GPS map + pace + Garmin status + funny epitaph) optimized for X, Reddit, and Instagram Stories.

&#x20; 2. \*\*Deterministic Seed Challenges\*\*: Sharing `?seed=xxxx` guarantees identical weather, terrain, and random event sequences for head-to-head friend challenges.

&#x20; 3. \*\*Daily Marathon Mode\*\*: A daily UTC-seeded global challenge with a persistent leaderboard.

\- \*\*Monetization \& AdSense Readiness\*\*:

&#x20; - Abstracted `AdService` supporting `mock` mode (development/launch), standard \*\*Google AdSense\*\* (banners + vignette), and \*\*Google H5 Games Ads\*\* (`adBreak` rewarded revives).

&#x20; - Includes content-rich static routes (`/glossary`, `/about`, `/privacy`, `/terms`) to pass Google AdSense content review.



\---



\## 2. Tech Stack \& Infrastructure

Designed to run smoothly on a lightweight VPS (\*\*Alibaba Cloud Tokyo Node, 1–2GB RAM\*\*) behind \*\*Cloudflare Free CDN\*\*:



\- \*\*Frontend\*\*: `React 18` + `TypeScript` + `Vite` + `Tailwind CSS` + `Lucide React`

\- \*\*Backend\*\*: `Node.js (v20+)` + `Fastify` + `@fastify/static` + `@fastify/cors`

\- \*\*Database\*\*: `SQLite` via `better-sqlite3` (zero external DB overhead, mounted to host volume)

\- \*\*Utilities\*\*: `seedrandom` (deterministic RNG), `nanoid` (8-char short run IDs)

\- \*\*Deployment\*\*: `Docker` + `Docker Compose` + `Nginx` (reverse proxy with Cloudflare Origin SSL)



\---



\## 3. Repository Structure



```text

bq-or-bust/

├── docker-compose.yml

├── Dockerfile

├── package.json                  # Workspace scripts (dev, build, start)

├── SPEC.md

├── DEPLOY.md                     # Nginx + Cloudflare Origin SSL setup guide

├── client/                       # Frontend (Vite + React + TS)

│   ├── index.html

│   ├── package.json

│   ├── tailwind.config.js

│   ├── vite.config.ts

│   └── src/

│       ├── main.tsx

│       ├── App.tsx

│       ├── types/

│       │   └── game.ts           # Core TS interfaces

│       ├── data/

│       │   ├── archetypes.ts     # Playable runner archetypes \& shoes

│       │   ├── events.json       # 60–80 curated runner meme events

│       │   ├── epitaphs.ts       # Funny post-race quotes \& Garmin statuses

│       │   └── glossary.ts       # SEO \& AdSense-friendly running dictionary

│       ├── engine/

│       │   ├── rng.ts            # Deterministic seeded RNG wrapper

│       │   └── simulator.ts      # Pure game state machine \& balance math

│       ├── services/

│       │   ├── api.ts            # Backend REST client

│       │   └── adService.ts      # Ad abstraction (Mock / AdSense / H5 AdBreak)

│       ├── utils/

│       │   ├── formatters.ts     # Time (HH:MM:SS) \& Pace (MM:SS/mi) formatters

│       │   └── shareCard.ts      # HTML5 Canvas 1080x1350 PNG generator

│       └── components/

│           ├── SetupScreen.tsx

│           ├── RaceScreen.tsx

│           ├── ResultScreen.tsx

│           ├── BonkRescueModal.tsx

│           ├── LeaderboardModal.tsx

│           ├── AdSlot.tsx

│           └── FooterPages.tsx   # /about, /glossary, /privacy, /terms

└── server/                       # Backend (Fastify + SQLite)

&#x20;   ├── package.json

&#x20;   ├── tsconfig.json

&#x20;   └── src/

&#x20;       ├── index.ts              # Fastify entry, static serving, /r/:id OG tags

&#x20;       ├── db.ts                 # SQLite connection \& schema migration

&#x20;       └── routes/

&#x20;           ├── daily.ts          # GET /api/daily

&#x20;           └── runs.ts           # POST /api/runs, GET /api/runs/:id

```



\---



\## 4. Core Data Models \& Game Engine Specification



\### 4.1 TypeScript Interfaces (`client/src/types/game.ts`)



```typescript

export type GameMode = 'standard' | 'daily';

export type EffortLevel = 'zone2' | 'steady' | 'send\_it';

export type RunStatus = 'IDLE' | 'RUNNING' | 'BONK\_RESCUE' | 'FINISHED' | 'BQ\_QUALIFIED' | 'DNF';

export type GarminStatus = 'UNPRODUCTIVE' | 'STRAINED' | 'RECOVERY' | 'PEAKING';



export interface Archetype {

&#x20; id: string;

&#x20; name: string;             // e.g., "Zone 2 Purist", "Carbon Plate Bro", "Barefoot Lunatic", "Hybrid Athlete"

&#x20; tagline: string;

&#x20; basePaceSec: number;      // Base pace in seconds/mile (e.g., 410 = 6:50/mi)

&#x20; maxStamina: number;       // Default: 100

&#x20; giResistance: number;     // Multiplier for GI gain (0.75 = iron stomach, 1.25 = sensitive)

&#x20; startingShoe: string;     // e.g., "Alphafly 3", "Crocs (Sport Mode)", "Hoka Clifton"

}



export interface RaceLogEntry {

&#x20; mile: number;

&#x20; title: string;

&#x20; message: string;

&#x20; type: 'info' | 'warning' | 'success' | 'danger';

}



export interface RaceEventChoice {

&#x20; label: string;

&#x20; outcomeText: string;

&#x20; effects: {

&#x20;   staminaDelta?: number;

&#x20;   giDelta?: number;

&#x20;   timeDeltaSec?: number;  // Positive = slower (penalty), Negative = faster (boost)

&#x20;   hypeDelta?: number;

&#x20; };

}



export interface RaceEvent {

&#x20; id: string;

&#x20; minMile: number;

&#x20; maxMile: number;

&#x20; title: string;

&#x20; description: string;

&#x20; choices: RaceEventChoice\[];

}



export interface GameState {

&#x20; seed: string;

&#x20; mode: GameMode;

&#x20; stepIndex: number;        // 0 to 12 (13 checkpoints total)

&#x20; currentMile: number;      // \[0, 2, 4, 6, 8, 10, 13.1, 16, 18, 20, 22, 24, 25.2, 26.2]

&#x20; targetTimeSec: number;    // Default BQ target: 10800 (3:00:00), or player-selected goal

&#x20; elapsedTimeSec: number;

&#x20; stamina: number;          // 0 to 100

&#x20; giDistress: number;       // 0 to 100 (>=100 triggers Code Brown / Porta-Potty)

&#x20; hype: number;             // Kudos / swagger points

&#x20; effort: EffortLevel;

&#x20; archetype: Archetype;

&#x20; adReviveUsed: boolean;

&#x20; portaPottyCount: number;

&#x20; status: RunStatus;

&#x20; logs: RaceLogEntry\[];

&#x20; currentEvent: RaceEvent | null;

&#x20; epitaph: string;

&#x20; garminStatus: GarminStatus;

&#x20; usedEventIds: string\[];

}

```



\### 4.2 Simulation Math \& Checkpoints (`client/src/engine/simulator.ts`)

\- \*\*Milestones Array\*\*: `const MILE\_MILESTONES = \[2, 4, 6, 8, 10, 13.1, 16, 18, 20, 22, 24, 25.2, 26.2];`

\- \*\*Deterministic RNG\*\*: Every run initializes a seeded PRNG from `seed` (using `seedrandom`). Event selection, weather modifiers, and Garmin sarcasm rolls MUST consume this PRNG strictly in sequence so identical seeds yield identical runs given the same choices.

\- \*\*SPEC\_V2 determinism split\*\*: Classic text mode keeps the rule above. 3D mode adds `SegmentPerformance` inputs (hits, stamina hits, water/gel pickups, photographer pose, porta entry); identical `seed` + choices + performance input trace yields identical results. Gameplay/visual RNG MUST use separate seeded streams and MUST NOT consume the main PRNG. The settlement order (`applyCodeBrown` → `applyBonk` → `evaluateFinish` → `pickEvent`) and the `performance = null` Classic path remain unchanged. See `SPEC\_V2.md` §5.2–5.3.

\- \*\*Per-Segment Step Calculation\*\* (`segmentMiles = nextMile - currentMile`):

&#x20; - \*\*Real-World Base Paces\*\*: Carbon Plate Bro `400` (6:40/mi, 2:54:40 marathon), Zone 2 Purist `440` (7:20/mi, 3:12:08), Hybrid Athlete `480` (8:00/mi, 3:29:36), Barefoot Lunatic `540` (9:00/mi, 3:55:48). These are steady-effort benchmarks before fade and event penalties.

&#x20; - \*\*Effort Modifiers\*\*:

&#x20;   - `zone2`: Pace = `basePaceSec + 45`, Stamina drain = `3.5 \* segmentMiles`, GI gain = `+2`

&#x20;   - `steady`: Pace = `basePaceSec`, Stamina drain = `6.0 \* segmentMiles`, GI gain = `+5`

&#x20;   - `send\_it`: Pace = `basePaceSec - 20`, Stamina drain = `10.5 \* segmentMiles`, GI gain = `+9`, Hype `+10`

&#x20; - \*\*Late-Race Fade\*\*:

&#x20;   - `fadeSec = round(min(60, max(0, ((currentMile + nextMile) / 2) - 13.1) * (0.6 + 5 * (100 - stamina) / 100)))`

&#x20;   - Effective pace = `basePaceSec + effortOffset + fadeSec`; there is no fade before the halfway point.

&#x20; - \*\*The Wall (`nextMile >= 20` and `stamina < 35`)\*\*:

&#x20;   - No flat pace penalty; the continuous late-race fade above already covers it.

&#x20;   - Stamina drain multiplied by `1.35x`.

&#x20; - \*\*Code Brown (`giDistress >= 100`)\*\*:

&#x20;   - Increment `portaPottyCount`.

&#x20;   - Add `+180s` time penalty, reset `giDistress = 30`, Hype `-15`.

&#x20;   - Log: \*"CODE BROWN! Emergency Porta-Potty stop (+3:00). Pray there's toilet paper."\*

&#x20;   - If `portaPottyCount >= 3`, instant `DNF` (\*"DNF: Adopted by the Mile 21 Porta-Potty."\*).

&#x20; - \*\*Bonk \& Rewarded Ad Rescue (`stamina <= 0`)\*\*:

&#x20;   - If `!adReviveUsed`: Transition status to `BONK\_RESCUE` and show `BonkRescueModal`.

&#x20;     - Option A (Ad): Calls `AdService.showRewardedAd()`. On success, sets `stamina = 32`, `adReviveUsed = true`, status back to `RUNNING`.

&#x20;     - Option B (Quit): Sets status to `DNF`.

&#x20;   - If `adReviveUsed` is already `true`: Immediate `DNF`.

&#x20; - \*\*Finish Condition (`nextMile === 26.2` and `stamina > 0`)\*\*:

&#x20;   - If `elapsedTimeSec <= targetTimeSec` -> `BQ\_QUALIFIED`, else -> `FINISHED`.

&#x20;   - \*\*Garmin Status Roll\*\*: Even on `BQ\_QUALIFIED`, 70% chance Garmin reports `UNPRODUCTIVE`, 15% `STRAINED`, 15% `PEAKING` (core running meme).



\### 4.3 Event Pool Guidelines (`client/src/data/events.json`)

Generate \*\*60 to 80 distinct, witty events\*\* inspired by `r/RunningCirclejerk` and marathon culture, covering themes like:

\- Birthday Cake / Espresso GU gels, lukewarm Gatorade, pickle juice shots.

\- Course photographers (`MarathonFoto`), spectators holding \*"Worst Parade Ever"\* / \*"Free Beer"\* signs.

\- Shoe issues (wet socks, carbon plate squeaking, untied Vaporfly laces, blisters).

\- Runner tropes (getting passed by someone pushing a double stroller or dressed as a banana, smartwatch GPS losing signal in a tunnel, Strava tax, barefoot runner preaching about form).

\- Each event must have 2–3 meaningful choices with clear trade-offs (`staminaDelta`, `giDelta`, `timeDeltaSec`, `hypeDelta`).



\---



\## 5. UI/UX \& Canvas Share Card Specification



\### 5.1 Design System

\- \*\*Aesthetic\*\*: High-contrast athletic telemetry + subtle retro terminal charm.

\- \*\*Colors\*\*:

&#x20; - Background: `#F8FAFC` (Slate 50) / Card: `#FFFFFF`

&#x20; - Primary Accent: `#FC4C02` (Strava-parody Orange)

&#x20; - Dark Text: `#0F172A`

&#x20; - Status Colors: Green (`#16A34A`), Warning Amber (`#D97706`), Danger Red (`#DC2626`)

\- \*\*Layout\*\*: Mobile-first centered container (`max-w-md mx-auto min-h-screen flex flex-col`). Bottom footer links always accessible.



\### 5.2 Screens

1\. \*\*`SetupScreen`\*\*:

&#x20;  - Mode toggle: \*\*Standard Run\*\* vs \*\*Daily Marathon\*\* (shows today's UTC date, weather, and current #1 time).

&#x20;  - Nickname input (default random runner name like `SlowJogger99`).

&#x20;  - Goal selector (`Sub-3:00 BQ`, `Sub-3:30`, `Sub-4:00`, `Just Beat Cutoff`).

&#x20;  - Archetype selector cards (4 distinct archetypes with base stats preview).

&#x20;  - Seed input (auto-populated if URL has `?seed=xxx`, with a clear badge: \*"Challenging Seed: xxx"\*).

2\. \*\*`RaceScreen`\*\*:

&#x20;  - Sticky HUD: Current Mile (`13.1 / 26.2 mi`), Elapsed Time (`1:28:14`), Projected Finish vs Target (`-0:42 ahead`), Stamina Bar, GI Distress Bar.

&#x20;  - Effort Selector segmented control (`Zone 2`, `Steady`, `Send It!`) — player can adjust pacing strategy before each step.

&#x20;  - Active Event Card with narrative text and Choice Buttons.

&#x20;  - Scrollable Race Log feed showing past mile outcomes.

3\. \*\*`ResultScreen`\*\*:

&#x20;  - Big celebratory or tragic header (`BQ QUALIFIED!`, `MARATHON FINISHED`, or `DNF AT MILE 21.4`).

&#x20;  - Generated \*\*Canvas Share Card preview\*\* (`<img>` from `canvas.toDataURL()`).

&#x20;  - Primary CTAs:

&#x20;    - `Download Share Card (PNG)`

&#x20;    - `Copy Challenge Link (?seed=...)`

&#x20;    - `View Daily Leaderboard` (if Daily mode)

&#x20;    - `Run Again` (triggers `AdService.showInterstitial()` hook).



\### 5.3 HTML5 Canvas Share Card (`client/src/utils/shareCard.ts`)

Render an offscreen `1080 x 1350` Canvas and export as PNG:

\- \*\*Header\*\*: Orange bar (`#FC4C02`) with `BQ OR BUST // MARATHON ACTIVITY`, runner nickname, and date.

\- \*\*Procedural Fake GPS Route\*\*: Using `seed`, generate a crisp, stylized polyline route map in the center-top card area (with a green start dot and either a checkered flag or a red `X` at the DNF point).

\- \*\*2x2 Telemetry Grid\*\*:

&#x20; - `DISTANCE`: `26.22 mi` (or DNF mile)

&#x20; - `MOVING TIME`: `2:58:42`

&#x20; - `AVG PACE`: `6:49 /mi`

&#x20; - `GARMIN STATUS`: `UNPRODUCTIVE` (highlighted in a red pill badge)

\- \*\*Gear \& Epitaph\*\*: Shoe used + humorous 1-line epitaph quoted in bold.

\- \*\*Footer Watermark\*\*: `Can you survive this exact race? Play at game.waystoneai.online` + Seed badge.



\---



\## 6. Backend API \& Database Specification (`server/`)



\### 6.1 SQLite Schema (`server/src/db.ts`)



```sql

CREATE TABLE IF NOT EXISTS runs (

&#x20; id TEXT PRIMARY KEY,

&#x20; seed TEXT NOT NULL,

&#x20; mode TEXT NOT NULL CHECK(mode IN ('standard', 'daily')),

&#x20; daily\_date TEXT,

&#x20; nickname TEXT NOT NULL,

&#x20; archetype\_id TEXT NOT NULL,

&#x20; shoe TEXT NOT NULL,

&#x20; status TEXT NOT NULL CHECK(status IN ('BQ\_QUALIFIED', 'FINISHED', 'DNF')),

&#x20; distance\_miles REAL NOT NULL,

&#x20; finish\_time\_sec INTEGER NOT NULL,

&#x20; hype INTEGER NOT NULL,

&#x20; garmin\_status TEXT NOT NULL,

&#x20; epitaph TEXT NOT NULL,

&#x20; created\_at DATETIME DEFAULT CURRENT\_TIMESTAMP

);



CREATE INDEX IF NOT EXISTS idx\_daily\_board

&#x20; ON runs(mode, daily\_date, distance\_miles DESC, finish\_time\_sec ASC);

```



\### 6.2 Endpoints

1\. `GET /api/health` -> `{ ok: true }`

2\. `GET /api/daily`:

&#x20;  - Computes today's UTC date `YYYY-MM-DD` and deterministic seed `daily-YYYY-MM-DD`.

&#x20;  - Generates deterministic daily weather string (e.g., `"54°F, Tailwind (Ideal)"` or `"85°F, 92% Humidity (Hell)"`).

&#x20;  - Returns top 20 runs for `mode = 'daily'` and `daily\_date = today`, ordered by `distance\_miles DESC, finish\_time\_sec ASC`.

3\. `POST /api/runs`:

&#x20;  - Validates payload: `nickname` sanitized \& truncated to 20 chars; `distance\_miles` between `0` and `26.2`; `finish\_time\_sec` sanity check (if `distance\_miles === 26.2`, `finish\_time\_sec >= 7000` to block trivial spoofed 1-minute marathons).

&#x20;  - Generates 8-char `nanoid` as `id`, inserts into SQLite, calculates rank (if daily), returns `{ id, sharePath: '/r/' + id, rank }`.

4\. `GET /api/runs/:id`:

&#x20;  - Returns stored run record (`404` if not found).

5\. `GET /r/:id` (Dynamic Open Graph SSR):

&#x20;  - Reads built `client/dist/index.html` into memory on server startup.

&#x20;  - Queries `runs` by `:id`. If found, replaces `<title>` and injects `<meta property="og:title">`, `<meta property="og:description">`, and `<meta name="twitter:card">` with dynamic text (e.g., `"Mike ran 26.2 mi in 2:58:41 — Garmin: UNPRODUCTIVE"`), and injects `window.\_\_SHARED\_RUN\_\_` JSON so the frontend can immediately display a \*"Challenge Mike's Run"\* banner.



\---



\## 7. AdSense \& Compliance Architecture



\### 7.1 `AdService` (`client/src/services/adService.ts`)

Read `import.meta.env.VITE\_AD\_MODE` (`'mock'` | `'adsense'`):

\- `showRewardedAd(): Promise<boolean>`:

&#x20; - In `mock` mode: Displays a clean 3-second simulated sponsor modal (\*"Brewing Emergency Espresso... 3s"\*) and resolves `true`.

&#x20; - In `adsense` mode: Invokes Google H5 Games Ads `window.adBreak({ type: 'reward', ... })` with graceful fallback if ad-blocker is active or no fill is available.

\- `showInterstitial(): Promise<void>`:

&#x20; - Triggers between runs (`onRestart`), respecting cooldown limits.

\- `<AdSlot position="top" | "bottom" />`:

&#x20; - Fixed min-height container (`min-h-\[90px]` or `min-h-\[50px]`) to prevent Cumulative Layout Shift (CLS). Renders subtle placeholder in `mock` mode and `<ins class="adsbygoogle">` in `adsense` mode.



\### 7.2 Mandatory Content \& Compliance Pages (`FooterPages.tsx`)

Accessible via clean SPA routes (`/glossary`, `/about`, `/privacy`, `/terms`):

\- \*\*Runner's Glossary \& Pacing Guide (`/glossary`)\*\*: Well-written educational guide explaining 15+ running terms (Bonking, Zone 2, Negative Split, BQ Qualifying Standards, Carb Loading, Lactate Threshold) + simple pace chart. Essential for SEO and passing AdSense "valuable inventory" review.

\- \*\*About \& Disclaimer (`/about`)\*\*: Explains the project is a fan-made satire simulator not affiliated with Strava, Garmin, or the B.A.A.

\- \*\*Privacy Policy (`/privacy`) \& Terms (`/terms`)\*\*: Standard disclosures covering `localStorage` usage, anonymous leaderboard nicknames, and Google AdSense cookies.



\---



\## 8. Deployment \& Infrastructure (`Dockerfile` \& `DEPLOY.md`)



\### 8.1 Multi-Stage `Dockerfile`

1\. \*\*Stage 1 (Build Client)\*\*: `node:20-alpine`, install client deps, run `npm run build` -> outputs `client/dist`.

2\. \*\*Stage 2 (Build Server)\*\*: `node:20-alpine` (with `python3 make g++` for `better-sqlite3` native build), install server deps, compile TS -> `server/dist`.

3\. \*\*Stage 3 (Runtime)\*\*: Copy `server/dist`, `server/node\_modules`, and `client/dist`. Expose port `3000`. Persist `/app/data` for `bqorbust.db`.



\### 8.2 `docker-compose.yml`

```yaml

services:

&#x20; app:

&#x20;   build: .

&#x20;   container\_name: bq-or-bust

&#x20;   restart: unless-stopped

&#x20;   ports:

&#x20;     - "127.0.0.1:3000:3000"

&#x20;   volumes:

&#x20;     - ./data:/app/data

&#x20;   environment:

&#x20;     - NODE\_ENV=production

&#x20;     - PORT=3000

&#x20;     - DB\_PATH=/app/data/bqorbust.db

```



\### 8.3 `DEPLOY.md` Checklist (Alibaba Cloud Tokyo + Cloudflare)

Include exact copy-paste instructions for:

1\. Installing Docker \& Nginx on Ubuntu/Debian (Alibaba Cloud Tokyo).

2\. Generating and installing a \*\*Cloudflare Origin Certificate\*\* (15-year validity) in Nginx (`/etc/nginx/ssl/`), setting Cloudflare SSL/TLS mode to \*\*Full (Strict)\*\*.

3\. Nginx reverse proxy config forwarding `80/443` to `127.0.0.1:3000` with gzip enabled.

4\. Cloudflare \*\*Cache Rules\*\*: Cache `/assets/\*` (`Cache Everything`, Edge TTL 30 days) so static bandwidth does not consume Tokyo server traffic quota.

5\. Cloudflare \*\*Rate Limiting\*\*: Limit `POST /api/runs` to 10 requests/minute per IP.



\---



\## 9. Acceptance Criteria (Definition of Done)

\- \[ ] Classic text mode: running with identical `?seed=test123` and identical choices produces 100% identical pace, events, and finish time.

\- \[ ] 3D mode: running with identical `seed`, identical choices, and an identical `SegmentPerformance` input trace produces 100% identical pace, events, and finish time (see `SPEC\_V2.md`).

\- \[ ] Mobile viewport (`375px` width) has zero horizontal overflow and effortless thumb controls.

\- \[ ] Canvas generates a crisp `1080x1350` PNG Strava-parody card that downloads cleanly on iOS Safari, Android Chrome, and Desktop.

\- \[ ] `BONK\_RESCUE` modal triggers at `stamina <= 0` (once per run) and restores stamina via `AdService.showRewardedAd()`.

\- \[ ] `/r/:id` returns valid dynamic `og:title` and `og:description` tags when curled with a bot User-Agent.

\- \[ ] Docker container builds cleanly and persists SQLite data across container restarts.

