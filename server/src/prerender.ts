import {
  FOOTER_PAGE_META,
  GLOSSARY_CATEGORIES,
  GLOSSARY_TERMS,
  LEGAL_UPDATED,
  PACE_TARGETS,
  findGlossaryTerm,
  glossarySlug,
  glossaryTermsByCategory,
  sectionsFor,
  type FooterPageKind,
  type GlossaryTerm,
} from '@bq-or-bust/engine';
import { escapeHtml } from './og.js';
import { formatDailyDate, recentDailyDates } from './dailyPage.js';
import { getUtcDate } from './weather.js';

/**
 * Server-side prerender for the five pages that have fixed content.
 *
 * Why this exists: the built SPA ships an empty `<div id="root"></div>`, so
 * every crawler that does not run JavaScript saw a 2.6 kB page with 22 words of
 * text — for a site whose entire strategy is "be the page that explains what
 * bonking means". These pages are static data, so rendering them here is a
 * few hundred lines of template string and no new dependency. Deliberately not
 * react-dom/server: that would pull a second React copy into the server image
 * to render text that never changes.
 *
 * The markup reuses the same Tailwind classes as the React components, so the
 * prerendered HTML is already styled by the existing stylesheet and the swap
 * when React mounts is invisible (same text, same layout).
 */

export interface PrerenderInput {
  route: string;
  title: string;
  description: string;
  canonicalPath: string;
  bodyHtml: string;
  /** Structured data blocks, already serialised. */
  jsonLd?: string[];
  /**
   * True when the server's HTML is the whole page and the client has no
   * equivalent screen. The app skips mounting React for these, because its
   * only fallback would be the setup screen — which is the wrong page.
   */
  staticPage?: boolean;
}

const SITE_NAME = 'BQ or Bust';

/** Absolute URLs are required by JSON-LD; the canonical href is still built from the request. */
const SITE_ORIGIN = 'https://game.waystoneai.online';

const FOOTER_LINKS: { href: string; label: string }[] = [
  { href: '/glossary', label: 'Glossary' },
  { href: '/about', label: 'About' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
];

function footerHtml(): string {
  const links = FOOTER_LINKS.map(
    (link) =>
      `<a href="${link.href}" class="inline-flex min-h-11 items-center font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 hover:text-strava">${link.label}</a>`,
  ).join('\n          ');

  return `<footer class="mt-auto border-t border-slate-200 bg-white px-5 py-6">
        <nav aria-label="Site information" class="flex flex-wrap gap-x-5 gap-y-1">
          ${links}
        </nav>
        <p class="mt-4 text-[11px] leading-relaxed text-slate-400">Fan-made satire. Not affiliated with Strava, Garmin, or the B.A.A. Running is real; this leaderboard is not.</p>
      </footer>`;
}

function pageHeaderHtml(kicker: string, title: string, subtitle: string, updated: string | null): string {
  return `<header class="relative border-b border-slate-200 bg-white px-5 pb-6 pt-5">
        <div class="caution-stripes absolute inset-x-0 top-0 h-1.5"></div>
        <div class="flex items-center justify-between gap-3">
          <a href="/" class="inline-flex min-h-11 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-orange-700 hover:text-strava">Back to the race</a>
          <span class="flex items-center gap-2">
            <span class="flex h-7 w-7 items-center justify-center bg-strava text-[11px] font-black text-white">BQ</span>
            <span class="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">Field notes</span>
          </span>
        </div>
        <div class="mt-6 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">${escapeHtml(kicker)}</div>
        <h1 class="mt-2 text-4xl font-black leading-none tracking-tighter text-ink">${escapeHtml(title)}</h1>
        <p class="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">${escapeHtml(subtitle)}</p>
        ${
          updated
            ? `<p class="mt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">Last updated: ${escapeHtml(updated)}</p>`
            : ''
        }
      </header>`;
}

function sectionHtml(section: { title: string; paragraphs: string[]; bullets?: string[]; links?: { label: string; href: string }[] }): string {
  const paragraphs = section.paragraphs
    .map((paragraph) => `<p class="text-sm leading-relaxed text-slate-600">${escapeHtml(paragraph)}</p>`)
    .join('\n            ');

  const bullets = section.bullets?.length
    ? `<ul class="space-y-2 border-l-2 border-strava pl-4">${section.bullets
        .map((bullet) => `<li class="text-sm leading-relaxed text-slate-600">${escapeHtml(bullet)}</li>`)
        .join('')}</ul>`
    : '';

  const links = section.links?.length
    ? `<div class="flex flex-col gap-y-1 pt-1 font-mono text-[11px] font-semibold uppercase tracking-wide sm:flex-row sm:flex-wrap sm:gap-x-4">${section.links
        .map(
          (link) =>
            `<a href="${escapeHtml(link.href)}" target="_blank" rel="noreferrer" class="inline-flex min-h-11 items-center text-orange-700 underline decoration-2 underline-offset-4 hover:text-strava">${escapeHtml(link.label)}</a>`,
        )
        .join('')}</div>`
    : '';

  return `<section>
          <h2 class="text-lg font-black tracking-tight text-ink">${escapeHtml(section.title)}</h2>
          <div class="mt-2 space-y-3">
            ${paragraphs}
            ${bullets}
            ${links}
          </div>
        </section>`;
}

function legalBodyHtml(page: FooterPageKind): string {
  const sections = sectionsFor(page)
    .map(
      (section) =>
        `<div class="border-b border-slate-200 pb-6 last:border-0">${sectionHtml(section)}</div>`,
    )
    .join('\n        ');

  return `<div class="space-y-8">${sections}</div>`;
}

function paceTableHtml(): string {
  const rows = PACE_TARGETS.map(
    (target) => `<tr class="border-t border-slate-200 text-xs">
                  <td class="px-3 py-2 font-mono font-bold text-ink">${escapeHtml(target.label)}</td>
                  <td class="px-3 py-2 font-mono text-slate-600">${escapeHtml(formatPace(target.seconds))}</td>
                  <td class="px-3 py-2 text-slate-500">${escapeHtml(target.vibe)}</td>
                </tr>`,
  ).join('\n                ');

  return `<section class="border-2 border-ink bg-white p-4 shadow-hard">
          <h2 class="text-lg font-black tracking-tight text-ink">Pace chart</h2>
          <div class="mt-3 overflow-hidden border border-slate-200">
            <table class="w-full border-collapse text-left">
              <thead>
                <tr class="bg-slate-100 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  <th class="px-3 py-2 font-semibold">Finish</th>
                  <th class="px-3 py-2 font-semibold">Pace / mi</th>
                  <th class="px-3 py-2 font-semibold">Vibe</th>
                </tr>
              </thead>
              <tbody>
                ${rows}
              </tbody>
            </table>
          </div>
          <p class="mt-3 font-mono text-[10px] leading-relaxed text-slate-400">Math only. Real courses include hills, wind, porta-potty queues, and at least one person dressed as a banana.</p>
        </section>`;
}

function formatPace(secPerMile: number): string {
  const safe = Math.max(0, Math.round(secPerMile));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}/mi`;
}

function glossaryBodyHtml(): string {
  const groups = GLOSSARY_CATEGORIES.map((category, index) => {
    const terms = glossaryTermsByCategory(category);
    if (terms.length === 0) return '';

    const articles = terms
      .map(
        (term) => `<article class="border border-slate-200 bg-white p-4">
                  <div class="flex items-start justify-between gap-3">
                    <h3 class="text-base font-black tracking-tight text-ink"><a class="hover:text-strava" href="/glossary/${glossarySlug(term.term)}">${escapeHtml(term.term)}</a></h3>
                    <span class="shrink-0 border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">${escapeHtml(term.category)}</span>
                  </div>
                  <p class="mt-2 text-sm leading-relaxed text-slate-600">${escapeHtml(term.definition)}</p>
                  <p class="mt-2 border-l-2 border-strava pl-3 font-mono text-[11px] leading-relaxed text-orange-700">${escapeHtml(term.gameNote)}</p>
                  <p class="mt-2 font-mono text-[10px] uppercase tracking-[0.14em]"><a class="text-slate-400 hover:text-strava" href="/glossary/${glossarySlug(term.term)}">Read the full entry</a></p>
                </article>`,
      )
      .join('\n              ');

    return `<section>
            <div class="flex items-center gap-3">
              <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">0${index + 1} // ${escapeHtml(category)}</h2>
              <span class="h-px flex-1 bg-slate-200"></span>
              <span class="font-mono text-[10px] text-slate-400">${terms.length} terms</span>
            </div>
            <div class="mt-3 space-y-3">
              ${articles}
            </div>
          </section>`;
  }).join('\n      ');

  return `<div class="space-y-8">
        <section>
          <p class="text-sm leading-relaxed text-slate-600">Marathon culture has its own vocabulary, most of it invented between miles 18 and 22. This glossary covers the terms you need to understand the race, the jokes, and the quiet panic of a runner doing math out loud.</p>
        </section>
        ${paceTableHtml()}
        ${groups}
        <section class="border border-amber-200 bg-amber-50 p-4">
          <h2 class="text-sm font-black uppercase tracking-wide text-amber-900">A note on real-world BQ standards</h2>
          <p class="mt-2 text-xs leading-relaxed text-amber-900/80">Boston Qualifier times vary by age group, gender, and the annual cutoff. This page is educational entertainment. For official qualifying standards, check the Boston Athletic Association website.</p>
        </section>
      </div>`;
}

function homeBodyHtml(): string {
  return `<div class="flex min-h-screen flex-col">
        <header class="relative overflow-hidden border-b-2 border-ink bg-white px-5 pb-6 pt-7">
          <div class="caution-stripes absolute inset-x-0 top-0 h-1.5"></div>
          <div class="relative">
            <div class="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-orange-700">Marathon survival simulator</div>
            <h1 class="mt-3 text-[58px] font-black leading-[0.84] tracking-[-0.065em] text-ink">BQ<span class="text-strava">OR</span><br />BUST</h1>
            <p class="mt-4 max-w-[19rem] text-sm leading-relaxed text-slate-500">Pick a runner, ration your legs, and survive 26.2 miles of terrible ideas.</p>
            <div class="mt-5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              <span>26.2 MI</span><span class="text-slate-300">/</span><span>13 CHECKPOINTS</span><span class="text-slate-300">/</span><span>0 GOOD DECISIONS</span>
            </div>
          </div>
        </header>
        <main class="flex-1 space-y-7 px-4 py-6">
          <section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">01 // Race mode</h2>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Choose a standard run for a fresh seeded course, or the daily marathon to run the same UTC course as everyone else. Pick a target time, then manage effort, stamina, GI distress, and hype across 13 checkpoints.</p>
            <p class="mt-2 text-sm leading-relaxed text-slate-600"><a class="font-bold text-orange-700 underline decoration-2 underline-offset-4 hover:text-strava" href="/glossary">New to the vocabulary? Start with the runner's glossary.</a></p>
          </section>
          <section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">02 // How a run works</h2>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Every run is 26.2 miles split into 13 checkpoints. At each one you set an effort level — Zone 2, steady, or send it — and the crew reports back. Between checkpoints the course throws events at you: an espresso gel, a birthday cake at mile 8, a porta-potty queue with your name on it.</p>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Stamina drains, GI distress builds, and hype is the only thing keeping the cadence alive. Run out of stamina twice and the race is over; distress above the line ends in the porta-potty. Reach 26.2 miles inside your target time and you qualify for the Boston bracket.</p>
          </section>
          <section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">03 // What you are managing</h2>
            <div class="mt-3 grid gap-3 sm:grid-cols-2">
              <div class="border border-slate-200 bg-white p-4">
                <h3 class="text-base font-black tracking-tight text-ink">Stamina</h3>
                <p class="mt-2 text-sm leading-relaxed text-slate-600">Training made visible. Effort spends it every mile, and a second bonk ends the run.</p>
              </div>
              <div class="border border-slate-200 bg-white p-4">
                <h3 class="text-base font-black tracking-tight text-ink">GI distress</h3>
                <p class="mt-2 text-sm leading-relaxed text-slate-600">Gels, cake, and race-day nerves all count. Over the line, the course provides a plastic option.</p>
              </div>
              <div class="border border-slate-200 bg-white p-4">
                <h3 class="text-base font-black tracking-tight text-ink">Hype</h3>
                <p class="mt-2 text-sm leading-relaxed text-slate-600">Spectators, signs, and a photographer at mile 13.1. Hype buys pace you have not earned.</p>
              </div>
              <div class="border border-slate-200 bg-white p-4">
                <h3 class="text-base font-black tracking-tight text-ink">Geometry</h3>
                <p class="mt-2 text-sm leading-relaxed text-slate-600">Four runners, four pace profiles, four sets of questionable shoes. The genetics are fixed; the choices are not.</p>
              </div>
            </div>
          </section>
          <section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">04 // The daily log</h2>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Every day has one fixed course: a seed drawn from the date, a weather line, and a board that anyone can run against. The archive keeps each day's conditions and results, so you can see what the course looked like on a given day — and what it took to survive it.</p>
            <ul class="mt-3 divide-y divide-slate-200 border-y border-slate-200">
${recentDailyLinksHtml()}
            </ul>
            <p class="mt-3 text-sm leading-relaxed text-slate-600"><a class="font-bold text-orange-700 underline decoration-2 underline-offset-4 hover:text-strava" href="/daily/${getUtcDate()}">See today's daily marathon.</a></p>
          </section>
        </main>
        ${footerHtml()}
      </div>`;
}

/** The last few daily pages, so the archive is reachable from the one page that ranks. */
function recentDailyLinksHtml(): string {
  return recentDailyDates(5)
    .map(
      (date) =>
        `<li><a class="inline-flex min-h-11 w-full items-center justify-between gap-3 text-sm font-bold text-ink hover:text-strava" href="/daily/${date}"><span>${escapeHtml(formatDailyDate(date))}</span><span class="font-mono text-[10px] uppercase tracking-[0.14em] text-orange-700">Daily</span></a></li>`,
    )
    .join('\n');
}

/**
 * One page per glossary term.
 *
 * The glossary index is a single page competing for "marathon terms"; each term
 * is the page that can compete for the query a runner actually types ("what does
 * bonking mean"). Splitting them also gives every entry its own URL to link to
 * from a forum post, which is the only link building this project can afford.
 */
function termBodyHtml(term: GlossaryTerm): string {
  const slug = glossarySlug(term.term);
  const siblings = glossaryTermsByCategory(term.category).filter((entry) => entry.term !== term.term);

  const alsoHtml = siblings
    .map(
      (entry) =>
        `<li class="border-b border-slate-200 last:border-0"><a class="inline-flex min-h-11 w-full items-center gap-2 text-sm font-bold text-ink hover:text-strava" href="/glossary/${glossarySlug(entry.term)}"><span class="font-mono text-[10px] uppercase tracking-[0.14em] text-orange-700">Read</span>${escapeHtml(entry.term)}</a></li>`,
    )
    .join('');

  const playHref = `/?seed=glossary-${slug}&utm_source=glossary&utm_medium=internal&utm_campaign=${slug}`;

  return `<div class="flex min-h-screen flex-col">
        <header class="relative border-b border-slate-200 bg-white px-5 pb-6 pt-5">
          <div class="caution-stripes absolute inset-x-0 top-0 h-1.5"></div>
          <div class="flex items-center justify-between gap-3">
            <a href="/glossary" class="inline-flex min-h-11 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-orange-700 hover:text-strava">All 20 terms</a>
            <span class="flex items-center gap-2">
              <span class="flex h-7 w-7 items-center justify-center bg-strava text-[11px] font-black text-white">BQ</span>
              <span class="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">Field notes</span>
            </span>
          </div>
          <div class="mt-6 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">Glossary // ${escapeHtml(term.category)}</div>
          <h1 class="mt-2 text-4xl font-black leading-none tracking-tighter text-ink">${escapeHtml(term.term)}</h1>
          <p class="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">What "${escapeHtml(term.term)}" means to a runner, and how it works in the simulator.</p>
        </header>
        <main class="flex-1 space-y-8 px-5 py-7">
          <section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">The word</h2>
            <p class="mt-2 text-base leading-relaxed text-slate-700">${escapeHtml(term.definition)}</p>
          </section>
          <section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">In the simulator</h2>
            <p class="mt-2 border-l-2 border-strava pl-3 text-sm leading-relaxed text-orange-700">${escapeHtml(term.gameNote)}</p>
          </section>
          ${
            alsoHtml
              ? `<section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">Also in ${escapeHtml(term.category)}</h2>
            <ul class="mt-2 border border-slate-200 bg-white px-4">${alsoHtml}</ul>
          </section>`
              : ''
          }
          <section class="border-2 border-ink bg-white p-4 shadow-hard">
            <h2 class="text-base font-black tracking-tight text-ink">Survive the race this word came from.</h2>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">26.2 miles, 13 checkpoints, one seeded course. Find out whether you qualify or end up in the porta-potty.</p>
            <p class="mt-3"><a class="inline-flex min-h-11 items-center border-2 border-ink bg-strava px-4 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-white shadow-hard transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none" href="${escapeHtml(playHref)}">Start a run</a></p>
          </section>
          <p class="text-center"><a class="inline-flex min-h-11 items-center font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500 hover:text-strava" href="/glossary">Back to the glossary</a></p>
        </main>
        ${footerHtml()}
      </div>`;
}

export function prerenderInputFor(pathname: string): PrerenderInput | null {
  const route = pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname;

  if (route === '/') {
    return {
      route,
      title: `${SITE_NAME} — Marathon Survival Simulator`,
      description:
        'A free browser-based marathon survival simulator. Pick a runner, manage stamina and GI distress across 26.2 miles, and share the damage.',
      canonicalPath: '/',
      bodyHtml: homeBodyHtml(),
      jsonLd: [videoGameJsonLd()],
    };
  }

  // One page per glossary term: /glossary/<slug>.
  const termMatch = /^\/glossary\/([a-z0-9-]+)$/.exec(route);
  if (termMatch) {
    const term = findGlossaryTerm(termMatch[1]);
    if (!term) return null;

    return {
      route,
      title: `${term.term} — A Runner's Definition | ${SITE_NAME}`,
      description: term.definition.slice(0, 250),
      canonicalPath: route,
      bodyHtml: termBodyHtml(term),
      jsonLd: [
        JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'DefinedTerm',
          name: term.term,
          description: term.definition,
          inDefinedTermSet: {
            '@type': 'DefinedTermSet',
            name: "Runner's Glossary",
            url: `${SITE_ORIGIN}/glossary`,
          },
          url: `${SITE_ORIGIN}${route}`,
        }),
      ],
    };
  }

  const kind = (['glossary', 'about', 'privacy', 'terms'] as FooterPageKind[]).find(
    (candidate) => `/${candidate}` === route,
  );
  if (!kind) return null;

  const meta = FOOTER_PAGE_META[kind];
  const updated = kind === 'privacy' || kind === 'terms' ? LEGAL_UPDATED : null;
  const body = kind === 'glossary' ? glossaryBodyHtml() : legalBodyHtml(kind);

  return {
    route,
    title: `${meta.title} — ${SITE_NAME}`,
    description: meta.description,
    canonicalPath: route,
    bodyHtml: `<div class="flex min-h-screen flex-col">
        ${pageHeaderHtml(meta.kicker, meta.title, meta.subtitle, updated)}
        <main class="flex-1 px-5 py-7">${body}</main>
        ${footerHtml()}
      </div>`,
  };
}

function videoGameJsonLd(): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: 'BQ or Bust',
    description:
      'A free browser-based marathon survival simulator. Manage stamina, GI distress, and hype across 26.2 miles of questionable decisions.',
    genre: 'Simulation',
    gamePlatform: 'Web browser',
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  });
}

/**
 * Splices prerendered content into the built SPA shell.
 *
 * The shell keeps its `<script type="module">`, so the app still boots and takes
 * over `<div id="root">`; what changes is what a crawler reads before any
 * JavaScript runs. Title, description and canonical are replaced rather than
 * appended, so there is exactly one of each in the document.
 */
export function renderPrerenderedPage(template: string, input: PrerenderInput, siteOrigin: string): string {
  const canonicalUrl = `${siteOrigin}${input.canonicalPath === '/' ? '/' : input.canonicalPath}`;

  let html = template;

  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(input.title)}</title>`,
  );

  html = html.replace(
    /[ \t]*<meta\s+[^>]*name=["']description["'][^>]*>\s*/gi,
    '',
  );

  const headTags = [
    `<meta name="description" content="${escapeHtml(input.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    ...(input.jsonLd ?? []).map(
      (block) => `<script type="application/ld+json">${block.replace(/</g, '\\u003c')}</script>`,
    ),
  ].join('\n    ');

  html = html.replace(/<\/head>/i, `    ${headTags}\n  </head>`);

  // Tell the app this screen is server-rendered only. Without it the SPA boots,
  // finds no matching route and falls back to the setup screen on top of the
  // real content — the reader sees a game menu instead of the archive page.
  if (input.staticPage) {
    html = html.replace(
      /<head>/i,
      '<head>\n    <script>window.__PRERENDERED_STATIC__ = true;</script>',
    );
  }

  // Fill the mount point. React replaces this on mount with the same text.
  html = html.replace(/<div id="root"><\/div>/i, `<div id="root">${input.bodyHtml}</div>`);

  return html;
}
