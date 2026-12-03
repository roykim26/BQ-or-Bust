import fastifyCors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nanoid } from 'nanoid';
import {
  closeAnalytics,
  hashIp,
  isBot,
  isRateLimited,
  recordEvents,
  validateTrackPayload,
} from './analytics.js';
import { closeDb, getDailyBoard, getDailyRank, getRun, insertRun } from './db.js';
import { buildPacerGhosts, countGhostsAhead, mergeBoard } from './ghosts.js';
import { renderSharedHtml } from './og.js';
import { renderRunOgPng } from './ogImage.js';
import { prerenderDailyPage, resolveDailyDate } from './dailyPage.js';
import { prerenderInputFor, renderPrerenderedPage } from './prerender.js';
import { registerSeoRoutes } from './seoRoutes.js';
import { validateRunPayload } from './validation.js';
import { getDailySeed, getDailyWeather, getUtcDate } from './weather.js';

const serverDirectory = dirname(fileURLToPath(import.meta.url));

function findClientDist(): string | null {
  const candidates: string[] = [];
  if (process.env.CLIENT_DIST) candidates.push(resolve(process.env.CLIENT_DIST));
  candidates.push(
    resolve(process.cwd(), 'client/dist'),
    resolve(process.cwd(), '../client/dist'),
    resolve(serverDirectory, '../../client/dist'),
  );

  for (const candidate of candidates) {
    if (existsSync(resolve(candidate, 'index.html'))) return candidate;
  }
  return null;
}

const clientDist = findClientDist();
const indexTemplate = clientDist ? readFileSync(resolve(clientDist, 'index.html'), 'utf8') : null;

const app = Fastify({
  logger: { level: process.env.LOG_LEVEL ?? 'info' },
  trustProxy: true,
});

await app.register(fastifyCors, {
  origin:
    process.env.CORS_ORIGIN?.split(',').map((value) => value.trim()) ??
    (process.env.NODE_ENV === 'production' ? false : true),
});

function sendShell(reply: FastifyReply, statusCode = 200) {
  if (!indexTemplate) {
    return reply
      .code(503)
      .type('text/html; charset=utf-8')
      .send(
        '<!doctype html><html><body style="font-family: system-ui; padding: 2rem;">' +
          '<h1>BQ or Bust — client build missing</h1>' +
          '<p>Run <code>npm run build</code> from the project root, then restart the server.</p>' +
          '</body></html>',
      );
  }
  return reply.code(statusCode).type('text/html; charset=utf-8').send(indexTemplate);
}

/**
 * Serves a fixed-content page with its text already in the HTML.
 *
 * The SPA shell alone is 2.6 kB and 22 words, so anything that does not execute
 * JavaScript saw an empty page. The glossary is the only content on this site
 * with search value, so it (and the three legal pages) are rendered here from
 * the same strings React uses; the app hydrates over the top as usual.
 */
function sendPage(reply: FastifyReply, request: FastifyRequest, pathname: string) {
  if (!indexTemplate) return sendShell(reply);

  // `/daily/<date>` needs the date window, which depends on today rather than on
  // the route table; it resolves to null (→ 404) outside the window.
  const dailyDate = resolveDailyDate(pathname);
  const input = dailyDate ? prerenderDailyPage(dailyDate) : prerenderInputFor(pathname);
  if (!input) return sendNotFound(reply);

  const host = request.headers.host ?? 'localhost';
  const siteOrigin = `${(request.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim() || request.protocol}://${host}`;

  return reply
    .code(200)
    .type('text/html; charset=utf-8')
    .send(renderPrerenderedPage(indexTemplate, input, siteOrigin));
}

app.get('/api/health', async () => ({ ok: true }));

registerSeoRoutes(app);


const adsensePublisherId = (process.env.ADSENSE_PUBLISHER_ID ?? '').trim();

// ads.txt is generated from the configured publisher ID instead of shipping an empty file:
// a present-but-empty ads.txt declares "no authorized sellers" and can suppress demand.
app.get('/ads.txt', async (_request, reply) => {
  if (!/^pub-\d{16}$/.test(adsensePublisherId)) {
    return reply.code(404).type('text/plain; charset=utf-8').send('ads.txt is not configured\n');
  }

  return reply
    .type('text/plain; charset=utf-8')
    .header('Cache-Control', 'public, max-age=600')
    .send(`google.com, ${adsensePublisherId}, DIRECT, f08c47fec0942fa0\n`);
});

function getClientIp(request: FastifyRequest): string {
  const cloudflareIp = request.headers['cf-connecting-ip'];
  if (typeof cloudflareIp === 'string' && cloudflareIp.trim()) {
    return cloudflareIp.trim();
  }
  return request.ip;
}

app.post('/api/track', { bodyLimit: 32 * 1024 }, async (request, reply) => {
  if (process.env.ANALYTICS_ENABLED === '0') {
    return reply.code(204).send();
  }

  if (isBot(request.headers['user-agent'])) {
    return reply.code(204).send();
  }

  const clientIp = getClientIp(request);
  if (isRateLimited(`ip:${clientIp}`, 300)) {
    return reply.code(429).send({ error: 'Too many requests.' });
  }

  const result = validateTrackPayload(request.body);
  if (!result.ok) {
    return reply.code(400).send({ error: result.error });
  }

  const subject = result.value.meta.sid ?? result.value.meta.vid ?? clientIp;
  if (isRateLimited(`subject:${subject}`)) {
    return reply.code(429).send({ error: 'Too many requests.' });
  }

  const countryHeader = request.headers['cf-ipcountry'];
  recordEvents(result.value, {
    ipHash: hashIp(clientIp),
    country: typeof countryHeader === 'string' ? countryHeader.slice(0, 8) : null,
  });

  return reply.code(204).send();
});

app.get('/api/daily', async (_request, reply) => {
  const date = getUtcDate();
  const seed = getDailySeed(date);
  const ghosts = buildPacerGhosts(date);

  // The board only changes when somebody finishes, so a short shared cache keeps
  // the leaderboard modal from re-querying SQLite on every open. 20s is short
  // enough that a just-finished run shows up on the next refresh; stale-while-
  // revalidate lets a proxy serve a stale copy while it revalidates.
  return reply
    .header('Cache-Control', 'public, max-age=20, stale-while-revalidate=60')
    .send({
      date,
      seed,
      weather: getDailyWeather(seed),
      // Ghosts fill empty slots only; a real run is never pushed off the board.
      runs: mergeBoard(getDailyBoard(date, 20), ghosts, 20),
      ghostCount: ghosts.length,
    });
});

app.post('/api/runs', async (request, reply) => {
  const result = validateRunPayload(request.body);
  if (!result.ok) {
    return reply.code(400).send({ error: result.error });
  }

  const id = nanoid(8);
  insertRun({ id, ...result.value });

  // Rank counts the pacer ghosts too: it has to match the board the player
  // actually sees, not just the real rows in the table.
  const rank = result.value.dailyDate
    ? getDailyRank(result.value.dailyDate, result.value.distanceMiles, result.value.finishTimeSec) +
      countGhostsAhead(
        buildPacerGhosts(result.value.dailyDate),
        result.value.distanceMiles,
        result.value.finishTimeSec,
      )
    : null;

  return reply.code(201).send({ id, sharePath: `/r/${id}`, rank });
});

app.get<{ Params: { id: string } }>('/api/runs/:id', async (request, reply) => {
  const run = getRun(request.params.id);
  if (!run) {
    return reply.code(404).send({ error: 'Run not found.' });
  }
  return run;
});

app.get<{ Params: { id: string } }>('/r/:id/og.png', async (request, reply) => {
  const { id } = request.params;
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) {
    return reply.code(404).send({ error: 'Run not found.' });
  }

  const run = getRun(id);
  if (!run) {
    return reply.code(404).send({ error: 'Run not found.' });
  }

  const host = request.headers.host ?? 'localhost';
  const siteOrigin = `${request.protocol}://${host}`;

  let png: Buffer | null = null;
  try {
    png = renderRunOgPng(run, siteOrigin);
  } catch (error) {
    request.log.warn({ err: error, id }, 'og image render failed; falling back to the static card');
  }

  // Fonts missing or a rasteriser failure must not break sharing: fall back to
  // the branded static card rather than 500 in the middle of a social unfurl.
  if (!png) {
    return reply.redirect('/og.png', 302);
  }

  return reply
    .type('image/png')
    .header('Cache-Control', 'public, max-age=86400, immutable')
    .send(png);
});

app.get<{ Params: { id: string } }>('/r/:id', async (request, reply) => {
  const { id } = request.params;
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) {
    return sendNotFound(reply);
  }

  const run = getRun(id);
  if (!run || !indexTemplate) {
    return sendNotFound(reply);
  }

  const host = request.headers.host ?? 'localhost';
  const shareUrl = `${request.protocol}://${host}${request.raw.url ?? `/r/${id}`}`;
  const imageUrl = `${request.protocol}://${host}/r/${id}/og.png`;

  return reply
    .type('text/html; charset=utf-8')
    .header('Cache-Control', 'public, max-age=300')
    .send(renderSharedHtml(indexTemplate, run, shareUrl, imageUrl));
});

/**
 * Fixed-content pages are registered before the static plugin so they are
 * matched first: with `index: ['index.html']` the plugin would otherwise hand
 * back the bare shell for `/`, which is exactly the empty page we are fixing.
 */
const PRERENDERED_ROUTES = ['/', '/glossary', '/about', '/privacy', '/terms'] as const;

for (const route of PRERENDERED_ROUTES) {
  app.get(route, async (request, reply) => sendPage(reply, request, route));
}

// One page per glossary term. Unknown slugs fall through to the 404 handler.
app.get<{ Params: { slug: string } }>('/glossary/:slug', async (request, reply) =>
  sendPage(reply, request, `/glossary/${request.params.slug}`),
);

// One page per past day of the daily marathon, from the first day to today.
app.get<{ Params: { date: string } }>('/daily/:date', async (request, reply) =>
  sendPage(reply, request, `/daily/${request.params.date}`),
);

if (clientDist) {
  await app.register(fastifyStatic, {
    root: clientDist,
    prefix: '/',
    index: ['index.html'],
    wildcard: true,
  });
} else {
  app.log.warn('client/dist not found; serving API only until the client is built.');
}

/**
 * Paths with fixed content that the server renders itself (see PRERENDERED_ROUTES
 * above plus the per-term pages). Everything else is a real 404: without this
 * list the SPA fallback answered every typo'd URL with the home page and a 200,
 * which made /nope look like a valid page to crawlers and to link checkers.
 */
function isRenderedPage(pathname: string): boolean {
  if (prerenderInputFor(pathname) !== null) return true;
  return resolveDailyDate(pathname) !== null;
}

function renderNotFound(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, follow" />
    <title>404 — BQ or Bust</title>
    <style>
      :root { color-scheme: dark; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0F172A; color: #F8FAFC;
             font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; padding: 2rem; }
      main { max-width: 34rem; }
      .kicker { font-family: ui-monospace, Consolas, monospace; font-size: .8rem; letter-spacing: .3em;
                text-transform: uppercase; color: #FC4C02; }
      h1 { font-size: clamp(2.5rem, 8vw, 4.5rem); letter-spacing: -.03em; margin: .5rem 0 0; line-height: .95; }
      p { color: #94A3B8; line-height: 1.6; }
      a { color: #FC4C02; font-weight: 700; }
    </style>
  </head>
  <body>
    <main>
      <p class="kicker">404 // Off course</p>
      <h1>Wrong turn at the aid station.</h1>
      <p>This page does not exist. The marathon, however, does.</p>
      <p><a href="/">Back to the start line</a></p>
    </main>
  </body>
</html>`;
}

/**
 * Every 404 page goes through here so they all carry `no-store`. Without it a
 * CDN is free to keep a typo'd URL's 404 around, and a route added later would
 * stay "not found" for whoever hit the bad URL first.
 */
function sendNotFound(reply: FastifyReply) {
  return reply
    .code(404)
    .type('text/html; charset=utf-8')
    .header('Cache-Control', 'no-store')
    .send(indexTemplate ? renderNotFound() : 'Not found.');
}

app.setNotFoundHandler((request, reply) => {
  const pathname = (request.raw.url ?? '/').split('?')[0] ?? '/';

  if (pathname.startsWith('/api/')) {
    return reply.code(404).send({ error: 'Not found.' });
  }

  // Never let the SPA fallback swallow ads.txt, robots.txt, or missing assets.
  if (/\.[a-z0-9]{1,8}$/i.test(pathname)) {
    return reply.code(404).send({ error: 'Not found.' });
  }

  if (!isRenderedPage(pathname) || !indexTemplate) {
    return sendNotFound(reply);
  }

  return sendPage(reply, request, pathname);
});

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().finally(() => {
      closeDb();
      closeAnalytics();
      process.exit(0);
    });
  });
}
