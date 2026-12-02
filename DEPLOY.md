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

    # Let Cloudflare cache hashed build output at the edge for a year.
    location /assets/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        add_header Cache-Control "public, max-age=31536000, immutable" always;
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
		Permissions-Policy        "camera=(), microphone=(), geolocation=()"
		Content-Security-Policy   "default-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https:"
		-Server
	}

	reverse_proxy 127.0.0.1:3000
}
```

Notes that matter:

- `-Server` removes Caddy's own `Server` banner. Do not add `Server` anywhere else either.
- If a second Caddy/Nginx/Cloudflare Transform Rule also injects any of the six
  headers above, delete that copy — Cloudflare Transform Rules are the usual
  hidden second writer.
- `style-src 'unsafe-inline'` is required by the SPA's inline critical CSS;
  `script-src 'unsafe-inline'` is required by the shared-run bootstrap
  (`window.__SHARED_RUN__`). Both are intentional and were the reason
  self-hosted fonts (R-01) had to exist: `font-src 'self'` blocks Google Fonts.

Verify from anywhere:

```bash
node scripts/check-headers.mjs https://game.waystoneai.online
```

It reports each of the six headers as missing, doubled, or OK, and exits non-zero
when anything is wrong — so it can gate a deploy or run on a schedule.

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
`window.__SHARED_RUN__` JSON payload. Visiting `/r/does-not-exist` must return the normal
app shell, not an error.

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

`robots.txt` and `sitemap.xml` are plain files in `client/public/`, so they are part of the
build output and redeploy with the app.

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

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `502 Bad Gateway` from Nginx | container not running or crashed | `sudo docker compose logs --tail=200 app` |
| `SQLITE_CANTOPEN` / permission error | `./data` not writable by uid 1000 | `sudo chown -R 1000:1000 data` |
| `better-sqlite3` build failure during image build | missing toolchain in build stage | keep `python3 make g++` in the server build stage |
| OG preview shows the default title | edge cached an old `/r/:id` response | purge that URL in Cloudflare, then re-check |
| API works locally but not through Cloudflare | `/api/*` accidentally cached | add an exclusion in Cache Rules |
