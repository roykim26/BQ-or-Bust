import { getDailyBoard } from './db.js';
import { buildPacerGhosts, compareBoardEntries, mergeBoard } from './ghosts.js';
import { escapeHtml } from './og.js';
import type { PrerenderInput } from './prerender.js';
import { getDailySeed, getDailyWeather, getUtcDate } from './weather.js';

/**
 * `/daily/<YYYY-MM-DD>` — one page per day the game has existed.
 *
 * This is the only content source on the site that scales without anyone writing
 * anything: every day has a seed, a weather line and a board. A runner searching
 * "daily marathon seed 2026-12-03" or an answer engine asking "what was the
 * weather for the daily run" gets a page instead of the app shell.
 *
 * The board on a past day is rebuilt from the same deterministic inputs the
 * leaderboard uses (seeded ghosts + rows in `runs` for that `daily_date`), so the
 * page cannot disagree with what the modal showed on the day.
 */

/**
 * The first day the daily existed. Pages before it would invent a race that
 * nobody could have entered, which is the sort of thing that makes a site look
 * generated rather than real.
 */
export const DAILY_EPOCH = '2026-11-27';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** `2026-12-03` → `December 3, 2026`. Manual so the server's locale cannot change the output. */
export function formatDailyDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const name = MONTHS[(month ?? 1) - 1] ?? '';
  return `${name} ${day}, ${year}`;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year as number, (month as number) - 1, day as number));
  return parsed.toISOString().slice(0, 10) === value;
}

function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(year as number, (month as number) - 1, (day as number) + days));
  return shifted.toISOString().slice(0, 10);
}

/**
 * A daily page exists for any day between the epoch and today (UTC). Future days
 * 404: a page announcing tomorrow's race would be wrong for most of today, and
 * an unbounded date space is an invitation for a crawler to index garbage.
 */
export function resolveDailyDate(pathname: string, today = getUtcDate()): string | null {
  const match = /^\/daily\/(\d{4}-\d{2}-\d{2})\/?$/.exec(pathname);
  if (!match) return null;

  const date = match[1] as string;
  if (!isValidDate(date)) return null;
  if (date < DAILY_EPOCH || date > today) return null;

  return date;
}

/** The last `count` days, newest first, for the index strip and the sitemap. */
export function recentDailyDates(count: number, today = getUtcDate()): string[] {
  const dates: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const date = shiftDate(today, -index);
    if (date < DAILY_EPOCH) break;
    dates.push(date);
  }
  return dates;
}

const STATUS_LABEL: Record<string, string> = {
  BQ_QUALIFIED: 'BQ',
  FINISHED: 'FIN',
  DNF: 'DNF',
};

function formatTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

interface BoardRow {
  distanceMiles: number;
  finishTimeSec: number;
  nickname?: string;
  status?: string;
  garminStatus?: string;
  ghost?: boolean;
}

function boardRowsHtml(rows: readonly BoardRow[]): string {
  return rows
    .map((row, index) => {
      const status = STATUS_LABEL[row.status ?? ''] ?? 'FIN';
      const ghost = row.ghost ? '<span class="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">Ghost</span>' : '';
      return `<tr class="border-t border-slate-200 text-xs">
                  <td class="px-3 py-2 font-mono font-bold text-ink">${index + 1}</td>
                  <td class="px-3 py-2">
                    <span class="font-bold text-ink">${escapeHtml(row.nickname ?? 'Unknown')}</span>
                    ${ghost}
                  </td>
                  <td class="px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">${status}</td>
                  <td class="px-3 py-2 font-mono text-slate-600">${row.distanceMiles.toFixed(1)} mi</td>
                  <td class="px-3 py-2 font-mono text-slate-600">${formatTime(row.finishTimeSec)}</td>
                </tr>`;
    })
    .join('\n                ');
}

function footerHtml(): string {
  const links = [
    { href: '/glossary', label: 'Glossary' },
    { href: '/about', label: 'About' },
    { href: '/privacy', label: 'Privacy' },
    { href: '/terms', label: 'Terms' },
  ]
    .map(
      (link) =>
        `<a href="${link.href}" class="inline-flex min-h-11 items-center font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 hover:text-strava">${link.label}</a>`,
    )
    .join('\n          ');

  return `<footer class="mt-auto border-t border-slate-200 bg-white px-5 py-6">
        <nav aria-label="Site information" class="flex flex-wrap gap-x-5 gap-y-1">
          ${links}
        </nav>
        <p class="mt-4 text-[11px] leading-relaxed text-slate-400">Fan-made satire. Not affiliated with Strava, Garmin, or the B.A.A. Running is real; this leaderboard is not.</p>
      </footer>`;
}

/**
 * Pure page builder: everything the page needs is passed in, so a test can pin
 * the markup without a database and the sitemap can reuse the URL rules.
 */
export function buildDailyPage(input: {
  date: string;
  today: string;
  seed: string;
  weather: string;
  rows: readonly BoardRow[];
}): PrerenderInput {
  const { date, today, seed, weather, rows: sourceRows } = input;
  const rows = [...sourceRows].sort(compareBoardEntries);

  const realCount = rows.filter((row) => !row.ghost).length;
  const isToday = date === today;
  const previous = shiftDate(date, -1);
  const next = shiftDate(date, 1);
  const humanDate = formatDailyDate(date);

  const neighbour = (target: string, label: string, enabled: boolean) =>
    enabled
      ? `<a href="/daily/${target}" class="inline-flex min-h-11 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-orange-700 hover:text-strava">${label}</a>`
      : `<span class="inline-flex min-h-11 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300">${label}</span>`;

  const bodyHtml = `<div class="flex min-h-screen flex-col">
        <header class="relative border-b border-slate-200 bg-white px-5 pb-6 pt-5">
          <div class="caution-stripes absolute inset-x-0 top-0 h-1.5"></div>
          <div class="flex items-center justify-between gap-3">
            <a href="/" class="inline-flex min-h-11 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-orange-700 hover:text-strava">Back to the race</a>
            <span class="flex items-center gap-2">
              <span class="flex h-7 w-7 items-center justify-center bg-strava text-[11px] font-black text-white">BQ</span>
              <span class="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">Daily log</span>
            </span>
          </div>
          <div class="mt-6 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">Daily marathon${isToday ? ' // today' : ''}</div>
          <h1 class="mt-2 text-3xl font-black leading-none tracking-tighter text-ink">${escapeHtml(humanDate)}</h1>
          <p class="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">One course, one seed, everyone racing the same 26.2 miles. This is what the daily looked like on ${escapeHtml(humanDate)}.</p>
        </header>

        <main class="flex-1 space-y-8 px-5 py-7">
          <section class="border-2 border-ink bg-white p-4 shadow-hard">
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">Course conditions</h2>
            <p class="mt-2 text-lg font-black leading-tight tracking-tight text-ink">${escapeHtml(weather)}</p>
            <p class="mt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-slate-400">Seed // ${escapeHtml(seed)}</p>
            <p class="mt-3"><a href="/" class="inline-flex min-h-11 items-center border-2 border-ink bg-strava px-4 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-white shadow-hard transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">Run today's daily</a></p>
          </section>

          <section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">How the daily works</h2>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">The daily is the one course everybody shares. At 00:00 UTC a new seed is drawn from the date, which fixes the 13 checkpoint events, the course weather, and every dice roll in between. Two players who start at different hours of the day meet exactly the same espresso gel, the same birthday cake at mile 8, and the same porta-potty queue.</p>
            <p class="mt-3 text-sm leading-relaxed text-slate-600">Your times are still yours. The seed decides what the course offers; the effort you pick at each checkpoint decides what it costs. Zone 2 spends 3.5 stamina per mile and adds 45 seconds to your pace, steady is the neutral default, and send it buys speed with stamina and GI distress. A confident send-it at mile 3 is how a marathon becomes a story.</p>
            <p class="mt-3 text-sm leading-relaxed text-slate-600">A run ends in one of three ways: you reach 26.2 miles, you bonk twice, or GI distress tips you into a third porta-potty. Finish at or under your target time and the share card upgrades from a finish to a qualifier.</p>
          </section>

          <section>
            <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">What the board means</h2>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">Rows are ranked by distance first, then by time, so a runner who reached mile 24 outranks anyone who stopped at 20 no matter how fast they were getting there. DNF is not a failure state on this board; it is the most common result in the game, and it is the only one that comes with an epitaph.</p>
            <p class="mt-3 text-sm leading-relaxed text-slate-600">The board mixes two kinds of rows. Real runs are submitted by players and replayed server-side from their seed and choices before they are written down. Pacer ghosts are generated from the date so the board is never empty at 00:01 UTC; they are marked, and they never push a real runner off the list.</p>
          </section>

          <section>
            <div class="flex items-center justify-between gap-3">
              <h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-700">The board</h2>
              <span class="font-mono text-[10px] text-slate-400">${realCount} real · ${rows.length - realCount} pacer ghosts</span>
            </div>
            <div class="mt-3 overflow-hidden border border-slate-200">
              <table class="w-full border-collapse text-left">
                <thead>
                  <tr class="bg-slate-100 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                    <th class="px-3 py-2 font-semibold">#</th>
                    <th class="px-3 py-2 font-semibold">Runner</th>
                    <th class="px-3 py-2 font-semibold">Status</th>
                    <th class="px-3 py-2 font-semibold">Distance</th>
                    <th class="px-3 py-2 font-semibold">Time</th>
                  </tr>
                </thead>
                <tbody>
                ${boardRowsHtml(rows)}
                </tbody>
              </table>
            </div>
            <p class="mt-3 font-mono text-[10px] leading-relaxed text-slate-400">Pacer ghosts are generated from the date, not submitted by anyone. Ranked by distance desc, then time asc.</p>
          </section>

          <nav aria-label="Other daily pages" class="flex items-center justify-between border-t border-slate-200 pt-4">
            ${neighbour(previous, 'Previous day', previous >= DAILY_EPOCH)}
            ${neighbour(next, 'Next day', next <= today)}
          </nav>

          <p class="text-center"><a href="/glossary" class="inline-flex min-h-11 items-center font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500 hover:text-strava">New to the vocabulary? Start with the glossary</a></p>
        </main>

        ${footerHtml()}
      </div>`;

  return {
    route: `/daily/${date}`,
    title: `The Daily Marathon — ${humanDate} | BQ or Bust`,
    description: `Course conditions and the leaderboard for the ${humanDate} daily marathon: ${weather}. Seed ${seed}, 26.2 miles, one shared course.`,
    canonicalPath: `/daily/${date}`,
    bodyHtml,
    staticPage: true,
  };
}

/**
 * Builds the page from live data. Returns null when the date is out of range, so
 * the caller can 404 rather than inventing a race that never happened.
 */
export function prerenderDailyPage(date: string, today = getUtcDate()): PrerenderInput | null {
  if (date < DAILY_EPOCH || date > today) return null;

  const seed = getDailySeed(date);

  return buildDailyPage({
    date,
    today,
    seed,
    weather: getDailyWeather(seed),
    rows: mergeBoard(getDailyBoard(date, 20), buildPacerGhosts(date), 20) as BoardRow[],
  });
}
