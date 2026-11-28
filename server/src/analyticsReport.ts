import Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { resolveAnalyticsPath } from './analyticsPath.js';

const DAY_MS = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

interface ReportOptions {
  days: number;
  from: string | null;
  to: string | null;
}

interface DateRange {
  from: number;
  to: number;
}

type Row = Record<string, string | number | null>;

function fail(message: string): never {
  console.error(`analytics:report: ${message}`);
  process.exit(1);
}

function parseOptions(argv: string[]): ReportOptions {
  const options: ReportOptions = { days: 7, from: null, to: null };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? '';
    const [flag, inlineValue] = argument.includes('=')
      ? [argument.slice(0, argument.indexOf('=')), argument.slice(argument.indexOf('=') + 1)]
      : [argument, undefined];
    const nextValue = () => inlineValue ?? argv[++index] ?? '';

    if (flag === '--days') {
      const days = Number(nextValue());
      if (!Number.isFinite(days) || days <= 0) fail('--days must be a positive number.');
      options.days = Math.floor(days);
    } else if (flag === '--from') {
      const value = nextValue();
      if (!DATE_PATTERN.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
        fail('--from must be a date in YYYY-MM-DD format.');
      }
      options.from = value;
    } else if (flag === '--to') {
      const value = nextValue();
      if (!DATE_PATTERN.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
        fail('--to must be a date in YYYY-MM-DD format.');
      }
      options.to = value;
    } else if (flag === '--help' || flag === '-h') {
      console.log(
        [
          'Usage: npm run analytics:report -- [--days N] [--from YYYY-MM-DD] [--to YYYY-MM-DD]',
          '',
          '  --days   Look back N days from now or from --to (default: 7).',
          '  --from   Inclusive UTC start date (overrides --days).',
          '  --to     Inclusive UTC end date (default: today).',
        ].join('\n'),
      );
      process.exit(0);
    } else if (argument) {
      fail(`unknown option "${argument}" (try --help).`);
    }
  }

  return options;
}

function resolveRange(options: ReportOptions): DateRange {
  const to = options.to ? Date.parse(`${options.to}T00:00:00Z`) + DAY_MS : Date.now();
  const from = options.from ? Date.parse(`${options.from}T00:00:00Z`) : to - options.days * DAY_MS;

  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) {
    fail('the date range is empty; check --from/--to/--days.');
  }

  return { from, to };
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function formatDuration(milliseconds: number | null): string {
  if (milliseconds === null || !Number.isFinite(milliseconds)) return 'n/a';
  const totalSeconds = Math.round(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

function formatPercent(part: number, whole: number): string {
  if (!whole) return '0.0%';
  return `${((part / whole) * 100).toFixed(1)}%`;
}

function printSection(title: string): void {
  console.log(`\n${title}`);
  console.log('-'.repeat(title.length));
}

function printTable(headers: string[], rows: Array<Array<string | number | null>>): void {
  if (rows.length === 0) {
    console.log('(no data)');
    return;
  }

  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => String(row[index] ?? '').length)),
  );
  const render = (cells: Array<string | number | null>) =>
    cells.map((cell, index) => String(cell ?? '').padEnd(widths[index] ?? 0)).join('  ').trimEnd();

  console.log(render(headers));
  console.log(render(widths.map((width) => '-'.repeat(width))));
  for (const row of rows) console.log(render(row));
}

function main(): void {
  const options = parseOptions(process.argv.slice(2));
  const range = resolveRange(options);
  const analyticsPath = resolveAnalyticsPath();

  console.log(`BQ or Bust — analytics report`);
  console.log(`Database: ${analyticsPath}`);
  console.log(`Range:    ${formatDate(range.from)} → ${formatDate(range.to - 1)} (UTC)`);

  if (!existsSync(analyticsPath)) {
    fail('no analytics database yet; it is created on the first tracked request.');
  }

  const database = new Database(analyticsPath, { readonly: true, fileMustExist: true });
  const params = { from: range.from, to: range.to };
  const all = (sql: string): Row[] => database.prepare(sql).all(params) as Row[];
  const one = (sql: string): Row => database.prepare(sql).get(params) as Row;

  try {
    const overview = one(`
      SELECT
        COUNT(*) AS events,
        COUNT(DISTINCT vid) AS visitors,
        COUNT(DISTINCT sid) AS sessions,
        COALESCE(SUM(name = 'page_view'), 0) AS pageviews,
        COALESCE(SUM(name = 'race_start'), 0) AS races,
        COALESCE(SUM(name = 'run_finish'), 0) AS finishes
      FROM events WHERE ts >= @from AND ts < @to
    `);

    const visitorMix = one(`
      WITH active AS (
        SELECT DISTINCT vid FROM events
        WHERE ts >= @from AND ts < @to AND vid IS NOT NULL
      ), firsts AS (
        SELECT vid, MIN(ts) AS first_ts FROM events WHERE vid IS NOT NULL GROUP BY vid
      )
      SELECT
        COALESCE(SUM(CASE WHEN firsts.first_ts >= @from THEN 1 ELSE 0 END), 0) AS new_visitors,
        COALESCE(SUM(CASE WHEN firsts.first_ts < @from THEN 1 ELSE 0 END), 0) AS returning_visitors
      FROM active JOIN firsts ON firsts.vid = active.vid
    `);

    const sessionStats = one(`
      SELECT COALESCE(AVG(duration_ms), 0) AS avg_ms
      FROM (
        SELECT sid, MAX(ts) - MIN(ts) AS duration_ms
        FROM events
        WHERE ts >= @from AND ts < @to AND sid IS NOT NULL
        GROUP BY sid
      )
    `);

    const sessions = Number(overview.sessions ?? 0);
    const events = Number(overview.events ?? 0);

    printSection('Traffic overview');
    printTable(
      ['Metric', 'Value'],
      [
        ['Page views', Number(overview.pageviews ?? 0)],
        ['Unique visitors', Number(overview.visitors ?? 0)],
        ['Sessions', sessions],
        ['Events recorded', events],
        ['Pages per session', sessions ? (Number(overview.pageviews ?? 0) / sessions).toFixed(2) : '0.00'],
        ['Avg session duration', formatDuration(Number(sessionStats.avg_ms ?? 0) || null)],
        ['New visitors', Number(visitorMix.new_visitors ?? 0)],
        ['Returning visitors', Number(visitorMix.returning_visitors ?? 0)],
        ['Runs started', Number(overview.races ?? 0)],
        ['Runs finished', Number(overview.finishes ?? 0)],
      ],
    );

    printSection('Daily traffic');
    printTable(
      ['Day', 'PV', 'UV', 'Sessions', 'Starts', 'Finishes'],
      all(`
        SELECT
          strftime('%Y-%m-%d', ts / 1000, 'unixepoch') AS day,
          SUM(name = 'page_view') AS pv,
          COUNT(DISTINCT vid) AS uv,
          COUNT(DISTINCT sid) AS sessions,
          SUM(name = 'race_start') AS starts,
          SUM(name = 'run_finish') AS finishes
        FROM events WHERE ts >= @from AND ts < @to
        GROUP BY day ORDER BY day
      `).map((row) => [
        row.day,
        Number(row.pv ?? 0),
        Number(row.uv ?? 0),
        Number(row.sessions ?? 0),
        Number(row.starts ?? 0),
        Number(row.finishes ?? 0),
      ]),
    );

    printSection('Top pages');
    printTable(
      ['Path', 'PV', 'UV'],
      all(`
        SELECT path, COUNT(*) AS pv, COUNT(DISTINCT vid) AS uv
        FROM events
        WHERE ts >= @from AND ts < @to AND name = 'page_view'
        GROUP BY path ORDER BY pv DESC LIMIT 12
      `).map((row) => [row.path, Number(row.pv ?? 0), Number(row.uv ?? 0)]),
    );

    printSection('Traffic sources (first touch per session)');
    printTable(
      ['Source', 'Sessions', 'Visitors'],
      all(`
        WITH firsts AS (
          SELECT sid, vid, MIN(ts) AS first_ts,
            COALESCE(NULLIF(utm_source, ''), NULLIF(ref_host, ''), '(direct)') AS source
          FROM events
          WHERE ts >= @from AND ts < @to AND sid IS NOT NULL
          GROUP BY sid
        )
        SELECT source, COUNT(*) AS sessions, COUNT(DISTINCT vid) AS visitors
        FROM firsts GROUP BY source ORDER BY sessions DESC LIMIT 12
      `).map((row) => [row.source, Number(row.sessions ?? 0), Number(row.visitors ?? 0)]),
    );

    printSection('Audience');
    printTable(
      ['Device', 'Visitors'],
      all(`
        SELECT COALESCE(device, 'unknown') AS label, COUNT(DISTINCT vid) AS visitors
        FROM events WHERE ts >= @from AND ts < @to
        GROUP BY label ORDER BY visitors DESC
      `).map((row) => [row.label, Number(row.visitors ?? 0)]),
    );
    printTable(
      ['Browser', 'Visitors'],
      all(`
        SELECT COALESCE(browser, 'unknown') AS label, COUNT(DISTINCT vid) AS visitors
        FROM events WHERE ts >= @from AND ts < @to
        GROUP BY label ORDER BY visitors DESC
      `).map((row) => [row.label, Number(row.visitors ?? 0)]),
    );
    printTable(
      ['OS', 'Visitors'],
      all(`
        SELECT COALESCE(os, 'unknown') AS label, COUNT(DISTINCT vid) AS visitors
        FROM events WHERE ts >= @from AND ts < @to
        GROUP BY label ORDER BY visitors DESC
      `).map((row) => [row.label, Number(row.visitors ?? 0)]),
    );

    const countries = all(`
      SELECT country AS label, COUNT(DISTINCT vid) AS visitors
      FROM events
      WHERE ts >= @from AND ts < @to AND country IS NOT NULL AND country != ''
      GROUP BY label ORDER BY visitors DESC LIMIT 10
    `);
    if (countries.length > 0) {
      printTable(
        ['Country', 'Visitors'],
        countries.map((row) => [row.label, Number(row.visitors ?? 0)]),
      );
    }

    printSection('Funnel (unique visitors)');
    const funnel = one(`
      SELECT
        COUNT(DISTINCT CASE WHEN name = 'page_view' THEN vid END) AS visited,
        COUNT(DISTINCT CASE WHEN name = 'race_start' THEN vid END) AS started,
        COUNT(DISTINCT CASE WHEN name = 'run_finish' THEN vid END) AS finished
      FROM events WHERE ts >= @from AND ts < @to AND vid IS NOT NULL
    `);
    const visited = Number(funnel.visited ?? 0);
    const started = Number(funnel.started ?? 0);
    const finished = Number(funnel.finished ?? 0);
    printTable(
      ['Step', 'Visitors', 'Of previous', 'Of visitors'],
      [
        ['Viewed a page', visited, '—', '—'],
        ['Started a run', started, formatPercent(started, visited), formatPercent(started, visited)],
        ['Finished a run', finished, formatPercent(finished, started), formatPercent(finished, visited)],
      ],
    );

    printSection('Run outcomes');
    printTable(
      ['Status', 'Runs', 'Avg miles', 'Avg time'],
      all(`
        SELECT
          COALESCE(json_extract(props, '$.status'), 'unknown') AS status,
          COUNT(*) AS runs,
          ROUND(AVG(json_extract(props, '$.distance_miles')), 2) AS avg_miles,
          ROUND(AVG(json_extract(props, '$.time_sec')) / 60.0, 1) AS avg_minutes
        FROM events
        WHERE ts >= @from AND ts < @to AND name = 'run_finish'
        GROUP BY status ORDER BY runs DESC
      `).map((row) => [
        row.status,
        Number(row.runs ?? 0),
        row.avg_miles === null ? 'n/a' : Number(row.avg_miles),
        row.avg_minutes === null ? 'n/a' : `${Number(row.avg_minutes)}m`,
      ]),
    );
    printTable(
      ['Archetype', 'Runs'],
      all(`
        SELECT COALESCE(json_extract(props, '$.archetype_id'), 'unknown') AS archetype, COUNT(*) AS runs
        FROM events
        WHERE ts >= @from AND ts < @to AND name = 'run_finish'
        GROUP BY archetype ORDER BY runs DESC LIMIT 12
      `).map((row) => [row.archetype, Number(row.runs ?? 0)]),
    );
    printTable(
      ['Renderer', 'Runs'],
      all(`
        SELECT COALESCE(json_extract(props, '$.renderer'), 'unknown') AS renderer, COUNT(*) AS runs
        FROM events
        WHERE ts >= @from AND ts < @to AND name = 'run_finish'
        GROUP BY renderer ORDER BY runs DESC
      `).map((row) => [row.renderer, Number(row.runs ?? 0)]),
    );

    printSection('Engagement');
    const engagement = one(`
      SELECT
        COALESCE(SUM(name = 'run_again'), 0) AS run_again,
        COALESCE(SUM(name = 'share_open'), 0) AS share_opens,
        COALESCE(SUM(name = 'share_download'), 0) AS share_downloads,
        COALESCE(SUM(name = 'leaderboard_open'), 0) AS leaderboard_opens,
        COALESCE(SUM(name = 'bonk_shown'), 0) AS bonk_shown,
        COALESCE(SUM(name = 'bonk_revive' AND json_extract(props, '$.success') = 1), 0) AS bonk_revived,
        COALESCE(SUM(name = 'bonk_revive' AND json_extract(props, '$.success') = 0), 0) AS bonk_revive_failed,
        COALESCE(SUM(name = 'bonk_decline'), 0) AS bonk_declined
      FROM events WHERE ts >= @from AND ts < @to
    `);
    printTable(
      ['Action', 'Count'],
      [
        ['Run again', Number(engagement.run_again ?? 0)],
        ['Share card downloads', Number(engagement.share_downloads ?? 0)],
        ['Share link copies', Number(engagement.share_opens ?? 0)],
        ['Leaderboard opens', Number(engagement.leaderboard_opens ?? 0)],
        ['Bonk encounters', Number(engagement.bonk_shown ?? 0)],
        ['Bonk revives', Number(engagement.bonk_revived ?? 0)],
        ['Bonk revive failures', Number(engagement.bonk_revive_failed ?? 0)],
        ['Bonk declines', Number(engagement.bonk_declined ?? 0)],
      ],
    );

    printSection('Top event choices');
    printTable(
      ['Event', 'Picks', 'Timeouts'],
      all(`
        SELECT
          COALESCE(json_extract(props, '$.event_id'), 'unknown') AS event_id,
          COUNT(*) AS picks,
          COALESCE(SUM(json_extract(props, '$.timed_out') = 1), 0) AS timeouts
        FROM events
        WHERE ts >= @from AND ts < @to AND name = 'event_choice'
        GROUP BY event_id ORDER BY picks DESC LIMIT 12
      `).map((row) => [row.event_id, Number(row.picks ?? 0), Number(row.timeouts ?? 0)]),
    );

    console.log(
      '\nNote: only runs recorded after the analytics rollout are included; older leaderboard rows are not represented.',
    );
  } finally {
    database.close();
  }
}

main();
