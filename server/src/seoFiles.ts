import { FOOTER_PAGE_KINDS, GLOSSARY_TERMS, PACE_TARGETS, glossarySlug } from '@bq-or-bust/engine';
import { recentDailyDates } from './dailyPage.js';

/**
 * `/sitemap.xml` and `/llms.txt`, generated from the same data the pages render.
 *
 * Both used to be static files in `client/public`, which meant the term pages
 * added in this release would never appear in either without a second edit. A
 * list of URLs that has to be kept in sync by hand is a list that will drift, so
 * these are built from the glossary itself.
 */

const SITE_ORIGIN = 'https://game.waystoneai.online';

interface UrlEntry {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: string;
  lastmod: string;
}

/** Bump when the copy on the static pages actually changes. */
const CONTENT_UPDATED = '2026-12-03';

/**
 * How many daily pages the sitemap advertises. The archive is unbounded (one page
 * per day since the epoch), but a sitemap that grows by one URL every day forever
 * becomes a liability once the older days stop being worth crawling. Two weeks is
 * enough for "this site has something new today" and stays small.
 */
const DAILY_SITEMAP_DAYS = 14;

function entries(): UrlEntry[] {
  const fixed: UrlEntry[] = [
    { path: '/', changefreq: 'daily', priority: '1.0', lastmod: CONTENT_UPDATED },
    { path: '/glossary', changefreq: 'weekly', priority: '0.9', lastmod: CONTENT_UPDATED },
    { path: '/about', changefreq: 'monthly', priority: '0.6', lastmod: CONTENT_UPDATED },
    { path: '/privacy', changefreq: 'yearly', priority: '0.3', lastmod: CONTENT_UPDATED },
    { path: '/terms', changefreq: 'yearly', priority: '0.3', lastmod: CONTENT_UPDATED },
  ];

  const terms: UrlEntry[] = GLOSSARY_TERMS.map((term) => ({
    path: `/glossary/${glossarySlug(term.term)}`,
    changefreq: 'monthly',
    priority: '0.7',
    lastmod: CONTENT_UPDATED,
  }));

  // Daily pages change daily by definition, so `lastmod` is the page's own date.
  const daily: UrlEntry[] = recentDailyDates(DAILY_SITEMAP_DAYS).map((date) => ({
    path: `/daily/${date}`,
    changefreq: 'daily',
    priority: date === recentDailyDates(1)[0] ? '0.8' : '0.5',
    lastmod: date,
  }));

  return [...fixed, ...terms, ...daily];
}

export function renderSitemap(): string {
  const urls = entries()
    .map(
      (entry) => `  <url>
    <loc>${SITE_ORIGIN}${entry.path}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

/**
 * `llms.txt` is the small, boring convention that answer engines look for: one
 * H1, a summary, then links with a line of context each. It costs one route and
 * makes the glossary citable without a crawler having to parse the app.
 */
export function renderLlmsTxt(): string {
  const terms = GLOSSARY_TERMS.map(
    (term) =>
      `- [${term.term}](${SITE_ORIGIN}/glossary/${glossarySlug(term.term)}): ${term.definition.split('. ')[0]}.`,
  ).join('\n');

  const pace = PACE_TARGETS.map((target) => `- ${target.label} — ${target.vibe}`).join('\n');

  const pages = FOOTER_PAGE_KINDS.map((kind) => `- [${kind}](${SITE_ORIGIN}/${kind})`).join('\n');

  return `# BQ or Bust

> A free, browser-based marathon survival simulator. You pick a runner, set an
> effort level at each of 13 checkpoints, and try to reach 26.2 miles without
> bonking, being adopted by a porta-potty, or running out of hype. Race cards are
> shareable. It is a Strava-parody game, not a training tool and not medical
> advice.

## What it is

BQ or Bust is a single-page game with a seeded, replayable race engine. "BQ"
means Boston Qualifier: the finish time that earns entry to the Boston Marathon.
A run is 26.2 miles split into 13 segments; each segment costs stamina and adds
GI distress depending on the effort you choose (Zone 2, steady, or send it).
Between checkpoints the course throws events at you, and the choices trade time
against stamina, GI distress and hype. Two bonks end the race.

## Pages

${pages}
- [Runner's glossary](${SITE_ORIGIN}/glossary): 20 marathon terms with definitions and pace chart

## Glossary

Every entry has a definition for runners and a note on how the simulator uses it.

${terms}

## Pace targets

${pace}

## Facts worth citing

- The race is 26.2 miles over 13 checkpoints, and a run takes a few minutes.
- All randomness is seeded, so the same seed always produces the same race.
- Submitted runs are replayed server-side from their seed and choices; a client
  cannot submit a time it did not run.
- There is no account, no email, and no cookie-based tracking.
- BQ brackets unlock after your first finish; the default goal is "just beat the
  cutoff" at 4:30:00.

## Contact

${SITE_ORIGIN}/about
`;
}

/**
 * IndexNow key file. Search engines verify ownership by fetching
 * `https://host/<key>.txt` and comparing the body to the key, so the file has to
 * exist whenever the ping script is used. Unset means no file and no pings.
 */
export function indexNowKey(): string | null {
  const key = (process.env.INDEXNOW_KEY ?? '').trim();
  return /^[A-Za-z0-9-]{8,128}$/.test(key) ? key : null;
}

export function renderIndexNowKeyFile(key: string): string {
  return `${key}\n`;
}

/** Exposed for the tests: the exact URL list the sitemap advertises. */
export function sitemapPaths(): string[] {
  return entries().map((entry) => entry.path);
}

export const SITEMAP_DAILY_DAYS = DAILY_SITEMAP_DAYS;
