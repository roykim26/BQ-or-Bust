import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { resolveAnalyticsPath } from './analyticsPath.js';

const MAX_EVENTS_PER_BATCH = 20;
const MAX_PROPS_LENGTH = 1024;
const MAX_FIELD_LENGTH = 200;
const MAX_PATH_LENGTH = 256;
const RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_RATE_LIMIT_MAX = 60;
const EVENT_NAME_PATTERN = /^[a-z][a-z0-9_]{1,40}$/;
const BOT_PATTERN =
  /bot|crawler|spider|crawling|preview|headless|curl|wget|python-requests|monitor|uptime|facebookexternalhit|slackbot|discordbot|twitterbot|linkedinbot|whatsapp|telegrambot/i;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  client_ts INTEGER,
  name TEXT NOT NULL,
  vid TEXT,
  sid TEXT,
  path TEXT NOT NULL,
  route TEXT,
  ref_host TEXT,
  ref_path TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  device TEXT,
  browser TEXT,
  os TEXT,
  lang TEXT,
  country TEXT,
  ip_hash TEXT,
  props TEXT
);

CREATE INDEX IF NOT EXISTS idx_events_ts ON events(ts);
CREATE INDEX IF NOT EXISTS idx_events_name_ts ON events(name, ts);
CREATE INDEX IF NOT EXISTS idx_events_vid_ts ON events(vid, ts);
CREATE INDEX IF NOT EXISTS idx_events_sid ON events(sid);
`;

export interface TrackContext {
  ipHash: string | null;
  country: string | null;
}

interface EventRow {
  ts: number;
  client_ts: number | null;
  name: string;
  vid: string | null;
  sid: string | null;
  path: string;
  route: string | null;
  ref_host: string | null;
  ref_path: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  lang: string | null;
  country: string | null;
  ip_hash: string | null;
  props: string | null;
}

interface ValidatedTrackPayload {
  meta: {
    vid: string | null;
    sid: string | null;
    refHost: string | null;
    refPath: string | null;
    utmSource: string | null;
    utmMedium: string | null;
    utmCampaign: string | null;
    device: string | null;
    browser: string | null;
    os: string | null;
    lang: string | null;
  };
  events: Array<{
    name: string;
    clientTs: number | null;
    path: string;
    route: string | null;
    props: string | null;
  }>;
}

export type TrackValidation = { ok: true; value: ValidatedTrackPayload } | { ok: false; error: string };

const analyticsPath = resolveAnalyticsPath();
mkdirSync(dirname(analyticsPath), { recursive: true });

const database = new Database(analyticsPath);
database.pragma('journal_mode = WAL');
database.pragma('synchronous = NORMAL');
database.exec(SCHEMA);

const insertStatement = database.prepare(`
  INSERT INTO events (
    ts, client_ts, name, vid, sid, path, route, ref_host, ref_path,
    utm_source, utm_medium, utm_campaign, device, browser, os, lang,
    country, ip_hash, props
  ) VALUES (
    @ts, @client_ts, @name, @vid, @sid, @path, @route, @ref_host, @ref_path,
    @utm_source, @utm_medium, @utm_campaign, @device, @browser, @os, @lang,
    @country, @ip_hash, @props
  )
`);

const insertMany = database.transaction((rows: EventRow[]) => {
  for (const row of rows) insertStatement.run(row);
});

const retentionDays = readPositiveInt(process.env.ANALYTICS_RETENTION_DAYS, 90);
const pruneStatement = database.prepare('DELETE FROM events WHERE ts < ?');

function readPositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function readString(value: unknown, maxLength = MAX_FIELD_LENGTH): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

function readTimestamp(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const now = Date.now();
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  return Math.abs(value - now) > sevenDays ? null : Math.round(value);
}

function readProps(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  try {
    const json = JSON.stringify(value);
    return json.length <= MAX_PROPS_LENGTH ? json : null;
  } catch {
    return null;
  }
}

function readPath(value: unknown): string {
  const path = readString(value, MAX_PATH_LENGTH) ?? '/';
  const queryIndex = path.indexOf('?');
  return (queryIndex === -1 ? path : path.slice(0, queryIndex)) || '/';
}

export function validateTrackPayload(body: unknown): TrackValidation {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, error: 'Invalid body.' };
  }

  const raw = body as Record<string, unknown>;
  const rawEvents = Array.isArray(raw.events) ? raw.events : [];
  if (rawEvents.length === 0) {
    return { ok: false, error: 'No events.' };
  }
  if (rawEvents.length > MAX_EVENTS_PER_BATCH) {
    return { ok: false, error: 'Too many events.' };
  }

  const events: ValidatedTrackPayload['events'] = [];
  for (const entry of rawEvents) {
    if (typeof entry !== 'object' || entry === null) {
      return { ok: false, error: 'Invalid event.' };
    }
    const candidate = entry as Record<string, unknown>;
    const name = readString(candidate.n, 40);
    if (!name || !EVENT_NAME_PATTERN.test(name)) {
      return { ok: false, error: 'Invalid event name.' };
    }
    events.push({
      name,
      clientTs: readTimestamp(candidate.ts),
      path: readPath(candidate.path),
      route: readString(candidate.route, 60),
      props: readProps(candidate.props),
    });
  }

  return {
    ok: true,
    value: {
      meta: {
        vid: readString(raw.vid, 40),
        sid: readString(raw.sid, 40),
        refHost: readString(raw.ref_host, 120),
        refPath: readString(raw.ref_path, MAX_PATH_LENGTH),
        utmSource: readString(raw.utm_source, 80),
        utmMedium: readString(raw.utm_medium, 80),
        utmCampaign: readString(raw.utm_campaign, 80),
        device: readString(raw.device, 20),
        browser: readString(raw.browser, 30),
        os: readString(raw.os, 30),
        lang: readString(raw.lang, 20),
      },
      events,
    },
  };
}

export function recordEvents(payload: ValidatedTrackPayload, context: TrackContext): void {
  const receivedAt = Date.now();
  const rows: EventRow[] = payload.events.map((event) => ({
    ts: receivedAt,
    client_ts: event.clientTs,
    name: event.name,
    vid: payload.meta.vid,
    sid: payload.meta.sid,
    path: event.path,
    route: event.route,
    ref_host: payload.meta.refHost,
    ref_path: payload.meta.refPath,
    utm_source: payload.meta.utmSource,
    utm_medium: payload.meta.utmMedium,
    utm_campaign: payload.meta.utmCampaign,
    device: payload.meta.device,
    browser: payload.meta.browser,
    os: payload.meta.os,
    lang: payload.meta.lang,
    country: context.country,
    ip_hash: context.ipHash,
    props: event.props,
  }));

  insertMany(rows);
}

export function hashIp(ip: string | undefined | null): string | null {
  if (!ip) return null;
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.ANALYTICS_SALT?.trim() || 'bq-or-bust';
  return createHash('sha256').update(`${salt}:${day}:${ip}`).digest('hex').slice(0, 32);
}

export function isBot(userAgent: string | undefined): boolean {
  return !userAgent || BOT_PATTERN.test(userAgent);
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function isRateLimited(key: string, max = DEFAULT_RATE_LIMIT_MAX): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    if (rateBuckets.size > 5000) {
      for (const [bucketKey, entry] of rateBuckets) {
        if (entry.resetAt <= now) rateBuckets.delete(bucketKey);
      }
    }
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  bucket.count += 1;
  return bucket.count > max;
}

function prune(): void {
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  pruneStatement.run(cutoff);
}

prune();
const pruneTimer = setInterval(prune, 6 * 60 * 60 * 1000);
pruneTimer.unref();

export function closeAnalytics(): void {
  clearInterval(pruneTimer);
  database.close();
}
