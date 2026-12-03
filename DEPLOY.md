# BQ or Bust — Deployment Guide

Production target: a small Alibaba Cloud Tokyo VPS (1–2 GB RAM) running Docker, behind
Cloudflare's free CDN. Nginx terminates TLS with a Cloudflare Origin Certificate and
reverse-proxies to the app container on `127.0.0.1:3000`.

The examples use the production domain `game.waystoneai.online`. Replace it with your own
domain (and `<your-repo-url>` with your Git remote) only if you fork this project.

---

## 0. Prerequisites

- Ubuntu 22.04 / 24.04 (or Debian 12) VPS with a public IPv4 address.
- A domain added to Cloudflare (free plan is enough).
- The container image uses `node:22-alpine` (LTS). Local development requires Node 22.12+,
  because `@fastify/static` 11 loads an ESM-only dependency that Node 20 cannot `require()`.
- Alibaba Cloud security group inbound rules:
  - `22/tcp` from your own IP only
  - `80/tcp` and `443/tcp` from `0.0.0.0/0`
  - **Do not open `3000`** — the container binds to `127.0.0.1` and is reached only through Nginx.

---

## 1. Install Docker and Nginx

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg nginx

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io \
  docker-buildx-plugin docker-compose-plugin

sudo systemctl enable --now docker
docker compose version
```

Enable the Nginx service but keep the default site disabled later:

```bash
sudo systemctl enable --now nginx
```

---

## 2. Deploy the application

```bash
cd /opt
sudo git clone <your-repo-url> bq-or-bust
cd bq-or-bust

# The container runs as the non-root `node` user (uid 1000).
# This directory must be writable or SQLite will fail to open the database.
sudo mkdir -p data
sudo chown -R 1000:1000 data

sudo docker compose up -d --build
sudo docker compose logs -f --tail=100 app
```

The first build compiles `better-sqlite3` from source inside Alpine (`python3`, `make`,
`g++` are installed in the server build stage), which takes a few minutes on a small VPS.

Verify the container:

```bash
curl -s http://127.0.0.1:3000/api/health          # {"ok":true}
curl -s http://127.0.0.1:3000/api/daily | head -c 400
curl -sI http://127.0.0.1:3000/ | head -n 5       # 200, text/html
```

Persistence check: restart the container and confirm submitted runs are still returned by
`/api/daily`.

```bash
sudo docker compose restart app
curl -s http://127.0.0.1:3000/api/daily
```

SQLite files live in `./data` on the host (`bqorbust.db`, `analytics.db`, plus WAL/SHM files).

### Reverse proxy network (required when the proxy runs in another Compose project)

If Caddy or Nginx runs in a separate Compose project and reaches the app by container name
(`bq-or-bust:3000`), both containers must share one Docker network. Otherwise the app lands on
its own `<project>_default` network and the proxy returns **502** with
`lookup bq-or-bust ... no such host`.

Create a server-local override so the app joins the proxy's network:

```yaml
# /opt/bq-or-bust/docker-compose.override.yml
services:
  app:
    networks:
      - deploy_default
networks:
  deploy_default:
    external: true
```

Then recreate the container:

```bash
sudo docker compose up -d --no-build
sudo docker inspect bq-or-bust -f '{{json .NetworkSettings.Networks}}'
```

This override is site-specific and intentionally not committed to the repository. If you
instead run the proxy on the host and proxy to `127.0.0.1:3000`, no override is needed.


---

## 3. Cloudflare Origin Certificate (15 years)

1. Cloudflare dashboard → **SSL/TLS → Origin Server → Create Certificate**.
2. Private key type: **RSA (2048)**. Hostnames: `game.waystoneai.online` and `*.waystoneai.online`.
   Certificate validity: **15 years**.
3. Copy the certificate to `/etc/nginx/ssl/origin.pem` and the key to
   `/etc/nginx/ssl/origin.key`.

```bash
sudo mkdir -p /etc/nginx/ssl
sudo nano /etc/nginx/ssl/origin.pem   # paste the certificate
sudo nano /etc/nginx/ssl/origin.key   # paste the private key
sudo chmod 600 /etc/nginx/ssl/origin.pem /etc/nginx/ssl/origin.key
sudo chown root:root /etc/nginx/ssl/origin.pem /etc/nginx/ssl/origin.key
```

4. Cloudflare → **SSL/TLS → Overview** → encryption mode **Full (strict)**.
   Origin certificates are trusted by Cloudflare, so strict mode works without any
   Let's Encrypt rate limits. Optionally enable **Always Use HTTPS**.

DNS: create an `A` record for `game.waystoneai.online` pointing at the VPS IP with the
orange cloud **Proxied** enabled.

---

## 4. Nginx reverse proxy

Create `/etc/nginx/sites-available/bq-or-bust`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name game.waystoneai.online;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name game.waystoneai.online;

    ssl_certificate     /etc/nginx/ssl/origin.pem;
    ssl_certificate_key /etc/nginx/ssl/origin.key;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_session_cache   shared:SSL:10m;
    ssl_session_timeout 10m;

    # The six security headers go here. See § 4.1 for the exact block — they are
    # kept in one place so the two proxy examples cannot drift apart.

    # Let Cloudflare cache hashed build output at the edge for a year.
    # NOTE: any add_header inside a location drops the server-level set, so the
    # six headers from § 4.1 must be repeated inside this block (or use
    # `expires 1y;` here and leave the header set at server level).
    location /assets/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        expires 1y;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
        client_max_body_size 1m;
    }

    gzip on;
    gzip_comp_level 5;
    gzip_min_length 512;
    gzip_types text/plain text/css application/json application/javascript
               application/xml image/svg+xml;
}
```

Enable it and reload:

```bash
sudo ln -s /etc/nginx/sites-available/bq-or-bust /etc/nginx/sites-enabled/bq-or-bust
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

---

## 4.1 Security headers: exactly one owner

The 2026-12-02 audit found four security headers arriving **twice** in production
(`x-content-type-options`, `x-frame-options`, `referrer-policy`,
`permissions-policy`) — the proxy adds its own copy on top of the upstream's.
Browsers do not merge a doubled `X-Frame-Options`; they drop the header entirely,
so a doubled header is weaker than a single one.

Rule: **the proxy owns these headers.** Nothing upstream (the Node process, the
container, a second proxy in another Compose project) may set them.

Current production responds with `via: 1.1 Caddy`, so the live proxy is Caddy —
not the Nginx block above. Pick the one matching your box:

```caddyfile
# Caddyfile — the only place these headers are set
game.waystoneai.online {
	encode gzip

	header {
		Strict-Transport-Security "max-age=31536000"
		X-Content-Type-Options    "nosniff"
		X-Frame-Options           "DENY"
		Referrer-Policy           "strict-origin-when-cross-origin"
		Permissions-Policy        "camera=(), microphone=(), geolocation=(), payment=()"
		Content-Security-Policy   "default-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https:"
		-Server
	}

	reverse_proxy 127.0.0.1:3000
}
```

On Nginx instead (the § 4 block), the same six headers belong in the `server`
block — note `always`, so they are sent on error responses too:

```nginx
add_header Strict-Transport-Security "max-age=31536000" always;
add_header X-Content-Type-Options    "nosniff" always;
add_header X-Frame-Options           "DENY" always;
add_header Referrer-Policy           "strict-origin-when-cross-origin" always;
add_header Permissions-Policy        "camera=(), microphone=(), geolocation=(), payment=()" always;
add_header Content-Security-Policy   "default-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https:" always;
```

Caveat with Nginx: `add_header` in a `location` block **replaces** the inherited
set rather than adding to it, so if you add any header inside `location /assets/`,
repeat all six there or the asset responses lose them.

Notes that matter:

- `-Server` removes Caddy's own `Server` banner. Do not add `Server` anywhere else either.
- If a second Caddy/Nginx/Cloudflare Transform Rule also injects any of the six
  headers above, delete that copy — Cloudflare Transform Rules are the usual
  hidden second writer.
- `style-src 'unsafe-inline'` is required by the SPA's inline critical CSS;
  `script-src 'unsafe-inline'` is required by the shared-run bootstrap
  (`window.__SHARED_RUN__`). Both are intentional and were the reason
  self-hosted fonts (R-01) had to exist: `font-src 'self'` blocks Google Fonts.
- `https://static.cloudflareinsights.com` in `script-src` and
  `https://cloudflareinsights.com` in `connect-src` exist only for Cloudflare Web
  Analytics. Without them the beacon Cloudflare injects at the edge is blocked by
  CSP, the visitor sees a console error, and **the analytics dashboard stays
  empty** — silently, because the beacon fails after the page has loaded. See
  §4.2 before removing them.

Verify from anywhere:

```bash
node scripts/check-headers.mjs https://game.waystoneai.online
```

It reports each of the six headers as missing, doubled, or OK, and then checks that
the Cloudflare beacon the edge injects is actually allowed by the CSP (see § 4.2).
It exits non-zero when anything is wrong — so it can gate a deploy or run on a
schedule.

---

## 4.2 Cloudflare Web Analytics and the CSP

Cloudflare injects one `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js/...">`
tag into HTML responses when Web Analytics is on for the zone. It is injected at
the edge, so it is **not** in this repo and `curl` only sees it with an HTML
Accept header:

```bash
curl -s -H 'accept: text/html' https://game.waystoneai.online/ | grep -o 'cloudflareinsights[^"]*' | head -2
```

If that prints nothing, the beacon is not injected — check the dashboard before
touching CSP (Cloudflare → Analytics → Web Analytics: the hostname must be listed
and enabled).

If it prints the beacon but the browser console says
`violates the following Content Security Policy directive: "script-src 'self' 'unsafe-inline'"`,
the CSP is blocking it. Keep the analytics and keep the CSP strict: allow exactly
the two origins the beacon needs, nothing broader.

**Where the data goes.** For a proxied (orange-cloud) hostname the beacon posts to
the same origin, `/cdn-cgi/rum`, which `connect-src 'self'` already allows.
`https://cloudflareinsights.com` is only needed when the beacon posts
cross-origin. It is kept in the directive as a safety net because a zone that is
proxied today can be un-proxied tomorrow, and the failure mode is silent.

**Do not** verify the endpoint with `curl`. A scripted POST to `/cdn-cgi/rum`
comes back `404` with Cloudflare's own error page even on a healthy zone — the
edge only answers the request the real beacon makes from a browser, which returns
`204`. Measured 2026-12-03: the same URL gave `404` to `curl` and `204` to the
actual beacon running with CSP bypassed. Treat a scripted `404` as "not
measurable from here", never as "analytics is broken".

**Do not** solve this with `script-src 'unsafe-eval'`, `default-src https:`, or by
deleting the CSP. The header is the reason self-hosted fonts exist (R-01); widening
it undoes the audit's P0-1 fix in reverse.

**Alternative if you would rather not touch the CSP:** Cloudflare → Web Analytics →
disable the automatic setup for this zone and inject analytics yourself (for
example a first-party `/rum.js` served from `static`), so nothing cross-origin is
needed. That is more work than the two allowlist entries above.

After editing the Caddyfile:

```bash
caddy validate --config /path/to/Caddyfile && sudo systemctl reload caddy
node scripts/check-headers.mjs https://game.waystoneai.online
```

Then open the site in a browser and confirm the console is clean.

`check-headers.mjs` now checks both halves, so it is the one command you need:

- it fetches the page with an HTML Accept header, finds the injected beacon and
  verifies `script-src`/`connect-src` would let it run;
- when a beacon is injected it also POSTs to `/cdn-cgi/rum`, but that probe is
  informational only: a scripted `404` there is expected and does not fail the run.

### Measured on 2026-12-03

One problem was live — the CSP — and it was enough to zero out the dashboard:

| Symptom | Value seen |
| --- | --- |
| beacon injected into HTML | yes (`beacon.min.js/vce70…`, token `2e2950d4…`) |
| console | `violates … "script-src 'self' 'unsafe-inline'"` → **blocked** |
| `POST /cdn-cgi/rum` from `curl` | `404` from `server: cloudflare` |
| `POST /cdn-cgi/rum` from the **real beacon** (CSP bypassed via CDP) | **`204`** — the zone is healthy |
| control: `/cdn-cgi/trace` | `200 text/plain` — the zone is proxied and `cdn-cgi` works in general |

The `curl` 404 was a red herring: the RUM endpoint filters on the request a
browser makes, so it answers scripted probes with its 404 page. The only real
defect was the CSP, and fixing it (Caddy CSP as in § 4.1, then reload) is the
whole fix. Re-run `node scripts/check-headers.mjs https://game.waystoneai.online`
until the beacon line is ✓, then open the site and confirm the console is clean.

If you would rather not manage Web Analytics at the edge, turn the automatic
injection off and keep the current strict CSP untouched — nothing cross-origin
is then required. That is a legitimate answer to "I just want to see traffic":
Cloudflare's dashboard will not show it, but the origin already records its own
first-party analytics in `data/analytics.db` (see § 10.2), which survives
container rebuilds because it lives in the volume.


---

## 5. Cloudflare Cache Rules

Cloudflare dashboard → **Caching → Cache Rules → Create rule**.

**Rule: hashed assets**

- If incoming requests match: `URI Path starts with "/assets/"`
- Then: **Eligible for cache**, **Edge TTL → 30 days**, **Browser TTL → Override origin,
  30 days**.

Do **not** cache `/api/*` or `/r/*`:

- `/api/*` must always hit the origin so leaderboards and submissions stay fresh.
- `/r/:id` carries per-run Open Graph tags; a stale edge copy would show the wrong
  runner's title. (The origin sends `Cache-Control: public, max-age=300` for these.)

Keeping fonts/CSS/JS on the edge prevents static traffic from consuming the Tokyo VPS
monthly traffic quota.

---

## 6. Cloudflare rate limiting for submissions

Cloudflare dashboard → **Security → WAF → Rate limiting rules** (availability depends on
your plan) → **Create rule**.

- Rule name: `POST /api/runs limit`
- If incoming requests match:
  - `Method equals POST`
  - `URI Path equals /api/runs`
- Rate: **10 requests per 1 minute**, counting by **IP**.
- Action: **Block** for 1 minute (or Managed Challenge if you prefer).

The app itself also validates distance, finish time, nickname length, and strips
`<`/`>` from user text, but edge rate limiting stops trivial spam before it reaches SQLite.

---

## 7. Verify the deployment

```bash
# Health + daily board through Cloudflare
curl -s https://game.waystoneai.online/api/health
curl -s https://game.waystoneai.online/api/daily | head -c 400

# Submit a complete run
curl -s -X POST https://game.waystoneai.online/api/runs \
  -H 'Content-Type: application/json' \
  -d '{
    "seed": "deploy-check-01",
    "mode": "standard",
    "nickname": "DeployCheck",
    "archetype_id": "carbon-plate-bro",
    "shoe": "Alphafly 3",
    "status": "FINISHED",
    "distance_miles": 26.2,
    "finish_time_sec": 13740,
    "hype": 62,
    "garmin_status": "UNPRODUCTIVE",
    "epitaph": "Verified in production."
  }'
```

Copy the returned `id`, then check the dynamic share page:

```bash
curl -s https://game.waystoneai.online/r/<id> | grep -E 'og:title|og:description|__SHARED_RUN__'
```

Expected: a runner-specific `og:title`, an `og:description`, and a
`window.__SHARED_RUN__` JSON payload.

The submission above is intentionally **not** a run body the server accepts: since
P0-3 the server replays `seed` + `actions` through the shared engine and ignores
any status/distance/time you send. A body without `actions` must come back `400`:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://game.waystoneai.online/api/runs \
  -H 'Content-Type: application/json' \
  -d '{"seed":"deploy-check-01","mode":"standard","status":"BQ_QUALIFIED","distance_miles":26.2,"finish_time_sec":7200}'   # 400
```

To submit a real run, POST `{"seed": "...", "mode": "...", "nickname": "...", "actions": [...]}`
with the action list the client records during a race.

Unknown URLs must 404 instead of returning the app shell:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://game.waystoneai.online/nope          # 404
curl -s -o /dev/null -w "%{http_code}\n" https://game.waystoneai.online/r/does-not-exist  # 404
curl -s -o /dev/null -w "%{http_code}\n" https://game.waystoneai.online/api/nope      # 404 JSON
curl -s -o /dev/null -w "%{http_code}\n" https://game.waystoneai.online/glossary      # 200
curl -s -o /dev/null -w "%{http_code}\n" https://game.waystoneai.online/glossary/nope # 404
```

The pages crawlers never execute JavaScript on must contain their text in the HTML. This is
the check that fails if the prerender is dropped during a refactor:

```bash
# Term count of the markup, not of the rendered app. Expect >800 for the index and >120 per term.
curl -s https://game.waystoneai.online/glossary | sed 's/<[^>]*>/ /g' | wc -w
curl -s https://game.waystoneai.online/glossary/bonking | sed 's/<[^>]*>/ /g' | wc -w
# One canonical and one description per page; a bare shell would have neither.
curl -s https://game.waystoneai.online/glossary/bonking | grep -c 'rel="canonical"'
# The sitemap is generated, so it must list every term page (5 fixed + 20 terms = 25).
curl -s https://game.waystoneai.online/sitemap.xml | grep -c '<loc>'
curl -s -o /dev/null -w "%{http_code}\n" https://game.waystoneai.online/llms.txt      # 200
```

Also confirm static files are not swallowed by the SPA fallback:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://game.waystoneai.online/ads.txt      # 404 until ADSENSE_PUBLISHER_ID is set
curl -s -o /dev/null -w "%{http_code}\n" https://game.waystoneai.online/assets/does-not-exist.js  # 404
```

`ads.txt` is not a static file. The server generates it from `ADSENSE_PUBLISHER_ID`, so an
empty or half-configured deployment cannot accidentally publish an ads.txt that declares
"no authorized sellers". To enable it, add the publisher ID to the server's `.env` (next to
`docker-compose.yml`) and recreate the container:

```bash
echo 'ADSENSE_PUBLISHER_ID=pub-0000000000000000' | sudo tee -a .env
sudo docker compose up -d --no-build
curl -s https://game.waystoneai.online/ads.txt   # google.com, pub-..., DIRECT, f08c47fec0942fa0
```

`robots.txt` is a plain file in `client/public/`, so it is part of the build output. The
sitemap is **not**: `/sitemap.xml` and `/llms.txt` are generated by the server from the
glossary (`server/src/seoFiles.ts`), because the term pages are derived from that same list
and a hand-maintained URL list drifts from it the first time a term is added. There is no
file to edit when a term is renamed — rebuild and the sitemap follows.

### 7.1 Telling search engines about the new pages

The sitemap is referenced from `robots.txt`, so Google and Bing will find it on their next
crawl. To ask them to look now, submit it once in Search Console / Bing Webmaster Tools.

IndexNow is optional but free, and it is what makes a rename visible in hours instead of
weeks. Set a key (any 8–128 character `[A-Za-z0-9-]` string) and the server publishes
`https://game.waystoneai.online/<key>.txt` automatically:

```bash
echo 'INDEXNOW_KEY=bqorbust20261203' | sudo tee -a .env
sudo docker compose up -d --no-build
curl -s https://game.waystoneai.online/bqorbust20261203.txt   # must echo the key
```

Then submit the URL list after a deploy that changed content:

```bash
curl -s -X POST https://api.indexnow.org/indexnow \
  -H 'Content-Type: application/json' \
  -d '{
    "host": "game.waystoneai.online",
    "key": "bqorbust20261203",
    "keyLocation": "https://game.waystoneai.online/bqorbust20261203.txt",
    "urlList": ["https://game.waystoneai.online/glossary"]
  }'
```

A `200` or `202` means accepted. The endpoint does not report per-URL results, and a `403`
means the key file did not match — re-check the echo above before assuming the list was bad.


---

## 8. Updating the deployment

```bash
cd /opt/bq-or-bust
sudo git pull
sudo docker compose up -d --build
sudo docker compose ps
```

The `data/` volume survives rebuilds because it is bind-mounted from the host.

---

## 9. Backups

Stop the container first so SQLite's WAL is flushed, then copy the whole data directory:

```bash
cd /opt/bq-or-bust
sudo docker compose stop app
sudo tar czf "backup-$(date +%F).tar.gz" data/
sudo docker compose start app
```

Store backups off the VPS. Restoring is the reverse: stop the app, replace `data/`, keep
ownership `1000:1000`, start the app.

---

## 10. Troubleshooting

### 10.1 Symptoms

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `502 Bad Gateway` from Nginx | container not running or crashed | `sudo docker compose logs --tail=200 app` |
| `SQLITE_CANTOPEN` / permission error | `./data` not writable by uid 1000 | `sudo chown -R 1000:1000 data` |
| `better-sqlite3` build failure during image build | missing toolchain in build stage | keep `python3 make g++` in the server build stage |
| OG preview shows the default title | edge cached an old `/r/:id` response | purge that URL in Cloudflare, then re-check |
| API works locally but not through Cloudflare | `/api/*` accidentally cached | add an exclusion in Cache Rules |
| Cloudflare Web Analytics dashboard stays at zero | the CSP blocks the injected beacon | § 4.2 — allow `static.cloudflareinsights.com` in `script-src` |
| `/ads.txt` returns 404 | `ADSENSE_PUBLISHER_ID` not set (intended) | § 7 — set it in `.env`, or leave ads off |
| Leaderboard shows `GHOST` rows | pacer ghosts padding a thin board | expected; real runners sort by distance then time |

### 10.2 First-party analytics (independent of Cloudflare)

The origin records its own page views and funnel events, so you are not dependent
on the Cloudflare dashboard (or on the CSP being right). Data lives in
`data/analytics.db`, i.e. inside the volume, so it survives image rebuilds and
container replacements. Retention defaults to 90 days (`ANALYTICS_RETENTION_DAYS`).

Read it:

```bash
cd /opt/bq-or-bust
sudo docker compose exec app node dist/analyticsReport.js --days 7
```

Sections: traffic overview, daily traffic, top pages, traffic sources, audience,
funnel (landing → start → finish), run outcomes, engagement, top event choices.
An empty database prints `analytics:report: no analytics database yet; it is
created on the first tracked request.` — that means no visitor has loaded the
page yet, not that tracking is broken.

Verify tracking is live, then look at the report again:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://game.waystoneai.online/api/track \
  -H 'content-type: application/json' -d '{}'   # 400: the route is up and rejects junk
```

Tracking is deliberately off for visitors who send `DNT`/`GPC`, and off globally
when the client is built with `VITE_ANALYTICS_MODE=off`; `?notrack=1` opts a
single visit out.
