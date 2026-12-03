import { describe, expect, it } from 'vitest';
import {
  DAILY_EPOCH,
  buildDailyPage,
  formatDailyDate,
  recentDailyDates,
  resolveDailyDate,
} from './dailyPage.js';
import { renderPrerenderedPage } from './prerender.js';

/**
 * `/daily/<date>` is generated, not written, which is exactly why it needs
 * tests: nobody looks at these pages before they go live. The two things that
 * can quietly go wrong are the date window (a page for a race that never
 * happened, or a 404 for today) and the board (inventing a leaderboard that
 * disagrees with the modal the player saw).
 */

const TODAY = '2026-12-03';

const SHELL = `<!doctype html><html lang="en"><head><meta charset="UTF-8" />
<meta name="description" content="old description" />
<title>Old Title</title></head>
<body><div id="root"></div>
<script type="module" crossorigin src="/assets/index-abc123.js"></script></body></html>`;

function page(date = '2026-12-02', rows: Array<Record<string, unknown>> = []) {
  return buildDailyPage({
    date,
    today: TODAY,
    seed: `daily-${date}`,
    weather: '48°F, Light Drizzle (Character Building)',
    rows: rows as never,
  });
}

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('resolveDailyDate', () => {
  it('accepts today and any day since the epoch', () => {
    expect(resolveDailyDate(`/daily/${TODAY}`, TODAY)).toBe(TODAY);
    expect(resolveDailyDate(`/daily/${DAILY_EPOCH}`, TODAY)).toBe(DAILY_EPOCH);
  });

  it('tolerates a trailing slash', () => {
    expect(resolveDailyDate(`/daily/2026-12-01/`, TODAY)).toBe('2026-12-01');
  });

  it('rejects the day before the epoch', () => {
    expect(resolveDailyDate('/daily/2026-11-26', TODAY)).toBeNull();
  });

  it('rejects future days', () => {
    expect(resolveDailyDate('/daily/2026-12-04', TODAY)).toBeNull();
  });

  it('rejects dates that do not exist', () => {
    expect(resolveDailyDate('/daily/2026-02-30', TODAY)).toBeNull();
    expect(resolveDailyDate('/daily/2025-02-29', TODAY)).toBeNull();
  });

  it('rejects unpadded and malformed dates', () => {
    expect(resolveDailyDate('/daily/2026-1-5', TODAY)).toBeNull();
    expect(resolveDailyDate('/daily/not-a-date', TODAY)).toBeNull();
    expect(resolveDailyDate('/daily/2026-12-01/extra', TODAY)).toBeNull();
    expect(resolveDailyDate('/daily', TODAY)).toBeNull();
  });

  it('only matches the daily prefix', () => {
    expect(resolveDailyDate('/runs/2026-12-01', TODAY)).toBeNull();
  });
});

describe('formatDailyDate', () => {
  it('formats without a locale', () => {
    expect(formatDailyDate('2026-12-03')).toBe('December 3, 2026');
    expect(formatDailyDate('2026-01-01')).toBe('January 1, 2026');
  });

  it('does not zero-pad the day', () => {
    expect(formatDailyDate('2026-12-09')).toBe('December 9, 2026');
  });
});

describe('recentDailyDates', () => {
  it('walks backwards from today, newest first', () => {
    expect(recentDailyDates(3, TODAY)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);
  });

  it('stops at the epoch instead of inventing older days', () => {
    const dates = recentDailyDates(30, '2026-11-29');
    expect(dates).toEqual(['2026-11-29', '2026-11-28', '2026-11-27']);
    expect(dates.at(-1)).toBe(DAILY_EPOCH);
  });
});

describe('buildDailyPage', () => {
  it('titles the page with the date it describes', () => {
    const input = page();
    expect(input.title).toContain('December 2, 2026');
    expect(input.canonicalPath).toBe('/daily/2026-12-02');
  });

  it('shows the seed and the weather', () => {
    const text = visibleText(page().bodyHtml);
    expect(text).toContain('daily-2026-12-02');
    expect(text).toContain('Light Drizzle');
  });

  it('has enough prose to be worth indexing', () => {
    // The first version of this page was 220 words: a weather line and a table.
    // A crawler treats that as thin content, so the threshold is pinned.
    expect(visibleText(page().bodyHtml).split(/\s+/).length).toBeGreaterThan(250);
  });

  it('marks itself as static so the app does not replace it with a menu', () => {
    expect(page().staticPage).toBe(true);
  });

  it('uses h1 then h2, never skipping a level', () => {
    const html = page().bodyHtml;
    expect(html).toMatch(/<h1[ >]/);
    expect(html).not.toMatch(/<h3[ >]/);
    expect(html.match(/<h2[ >]/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });

  it('only calls itself "today" on today', () => {
    expect(visibleText(page(TODAY).bodyHtml)).toContain('Daily marathon // today');
    expect(visibleText(page('2026-12-02').bodyHtml)).not.toContain('// today');
  });

  it('ranks by distance first, then time', () => {
    const input = page('2026-12-02', [
      { nickname: 'Short', distanceMiles: 20, finishTimeSec: 9000, status: 'DNF' },
      { nickname: 'Slow', distanceMiles: 26.2, finishTimeSec: 14400, status: 'FINISHED' },
      { nickname: 'Fast', distanceMiles: 26.2, finishTimeSec: 10800, status: 'BQ_QUALIFIED' },
    ]);
    const order = ['Fast', 'Slow', 'Short'].map((name) => input.bodyHtml.indexOf(name));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('labels pacer ghosts so a generated row is never mistaken for a player', () => {
    const input = page('2026-12-02', [
      { nickname: 'RealHuman', distanceMiles: 26.2, finishTimeSec: 12000, status: 'FINISHED' },
      { nickname: 'CadenceQueen', distanceMiles: 26.2, finishTimeSec: 10331, status: 'BQ_QUALIFIED', ghost: true },
    ]);
    expect(input.bodyHtml).toContain('Ghost');
    expect(visibleText(input.bodyHtml)).toContain('1 real · 1 pacer ghosts');
  });

  it('does not mutate the rows it was given', () => {
    const rows = [
      { nickname: 'A', distanceMiles: 10, finishTimeSec: 9000 },
      { nickname: 'B', distanceMiles: 26.2, finishTimeSec: 12000 },
    ];
    page('2026-12-02', rows);
    expect(rows[0]?.nickname).toBe('A');
  });

  it('links to the neighbouring days', () => {
    const html = page('2026-12-02').bodyHtml;
    expect(html).toContain('href="/daily/2026-12-01"');
    expect(html).toContain('href="/daily/2026-12-03"');
  });

  it('does not link forward past today', () => {
    const html = page(TODAY).bodyHtml;
    expect(html).not.toContain('href="/daily/2026-12-04"');
  });

  it('does not link backwards past the epoch', () => {
    const html = page(DAILY_EPOCH).bodyHtml;
    expect(html).not.toContain('href="/daily/2026-11-26"');
  });

  it('escapes what a player typed into a nickname', () => {
    const input = page('2026-12-02', [
      { nickname: '<script>alert(1)</script>', distanceMiles: 26.2, finishTimeSec: 12000, status: 'FINISHED' },
    ]);
    expect(input.bodyHtml).not.toContain('<script>alert(1)</script>');
    expect(input.bodyHtml).toContain('&lt;script&gt;');
  });

  it('renders into the shell with exactly one title, description and canonical', () => {
    const html = renderPrerenderedPage(SHELL, page(), 'https://example.test');
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain('href="https://example.test/daily/2026-12-02"');
  });

  it('keeps the module script so the rest of the site still boots', () => {
    const html = renderPrerenderedPage(SHELL, page(), 'https://example.test');
    expect(html).toContain('type="module"');
  });

  it('flags the document as static for the app', () => {
    const html = renderPrerenderedPage(SHELL, page(), 'https://example.test');
    expect(html).toContain('window.__PRERENDERED_STATIC__ = true');
  });

  it('does not flag the interactive pages as static', () => {
    const html = renderPrerenderedPage(
      SHELL,
      { route: '/glossary', title: 'T', description: 'D', canonicalPath: '/glossary', bodyHtml: '<p>x</p>' },
      'https://example.test',
    );
    expect(html).not.toContain('__PRERENDERED_STATIC__');
  });
});
